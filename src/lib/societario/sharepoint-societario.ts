import type { Ato, Sociedade } from "./contratos-sociais";

export interface PastaSharePoint {
  driveId: string;
  itemId: string;
}

export interface ArquivoSharePoint {
  id: string;
  nome: string;
  subpasta: string;
  modificadoEm: string | null;
  webUrl: string | null;
}

export interface AtoSemArquivo {
  id: string;
  numero: number;
  titulo: string;
  arquivoNome: string | null;
  arquivoUrl: string | null;
}

export interface ResultadoSociedadeSharePoint {
  sociedadeId: string;
  sigla: string;
  nome: string;
  totais: { arquivos: number; atos: number; casados: number };
  arquivosNovos: ArquivoSharePoint[];
  atosSemArquivo: AtoSemArquivo[];
}

export interface ResultadoVerificacaoSharePoint {
  verificadoEm: string;
  sociedades: ResultadoSociedadeSharePoint[];
}

export interface GraphItem {
  id?: string;
  name?: string;
  lastModifiedDateTime?: string;
  webUrl?: string;
  file?: Record<string, unknown>;
  folder?: Record<string, unknown>;
}

export interface GraphListResponse {
  value?: GraphItem[];
  "@odata.nextLink"?: string;
}

export type AtoParaVerificacao = Pick<
  Ato,
  "id" | "sociedade_id" | "numero" | "titulo" | "arquivo_nome" | "arquivo_uri" | "arquivo_url"
>;
export type SociedadeParaVerificacao = Pick<Sociedade, "id" | "sigla" | "nome">;

export function mensagemErroGraph(status: number, corpo: string): string {
  const orientacao =
    status === 401 || status === 403
      ? "A conexão com o SharePoint perdeu a autorização ou não tem acesso à pasta. Reconecte em Connectors."
      : status === 429
        ? "O SharePoint limitou temporariamente as consultas. Aguarde e tente novamente."
        : "O Microsoft Graph não conseguiu concluir a leitura.";
  return `${orientacao} Microsoft Graph [${status}]: ${corpo}`;
}

/** Extrai somente o formato file:///b!.../itemId informado para as pastas. */
export function extrairPastaSharePoint(uri: string): PastaSharePoint {
  const match = /^file:\/\/\/(b![^/]+)\/([^/]+)$/i.exec(uri.trim().replace(/\/+$/, ""));
  if (!match?.[1] || !match[2])
    throw new Error("A pasta_uri não tem o formato file:///b!{driveId}/{itemId}.");
  return { driveId: match[1], itemId: match[2] };
}

export function normalizarNomeArquivo(nome: string | null): string {
  return (nome ?? "").trim().normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");
}

/** Converte a paginação absoluta do Graph em um caminho seguro para o gateway. */
export function caminhoGraphNextLink(nextLink: string | undefined): string | undefined {
  if (!nextLink) return undefined;
  const url = new URL(nextLink);
  if (
    url.protocol !== "https:" ||
    url.hostname !== "graph.microsoft.com" ||
    !url.pathname.startsWith("/v1.0/")
  ) {
    throw new Error("O Microsoft Graph retornou um link de paginação inválido.");
  }
  return `${url.pathname.slice("/v1.0".length)}${url.search}`;
}

/** Lista PDF e DOCX da pasta e de subpastas até três níveis, seguindo toda a paginação. */
export async function listarArquivosDaPasta(
  pasta: PastaSharePoint,
  obter: (caminho: string) => Promise<GraphListResponse>,
): Promise<ArquivoSharePoint[]> {
  const arquivos: ArquivoSharePoint[] = [];
  const caminhosVisitados = new Set<string>();

  async function visitar(itemId: string, profundidade: number, subpasta: string): Promise<void> {
    let proximo: string | undefined =
      `/drives/${encodeURIComponent(pasta.driveId)}/items/${encodeURIComponent(itemId)}/children`;
    while (proximo) {
      if (caminhosVisitados.has(proximo))
        throw new Error("O Microsoft Graph retornou uma paginação repetida.");
      caminhosVisitados.add(proximo);
      const resposta = await obter(proximo);
      for (const item of resposta.value ?? []) {
        if (!item.id || !item.name) continue;
        if (item.file && /\.(pdf|docx)$/i.test(item.name)) {
          arquivos.push({
            id: item.id,
            nome: item.name,
            subpasta,
            modificadoEm: item.lastModifiedDateTime ?? null,
            webUrl: item.webUrl ?? null,
          });
        } else if (item.folder && profundidade < 3) {
          await visitar(
            item.id,
            profundidade + 1,
            subpasta ? `${subpasta}/${item.name}` : item.name,
          );
        }
      }
      proximo = caminhoGraphNextLink(resposta["@odata.nextLink"]);
    }
  }

  await visitar(pasta.itemId, 0, "");
  return arquivos.sort(
    (a, b) =>
      a.subpasta.localeCompare(b.subpasta, "pt-BR") ||
      a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }),
  );
}

/** Compara por itemId quando o ato tem arquivo_uri; sem ele, usa o nome sem caixa e acentos. */
export function compararArquivosComAtos(
  sociedade: SociedadeParaVerificacao,
  arquivos: ArquivoSharePoint[],
  atos: AtoParaVerificacao[],
): ResultadoSociedadeSharePoint {
  const atosDaSociedade = atos.filter((ato) => ato.sociedade_id === sociedade.id);
  const atosCasados = new Set<string>();
  const arquivosCasados = new Set<string>();

  for (const arquivo of arquivos) {
    for (const ato of atosDaSociedade) {
      const uri = ato.arquivo_uri?.trim();
      const casou = uri
        ? uri.includes(arquivo.id)
        : Boolean(ato.arquivo_nome?.trim()) &&
          normalizarNomeArquivo(ato.arquivo_nome) === normalizarNomeArquivo(arquivo.nome);
      if (casou) {
        atosCasados.add(ato.id);
        arquivosCasados.add(arquivo.id);
      }
    }
  }

  return {
    sociedadeId: sociedade.id,
    sigla: sociedade.sigla,
    nome: sociedade.nome,
    totais: { arquivos: arquivos.length, atos: atosDaSociedade.length, casados: atosCasados.size },
    arquivosNovos: arquivos.filter((arquivo) => !arquivosCasados.has(arquivo.id)),
    atosSemArquivo: atosDaSociedade
      .filter((ato) => !atosCasados.has(ato.id))
      .sort((a, b) => b.numero - a.numero)
      .map((ato) => ({
        id: ato.id,
        numero: ato.numero,
        titulo: ato.titulo,
        arquivoNome: ato.arquivo_nome,
        arquivoUrl: ato.arquivo_url,
      })),
  };
}
