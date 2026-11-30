import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { diasEntre } from "./datas-sp";

export type Procuracao = Tables<"procuracoes">;
export type ObservacaoProcuracao = Tables<"procuracoes_observacoes">;
export interface DadosProcuracoes { procuracoes: Procuracao[]; observacoes: ObservacaoProcuracao[] }

export const CHAVE_PROCURACOES = ["procuracoes"] as const;
export const DIRECOES = [
  { id: "outorgada", titulo: "Outorgadas pela Butiá" },
  { id: "recebida_cliente", titulo: "Recebidas de clientes" },
  { id: "associado", titulo: "Associados" },
] as const;
export type Direcao = (typeof DIRECOES)[number]["id"];

async function carregar(): Promise<DadosProcuracoes> {
  const [p, o] = await Promise.all([
    supabase.from("procuracoes").select("*").order("validade", { nullsFirst: false }).limit(1000),
    supabase.from("procuracoes_observacoes").select("*").order("data").limit(5000),
  ]);
  if (p.error ?? o.error) throw new Error("Não foi possível carregar as procurações.");
  return { procuracoes: p.data ?? [], observacoes: o.data ?? [] };
}
export const procuracoesQuery = queryOptions({ queryKey: CHAVE_PROCURACOES, queryFn: carregar });

export type Situacao = "Vencida" | "A vencer" | "Minuta" | "Sem prazo" | "A confirmar" | "Vigente" | "Encerrada";
export const SITUACOES: Situacao[] = ["Vigente", "A vencer", "Vencida", "Minuta", "Sem prazo", "A confirmar", "Encerrada"];
export const DIAS_A_VENCER = 60;

const norm = (s: string | null) => (s ?? "").trim().toLowerCase();

/** Situação calculada na tela; o status gravado não é alterado. */
export function situacaoProcuracao(p: Pick<Procuracao, "status" | "validade" | "validade_texto">, hoje: string): Situacao {
  const st = norm(p.status);
  if (st.startsWith("encerr")) return "Encerrada";
  if (st === "minuta") return "Minuta";
  if (p.validade) {
    const d = diasEntre(hoje, p.validade);
    if (d < 0) return "Vencida";
    if (d <= DIAS_A_VENCER) return "A vencer";
    return "Vigente";
  }
  if (p.validade_texto?.trim()) return norm(p.validade_texto).includes("confirmar") ? "A confirmar" : "Sem prazo";
  return "Vigente";
}

/** Situações compatíveis com cada status gravado; fora disso há divergência. */
export function divergeDoStatus(p: Pick<Procuracao, "status">, s: Situacao): boolean {
  const st = norm(p.status);
  if (!st) return false;
  if (st === "vigente") return !["Vigente", "A vencer", "Sem prazo", "A confirmar"].includes(s);
  if (st === "minuta") return s !== "Minuta";
  if (st.startsWith("encerr")) return s !== "Encerrada";
  if (st.startsWith("vencid")) return s !== "Vencida";
  return false;
}

export interface FiltrosProcuracoes { situacao?: string | undefined; texto?: string | undefined; sigla?: string | undefined }

export function filtrarProcuracoes(lista: Procuracao[], f: FiltrosProcuracoes, hoje: string): Procuracao[] {
  const t = f.texto?.trim().toLowerCase();
  return lista.filter((p) => {
    if (f.situacao && situacaoProcuracao(p, hoje) !== f.situacao) return false;
    if (f.sigla && p.sigla_outorgante !== f.sigla) return false;
    if (t && !`${p.outorgante ?? ""} ${p.outorgado ?? ""}`.toLowerCase().includes(t)) return false;
    return true;
  });
}

export function contadoresProcuracoes(lista: Procuracao[], hoje: string) {
  const s = lista.map((p) => situacaoProcuracao(p, hoje));
  const n = (x: Situacao) => s.filter((y) => y === x).length;
  return { vigentes: n("Vigente"), aVencer: n("A vencer"), vencidas: n("Vencida"), minutas: n("Minuta") };
}

/** Resumo para o alerta da Agenda, com a primeira aba onde há pendência. */
export function alertaProcuracoes(lista: Procuracao[], hoje: string) {
  const pend = lista.filter((p) => ["Vencida", "A vencer"].includes(situacaoProcuracao(p, hoje)));
  const vencidas = pend.filter((p) => situacaoProcuracao(p, hoje) === "Vencida").length;
  const aba = (pend.find((p) => situacaoProcuracao(p, hoje) === "Vencida") ?? pend[0])?.direcao ?? undefined;
  return { vencidas, aVencer: pend.length - vencidas, aba };
}
