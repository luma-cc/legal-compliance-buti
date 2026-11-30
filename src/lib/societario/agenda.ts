import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";
import { diasEntre, hojeSP, somarAnos } from "./datas-sp";

export type Compromisso = Tables<"agenda_societaria">;
export type ObservacaoAgenda = Tables<"agenda_observacoes">;
export type SociedadeResumo = Pick<Tables<"sociedades">, "id" | "sigla" | "nome" | "externa">;

export interface DadosAgenda { compromissos: Compromisso[]; observacoes: ObservacaoAgenda[]; sociedades: SociedadeResumo[] }

export const CHAVE_AGENDA = ["agenda-societaria"] as const;
export const RECORRENCIAS = ["nenhuma", "anual", "semestral", "trimestral", "mensal"] as const;
export const STATUS_AGENDA = ["aberto", "em_andamento", "concluido"] as const;

async function carregar(): Promise<DadosAgenda> {
  const [c, o, s] = await Promise.all([
    supabase.from("agenda_societaria").select("*").order("data", { nullsFirst: false }).limit(1000),
    supabase.from("agenda_observacoes").select("*").order("data").limit(5000),
    supabase.from("sociedades").select("id, sigla, nome, externa").order("ordem").order("sigla"),
  ]);
  if (c.error ?? o.error ?? s.error) throw new Error("Não foi possível carregar a agenda societária.");
  return { compromissos: c.data ?? [], observacoes: o.data ?? [], sociedades: s.data ?? [] };
}
export const agendaQuery = queryOptions({ queryKey: CHAVE_AGENDA, queryFn: carregar });

export type Grupo = "vencidos" | "30" | "90" | "depois" | "concluidos";
export const GRUPOS: { id: Grupo; titulo: string }[] = [
  { id: "vencidos", titulo: "Vencidos" }, { id: "30", titulo: "Próximos 30 dias" }, { id: "90", titulo: "Próximos 90 dias" },
  { id: "depois", titulo: "Depois" }, { id: "concluidos", titulo: "Concluídos" },
];

export const concluido = (c: Pick<Compromisso, "status">) => (c.status ?? "").toLowerCase().startsWith("conclu");

/** Grupo por prazo: hoje conta como "Próximos 30 dias"; sem data vai para "Depois". */
export function grupoDoCompromisso(c: Pick<Compromisso, "status" | "data">, hoje: string): Grupo {
  if (concluido(c)) return "concluidos";
  if (!c.data) return "depois";
  const d = diasEntre(hoje, c.data);
  if (d < 0) return "vencidos";
  if (d <= 30) return "30";
  if (d <= 90) return "90";
  return "depois";
}

export const diasDeAtraso = (data: string, hoje: string) => Math.max(0, diasEntre(data, hoje));

/** Sociedades visíveis: só as do grupo (externa = false). */
export const sociedadesInternas = (s: SociedadeResumo[]) => s.filter((x) => !x.externa);

export interface FiltrosAgenda { sociedade?: string | undefined; status?: string | undefined; recorrencia?: string | undefined; texto?: string | undefined }

/** Remove compromissos de sociedades externas e aplica os filtros da tela. */
export function filtrarAgenda(itens: Compromisso[], sociedades: SociedadeResumo[], f: FiltrosAgenda): Compromisso[] {
  const externas = new Set(sociedades.filter((s) => s.externa).map((s) => s.id));
  const sigla = new Map(sociedades.map((s) => [s.id, s.sigla]));
  const texto = f.texto?.trim().toLowerCase();
  return itens.filter((c) => {
    if (c.sociedade_id && externas.has(c.sociedade_id)) return false;
    if (f.sociedade && c.sociedade_id !== f.sociedade) return false;
    if (f.status && (c.status ?? "") !== f.status) return false;
    if (f.recorrencia && (c.recorrencia ?? "nenhuma") !== f.recorrencia) return false;
    if (texto) {
      const alvo = [c.titulo, c.base, c.responsavel, c.codigo, c.sociedade_id ? sigla.get(c.sociedade_id) : ""].join(" ").toLowerCase();
      if (!alvo.includes(texto)) return false;
    }
    return true;
  });
}

export const ehAnual = (c: Pick<Compromisso, "recorrencia">) => (c.recorrencia ?? "").toLowerCase() === "anual";

/** Próxima ocorrência anual: mesma base e dados, data +1 ano, status aberto. */
export function proximaOcorrenciaAnual(c: Compromisso): TablesInsert<"agenda_societaria"> | null {
  if (!ehAnual(c) || !c.data) return null;
  return { titulo: c.titulo, sociedade_id: c.sociedade_id, data: somarAnos(c.data, 1), base: c.base, recorrencia: c.recorrencia, responsavel: c.responsavel, status: "aberto" };
}

export function contadoresAgenda(itens: Compromisso[], hoje: string = hojeSP()) {
  const g = itens.map((c) => grupoDoCompromisso(c, hoje));
  return {
    vencidos: g.filter((x) => x === "vencidos").length,
    proximos30: g.filter((x) => x === "30").length,
    abertos: g.filter((x) => x !== "concluidos").length,
    concluidos: g.filter((x) => x === "concluidos").length,
  };
}
