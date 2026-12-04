import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { diasEntre } from "@/lib/societario/datas-sp";
import { destinoDe, ordenarAtencao, type Destino, type ItemAtencao, type TipoAtencao } from "@/lib/visao-geral/atencao";

export type Tarefa = Tables<"tarefas">;
export interface Responsavel { email: string; nome: string }
export interface DadosTarefas { tarefas: Tarefa[]; responsaveis: Responsavel[]; usuarioEmail: string | null }

export const CHAVE_TAREFAS = ["tarefas"] as const;
async function carregar(): Promise<DadosTarefas> {
  const [t, r, u] = await Promise.all([
    supabase.from("tarefas").select("*").order("prazo", { ascending: true, nullsFirst: false }).range(0, 4999),
    supabase.rpc("listar_responsaveis"),
    supabase.auth.getUser(),
  ]);
  if (t.error || r.error) throw new Error("Não foi possível carregar as tarefas.");
  return { tarefas: t.data, responsaveis: r.data ?? [], usuarioEmail: u.data.user?.email?.toLowerCase() ?? null };
}
export const tarefasQuery = queryOptions({ queryKey: CHAVE_TAREFAS, queryFn: carregar });

export type StatusTarefa = "aberta" | "em_andamento" | "concluida" | "cancelada";
export const STATUS_TAREFA: Record<StatusTarefa, string> = { aberta: "Aberta", em_andamento: "Em andamento", concluida: "Concluída", cancelada: "Cancelada" };
export const PRIORIDADES: Record<string, string> = { alta: "Alta", media: "Média", baixa: "Baixa" };
export type OrigemTipo = "manual" | TipoAtencao | "familia";
export const ORIGENS: Record<OrigemTipo, string> = { manual: "Manual", contrato: "Contrato", procuracao: "Procuração", agenda: "Agenda", processo: "Processo", familia: "Família", obrigacao: "Obrigação", politica: "Política" };

/** "Aberta" for counting and dedup means still to do: aberta or em_andamento. */
export const estaAberta = (t: Pick<Tarefa, "status">) => t.status === "aberta" || t.status === "em_andamento";

/** Monday–Sunday week containing `hoje`. */
export function semanaDe(hoje: string): { inicio: string; fim: string } {
  const d = new Date(`${hoje}T12:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7;
  const ini = new Date(d); ini.setUTCDate(d.getUTCDate() - dow);
  const fim = new Date(ini); fim.setUTCDate(ini.getUTCDate() + 6);
  return { inicio: ini.toISOString().slice(0, 10), fim: fim.toISOString().slice(0, 10) };
}
/** Month of a timestamp in São Paulo time. */
const mesSP = (ts: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" }).format(new Date(ts));

export function indicadoresTarefas(tarefas: Tarefa[], hoje: string, usuarioEmail?: string | null) {
  const sem = semanaDe(hoje);
  const abertas = tarefas.filter(estaAberta);
  return {
    abertas: abertas.length,
    vencidas: abertas.filter((t) => t.prazo && t.prazo < hoje).length,
    semana: abertas.filter((t) => t.prazo && t.prazo >= sem.inicio && t.prazo <= sem.fim).length,
    concluidasMes: tarefas.filter((t) => t.status === "concluida" && t.concluida_em && mesSP(t.concluida_em) === hoje.slice(0, 7)).length,
    minhasAbertas: usuarioEmail ? abertas.filter((t) => t.responsavel_email === usuarioEmail).length : 0,
  };
}

export type JanelaPrazo = "vencidas" | "7" | "30" | "90" | "sem";
export const JANELAS_PRAZO: { id: JanelaPrazo; rotulo: string }[] = [
  { id: "vencidas", rotulo: "Vencidas" }, { id: "7", rotulo: "Próximos 7 dias" }, { id: "30", rotulo: "Próximos 30 dias" }, { id: "90", rotulo: "Próximos 90 dias" }, { id: "sem", rotulo: "Sem prazo" },
];
export interface FiltrosTarefas {
  status?: string | undefined; responsavel?: string | undefined; prioridade?: string | undefined; origem?: string | undefined;
  janela?: string | undefined; minhas?: boolean | undefined; busca?: string | undefined;
}
const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function filtrarTarefas(tarefas: Tarefa[], f: FiltrosTarefas, hoje: string, usuarioEmail?: string | null): Tarefa[] {
  const q = f.busca ? norm(f.busca.trim()) : "";
  return tarefas.filter((t) => {
    if (f.status && t.status !== f.status) return false;
    if (f.responsavel && t.responsavel_email !== f.responsavel) return false;
    if (f.prioridade && t.prioridade !== f.prioridade) return false;
    if (f.origem && t.origem_tipo !== f.origem) return false;
    if (f.minhas && (!usuarioEmail || t.responsavel_email !== usuarioEmail)) return false;
    if (f.janela) {
      if (f.janela === "sem") { if (t.prazo) return false; }
      else if (!t.prazo) return false;
      else if (f.janela === "vencidas") { if (t.prazo >= hoje) return false; }
      else { const d = diasEntre(hoje, t.prazo); if (d < 0 || d > Number(f.janela)) return false; }
    }
    if (q && !norm(`${t.titulo} ${t.descricao ?? ""}`).includes(q)) return false;
    return true;
  });
}

/** Open first by nearest deadline (no deadline last); concluded and cancelled at the end. */
export function ordenarTarefas(tarefas: Tarefa[]): Tarefa[] {
  const fim = (t: Tarefa) => Number(!estaAberta(t));
  return [...tarefas].sort((a, b) => fim(a) - fim(b) || (a.prazo ?? "9999-99-99").localeCompare(b.prazo ?? "9999-99-99") || a.titulo.localeCompare(b.titulo, "pt-BR"));
}

/** origem_chave of every still-open task: those pendências leave the automatic list. */
export const chavesComTarefa = (tarefas: Tarefa[]) => new Set(tarefas.filter((t) => estaAberta(t) && t.origem_chave).map((t) => t.origem_chave!));

export type ItemComTarefa = ItemAtencao & { comTarefa?: boolean };
export function marcarComTarefa(itens: ItemAtencao[], tarefas: Tarefa[]): ItemComTarefa[] {
  const c = chavesComTarefa(tarefas);
  return itens.map((x) => (c.has(x.chave) ? { ...x, comTarefa: true } : x));
}
export const pendenciasSemTarefa = (itens: ItemAtencao[], tarefas: Tarefa[]) => { const c = chavesComTarefa(tarefas); return itens.filter((x) => !c.has(x.chave)); };

export interface RascunhoTarefa { titulo: string; descricao?: string | null; prazo: string | null; origem_tipo: OrigemTipo; origem_id: string | null; origem_chave: string | null }
export const rascunhoDePendencia = (x: ItemAtencao): RascunhoTarefa => ({ titulo: x.descricao, prazo: x.data, origem_tipo: x.tipo, origem_id: x.origemId, origem_chave: x.chave });

/** Visão geral list: pendências tagged "com tarefa" plus open manual tasks with a deadline (type "Tarefa"). */
export type ItemVisao = Omit<ItemComTarefa, "tipo"> & { tipo: TipoAtencao | "tarefa" };
export function atencaoComTarefas(itens: ItemAtencao[], tarefas: Tarefa[], hoje: string): ItemVisao[] {
  const manuais: ItemVisao[] = tarefas.filter((t) => estaAberta(t) && t.prazo && !t.origem_chave).map((t) => ({
    chave: `tarefa:${t.id}`, tipo: "tarefa", descricao: t.titulo, empresas: [], data: t.prazo!, dias: diasEntre(hoje, t.prazo!),
    destino: destinoDe("tarefa", t.id), origemId: t.id,
  }));
  return ordenarAtencao([...marcarComTarefa(itens, tarefas), ...manuais] as ItemAtencao[]) as ItemVisao[];
}

export function destinoOrigem(t: Pick<Tarefa, "origem_tipo" | "origem_id">): Destino | null {
  if (!t.origem_id || t.origem_tipo === "manual") return null;
  return destinoDe(t.origem_tipo as TipoAtencao | "familia", t.origem_id);
}

/** Draft for a task created from a Wealth planning family or plan step; only ids travel, never names. */
export const rascunhoDeFamilia = (familiaId: string, etapa?: { etapa: string; prazo: string | null } | null): RascunhoTarefa => ({
  titulo: etapa?.etapa ?? "", prazo: etapa?.prazo ?? null, origem_tipo: "familia", origem_id: familiaId, origem_chave: null,
});
