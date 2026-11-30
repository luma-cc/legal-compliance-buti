import { z } from "zod";
import { extrairPastaSharePoint, normalizarNomeArquivo } from "@/lib/societario/sharepoint-societario";
import type { ArquivoContrato, Contrato } from "./contratos";

export const IA_DESATIVADA = "Leitura por IA desativada até a migração para a conta corporativa";
export const MODELO_CONTRATOS = "openai/gpt-6-astra" as const;
export const MAX_LOTE = 10;
export const MAX_PAGINAS = 20;
export const MAX_BYTES = 20 * 1024 * 1024;
export const categoriaSchema = z.enum(["fornecedor", "parceria", "mfo", "distribuicao", "gente"]);
export const tipoArquivoSchema = z.enum(["contrato", "aditivo", "reajuste", "distrato", "anexo", "minuta", "renovacao", "outro"]);
const texto = z.string().max(10000).nullable();
const resumo = z.string().max(10000).refine((s) => {
  const frases = s.match(/[^.!?]+[.!?]+(?:\s|$)/g) ?? [];
  return frases.length >= 3 && frases.length <= 5;
}, "Resumo deve ter 3 a 5 frases").nullable();
const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable();
export const camposSchema = z.object({
  razao_social: texto, cnpj_contraparte: texto,
  objeto: z.string().refine((s) => s.trim().split(/\s+/).length <= 15).nullable(), resumo,
  inicio: data, vencimento_tipo: z.enum(["determinado", "indeterminado"]).nullable(), vencimento: data,
  renovacao: z.enum(["automatica", "nao", "prazo", "nao_aplica"]).nullable(),
  renovacao_meses: z.number().int().positive().nullable(), aviso: texto, aviso_dias: z.number().int().nonnegative().nullable(),
  reajuste: texto, multa: texto, exclusividade: texto,
});
export const resultadoSchema = z.object({
  campos: camposSchema,
  arquivo_principal: z.string().uuid().nullable(),
  arquivos: z.array(z.object({ id: z.string().uuid(), tipo: tipoArquivoSchema })),
  empresas: z.array(z.enum(["BGI", "BTA", "BTAI", "BPSA", "PARTNERS"])),
  aditivos: z.array(z.object({ arquivo_id: z.string().uuid(), data: data, quatro_palavras: z.string().refine((s) => s.trim().split(/\s+/).length <= 4).nullable(), titulo: texto })),
  nao_encontrados: z.array(z.string().max(200)),
});
export type ResultadoIAContrato = z.infer<typeof resultadoSchema>;
export const CAMPOS_REVISAO = [
  "razao_social", "cnpj_contraparte", "objeto", "resumo", "inicio", "vencimento_tipo", "vencimento", "renovacao", "renovacao_meses", "aviso", "aviso_dias", "reajuste", "multa", "exclusividade", "empresas", "aditivos", "arquivos",
] as const;
export type CampoRevisao = (typeof CAMPOS_REVISAO)[number];
export const campoRevisaoSchema = z.enum(CAMPOS_REVISAO);
export const ROTULOS_REVISAO: Record<CampoRevisao, string> = {
  razao_social: "Razão social", cnpj_contraparte: "CNPJ da contraparte", objeto: "Objeto", resumo: "Resumo", inicio: "Início", vencimento_tipo: "Tipo de vencimento", vencimento: "Vencimento", renovacao: "Renovação", renovacao_meses: "Renovação (meses)", aviso: "Aviso", aviso_dias: "Aviso (dias)", reajuste: "Reajuste", multa: "Multa", exclusividade: "Exclusividade", empresas: "Empresas do grupo", aditivos: "Aditivos lidos no documento", arquivos: "Arquivo principal e tipos dos arquivos",
};

export function exigirIA(valor: string | null | undefined): void {
  if (valor !== "true") throw new Error(IA_DESATIVADA);
}
export async function executarComChave<T>(valor: string | null | undefined, executar: () => Promise<T>): Promise<T> {
  exigirIA(valor); return executar();
}
export type TipoArquivo = z.infer<typeof tipoArquivoSchema>;
/** Classifica pelo nome do arquivo, sem diferenciar maiúsculas e acentos; ordem de precedência fixa. */
export function deduzirTipoArquivo(nome: string): TipoArquivo {
  const n = ` ${normalizarNomeArquivo(nome).replace(/\.[a-z0-9]{2,5}$/, "").replace(/[_\-.()\[\]]+/g, " ")} `;
  if (/distrato|rescis/.test(n)) return "distrato";
  if (/aditivo|termo adit| ta /.test(n)) return "aditivo";
  if (/reajuste|repactua/.test(n)) return "reajuste";
  if (/renovacao/.test(n)) return "renovacao";
  if (/minuta|draft/.test(n)) return "minuta";
  if (/contrato|acordo|termo de adesao| mou |memorando|apolice|gestao/.test(n)) return "contrato";
  if (/anexo|adendo/.test(n)) return "anexo";
  return "outro";
}
export const TIPOS_CANDIDATOS_IA: readonly TipoArquivo[] = ["contrato", "aditivo", "reajuste", "distrato", "renovacao"];
/** Subpasta cujo nome indica documentos contratuais. */
export function subpastaContratual(nome: string): boolean {
  return /contrato|aditivo|assinad|minuta|distrato|reajuste|renovacao|mou|acordo/.test(normalizarNomeArquivo(nome));
}
/** Raiz da pasta da contraparte ou alguma subpasta contratual no caminho; o resto vira "outro". */
export function classificarArquivo(nome: string, subpastas: readonly string[] = []): TipoArquivo {
  if (subpastas.length > 0 && !subpastas.some(subpastaContratual)) return "outro";
  return deduzirTipoArquivo(nome);
}
export interface MudancaTipo { id: string; categoria: string; de: string | null; para: TipoArquivo }
export function previaReclassificacao(arquivos: { id: string; contrato_id: string; nome: string | null; tipo: string | null; uri: string | null }[], categoriaPor: Map<string, string>, subpastasPorUri: Map<string, string[]>) {
  const mudancas: MudancaTipo[] = [];
  for (const a of arquivos) {
    const para = classificarArquivo(a.nome ?? "", (a.uri && subpastasPorUri.get(a.uri)) || []);
    if (para !== a.tipo) mudancas.push({ id: a.id, categoria: categoriaPor.get(a.contrato_id) ?? "—", de: a.tipo, para });
  }
  const porCategoria: Record<string, { mudam: number; viramOutro: number }> = {};
  for (const m of mudancas) { const c = (porCategoria[m.categoria] ??= { mudam: 0, viramOutro: 0 }); c.mudam++; if (m.para === "outro") c.viramOutro++; }
  return { mudancas, total: mudancas.length, viramOutro: mudancas.filter((m) => m.para === "outro").length, porCategoria };
}
export function ignorarPasta(nome: string): boolean {
  return /^(em analise|x\s*-\s*ex|contrato padr|z\.)/.test(normalizarNomeArquivo(nome));
}
export function nomeContraparte(nome: string, categoria: string): string {
  return categoria === "gente" ? nome.replace(/^A\s*-\s*/i, "").replace(/\s*[-–_ ]\s*\d{2}[.\/-]\d{2}[.\/-]\d{4}\s*$/, "").trim() : nome.trim();
}
export const PASTAS_MONITORADAS = [
  { caminho: "ADMINISTRATIVO/Contratos", categoria: "fornecedor", tipo: "Fornecedor", empresa: "BGI", subcategoria: null },
  { caminho: "ADMINISTRATIVO/Contratos/sistemas", categoria: "fornecedor", tipo: "Fornecedor", empresa: "BGI", subcategoria: "software" },
  { caminho: "JURIDICO/Contratos/Parcerias", categoria: "parceria", tipo: "Parceiro", empresa: null, subcategoria: null },
  { caminho: "MFO/Contratos/Gestão de patrimônio - Onshore", categoria: "mfo", tipo: "Cliente", empresa: "BGI", subcategoria: "Onshore" },
  { caminho: "MFO/Contratos/Gestão de patrimônio - Offshore", categoria: "mfo", tipo: "Cliente", empresa: "BGI", subcategoria: "Offshore" },
  { caminho: "COMERCIAL/Distribuição/Contratos/Distribuidores", categoria: "distribuicao", tipo: "Distribuidor", empresa: null, subcategoria: "Distribuidores" },
  { caminho: "COMERCIAL/Distribuição/Contratos/Alocadores", categoria: "distribuicao", tipo: "Distribuidor", empresa: null, subcategoria: "Alocadores" },
  { caminho: "ADMINISTRATIVO/Gente/Contratos", categoria: "gente", tipo: "Colaborador", empresa: "BGI", subcategoria: null },
] as const;
export interface ArquivoRede { itemId: string; nome: string; subpastas?: string[]; uri: string; web: string | null; modificadoEm: string | null }
export interface ArquivoExistente { id: string; nome: string | null; uri: string | null; web: string | null; status_rede?: string; modificado_rede_em?: string | null }
export function compararArquivosRede(atuais: ArquivoRede[], existentes: ArquivoExistente[]) {
  const usados = new Set<string>();
  const presentes = atuais.map((arquivo) => {
    const identidade = extrairPastaSharePoint(arquivo.uri);
    const existente = existentes.find((e) => {
      if (usados.has(e.id)) return false;
      if (!e.uri) return normalizarNomeArquivo(e.nome) === normalizarNomeArquivo(arquivo.nome);
      try { const p = extrairPastaSharePoint(e.uri); return p.driveId === identidade.driveId && p.itemId === identidade.itemId; } catch { return false; }
    });
    if (existente) usados.add(existente.id);
    const mesmoInstante = (a: string | null | undefined, b: string | null) => a && b ? Date.parse(a) === Date.parse(b) : !a && !b;
    const alterado = !!existente && (existente.nome !== arquivo.nome || existente.uri !== arquivo.uri || existente.web !== arquivo.web || existente.status_rede === "removido" || !mesmoInstante(existente.modificado_rede_em, arquivo.modificadoEm));
    return { arquivo, existente, alterado };
  });
  const sumidos = existentes.filter((e) => e.uri && !usados.has(e.id) && e.status_rede !== "removido");
  return { presentes, sumidos, contadores: { encontrados: atuais.length, novos: presentes.filter((p) => !p.existente).length, sumidos: sumidos.length, semAlteracao: presentes.filter((p) => p.existente && !p.alterado).length, atualizados: presentes.filter((p) => p.alterado).length } };
}
export function documentosElegiveis(arquivos: ArquivoContrato[]) {
  return arquivos.filter((a) => a.status_rede !== "removido" && a.uri && /\.pdf$/i.test(a.nome ?? "") && TIPOS_CANDIDATOS_IA.includes((a.tipo ?? deduzirTipoArquivo(a.nome ?? "")) as TipoArquivo));
}
export function previaLote(contratos: Contrato[], arquivos: ArquivoContrato[], incluirPessoais = false) {
  const candidatos = contratos.filter((c) => (incluirPessoais || !c.dado_pessoal) && documentosElegiveis(arquivos.filter((a) => a.contrato_id === c.id)).length > 0)
    .sort((a, b) => Number(!!a.analisado_ia_em) - Number(!!b.analisado_ia_em) || (a.analisado_ia_em ?? "").localeCompare(b.analisado_ia_em ?? "") || a.codigo.localeCompare(b.codigo))
    .slice(0, MAX_LOTE);
  return { contratos: candidatos, documentos: candidatos.reduce((n, c) => n + documentosElegiveis(arquivos.filter((a) => a.contrato_id === c.id)).length, 0) };
}
export function selecionarCampos(resultado: ResultadoIAContrato, campos: CampoRevisao[]) {
  const selecionados = new Set(campos);
  return Object.fromEntries(Object.entries(resultado.campos).filter(([k]) => selecionados.has(k as CampoRevisao)));
}
export const ESQUEMA_IA_CONTRATOS = {
  type: "object", additionalProperties: false,
  required: ["campos", "arquivo_principal", "arquivos", "empresas", "aditivos", "nao_encontrados"],
  properties: {
    campos: { type: "object", additionalProperties: false, required: Object.keys(camposSchema.shape), properties: Object.fromEntries(Object.keys(camposSchema.shape).map((k) => [k,
      k === "renovacao_meses" || k === "aviso_dias" ? { type: ["integer", "null"] } : k === "vencimento_tipo" ? { type: ["string", "null"], enum: ["determinado", "indeterminado", null] } : k === "renovacao" ? { type: ["string", "null"], enum: ["automatica", "nao", "prazo", "nao_aplica", null] } : { type: ["string", "null"] },
    ])) },
    arquivo_principal: { type: ["string", "null"] },
    arquivos: { type: "array", items: { type: "object", additionalProperties: false, required: ["id", "tipo"], properties: { id: { type: "string" }, tipo: { type: "string", enum: tipoArquivoSchema.options } } } },
    empresas: { type: "array", items: { type: "string", enum: ["BGI", "BTA", "BTAI", "BPSA", "PARTNERS"] } },
    aditivos: { type: "array", items: { type: "object", additionalProperties: false, required: ["arquivo_id", "data", "quatro_palavras", "titulo"], properties: { arquivo_id: { type: "string" }, data: { type: ["string", "null"] }, quatro_palavras: { type: ["string", "null"] }, titulo: { type: ["string", "null"] } } } },
    nao_encontrados: { type: "array", items: { type: "string" } },
  },
};