import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { ordenarAtos, type OrdenacaoAtos } from "./leitura-ia";

export type Sociedade = Tables<"sociedades">;
export type Ato = Tables<"atos_societarios">;
export type Socio = Tables<"socios">;
export type Alerta = Tables<"alertas_societarios">;

export interface DadosContratosSociais {
  sociedades: Sociedade[];
  atos: Ato[];
  socios: Socio[];
  alertas: Alerta[];
  assinadas?: { ato_id: string | null; web_url: string | null }[];
}

export const CHAVE_CONTRATOS_SOCIAIS = ["contratos-sociais"] as const;

async function carregar(): Promise<DadosContratosSociais> {
  const [s, a, so, al, assinadas] = await Promise.all([
    supabase.from("sociedades").select("*").order("ordem").order("sigla"),
    supabase.from("atos_societarios").select("*").order("numero", { ascending: false }),
    supabase.from("socios").select("*").order("created_at"),
    supabase.from("alertas_societarios").select("*").order("created_at"),
    supabase.from("sharepoint_arquivos").select("ato_id, web_url").eq("status", "complementar").eq("papel", "assinada").order("id").limit(1000),
  ]);
  const erro = s.error ?? a.error ?? so.error ?? al.error ?? assinadas.error;
  if (erro) throw new Error("Não foi possível carregar os contratos sociais.");
  return { sociedades: s.data ?? [], atos: a.data ?? [], socios: so.data ?? [], alertas: al.data ?? [], assinadas: assinadas.data ?? [] };
}

export const contratosSociaisQuery = queryOptions({ queryKey: CHAVE_CONTRATOS_SOCIAIS, queryFn: carregar });

/** Atos da sociedade, do mais recente para o mais antigo (por número ou por data, conforme a sociedade). */
export function atosDaSociedade(atos: Ato[], sociedadeId: string, modo: OrdenacaoAtos = "numero"): Ato[] {
  return ordenarAtos(atos.filter((a) => a.sociedade_id === sociedadeId), modo);
}

/** Ato vigente: o número marcado na sociedade; sem marcação, o ato mais recente. */
export function atoVigente(sociedade: Sociedade, atos: Ato[]): Ato | undefined {
  const lista = atosDaSociedade(atos, sociedade.id, sociedade.ordenacao_atos === "data" ? "data" : "numero");
  if (sociedade.ato_vigente != null) return lista.find((a) => a.numero === sociedade.ato_vigente);
  return lista[0];
}

export function alertasAbertos(alertas: Alerta[], sociedadeId: string): Alerta[] {
  return alertas.filter((a) => a.sociedade_id === sociedadeId && !a.resolvido);
}

export function rotuloAlteracao(numero: number): string {
  return numero === 0 ? "Contrato social original" : `${numero}ª alteração`;
}

export function rotuloPontos(n: number): string {
  return `${n} ${n === 1 ? "ponto" : "pontos"} de atenção`;
}

export function formatarData(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [a, m, d] = iso.split("-");
  return a && m && d ? `${d}/${m}/${a}` : iso;
}

/** Converte texto vazio em null para campos opcionais. */
export function vazioParaNull(v: string): string | null {
  const t = v.trim();
  return t === "" ? null : t;
}

/** Valida a numeração dentro da sociedade, excluindo o próprio ato em edição. */
export function validarNumeroAto(valor: string, atos: Ato[], sociedadeId: string, atoId?: string): number {
  const numero = Number(valor);
  if (!valor.trim() || !Number.isInteger(numero) || numero < 0 || numero > 2147483647)
    throw new Error("O número deve ser um inteiro igual ou maior que zero.");
  if (atos.some((a) => a.sociedade_id === sociedadeId && a.id !== atoId && a.numero === numero))
    throw new Error("Já existe um ato com esse número nesta sociedade.");
  return numero;
}
