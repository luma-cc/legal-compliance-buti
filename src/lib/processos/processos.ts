import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { diasEntre } from "@/lib/societario/datas-sp";

export type Processo = Tables<"processos">;
export type Prazo = Tables<"processos_prazos">;
export type Andamento = Tables<"processos_andamentos">;
export type Comentario = Tables<"processos_andamentos_comentarios">;
export interface EmpresaGrupo { id: string; sigla: string; externa: boolean }
export interface DadosProcessos {
  processos: Processo[];
  empresas: { processo_id: string; sociedade_id: string }[];
  prazos: Prazo[];
  andamentos: Andamento[];
  comentarios: Comentario[];
  sociedades: EmpresaGrupo[];
}

export const CHAVE_PROCESSOS = ["processos"] as const;
const ERRO_CARGA = "Não foi possível carregar os processos.";
async function carregar(): Promise<DadosProcessos> {
  const [p, e, z, a, c, s] = await Promise.all([
    supabase.from("processos").select("*").order("titulo").limit(5000),
    supabase.from("processos_empresas").select("processo_id, sociedade_id").limit(20000),
    supabase.from("processos_prazos").select("*").order("data").limit(20000),
    supabase.from("processos_andamentos").select("*").order("data", { ascending: false, nullsFirst: false }).limit(20000),
    supabase.from("processos_andamentos_comentarios").select("*").order("data").limit(20000),
    supabase.from("sociedades").select("id, sigla, externa").order("ordem"),
  ]);
  if (p.error ?? e.error ?? z.error ?? a.error ?? c.error ?? s.error) throw new Error(ERRO_CARGA);
  return { processos: p.data ?? [], empresas: e.data ?? [], prazos: z.data ?? [], andamentos: a.data ?? [], comentarios: c.data ?? [], sociedades: s.data ?? [] };
}
export const processosQuery = queryOptions({ queryKey: CHAVE_PROCESSOS, queryFn: carregar });

// ---------- Rótulos ----------
export const TIPOS: Record<string, string> = { judicial: "Judicial", administrativo: "Administrativo", inpi: "INPI", policial: "Policial", arbitragem: "Arbitragem", outro: "Outro" };
export const AREAS: Record<string, string> = { civel: "Cível", tributario: "Tributário", trabalhista: "Trabalhista", regulatorio: "Regulatório", propriedade_intelectual: "Propriedade intelectual", criminal: "Criminal", outro: "Outro" };
export const POLOS: Record<string, string> = { ativo: "Ativo", passivo: "Passivo", interessado: "Interessado" };
export const RISCOS: Record<string, string> = { provavel: "Provável", possivel: "Possível", remoto: "Remoto", na: "N/A" };
export const STATUS: Record<string, string> = { andamento: "Em andamento", aguardando: "Aguardando", suspenso: "Suspenso", sentenciado: "Sentenciado", recurso: "Recurso", transitado: "Transitado", encerrado: "Encerrado" };

// ---------- Número CNJ (Resolução CNJ 65/2008) ----------
/** Devolve os 20 dígitos quando o texto é um número CNJ; senão, null. */
export function digitosCnj(numero: string | null | undefined): string | null {
  const d = (numero ?? "").replace(/\D/g, "");
  return d.length === 20 && /^[\d.\-\s/]+$/.test((numero ?? "").trim()) ? d : null;
}
/** Valor a gravar: só os 20 dígitos se for CNJ; senão, como digitado. */
export const normalizarNumero = (numero: string): string | null => {
  const t = numero.trim();
  return t === "" ? null : digitosCnj(t) ?? t;
};
export function formatarCnj(numero: string | null | undefined): string {
  const d = digitosCnj(numero);
  if (!d) return numero ?? "";
  return `${d.slice(0, 7)}-${d.slice(7, 9)}.${d.slice(9, 13)}.${d[13]}.${d.slice(14, 16)}.${d.slice(16)}`;
}
/** Dígito verificador módulo 97 (ISO 7064): NNNNNNN AAAA J TR OOOO DD mod 97 = 1. */
export function dvCnjValido(numero: string | null | undefined): boolean | null {
  const d = digitosCnj(numero);
  if (!d) return null;
  const reordenado = d.slice(0, 7) + d.slice(9) + d.slice(7, 9);
  return BigInt(reordenado) % 97n === 1n;
}
export const UF_TR: Record<string, string> = {
  "01": "AC", "02": "AL", "03": "AP", "04": "AM", "05": "BA", "06": "CE", "07": "DFT", "08": "ES", "09": "GO", "10": "MA", "11": "MT", "12": "MS", "13": "MG", "14": "PA",
  "15": "PB", "16": "PR", "17": "PE", "18": "PI", "19": "RJ", "20": "RN", "21": "RS", "22": "RO", "23": "RR", "24": "SC", "25": "SE", "26": "SP", "27": "TO",
};
/** Sugere o tribunal pelo segmento J e pelo código TR. */
export function tribunalPorCnj(numero: string | null | undefined): string | null {
  const d = digitosCnj(numero);
  if (!d) return null;
  const j = d[13], tr = d.slice(14, 16), n = String(Number(tr));
  if (j === "8") return UF_TR[tr] ? `TJ${UF_TR[tr]}` : null;
  if (j === "4") return tr === "00" ? null : `TRF${n}`;
  if (j === "5") return tr === "00" ? null : `TRT${n}`;
  if (j === "3") return "STJ";
  if (j === "1") return "STF";
  return null;
}

// ---------- Prazos e alertas (calculados, nunca gravados) ----------
export function proximoPrazo(prazos: Prazo[]): Prazo | null {
  return prazos.filter((p) => !p.cumprido_em).sort((a, b) => a.data.localeCompare(b.data))[0] ?? null;
}
export type Gravidade = "grave" | "atencao" | "info";
export interface Alerta { gravidade: Gravidade; texto: string }
const DECISAO = /senten[çc]a|ac[óo]rd[ãa]o|denego|julgo|procedente/i;
const JA_DECIDIDO = ["sentenciado", "recurso", "transitado", "encerrado"];

/** Andamentos devem vir do mais recente para o mais antigo. */
export function alertasProcesso(p: Pick<Processo, "status" | "abertura">, prazos: Prazo[], andamentos: Andamento[], hoje: string): Alerta[] {
  const r: Alerta[] = [];
  const aberto = p.status !== "encerrado";
  const pendentes = prazos.filter((z) => !z.cumprido_em);
  const vencidos = pendentes.filter((z) => z.data < hoje);
  if (aberto && vencidos.length) r.push({ gravidade: "grave", texto: `${vencidos.length} prazo(s) vencido(s) sem cumprimento` });
  const proximos = pendentes.filter((z) => z.data >= hoje && diasEntre(hoje, z.data) <= 5);
  if (aberto && proximos.length) r.push({ gravidade: "atencao", texto: `${proximos.length} prazo(s) em até 5 dias` });
  const ultimo = ordenarAndamentos(andamentos)[0];
  if (ultimo && !JA_DECIDIDO.includes(p.status) && DECISAO.test(`${ultimo.texto ?? ""} ${ultimo.resumo ?? ""}`))
    r.push({ gravidade: "grave", texto: "Último andamento indica decisão (sentença/acórdão); atualize o status" });
  const novos = andamentos.filter((a) => a.novo).length;
  if (novos) r.push({ gravidade: "info", texto: `${novos} andamento(s) novo(s) não lido(s)` });
  const ref = ultimo?.data ?? (ultimo ? null : p.abertura);
  if (aberto && ref && diasEntre(ref, hoje) > 90) r.push({ gravidade: "atencao", texto: "Nenhum andamento há mais de 90 dias" });
  return r;
}
export function ordenarAndamentos(a: Andamento[]): Andamento[] {
  return [...a].sort((x, y) => (y.data ?? "").localeCompare(x.data ?? "") || y.criado_em.localeCompare(x.criado_em));
}

// ---------- Índices ----------
export interface Indices { empresasPor: Map<string, string[]>; prazosPor: Map<string, Prazo[]>; andamentosPor: Map<string, Andamento[]>; comentariosPor: Map<string, Comentario[]>; siglaPor: Map<string, string> }
export function indexar(d: DadosProcessos): Indices {
  const agrupar = <T,>(xs: T[], k: (x: T) => string) => xs.reduce((m, x) => m.set(k(x), [...(m.get(k(x)) ?? []), x]), new Map<string, T[]>());
  return {
    empresasPor: new Map([...agrupar(d.empresas, (e) => e.processo_id)].map(([k, v]) => [k, v.map((e) => e.sociedade_id)])),
    prazosPor: agrupar(d.prazos, (z) => z.processo_id),
    andamentosPor: new Map([...agrupar(d.andamentos, (a) => a.processo_id)].map(([k, v]) => [k, ordenarAndamentos(v)])),
    comentariosPor: agrupar(d.comentarios, (c) => c.andamento_id),
    siglaPor: new Map(d.sociedades.map((s) => [s.id, s.sigla])),
  };
}
export const alertasDe = (p: Processo, ix: Indices, hoje: string) => alertasProcesso(p, ix.prazosPor.get(p.id) ?? [], ix.andamentosPor.get(p.id) ?? [], hoje);
export const temGrave = (p: Processo, ix: Indices, hoje: string) => alertasDe(p, ix, hoje).some((a) => a.gravidade === "grave");

// ---------- Filtros, ordem, indicadores ----------
export interface FiltrosProcessos {
  busca?: string | undefined; empresa?: string | undefined; tipo?: string | undefined; area?: string | undefined;
  status?: string | undefined; risco?: string | undefined; polo?: string | undefined; abertos?: boolean | undefined;
}
export function filtrarProcessos(lista: Processo[], f: FiltrosProcessos, ix: Pick<Indices, "empresasPor">): Processo[] {
  const t = f.busca?.trim().toLowerCase();
  const td = t?.replace(/\D/g, "");
  return lista.filter((p) => {
    if (t && ![p.titulo, p.numero, formatarCnj(p.numero), p.objeto, p.contraria].some((v) => (v ?? "").toLowerCase().includes(t))
      && !(td && td.length >= 4 && (p.numero ?? "").replace(/\D/g, "").includes(td))) return false;
    if (f.empresa && !(ix.empresasPor.get(p.id) ?? []).includes(f.empresa)) return false;
    if (f.tipo && p.tipo !== f.tipo) return false;
    if (f.area && p.area !== f.area) return false;
    if (f.status && p.status !== f.status) return false;
    if (f.risco && p.risco !== f.risco) return false;
    if (f.polo && p.polo !== f.polo) return false;
    if (f.abertos && p.status === "encerrado") return false;
    return true;
  });
}
/** Abertos primeiro, pelo próximo prazo (sem prazo por último); encerrados no fim. */
export function ordenarProcessos(lista: Processo[], ix: Pick<Indices, "prazosPor">): Processo[] {
  const chave = (p: Processo) => proximoPrazo(ix.prazosPor.get(p.id) ?? [])?.data ?? "9999-99-99";
  return [...lista].sort((a, b) => Number(a.status === "encerrado") - Number(b.status === "encerrado") || chave(a).localeCompare(chave(b)) || a.titulo.localeCompare(b.titulo, "pt-BR"));
}
/** Provável sum for accounting provision: closed processos never count. */
export function somaRiscoProvavel(lista: (Pick<Processo, "risco" | "valor_risco"> & { status?: string | null })[]): number {
  return Math.round(lista.filter((p) => p.risco === "provavel" && p.status !== "encerrado").reduce((s, p) => s + Number(p.valor_risco ?? 0), 0) * 100) / 100;
}
export function indicadores(lista: Processo[], ix: Indices, hoje: string) {
  const abertos = lista.filter((p) => p.status !== "encerrado");
  return {
    emAndamento: abertos.length,
    comGrave: abertos.filter((p) => temGrave(p, ix, hoje)).length,
    prazoVencido: abertos.filter((p) => (ix.prazosPor.get(p.id) ?? []).some((z) => !z.cumprido_em && z.data < hoje)).length,
    andamentosNovos: lista.reduce((s, p) => s + (ix.andamentosPor.get(p.id) ?? []).filter((a) => a.novo).length, 0),
    riscoProvavel: somaRiscoProvavel(lista),
  };
}
export const formatarReais = (v: number | string | null | undefined) =>
  v == null || v === "" ? "—" : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(v));

// ---------- CSV (sem texto dos andamentos) ----------
export const CAMPOS_CSV = ["codigo_legado", "titulo", "tipo", "area", "numero", "tribunal", "orgao", "classe", "polo", "parte_processo", "contraria", "objeto",
  "valor_causa", "valor_risco", "risco", "status", "abertura", "escritorio", "responsavel", "pasta", "origem", "revisar_motivo", "criado_em", "atualizado_em"] as const;
export function gerarCsv(lista: Processo[], ix: Indices): string {
  const esc = (v: unknown) => { const s = v == null ? "" : String(v); return /[";\n,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const cab = [...CAMPOS_CSV, "empresas", "proximo_prazo", "ultimo_andamento_data"];
  const linhas = lista.map((p) => [
    ...CAMPOS_CSV.map((k) => (k === "numero" ? formatarCnj(p.numero) : p[k])),
    (ix.empresasPor.get(p.id) ?? []).map((id) => ix.siglaPor.get(id) ?? "").join(" / "),
    proximoPrazo(ix.prazosPor.get(p.id) ?? [])?.data ?? "",
    ix.andamentosPor.get(p.id)?.[0]?.data ?? "",
  ].map(esc).join(";"));
  return [cab.join(";"), ...linhas].join("\n");
}
