import {
  normalizarNomeArquivo,
  type ArquivoSharePoint,
  type AtoParaVerificacao,
  type PastaSharePoint,
} from "./sharepoint-societario";

export type StatusArquivo = "novo" | "ignorado" | "cadastrado" | "complementar" | "removido";

export interface RegistroExistente {
  item_id: string;
  status: string;
  motivo: string | null;
  status_manual: boolean;
  ato_id?: string | null;
  papel?: string | null;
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
  sociedade_sugerida: string | null;
  ato_id: string | null;
  papel: "assinada" | null;
}

export interface AtualizacaoLinkAto {
  atoId: string;
  numero: number;
  titulo: string;
  campos: { arquivo_nome: string; arquivo_url: string | null; arquivo_uri?: string };
}

const ETIQUETAS = ["registrada", "assinada", "minuta", "rascunho", "limpa", "clicksign"] as const;
const APOIO = ["cartão cnpj", "qsa", "certidão", "comprovante", "protocolo", "capa", "recibo", "guia"] as const;

export interface SociedadeIdentificacao {
  id: string;
  sigla: string;
  nome: string;
  nome_fantasia: string | null;
}

export function sociedadeSugerida(nome: string, sociedadeId: string, sociedades: SociedadeIdentificacao[]): string | null {
  const prefixo = /^\(([^)]+)\)/u.exec(nome.trim())?.[1];
  if (!prefixo) return null;
  const normalizar = (valor: string) => normalizarNomeArquivo(valor).replace(/\s*\(.*\)\s*$/u, "").replace(/\s+(?:ltda\.?|s\/?a\.?)$/u, "");
  const procurado = normalizar(prefixo);
  const encontrada = sociedades.find((s) => [s.sigla, s.nome, s.nome_fantasia, `CA-${s.sigla}`]
    .some((alias) => alias && normalizar(alias) === procurado));
  return encontrada && encontrada.id !== sociedadeId ? encontrada.sigla : null;
}

/** Datas equivalentes vêm do banco com +00:00 e do Graph/app com Z. */
export function arquivoNaoEncontrado(vistoEm: string | null, verificadoEm: string): boolean {
  const visto = vistoEm ? Date.parse(vistoEm) : NaN;
  return !Number.isFinite(visto) || visto < Date.parse(verificadoEm);
}

export function contarArquivos(arquivos: { status: string; naoEncontrado: boolean }[]) {
  const presentes = arquivos.filter((a) => !a.naoEncontrado);
  return {
    novos: presentes.filter((a) => a.status === "novo").length,
    ignorados: presentes.filter((a) => a.status === "ignorado").length,
    cadastrados: presentes.filter((a) => a.status === "cadastrado").length,
    complementares: presentes.filter((a) => a.status === "complementar").length,
    removidos: arquivos.filter((a) => a.status === "removido").length,
  };
}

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
  const achadas = ETIQUETAS.filter((e) => e === "clicksign" ? n.includes(e) : new RegExp(`\\b${e}s?\\b`, "u").test(n));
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
  sociedadeId?: string;
  sociedades?: SociedadeIdentificacao[];
}): { registros: RegistroArquivo[]; atualizacoes: AtualizacaoLinkAto[] } {
  const { pasta, arquivos, existentes } = params;
  const atos = params.sociedadeId ? params.atos.filter((a) => a.sociedade_id === params.sociedadeId) : params.atos;
  const subpastasAtos = listaSubpastasAtos(params.subpastasAtos);
  const numerosCadastrados = new Set(atos.map((a) => a.numero));
  const assinadas = new Map(existentes.filter((e) => e.ato_id && e.papel === "assinada").map((e) => [e.ato_id, e.item_id]));
  const porItem = new Map(existentes.map((e) => [e.item_id, e]));
  const atualizacoes: AtualizacaoLinkAto[] = [];
  const atosAtualizados = new Set<string>();

  const registros = arquivos.map((arquivo): RegistroArquivo => {
    const anterior = porItem.get(arquivo.id);
    const complementarExistente = anterior?.status === "complementar" && atos.some((a) => a.id === anterior.ato_id);
    const casados = complementarExistente ? [] : atos.filter((ato) => atoCasaArquivo(ato, arquivo));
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
      ato_id: null as string | null,
      papel: null as "assinada" | null,
      sociedade_sugerida: sociedadeSugerida(arquivo.nome, params.sociedadeId ?? "", params.sociedades ?? []),
    };
    if (casados.length > 0)
      return { ...base, status: "cadastrado", motivo: null, status_manual: false };

    if (complementarExistente && anterior)
      return { ...base, status: "complementar", ato_id: anterior.ato_id ?? null, papel: "assinada", motivo: null, status_manual: anterior.status_manual };
    if (anterior?.status_manual && anterior.status !== "cadastrado")
      return {
        ...base,
        status: anterior.status as StatusArquivo,
        motivo: anterior.motivo,
        status_manual: true,
      };

    if (base.sociedade_sugerida)
      return { ...base, status: "novo", motivo: null, status_manual: false };

    const nome = normalizarNomeArquivo(arquivo.nome);
    const palavraApoio = APOIO.find((palavra) => nome.includes(normalizarNomeArquivo(palavra)));
    if (palavraApoio)
      return { ...base, status: "ignorado", motivo: `documento de apoio: ${palavraApoio}`, status_manual: false };

    if (numero === 0 && numerosCadastrados.has(0) && /\.docx$/u.test(nome) && nome.includes("constituicao"))
      return { ...base, status: "ignorado", motivo: "minuta da constituição", status_manual: false };

    const atoAssinado = numero !== null ? atos.find((a) => a.numero === numero) : undefined;
    if (atoAssinado && base.etiquetas?.split(", ").some((e) => e === "clicksign" || e === "assinada")) {
      if (assinadas.has(atoAssinado.id))
        return { ...base, status: "novo", motivo: "o ato já tem versão assinada", status_manual: false };
      assinadas.set(atoAssinado.id, arquivo.id);
      return { ...base, status: "complementar", ato_id: atoAssinado.id, papel: "assinada", motivo: null, status_manual: false };
    }
    if (base.etiquetas?.split(", ").some((e) => e === "clicksign" || e === "assinada"))
      return { ...base, status: "novo", motivo: null, status_manual: false };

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
