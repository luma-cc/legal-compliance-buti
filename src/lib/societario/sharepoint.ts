import {
  normalizarNomeArquivo,
  type ArquivoSharePoint,
  type AtoParaVerificacao,
  type PastaSharePoint,
} from "./sharepoint-societario";

export type StatusArquivo = "novo" | "ignorado" | "cadastrado";

export interface RegistroExistente {
  item_id: string;
  status: string;
  motivo: string | null;
  status_manual: boolean;
}

export interface RegistroArquivo {
  item_id: string;
  nome: string;
  subpasta: string | null;
  web_url: string | null;
  modificado_em: string | null;
  status: StatusArquivo;
  motivo: string | null;
  numero_detectado: number | null;
  etiquetas: string | null;
  possivel_versao_de: number | null;
  status_manual: boolean;
}

export interface AtualizacaoLinkAto {
  atoId: string;
  numero: number;
  titulo: string;
  campos: { arquivo_nome: string; arquivo_url: string | null; arquivo_uri?: string };
}

const ETIQUETAS = ["registrada", "assinada", "minuta", "rascunho", "limpa"] as const;

/** "36ª ACS", "14º Alteração" → número; "Contrato social"/"Constituição" sem número → 0. */
export function detectarNumero(nome: string): number | null {
  const n = normalizarNomeArquivo(nome);
  const m = /(\d+)\s*[ªº°]?\s*(?:alteracao|acs)\b/u.exec(n);
  if (m?.[1]) return Number(m[1]);
  if (/contrato social|constituicao/u.test(n)) return 0;
  return null;
}

export function detectarEtiquetas(nome: string): string | null {
  const n = normalizarNomeArquivo(nome);
  const achadas = ETIQUETAS.filter((e) => new RegExp(`\\b${e}s?\\b`, "u").test(n));
  return achadas.length ? achadas.join(", ") : null;
}

export function listaSubpastasAtos(texto: string | null): string[] {
  return (texto ?? "").split(";").map((s) => normalizarNomeArquivo(s)).filter(Boolean);
}

function atoCasaArquivo(ato: AtoParaVerificacao, arquivo: ArquivoSharePoint): boolean {
  const uri = ato.arquivo_uri?.trim();
  if (uri) return uri.includes(arquivo.id);
  return (
    Boolean(ato.arquivo_nome?.trim()) &&
    normalizarNomeArquivo(ato.arquivo_nome) === normalizarNomeArquivo(arquivo.nome)
  );
}

/** Aplica as regras de classificação e calcula os links de atos a atualizar. */
export function classificarArquivos(params: {
  pasta: PastaSharePoint;
  arquivos: ArquivoSharePoint[];
  atos: AtoParaVerificacao[];
  subpastasAtos: string | null;
  existentes: RegistroExistente[];
}): { registros: RegistroArquivo[]; atualizacoes: AtualizacaoLinkAto[] } {
  const { pasta, arquivos, atos, existentes } = params;
  const subpastasAtos = listaSubpastasAtos(params.subpastasAtos);
  const numerosCadastrados = new Set(atos.map((a) => a.numero));
  const porItem = new Map(existentes.map((e) => [e.item_id, e]));
  const atualizacoes: AtualizacaoLinkAto[] = [];
  const atosAtualizados = new Set<string>();

  const registros = arquivos.map((arquivo): RegistroArquivo => {
    const casados = atos.filter((ato) => atoCasaArquivo(ato, arquivo));
    for (const ato of casados) {
      if (atosAtualizados.has(ato.id)) continue;
      const campos: AtualizacaoLinkAto["campos"] = {
        arquivo_nome: arquivo.nome,
        arquivo_url: arquivo.webUrl,
      };
      if (!ato.arquivo_uri?.trim()) campos.arquivo_uri = `file:///${pasta.driveId}/${arquivo.id}`;
      if (
        ato.arquivo_nome !== arquivo.nome ||
        (arquivo.webUrl !== null && ato.arquivo_url !== arquivo.webUrl) ||
        campos.arquivo_uri
      ) {
        atosAtualizados.add(ato.id);
        atualizacoes.push({ atoId: ato.id, numero: ato.numero, titulo: ato.titulo, campos });
      }
    }

    const numero = detectarNumero(arquivo.nome);
    const base = {
      item_id: arquivo.id,
      nome: arquivo.nome,
      subpasta: arquivo.subpasta || null,
      web_url: arquivo.webUrl,
      modificado_em: arquivo.modificadoEm,
      numero_detectado: numero,
      etiquetas: detectarEtiquetas(arquivo.nome),
      possivel_versao_de: null as number | null,
    };
    if (casados.length > 0)
      return { ...base, status: "cadastrado", motivo: null, status_manual: false };

    const anterior = porItem.get(arquivo.id);
    if (anterior?.status_manual && anterior.status !== "cadastrado")
      return {
        ...base,
        status: anterior.status as StatusArquivo,
        motivo: anterior.motivo,
        status_manual: true,
      };

    const primeiraSubpasta = arquivo.subpasta.split("/")[0] ?? "";
    if (arquivo.subpasta && !subpastasAtos.includes(normalizarNomeArquivo(primeiraSubpasta)))
      return {
        ...base,
        status: "ignorado",
        motivo: `subpasta: ${arquivo.subpasta}`,
        status_manual: false,
      };

    return {
      ...base,
      status: "novo",
      motivo: null,
      status_manual: false,
      possivel_versao_de: numero !== null && numerosCadastrados.has(numero) ? numero : null,
    };
  });

  return { registros, atualizacoes };
}
