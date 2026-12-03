import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesUpdate } from "@/integrations/supabase/types";
import { hojeSP } from "@/lib/societario/datas-sp";

export type Familia = Tables<"wealth_familias">;
export type Membro = Tables<"wealth_membros">;
export type Bem = Tables<"wealth_bens">;
export type Divida = Tables<"wealth_dividas">;
export type Estrutura = Tables<"wealth_estruturas">;
export type Etapa = Tables<"wealth_plano">;
export type Evento = Tables<"wealth_eventos">;
export interface DadosWealth { familias: Familia[]; membros: Membro[]; bens: Bem[]; dividas: Divida[]; estruturas: Estrutura[]; plano: Etapa[]; eventos: Evento[] }

/** Personal/patrimonial client data (LGPD): generic messages only, never echo DB text, names or values. */
export const ERRO_WEALTH = "Não foi possível salvar. Confira os campos e tente novamente.";
export const checar = (r: { error: unknown }) => { if (r.error) throw new Error(ERRO_WEALTH); };

export const CHAVE_WEALTH = ["wealth"] as const;
async function carregar(): Promise<DadosWealth> {
  const r = await Promise.all([
    supabase.from("wealth_familias").select("*").order("codigo").range(0, 1999),
    supabase.from("wealth_membros").select("*").order("ordem").range(0, 9999),
    supabase.from("wealth_bens").select("*").order("ordem").range(0, 9999),
    supabase.from("wealth_dividas").select("*").range(0, 9999),
    supabase.from("wealth_estruturas").select("*").range(0, 9999),
    supabase.from("wealth_plano").select("*").order("ordem").range(0, 9999),
    supabase.from("wealth_eventos").select("*").order("data", { ascending: false, nullsFirst: false }).range(0, 9999),
  ]);
  if (r.some((x) => x.error)) throw new Error("Não foi possível carregar as famílias.");
  const [f, m, b, d, e, p, ev] = r;
  return { familias: f.data as Familia[], membros: m.data as Membro[], bens: b.data as Bem[], dividas: d.data as Divida[], estruturas: e.data as Estrutura[], plano: p.data as Etapa[], eventos: ev.data as Evento[] };
}
export const wealthQuery = queryOptions({ queryKey: CHAVE_WEALTH, queryFn: carregar });

export const REGIMES: Record<string, string> = { parcial: "Comunhão parcial", universal: "Comunhão universal", convencional: "Separação convencional", obrigatoria: "Separação obrigatória", participacao: "Participação final nos aquestos", solteiro: "Solteiro(a) / sem regime" };
export const PARENTESCOS: Record<string, string> = { conjuge: "Cônjuge", companheiro: "Companheiro(a)", filho: "Filho(a)", filho_outra: "Filho(a) de outra união", pai: "Pai", mae: "Mãe", avo_paterno: "Avô/avó paterno(a)", avo_materno: "Avô/avó materno(a)", irmao: "Irmão(ã)", neto: "Neto(a)", outro: "Outro" };
export const CLASSES: Record<string, string> = { imovel: "Imóvel", participacao: "Participação societária", fin_on: "Financeiro (Brasil)", fin_off: "Financeiro (exterior)", vgbl: "VGBL", pgbl: "PGBL", seguro: "Seguro de vida", veiculo: "Veículo", outro: "Outro" };
export const TITULARIDADES: Record<string, string> = { titular: "Titular", conjuge: "Cônjuge", holding: "Holding", offshore: "Offshore" };
export const COMUNICACOES: Record<string, string> = { comum: "Comum", particular: "Particular" };
export const TIPOS_ESTRUTURA: Record<string, string> = { holding: "Holding", offshore: "Offshore", trust: "Trust", outra: "Outra" };
export const STATUS_ETAPA: Record<string, string> = { aberta: "Aberta", andamento: "Em andamento", feito: "Feito", descartada: "Descartada" };
export const PREMISSAS_PADRAO = { honorarios: 6, custas: 1.5 };
export const ALIQUOTAS_PADRAO: Record<string, number> = { MG: 5, SP: 4 };

/** Next FAM-NN code (two digits minimum) after the highest existing one. */
export function proximoCodigo(codigos: Iterable<string | null>): string {
  let max = 0;
  for (const c of codigos) { const m = /^FAM-(\d+)$/.exec(c ?? ""); if (m) max = Math.max(max, Number(m[1])); }
  return `FAM-${String(max + 1).padStart(2, "0")}`;
}

/** Age in full years on `hoje` (São Paulo date). */
export function idade(nascimento: string | null, hoje: string = hojeSP()): number | null {
  if (!nascimento) return null;
  const [a, m, d] = nascimento.split("-").map(Number) as [number, number, number];
  const [ha, hm, hd] = hoje.split("-").map(Number) as [number, number, number];
  return ha - a - (hm < m || (hm === m && hd < d) ? 1 : 0);
}
export const menor = (nascimento: string | null, hoje?: string) => { const i = idade(nascimento, hoje); return i !== null && i < 18; };

export const PREVIDENCIA = ["vgbl", "pgbl", "seguro"];
export interface CamposClasse { uf: boolean; pendencia: boolean; acordo: boolean; beneficiarios: boolean; comunicacao: boolean }
export function camposDaClasse(classe: string): CamposClasse {
  return { uf: classe === "imovel", pendencia: classe === "imovel", acordo: classe === "participacao", beneficiarios: PREVIDENCIA.includes(classe), comunicacao: !PREVIDENCIA.includes(classe) };
}
/** On class change, clear fields that no longer apply (mirrors the DB checks). */
export function ajustarClasse(classe: string): TablesUpdate<"wealth_bens"> {
  const c = camposDaClasse(classe);
  return {
    classe,
    ...(c.uf ? {} : { uf: null, pendencia: null }),
    ...(c.acordo ? {} : { acordo_socios: null }),
    ...(c.beneficiarios ? {} : { beneficiarios: null }),
    ...(c.comunicacao ? {} : { comunicacao: null }),
  };
}

/** Field validation; returns a user message or null. Messages never include the value. */
export function validarNascimento(iso: string | null, hoje: string = hojeSP()): string | null {
  return iso && iso >= hoje ? "A data de nascimento deve estar no passado." : null;
}
export function validarUF(uf: string | null): string | null {
  return uf && !/^[A-Z]{2}$/.test(uf) ? "UF deve ter 2 letras." : null;
}
export function validarValor(v: number | null): string | null {
  return v !== null && (!Number.isFinite(v) || v < 0) ? "O valor não pode ser negativo." : null;
}
export function validarConjuge(membros: Pick<Membro, "id" | "parentesco">[], id: string | null, parentesco: string): string | null {
  if (parentesco !== "conjuge" && parentesco !== "companheiro") return null;
  return membros.some((m) => m.id !== id && (m.parentesco === "conjuge" || m.parentesco === "companheiro")) ? "A família já tem cônjuge ou companheiro(a)." : null;
}
/** Accepts "1.234,56" or "1234.56"; empty → null; NaN for invalid. */
export function lerValor(s: string): number | null {
  const t = s.trim().replace(/[R$\s]/g, "");
  if (!t) return null;
  return Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
}
export const formatarReais = (v: number | null) => (v === null ? "" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
export const numero = (j: unknown, k: string, padrao: number) => {
  const v = j && typeof j === "object" ? (j as Record<string, unknown>)[k] : undefined;
  return typeof v === "number" ? v : padrao;
};

export interface ResumoFamilia { membros: number; bens: number; feitas: number; total: number }
export function resumoFamilia(d: DadosWealth, id: string): ResumoFamilia {
  const plano = d.plano.filter((p) => p.familia_id === id && p.status !== "descartada");
  return { membros: d.membros.filter((m) => m.familia_id === id).length, bens: d.bens.filter((b) => b.familia_id === id).length, feitas: plano.filter((p) => p.status === "feito").length, total: plano.length };
}
const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
export function filtrarFamilias(fs: Familia[], busca: string, exemplos: boolean): Familia[] {
  const q = norm(busca.trim());
  return fs.filter((f) => (exemplos || !f.exemplo) && (!q || norm(f.nome).includes(q)));
}
