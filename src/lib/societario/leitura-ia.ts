/** Regras puras da leitura de arquivos por IA (sem I/O), testadas à parte. */

export const LIMITE_LEITURA_BYTES = 20 * 1024 * 1024;
export const MODELO_LEITURA = "openai/gpt-6-astra" as const;

export type OrdenacaoAtos = "numero" | "data";

export interface MudancasLeitura {
  administracao: string;
  socios: string;
  capital: string;
  objeto: string;
  sede: string;
  prazo: string;
}

export interface ResultadoLeitura {
  e_ato_societario: boolean;
  tipo_documento: string;
  titulo_sugerido: string;
  data_realizacao: string;
  data_registro: string;
  data_efeitos: string;
  atos: string[];
  resumo: string;
  mudancas: MudancasLeitura;
  possivel_duplicata_de: number | null;
  justificativa_duplicata: string;
  confianca: "alta" | "média" | "baixa";
  observacoes: string;
}

const TEXTO = { type: "string" } as const;

/** JSON Schema estrito enviado ao modelo. */
export const ESQUEMA_RESULTADO = {
  type: "object",
  additionalProperties: false,
  required: [
    "e_ato_societario", "tipo_documento", "titulo_sugerido", "data_realizacao", "data_registro",
    "data_efeitos", "atos", "resumo", "mudancas", "possivel_duplicata_de", "justificativa_duplicata",
    "confianca", "observacoes",
  ],
  properties: {
    e_ato_societario: { type: "boolean" },
    tipo_documento: TEXTO,
    titulo_sugerido: TEXTO,
    data_realizacao: { type: "string", description: "AAAA-MM-DD ou 'não consta'" },
    data_registro: { type: "string", description: "AAAA-MM-DD (registro na junta comercial) ou 'não consta'" },
    data_efeitos: { type: "string", description: "AAAA-MM-DD ou 'não consta'" },
    atos: { type: "array", items: TEXTO },
    resumo: { type: "string", description: "Até 600 caracteres, em português" },
    mudancas: {
      type: "object",
      additionalProperties: false,
      required: ["administracao", "socios", "capital", "objeto", "sede", "prazo"],
      properties: { administracao: TEXTO, socios: TEXTO, capital: TEXTO, objeto: TEXTO, sede: TEXTO, prazo: TEXTO },
    },
    possivel_duplicata_de: { type: ["integer", "null"] },
    justificativa_duplicata: TEXTO,
    confianca: { type: "string", enum: ["alta", "média", "baixa"] },
    observacoes: TEXTO,
  },
} as const;

export interface AtoContexto {
  numero: number;
  titulo: string;
  data_registro: string | null;
  resumo: string | null;
}

export function instrucoesLeitura(sigla: string, atos: AtoContexto[]): string {
  const lista = atos.length
    ? atos.map((a) => `- Ato ${a.numero}: ${a.titulo} | registro: ${a.data_registro ?? "não consta"} | resumo: ${a.resumo ?? "não consta"}`).join("\n")
    : "(nenhum ato cadastrado)";
  return [
    `Você lê documentos societários da sociedade ${sigla} e responde somente em JSON no formato pedido.`,
    "Use apenas o que está escrito no documento. Quando uma informação não constar ou estiver ilegível, responda \"não consta\" em vez de adivinhar.",
    "Datas no formato AAAA-MM-DD. data_registro é a data do registro na junta comercial, se constar.",
    "tipo_documento é texto livre (ex.: alteração contratual, AGE, RCA, estatuto, documento de apoio).",
    "resumo: até 600 caracteres, em português, sem inventar nada.",
    "mudancas: só o que o documento altera (administração, sócios com quotas, capital, objeto, sede, prazo); string vazia se nada.",
    "possivel_duplicata_de: número do ato cadastrado abaixo cujo conteúdo coincide com o documento, ou null; justifique em poucas palavras.",
    "observacoes: dúvidas ou partes ilegíveis.",
    "Atos já cadastrados desta sociedade:",
    lista,
  ].join("\n");
}

export type ValidacaoArquivo = { ok: true } | { ok: false; erro: string };

export function validarArquivoParaLeitura(nome: string, tamanho: number | null): ValidacaoArquivo {
  const n = nome.toLowerCase();
  if (n.endsWith(".docx") || n.endsWith(".doc")) return { ok: false, erro: "Nesta etapa só PDF é lido." };
  if (!n.endsWith(".pdf")) return { ok: false, erro: "Nesta etapa só PDF é lido." };
  if (tamanho !== null && tamanho > LIMITE_LEITURA_BYTES)
    return { ok: false, erro: "O arquivo tem mais de 20 MB e não pode ser lido." };
  return { ok: true };
}

const NAO_CONSTA = /^n[aã]o consta$/iu;

/** "não consta" ou valor inválido → "" ; AAAA-MM-DD válido → ele mesmo. */
export function dataOuVazio(valor: string | null | undefined): string {
  const v = (valor ?? "").trim();
  if (!v || NAO_CONSTA.test(v)) return "";
  return /^\d{4}-\d{2}-\d{2}$/u.test(v) && !Number.isNaN(Date.parse(v)) ? v : "";
}

function textoOuVazio(valor: string | null | undefined): string {
  const v = (valor ?? "").trim();
  return NAO_CONSTA.test(v) ? "" : v;
}

/** Campos do formulário de revisão pré-preenchidos a partir do resultado. */
export function camposRevisao(r: ResultadoLeitura) {
  return {
    titulo: textoOuVazio(r.titulo_sugerido),
    data_registro: dataOuVazio(r.data_registro),
    data_efeitos: dataOuVazio(r.data_efeitos),
    atos: r.atos.map(textoOuVazio).filter(Boolean).join("; "),
    resumo: textoOuVazio(r.resumo).slice(0, 600),
  };
}

/** Número do novo ato: o detectado no nome; se não houver, o maior da sociedade + 1 (vale para 'numero' e 'data'). */
export function proximoNumeroAto(numerosCadastrados: number[], numeroDetectado: number | null): number {
  if (numeroDetectado !== null) return numeroDetectado;
  return numerosCadastrados.length ? Math.max(...numerosCadastrados) + 1 : 0;
}

/** Ato vigente após cadastro: em 'numero', o maior número com data de registro; em 'data', não muda. */
export function novoAtoVigente(
  modo: OrdenacaoAtos,
  atual: number | null,
  atos: { numero: number; data_registro: string | null }[],
): number | null {
  if (modo === "data") return atual;
  const comData = atos.filter((a) => a.data_registro).map((a) => a.numero);
  return comData.length ? Math.max(...comData) : atual;
}

/** Ordena do mais recente ao mais antigo. Em 'data': registro, senão efeitos; sem data por último; número desempata. */
export function ordenarAtos<T extends { numero: number; data_registro: string | null; data_efeitos: string | null }>(
  atos: T[],
  modo: OrdenacaoAtos,
): T[] {
  const copia = [...atos];
  if (modo === "numero") return copia.sort((x, y) => y.numero - x.numero);
  return copia.sort((x, y) => {
    const dx = x.data_registro ?? x.data_efeitos;
    const dy = y.data_registro ?? y.data_efeitos;
    if (dx && dy && dx !== dy) return dy.localeCompare(dx);
    if (dx && !dy) return -1;
    if (!dx && dy) return 1;
    return y.numero - x.numero;
  });
}

/** Registros que sumiram da pasta e não estão ligados a ato passam a 'removido'. */
export function itensRemovidos(
  existentes: { item_id: string; status: string }[],
  presentes: Set<string>,
): string[] {
  return existentes
    .filter((e) => !presentes.has(e.item_id) && !["cadastrado", "complementar", "removido"].includes(e.status))
    .map((e) => e.item_id);
}

/** Valida e normaliza o JSON devolvido pelo modelo. */
export function interpretarResultado(texto: string): ResultadoLeitura {
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    throw new Error("O modelo não devolveu um JSON válido.");
  }
  if (!bruto || typeof bruto !== "object") throw new Error("O modelo não devolveu um JSON válido.");
  const o = bruto as Record<string, unknown>;
  const s = (v: unknown) => (typeof v === "string" ? v : "");
  const m = (o["mudancas"] && typeof o["mudancas"] === "object" ? o["mudancas"] : {}) as Record<string, unknown>;
  const conf = s(o["confianca"]);
  const dup = o["possivel_duplicata_de"];
  return {
    e_ato_societario: o["e_ato_societario"] === true,
    tipo_documento: s(o["tipo_documento"]),
    titulo_sugerido: s(o["titulo_sugerido"]),
    data_realizacao: s(o["data_realizacao"]),
    data_registro: s(o["data_registro"]),
    data_efeitos: s(o["data_efeitos"]),
    atos: Array.isArray(o["atos"]) ? o["atos"].filter((a): a is string => typeof a === "string") : [],
    resumo: s(o["resumo"]).slice(0, 600),
    mudancas: {
      administracao: s(m["administracao"]), socios: s(m["socios"]), capital: s(m["capital"]),
      objeto: s(m["objeto"]), sede: s(m["sede"]), prazo: s(m["prazo"]),
    },
    possivel_duplicata_de: typeof dup === "number" && Number.isInteger(dup) ? dup : null,
    justificativa_duplicata: s(o["justificativa_duplicata"]),
    confianca: conf === "alta" || conf === "média" || conf === "baixa" ? conf : "baixa",
    observacoes: s(o["observacoes"]),
  };
}

/** Fluxo da leitura com download e modelo injetados (o teste usa um modelo simulado). */
export async function executarLeitura(params: {
  nome: string;
  tamanho: number | null;
  baixar: () => Promise<Uint8Array>;
  chamarModelo: (pdfBase64: string, instrucoes: string) => Promise<string>;
  sigla: string;
  atos: AtoContexto[];
}): Promise<ResultadoLeitura> {
  const v = validarArquivoParaLeitura(params.nome, params.tamanho);
  if (!v.ok) throw new Error(v.erro);
  const bytes = await params.baixar();
  if (bytes.byteLength > LIMITE_LEITURA_BYTES) throw new Error("O arquivo tem mais de 20 MB e não pode ser lido.");
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const texto = await params.chamarModelo(btoa(bin), instrucoesLeitura(params.sigla, params.atos));
  return interpretarResultado(texto);
}
