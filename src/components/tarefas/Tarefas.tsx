import { useMemo, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Ban, Check, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Confirmar, Contador, classeSelect } from "@/components/societario/Comum";
import { useAbrirFicha } from "@/lib/abrir";
import { hojeSP } from "@/lib/societario/datas-sp";
import { contratosQuery } from "@/lib/contratos/contratos";
import { procuracoesQuery } from "@/lib/societario/procuracoes";
import { agendaQuery } from "@/lib/societario/agenda";
import { processosQuery } from "@/lib/processos/processos";
import { complianceQuery } from "@/lib/compliance/compliance";
import { filtrarAtencao, itensAtencao, JANELAS, TIPOS_ATENCAO, type Janela, type TipoAtencao } from "@/lib/visao-geral/atencao";
import {
  CHAVE_TAREFAS, JANELAS_PRAZO, ORIGENS, PRIORIDADES, STATUS_TAREFA, destinoOrigem, estaAberta, filtrarTarefas, indicadoresTarefas,
  marcarComTarefa, ordenarTarefas, rascunhoDePendencia, tarefasQuery, type FiltrosTarefas, type RascunhoTarefa, type Tarefa,
} from "@/lib/tarefas/tarefas";

const fmtData = (iso: string | null) => (iso ? iso.split("-").reverse().join("/") : "—");
const ERRO = "Não foi possível salvar a tarefa. Tente novamente.";
const checar = (r: { error: unknown }) => { if (r.error) throw new Error(ERRO); };
type Form = { tarefa: Tarefa | null; rascunho: RascunhoTarefa | null; chave: number };

export function Tarefas({ aba, filtros, mudar, abrir, limparAbrir }: {
  aba: "tarefas" | "pendencias"; filtros: FiltrosTarefas; mudar: (aba: "tarefas" | "pendencias", f: FiltrosTarefas) => void;
  abrir?: string | undefined; limparAbrir?: () => void;
}) {
  const { data } = useSuspenseQuery(tarefasQuery);
  const hoje = hojeSP();
  const qc = useQueryClient();
  const [form, setForm] = useState<Form | null>(null);
  const escrita = useMutation({ mutationFn: async (fn: () => Promise<void>) => fn(), onSettled: () => qc.invalidateQueries({ queryKey: CHAVE_TAREFAS }) });
  const ficha = useAbrirFicha(abrir, data.tarefas.map((t) => t.id), (id) => {
    const t = data.tarefas.find((x) => x.id === id);
    if (t) { setForm({ tarefa: t, rascunho: null, chave: Date.now() }); }
  }, limparAbrir);
  const ind = indicadoresTarefas(data.tarefas, hoje, data.usuarioEmail);
  const nome = (email: string | null) => (email ? data.responsaveis.find((r) => r.email === email)?.nome ?? email : "—");

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-semibold text-primary">Tarefas</h1>
          <p className="mt-2 text-muted-foreground">Tarefas da equipe e pendências automáticas dos módulos Legal.</p>
        </div>
        <Button onClick={() => setForm({ tarefa: null, rascunho: null, chave: Date.now() })}><Plus className="h-4 w-4" />Nova tarefa</Button>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Contador rotulo="Abertas" valor={ind.abertas} />
        <Contador rotulo="Vencidas" valor={ind.vencidas} alerta />
        <Contador rotulo="Para esta semana" valor={ind.semana} />
        <Contador rotulo="Concluídas no mês" valor={ind.concluidasMes} />
      </div>

      <Tabs value={aba} onValueChange={(v) => mudar(v as "tarefas" | "pendencias", filtros)} className="mt-6">
        <TabsList><TabsTrigger value="tarefas">Tarefas</TabsTrigger><TabsTrigger value="pendencias">Pendências automáticas</TabsTrigger></TabsList>
      </Tabs>

      {ficha.aviso && <p role="status" className="mt-4 rounded-md border border-amber-400/60 bg-amber-50 px-3 py-2 text-sm dark:bg-amber-950/30">{ficha.aviso}</p>}
      {escrita.error && <p role="alert" className="mt-4 text-sm text-destructive">{escrita.error.message}</p>}

      {aba === "tarefas"
        ? <ListaTarefas filtros={filtros} mudar={(f) => mudar("tarefas", f)} hoje={hoje} nome={nome} ocupado={escrita.isPending}
            editar={(t) => setForm({ tarefa: t, rascunho: null, chave: Date.now() })}
            mudarStatus={(t, status) => escrita.mutate(async () => { checar(await supabase.from("tarefas").update({ status }).eq("id", t.id)); })}
            excluir={(t) => escrita.mutate(async () => { checar(await supabase.from("tarefas").delete().eq("id", t.id)); })} />
        : <Pendencias hoje={hoje} criar={(r) => setForm({ tarefa: null, rascunho: r, chave: Date.now() })} />}

      {form && <FormTarefa key={form.chave} tarefa={form.tarefa} rascunho={form.rascunho} aoFechar={() => setForm(null)} />}
    </main>
  );
}

function ListaTarefas({ filtros, mudar, hoje, nome, editar, mudarStatus, excluir, ocupado }: {
  filtros: FiltrosTarefas; mudar: (f: FiltrosTarefas) => void; hoje: string; nome: (e: string | null) => string; ocupado: boolean;
  editar: (t: Tarefa) => void; mudarStatus: (t: Tarefa, s: string) => void; excluir: (t: Tarefa) => void;
}) {
  const { data } = useSuspenseQuery(tarefasQuery);
  const lista = ordenarTarefas(filtrarTarefas(data.tarefas, filtros, hoje, data.usuarioEmail));
  const set = (p: Partial<FiltrosTarefas>) => mudar({ ...filtros, ...p });
  const opcoes = (o: Record<string, string>) => Object.entries(o).map(([id, r]) => <option key={id} value={id}>{r}</option>);
  return (
    <>
      <div className="mt-6 grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1 lg:col-span-2"><Label htmlFor="t-busca">Busca</Label>
          <Input id="t-busca" placeholder="Título ou descrição" value={filtros.busca ?? ""} onChange={(e) => set({ busca: e.target.value || undefined })} /></div>
        <div className="space-y-1"><Label htmlFor="t-st">Status</Label>
          <select id="t-st" className={classeSelect} value={filtros.status ?? ""} onChange={(e) => set({ status: e.target.value || undefined })}><option value="">Todos</option>{opcoes(STATUS_TAREFA)}</select></div>
        <div className="space-y-1"><Label htmlFor="t-resp">Responsável</Label>
          <select id="t-resp" className={classeSelect} value={filtros.responsavel ?? ""} onChange={(e) => set({ responsavel: e.target.value || undefined })}>
            <option value="">Todos</option>{data.responsaveis.map((r) => <option key={r.email} value={r.email}>{r.nome}</option>)}</select></div>
        <div className="space-y-1"><Label htmlFor="t-prio">Prioridade</Label>
          <select id="t-prio" className={classeSelect} value={filtros.prioridade ?? ""} onChange={(e) => set({ prioridade: e.target.value || undefined })}><option value="">Todas</option>{opcoes(PRIORIDADES)}</select></div>
        <div className="space-y-1"><Label htmlFor="t-orig">Origem</Label>
          <select id="t-orig" className={classeSelect} value={filtros.origem ?? ""} onChange={(e) => set({ origem: e.target.value || undefined })}><option value="">Todas</option>{opcoes(ORIGENS)}</select></div>
        <div className="space-y-1"><Label htmlFor="t-jan">Prazo</Label>
          <select id="t-jan" className={classeSelect} value={filtros.janela ?? ""} onChange={(e) => set({ janela: e.target.value || undefined })}>
            <option value="">Qualquer</option>{JANELAS_PRAZO.map((j) => <option key={j.id} value={j.id}>{j.rotulo}</option>)}</select></div>
        <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" checked={!!filtros.minhas} onChange={(e) => set({ minhas: e.target.checked || undefined })} />Só minhas</label>
      </div>

      {lista.length === 0
        ? <div className="mt-8 rounded-lg border border-dashed px-5 py-6 text-sm text-muted-foreground">{data.tarefas.length ? "Nenhuma tarefa com esses filtros." : "Nenhuma tarefa criada ainda."}</div>
        : <ul className="mt-6 divide-y rounded-lg border bg-card">
          {lista.map((t) => {
            const aberta = estaAberta(t);
            const vencida = aberta && t.prazo && t.prazo < hoje;
            const origem = destinoOrigem(t);
            return (
              <li key={t.id} className={`grid gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] ${aberta ? "" : "opacity-70"}`}>
                <div className="min-w-0">
                  <p className={`font-medium ${t.status === "cancelada" ? "line-through" : ""}`}>{t.titulo}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <Badge variant="secondary">{STATUS_TAREFA[t.status as keyof typeof STATUS_TAREFA] ?? t.status}</Badge>
                    <span className={vencida ? "font-semibold text-destructive" : ""}>Prazo: {fmtData(t.prazo)}</span>
                    <span>Prioridade: {PRIORIDADES[t.prioridade] ?? t.prioridade}</span>
                    <span>Resp.: {nome(t.responsavel_email)}</span>
                    <span>Origem: {ORIGENS[t.origem_tipo as keyof typeof ORIGENS] ?? t.origem_tipo}</span>
                    {origem && <Link to={origem.to} search={origem.search as never} className="font-medium text-accent underline-offset-2 hover:underline">Abrir origem</Link>}
                  </div>
                  {t.descricao && <p className="mt-2 whitespace-pre-wrap text-sm">{t.descricao}</p>}
                </div>
                <div className="flex flex-wrap items-start justify-end gap-1">
                  {aberta
                    ? <Button size="sm" variant="outline" disabled={ocupado} onClick={() => mudarStatus(t, "concluida")}><Check className="h-3.5 w-3.5" />Concluir</Button>
                    : <Button size="sm" variant="outline" disabled={ocupado} onClick={() => mudarStatus(t, "aberta")}><RotateCcw className="h-3.5 w-3.5" />Reabrir</Button>}
                  <Button size="icon" variant="ghost" aria-label={`Editar tarefa ${t.titulo}`} onClick={() => editar(t)}><Pencil className="h-4 w-4" /></Button>
                  {aberta && <Button size="sm" variant="ghost" disabled={ocupado} onClick={() => mudarStatus(t, "cancelada")}><Ban className="h-3.5 w-3.5" />Cancelar</Button>}
                  <Confirmar titulo="Excluir tarefa?" descricao="A tarefa será apagada definitivamente. Para manter o histórico, use Cancelar." acao="Excluir" aoConfirmar={() => excluir(t)}
                    gatilho={<Button size="icon" variant="ghost" aria-label={`Excluir tarefa ${t.titulo}`}><Trash2 className="h-4 w-4" /></Button>} />
                </div>
              </li>
            );
          })}
        </ul>}
    </>
  );
}

function Pendencias({ hoje, criar }: { hoje: string; criar: (r: RascunhoTarefa) => void }) {
  const { data } = useSuspenseQuery(tarefasQuery);
  const qc = useQuery(contratosQuery), qp = useQuery(procuracoesQuery), qa = useQuery(agendaQuery), qz = useQuery(processosQuery), qco = useQuery(complianceQuery);
  const todos = useMemo(() => itensAtencao({ contratos: qc.data, procuracoes: qp.data, agenda: qa.data, processos: qz.data, compliance: qco.data }, hoje), [qc.data, qp.data, qa.data, qz.data, qco.data, hoje]);
  const [tipos, setTipos] = useState<TipoAtencao[]>([]);
  const [empresa, setEmpresa] = useState("");
  const [janela, setJanela] = useState<Janela>("60");
  const [verComTarefa, setVerComTarefa] = useState(false);
  const marcados = marcarComTarefa(filtrarAtencao(todos, { tipos, empresa: empresa || undefined, janela }), data.tarefas);
  const lista = verComTarefa ? marcados : marcados.filter((x) => !x.comTarefa);
  const empresas = [...new Set(todos.flatMap((x) => x.empresas))].sort();
  const carregando = qc.isPending || qp.isPending || qa.isPending || qz.isPending || qco.isPending;
  return (
    <section aria-label="Pendências automáticas" className="mt-6 rounded-lg border bg-card p-4">
      <p className="text-sm text-muted-foreground">Somente leitura: as mesmas pendências de "O que exige atenção". Pendências com tarefa aberta saem desta lista.</p>
      <div className="mt-3 flex flex-wrap items-end gap-4 text-sm">
        <fieldset className="flex flex-wrap gap-3"><legend className="sr-only">Tipo</legend>
          {TIPOS_ATENCAO.map((t) => <label key={t.id} className="flex items-center gap-1.5">
            <input type="checkbox" checked={tipos.includes(t.id)} onChange={(e) => setTipos(e.target.checked ? [...tipos, t.id] : tipos.filter((x) => x !== t.id))} />{t.rotulo}</label>)}
        </fieldset>
        <label className="flex items-center gap-2">Empresa
          <select className="rounded-md border bg-background px-2 py-1" value={empresa} onChange={(e) => setEmpresa(e.target.value)}>
            <option value="">Todas</option>{empresas.map((s) => <option key={s} value={s}>{s}</option>)}</select></label>
        <label className="flex items-center gap-2">Janela
          <select className="rounded-md border bg-background px-2 py-1" value={janela} onChange={(e) => setJanela(e.target.value as Janela)}>
            {JANELAS.map((j) => <option key={j.id} value={j.id}>{j.rotulo}</option>)}</select></label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={verComTarefa} onChange={(e) => setVerComTarefa(e.target.checked)} />Mostrar as que já têm tarefa</label>
      </div>
      {carregando && <p role="status" className="mt-4 text-sm text-muted-foreground">Carregando…</p>}
      {!carregando && lista.length === 0 && <p className="mt-4 text-sm text-muted-foreground">Nenhuma pendência nesta janela.</p>}
      {lista.length > 0 && <div className="mt-4 overflow-x-auto"><table className="w-full text-sm">
        <thead><tr className="border-b text-left text-xs uppercase text-muted-foreground"><th className="py-2 pr-3">Tipo</th><th className="pr-3">Descrição</th><th className="pr-3">Empresa(s)</th><th className="pr-3">Data</th><th /></tr></thead>
        <tbody>{lista.map((x) => <tr key={x.chave} className="border-b last:border-0">
          <td className="py-2 pr-3 whitespace-nowrap">{TIPOS_ATENCAO.find((t) => t.id === x.tipo)?.rotulo}</td>
          <td className="pr-3">{x.descricao}</td>
          <td className="pr-3">{x.empresas.join(", ") || "—"}</td>
          <td className={`pr-3 whitespace-nowrap ${x.dias < 0 ? "font-medium text-destructive" : ""}`}>{fmtData(x.data)}</td>
          <td className="whitespace-nowrap text-right">{x.comTarefa ? <Badge variant="secondary">com tarefa</Badge>
            : <Button size="sm" variant="outline" onClick={() => criar(rascunhoDePendencia(x))}><Plus className="h-3.5 w-3.5" />Criar tarefa</Button>}</td>
        </tr>)}</tbody>
      </table></div>}
    </section>
  );
}

export function FormTarefa({ tarefa, rascunho, aoFechar, aoCriar }: { tarefa: Tarefa | null; rascunho: RascunhoTarefa | null; aoFechar: () => void; aoCriar?: (id: string) => Promise<void> | void }) {
  const { data } = useSuspenseQuery(tarefasQuery);
  const qc = useQueryClient();
  const origemTipo = tarefa?.origem_tipo ?? rascunho?.origem_tipo ?? "manual";
  const salvar = useMutation({
    mutationFn: async (v: { titulo: string; descricao: string | null; responsavel_email: string | null; prazo: string | null; prioridade: string; status?: string }) => {
      if (tarefa) checar(await supabase.from("tarefas").update(v).eq("id", tarefa.id));
      else {
        const r = await supabase.from("tarefas").insert({ ...v, origem_tipo: origemTipo, origem_id: rascunho?.origem_id ?? null, origem_chave: rascunho?.origem_chave ?? null }).select("id").single();
        checar(r);
        if (r.data && aoCriar) await aoCriar(r.data.id);
      }
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: CHAVE_TAREFAS }); aoFechar(); },
  });
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => { const v = String(f.get(k) ?? "").trim(); return v || null; };
    const titulo = g("titulo");
    if (!titulo) return;
    salvar.mutate({ titulo, descricao: g("descricao"), responsavel_email: g("responsavel"), prazo: g("prazo"), prioridade: g("prioridade") ?? "media", ...(tarefa ? { status: g("status") ?? "aberta" } : {}) });
  }
  return (
    <Dialog open onOpenChange={(v) => { if (!v) aoFechar(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{tarefa ? "Editar tarefa" : "Nova tarefa"}</DialogTitle></DialogHeader>
        <form id="form-tarefa" onSubmit={enviar} className="space-y-3">
          <div className="space-y-1"><Label htmlFor="ft-titulo">Título</Label><Input id="ft-titulo" name="titulo" required defaultValue={tarefa?.titulo ?? rascunho?.titulo ?? ""} /></div>
          <div className="space-y-1"><Label htmlFor="ft-desc">Descrição</Label><Textarea id="ft-desc" name="descricao" defaultValue={tarefa?.descricao ?? rascunho?.descricao ?? ""} /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1"><Label htmlFor="ft-resp">Responsável</Label>
              <select id="ft-resp" name="responsavel" className={classeSelect} defaultValue={tarefa?.responsavel_email ?? data.usuarioEmail ?? ""}>
                <option value="">Sem responsável</option>{data.responsaveis.map((r) => <option key={r.email} value={r.email}>{r.nome}</option>)}</select></div>
            <div className="space-y-1"><Label htmlFor="ft-prazo">Prazo</Label><Input id="ft-prazo" name="prazo" type="date" defaultValue={tarefa?.prazo ?? rascunho?.prazo ?? ""} /></div>
            <div className="space-y-1"><Label htmlFor="ft-prio">Prioridade</Label>
              <select id="ft-prio" name="prioridade" className={classeSelect} defaultValue={tarefa?.prioridade ?? "media"}>
                {Object.entries(PRIORIDADES).map(([id, r]) => <option key={id} value={id}>{r}</option>)}</select></div>
            {tarefa && <div className="space-y-1"><Label htmlFor="ft-st">Status</Label>
              <select id="ft-st" name="status" className={classeSelect} defaultValue={tarefa.status}>
                {Object.entries(STATUS_TAREFA).map(([id, r]) => <option key={id} value={id}>{r}</option>)}</select></div>}
          </div>
          <p className="text-xs text-muted-foreground">Origem: {ORIGENS[origemTipo as keyof typeof ORIGENS] ?? origemTipo}</p>
          {salvar.error && <p role="alert" className="text-sm text-destructive">{salvar.error.message}</p>}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={aoFechar}>Fechar</Button>
          <Button type="submit" form="form-tarefa" disabled={salvar.isPending}>{salvar.isPending ? "Salvando…" : "Salvar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
