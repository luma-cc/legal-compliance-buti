import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useAbrirFicha } from "@/lib/abrir";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, CalendarClock, Check, ChevronDown, Pencil, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from "@/integrations/supabase/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  CHAVE_AGENDA, GRUPOS, RECORRENCIAS, STATUS_AGENDA, agendaQuery, contadoresAgenda, diasDeAtraso, filtrarAgenda, grupoDoCompromisso,
  proximaOcorrenciaAnual, sociedadesInternas, type Compromisso, type FiltrosAgenda, type SociedadeResumo,
} from "@/lib/societario/agenda";
import { alertaProcuracoes, procuracoesQuery } from "@/lib/societario/procuracoes";
import { formatarData, vazioParaNull } from "@/lib/societario/contratos-sociais";
import { hojeSP } from "@/lib/societario/datas-sp";
import { Confirmar, Contador, Observacoes, classeSelect } from "./Comum";

function useEscrita() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (fn: () => Promise<void>) => fn(),
    onSettled: () => qc.invalidateQueries({ queryKey: CHAVE_AGENDA }),
  });
}
const checar = (r: { error: unknown }) => { if (r.error) throw new Error("Não foi possível salvar. Tente novamente."); };

export function AgendaSocietaria({ filtros, mudarFiltros, abrir, limparAbrir }: { filtros: FiltrosAgenda; mudarFiltros: (f: FiltrosAgenda) => void; abrir?: string | undefined; limparAbrir?: () => void }) {
  const { data } = useSuspenseQuery(agendaQuery);
  const hoje = hojeSP();
  const internas = sociedadesInternas(data.sociedades);
  const visiveis = useMemo(() => filtrarAgenda(data.compromissos, data.sociedades, {}), [data]);
  const itens = useMemo(() => filtrarAgenda(data.compromissos, data.sociedades, filtros), [data, filtros]);
  const cont = contadoresAgenda(itens, hoje);
  const escrita = useEscrita();
  const ficha = useAbrirFicha(abrir, visiveis.map((c) => c.id), () => {}, limparAbrir);
  useEffect(() => { if (ficha.alvo) document.getElementById(`compromisso-${ficha.alvo}`)?.scrollIntoView({ block: "center" }); }, [ficha.alvo]);
  const [oferta, setOferta] = useState<Compromisso | null>(null);
  const proxima = oferta ? proximaOcorrenciaAnual(oferta) : null;
  const statusExistentes = [...new Set([...STATUS_AGENDA, ...visiveis.map((c) => c.status).filter((s): s is string => !!s)])];
  const recorrExistentes = [...new Set([...RECORRENCIAS, ...visiveis.map((c) => c.recorrencia).filter((s): s is string => !!s)])];

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-semibold text-primary">Agenda societária</h1>
          <p className="mt-2 text-muted-foreground">Compromissos societários das sociedades do grupo, por prazo.</p>
        </div>
        <FormCompromisso sociedades={internas} gatilho={<Button><Plus className="h-4 w-4" />Novo compromisso</Button>} />
      </div>

      <AlertaProcuracoes hoje={hoje} />

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Contador rotulo="Vencidos" valor={cont.vencidos} alerta />
        <Contador rotulo="Próximos 30 dias" valor={cont.proximos30} />
        <Contador rotulo="Abertos" valor={cont.abertos} />
        <Contador rotulo="Concluídos" valor={cont.concluidos} />
      </div>

      <div className="mt-6 grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1"><Label htmlFor="f-soc">Sociedade</Label>
          <select id="f-soc" className={classeSelect} value={filtros.sociedade ?? ""} onChange={(e) => mudarFiltros({ ...filtros, sociedade: e.target.value || undefined })}>
            <option value="">Todas</option>{internas.map((s) => <option key={s.id} value={s.id}>{s.sigla}</option>)}
          </select></div>
        <div className="space-y-1"><Label htmlFor="f-st">Status</Label>
          <select id="f-st" className={classeSelect} value={filtros.status ?? ""} onChange={(e) => mudarFiltros({ ...filtros, status: e.target.value || undefined })}>
            <option value="">Todos</option>{statusExistentes.map((s) => <option key={s} value={s}>{s}</option>)}
          </select></div>
        <div className="space-y-1"><Label htmlFor="f-rec">Recorrência</Label>
          <select id="f-rec" className={classeSelect} value={filtros.recorrencia ?? ""} onChange={(e) => mudarFiltros({ ...filtros, recorrencia: e.target.value || undefined })}>
            <option value="">Todas</option>{recorrExistentes.map((s) => <option key={s} value={s}>{s}</option>)}
          </select></div>
        <div className="space-y-1"><Label htmlFor="f-txt">Busca</Label>
          <Input id="f-txt" placeholder="Título, base, responsável…" value={filtros.texto ?? ""} onChange={(e) => mudarFiltros({ ...filtros, texto: e.target.value || undefined })} /></div>
      </div>

      {ficha.aviso && <p role="status" className="mt-4 rounded-md border border-amber-400/60 bg-amber-50 px-3 py-2 text-sm dark:bg-amber-950/30">{ficha.aviso}</p>}
      {escrita.error && <p role="alert" className="mt-4 text-sm text-destructive">{escrita.error.message}</p>}

      {data.compromissos.length === 0
        ? <div className="mt-8 rounded-lg border border-dashed px-5 py-6 text-sm text-muted-foreground">Nenhum compromisso cadastrado ainda.</div>
        : <div className="mt-8 space-y-4">
          {GRUPOS.map((g) => {
            const lista = itens.filter((c) => grupoDoCompromisso(c, hoje) === g.id);
            return (
              <Collapsible key={`${g.id}-${ficha.alvo ?? ""}`} defaultOpen={g.id !== "concluidos" || lista.some((c) => c.id === ficha.alvo)} className={`rounded-lg border bg-card ${g.id === "vencidos" && lista.length ? "border-destructive/50" : ""}`}>
                <CollapsibleTrigger className="group flex w-full items-center justify-between gap-3 px-5 py-3 text-left">
                  <span className={`font-display text-lg font-semibold ${g.id === "vencidos" && lista.length ? "text-destructive" : "text-primary"}`}>{g.titulo} <span className="text-sm font-normal text-muted-foreground">({lista.length})</span></span>
                  <ChevronDown className="h-4 w-4 shrink-0 transition group-data-[state=open]:rotate-180" />
                </CollapsibleTrigger>
                <CollapsibleContent className="border-t">
                  {lista.length === 0 ? <p className="px-5 py-4 text-sm text-muted-foreground">Nenhum compromisso.</p>
                    : <ul className="divide-y">{lista.map((c) => <Item key={`${c.id}-${ficha.alvo === c.id}`} destacado={ficha.alvo === c.id} c={c} grupo={g.id} hoje={hoje} dados={data} escrita={escrita} internas={internas} aoConcluirAnual={setOferta} />)}</ul>}
                </CollapsibleContent>
              </Collapsible>
            );
          })}
        </div>}
      <AlertDialog open={!!oferta} onOpenChange={(v) => { if (!v) setOferta(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Criar a próxima ocorrência?</AlertDialogTitle>
            <AlertDialogDescription>Compromisso anual: criar "{oferta?.titulo}" para {formatarData(proxima?.data)}, com a mesma base?</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Não criar</AlertDialogCancel>
            <AlertDialogAction onClick={() => proxima && escrita.mutate(async () => { checar(await supabase.from("agenda_societaria").insert(proxima)); })}>Criar</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}

function AlertaProcuracoes({ hoje }: { hoje: string }) {
  const { data } = useSuspenseQuery(procuracoesQuery);
  const a = alertaProcuracoes(data.procuracoes, hoje);
  if (a.vencidas + a.aVencer === 0) return null;
  return (
    <div role="status" className="mt-6 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-amber-400/60 bg-amber-50 px-4 py-3 text-sm dark:bg-amber-950/30">
      <AlertTriangle className="h-4 w-4 text-amber-600" />
      <span className="min-w-0">Procurações: {a.vencidas} {a.vencidas === 1 ? "vencida" : "vencidas"}, {a.aVencer} a vencer</span>
      <Link to="/legal/societario/procuracoes" search={{ aba: a.aba }} className="shrink-0 font-medium text-accent underline-offset-2 hover:underline">Ver procurações</Link>
    </div>
  );
}

type Escrita = ReturnType<typeof useEscrita>;

function Item({ destacado = false, c, grupo, hoje, dados, escrita, internas, aoConcluirAnual }: {
  destacado?: boolean; c: Compromisso; grupo: string; hoje: string; dados: { observacoes: { id: string; agenda_id: string; data: string | null; texto: string | null }[]; sociedades: SociedadeResumo[] };
  escrita: Escrita; internas: SociedadeResumo[]; aoConcluirAnual: (c: Compromisso) => void;
}) {
  const [aberto, setAberto] = useState(destacado);
  const sigla = dados.sociedades.find((s) => s.id === c.sociedade_id)?.sigla;
  const obs = dados.observacoes.filter((o) => o.agenda_id === c.id);
  const concluir = () => escrita.mutate(async () => {
    checar(await supabase.from("agenda_societaria").update({ status: "concluido" }).eq("id", c.id));
    if (proximaOcorrenciaAnual(c)) aoConcluirAnual(c);
  });
  return (
    <li id={`compromisso-${c.id}`} aria-current={destacado ? "true" : undefined} className={`px-5 py-4 ${grupo === "vencidos" ? "bg-destructive/5" : ""} ${destacado ? "ring-2 ring-inset ring-accent" : ""}`}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
        <button type="button" className="min-w-0 text-left" onClick={() => setAberto(!aberto)} aria-expanded={aberto}>
          <p className="font-medium text-foreground">{c.titulo ?? "(sem título)"}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {sigla && <Badge variant="secondary">{sigla}</Badge>}
            <span>{formatarData(c.data)}</span>
            {grupo === "vencidos" && c.data && <span className="font-semibold text-destructive">{diasDeAtraso(c.data, hoje)} dia(s) de atraso</span>}
            {c.base && <span>Base: {c.base}</span>}
            <span>Recorrência: {c.recorrencia ?? "nenhuma"}</span>
            {c.responsavel && <span>Resp.: {c.responsavel}</span>}
            <span>Status: {c.status ?? "—"}</span>
            <span>{obs.length} obs.</span>
          </div>
        </button>
        <div className="flex shrink-0 flex-wrap justify-end gap-1">
          {grupo !== "concluidos" && <Confirmar titulo="Concluir compromisso?" descricao={`"${c.titulo ?? ""}" será marcado como concluído.`} acao="Concluir" aoConfirmar={concluir}
            gatilho={<Button size="sm" variant="outline"><Check className="h-3.5 w-3.5" />Concluir</Button>} />}
          {grupo !== "concluidos" && <Adiar c={c} escrita={escrita} hoje={hoje} />}
          <FormCompromisso sociedades={internas} atual={c} gatilho={<Button size="icon" variant="ghost" aria-label={`Editar ${c.titulo ?? "compromisso"}`}><Pencil className="h-4 w-4" /></Button>} />
          <Confirmar titulo="Excluir compromisso?" descricao="O compromisso e suas observações serão apagados definitivamente." acao="Excluir"
            aoConfirmar={() => escrita.mutate(async () => { checar(await supabase.from("agenda_societaria").delete().eq("id", c.id)); })}
            gatilho={<Button size="icon" variant="ghost" aria-label={`Excluir ${c.titulo ?? "compromisso"}`}><Trash2 className="h-4 w-4" /></Button>} />
        </div>
      </div>
      {aberto && <div className="mt-4">
        <Observacoes itens={obs} ocupado={escrita.isPending}
          adicionar={(o) => escrita.mutate(async () => { checar(await supabase.from("agenda_observacoes").insert({ agenda_id: c.id, ...o })); })}
          excluir={(id) => escrita.mutate(async () => { checar(await supabase.from("agenda_observacoes").delete().eq("id", id)); })} />
      </div>}
    </li>
  );
}

function Adiar({ c, escrita, hoje }: { c: Compromisso; escrita: Escrita; hoje: string }) {
  const [aberto, setAberto] = useState(false);
  const [data, setData] = useState(c.data ?? hoje);
  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger asChild><Button size="sm" variant="outline"><CalendarClock className="h-3.5 w-3.5" />Adiar</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle className="font-display text-primary">Adiar compromisso</DialogTitle></DialogHeader>
        <form className="space-y-4" onSubmit={(e) => {
          e.preventDefault();
          escrita.mutate(async () => {
            checar(await supabase.from("agenda_societaria").update({ data }).eq("id", c.id));
            checar(await supabase.from("agenda_observacoes").insert({ agenda_id: c.id, data: hoje, texto: `Adiado de ${formatarData(c.data)} para ${formatarData(data)}.` }));
            setAberto(false);
          });
        }}>
          <div className="space-y-1.5"><Label htmlFor={`adiar-${c.id}`}>Nova data</Label><Input id={`adiar-${c.id}`} type="date" required value={data} onChange={(e) => setData(e.target.value)} /></div>
          <DialogFooter><Button type="button" variant="ghost" onClick={() => setAberto(false)}>Cancelar</Button><Button type="submit" disabled={escrita.isPending || data === c.data}>Adiar</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function FormCompromisso({ sociedades, atual, gatilho }: { sociedades: SociedadeResumo[]; atual?: Compromisso; gatilho: React.ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const qc = useQueryClient();
  const salvar = useMutation({
    mutationFn: async (v: TablesInsert<"agenda_societaria">) => {
      checar(atual ? await supabase.from("agenda_societaria").update(v).eq("id", atual.id) : await supabase.from("agenda_societaria").insert(v));
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: CHAVE_AGENDA }); setAberto(false); },
  });
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget); const g = (k: string) => vazioParaNull(String(f.get(k) ?? ""));
    salvar.mutate({ titulo: g("titulo"), sociedade_id: g("sociedade_id"), data: g("data"), base: g("base"), recorrencia: g("recorrencia"), responsavel: g("responsavel"), status: g("status") ?? "aberto" });
  };
  const status = [...new Set([...STATUS_AGENDA, ...(atual?.status ? [atual.status] : [])])];
  return (
    <Dialog open={aberto} onOpenChange={(v) => { setAberto(v); salvar.reset(); }}>
      <DialogTrigger asChild>{gatilho}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle className="font-display text-primary">{atual ? "Editar compromisso" : "Novo compromisso"}</DialogTitle></DialogHeader>
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={enviar}>
          <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="c-titulo">Título</Label><Input id="c-titulo" name="titulo" required defaultValue={atual?.titulo ?? ""} /></div>
          <div className="space-y-1.5"><Label htmlFor="c-soc">Sociedade</Label>
            <select id="c-soc" name="sociedade_id" className={classeSelect} defaultValue={atual?.sociedade_id ?? ""}>
              <option value="">—</option>{sociedades.map((s) => <option key={s.id} value={s.id}>{s.sigla}</option>)}
            </select></div>
          <div className="space-y-1.5"><Label htmlFor="c-data">Data</Label><Input id="c-data" name="data" type="date" defaultValue={atual?.data ?? ""} /></div>
          <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="c-base">Base</Label><Input id="c-base" name="base" defaultValue={atual?.base ?? ""} /></div>
          <div className="space-y-1.5"><Label htmlFor="c-rec">Recorrência</Label>
            <select id="c-rec" name="recorrencia" className={classeSelect} defaultValue={atual?.recorrencia ?? "nenhuma"}>
              {[...new Set([...RECORRENCIAS, ...(atual?.recorrencia ? [atual.recorrencia] : [])])].map((r) => <option key={r} value={r}>{r}</option>)}
            </select></div>
          <div className="space-y-1.5"><Label htmlFor="c-resp">Responsável</Label><Input id="c-resp" name="responsavel" defaultValue={atual?.responsavel ?? ""} /></div>
          <div className="space-y-1.5"><Label htmlFor="c-st">Status</Label>
            <select id="c-st" name="status" className={classeSelect} defaultValue={atual?.status ?? "aberto"}>
              {status.map((s) => <option key={s} value={s}>{s}</option>)}
            </select></div>
          {salvar.error && <p role="alert" className="text-sm text-destructive sm:col-span-2">{salvar.error.message}</p>}
          <DialogFooter className="sm:col-span-2"><Button type="button" variant="ghost" onClick={() => setAberto(false)}>Cancelar</Button><Button type="submit" disabled={salvar.isPending}>Salvar</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
