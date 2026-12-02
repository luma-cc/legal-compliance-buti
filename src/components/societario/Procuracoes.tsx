import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useAbrirFicha } from "@/lib/abrir";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Ban, Info, Pencil, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from "@/integrations/supabase/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  CHAVE_PROCURACOES, DIRECOES, SITUACOES, contadoresProcuracoes, divergeDoStatus, filtrarProcuracoes, procuracoesQuery, situacaoProcuracao,
  type Direcao, type FiltrosProcuracoes, type Procuracao, type Situacao,
} from "@/lib/societario/procuracoes";
import { formatarData, vazioParaNull } from "@/lib/societario/contratos-sociais";
import { hojeSP } from "@/lib/societario/datas-sp";
import { Confirmar, Contador, Observacoes, classeSelect } from "./Comum";

const checar = (r: { error: unknown }) => { if (r.error) throw new Error("Não foi possível salvar. Tente novamente."); };
const COR: Record<Situacao, string> = {
  Vigente: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  "A vencer": "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  Vencida: "bg-destructive text-destructive-foreground",
  Minuta: "bg-muted text-muted-foreground",
  "Sem prazo": "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  "A confirmar": "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  Encerrada: "bg-muted text-muted-foreground line-through",
};
const simNao = (v: boolean | null) => (v == null ? "—" : v ? "Sim" : "Não");

export function Procuracoes({ aba, filtros, mudar, abrir, limparAbrir }: { aba: Direcao; filtros: FiltrosProcuracoes; mudar: (aba: Direcao, f: FiltrosProcuracoes) => void; abrir?: string | undefined; limparAbrir?: () => void }) {
  const { data } = useSuspenseQuery(procuracoesQuery);
  const ficha = useAbrirFicha(abrir, data.procuracoes.map((p) => p.id), () => {}, () => {
    // Switching to the record's tab also drops ?abrir; otherwise just clear it.
    const alvo = data.procuracoes.find((p) => p.id === abrir);
    if (alvo?.direcao && alvo.direcao !== aba && DIRECOES.some((d) => d.id === alvo.direcao)) mudar(alvo.direcao as Direcao, {});
    else limparAbrir?.();
  });
  useEffect(() => { if (ficha.alvo) document.getElementById(`procuracao-${ficha.alvo}`)?.scrollIntoView({ block: "center" }); }, [ficha.alvo]);
  const hoje = hojeSP();
  const daAba = data.procuracoes.filter((p) => p.direcao === aba);
  const lista = filtrarProcuracoes(daAba, filtros, hoje);
  const cont = contadoresProcuracoes(daAba, hoje);
  const siglas = [...new Set(data.procuracoes.map((p) => p.sigla_outorgante).filter((s): s is string => !!s))].sort();
  const qc = useQueryClient();
  const escrita = useMutation({ mutationFn: async (fn: () => Promise<void>) => fn(), onSettled: () => qc.invalidateQueries({ queryKey: CHAVE_PROCURACOES }) });

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-semibold text-primary">Procurações</h1>
          <p className="mt-2 text-muted-foreground">Procurações outorgadas, recebidas e de associados, com situação calculada pela validade.</p>
        </div>
        <FormProcuracao direcao={aba} gatilho={<Button><Plus className="h-4 w-4" />Nova procuração</Button>} />
      </div>

      <Tabs value={aba} onValueChange={(v) => mudar(v as Direcao, filtros)} className="mt-6">
        <TabsList className="h-auto flex-wrap">
          {DIRECOES.map((d) => <TabsTrigger key={d.id} value={d.id}>{d.titulo} ({data.procuracoes.filter((p) => p.direcao === d.id).length})</TabsTrigger>)}
        </TabsList>
      </Tabs>

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Contador rotulo="Vigentes" valor={cont.vigentes} />
        <Contador rotulo="A vencer" valor={cont.aVencer} alerta />
        <Contador rotulo="Vencidas" valor={cont.vencidas} alerta />
        <Contador rotulo="Minutas" valor={cont.minutas} />
      </div>

      <div className="mt-6 grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-3">
        <div className="space-y-1"><Label htmlFor="p-sit">Situação</Label>
          <select id="p-sit" className={classeSelect} value={filtros.situacao ?? ""} onChange={(e) => mudar(aba, { ...filtros, situacao: e.target.value || undefined })}>
            <option value="">Todas</option>{SITUACOES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select></div>
        <div className="space-y-1"><Label htmlFor="p-txt">Outorgante / outorgado</Label>
          <Input id="p-txt" value={filtros.texto ?? ""} onChange={(e) => mudar(aba, { ...filtros, texto: e.target.value || undefined })} /></div>
        <div className="space-y-1"><Label htmlFor="p-sig">Sigla da sociedade</Label>
          <select id="p-sig" className={classeSelect} value={filtros.sigla ?? ""} onChange={(e) => mudar(aba, { ...filtros, sigla: e.target.value || undefined })}>
            <option value="">Todas</option>{siglas.map((s) => <option key={s} value={s}>{s}</option>)}
          </select></div>
      </div>

      {ficha.aviso && <p role="status" className="mt-4 rounded-md border border-amber-400/60 bg-amber-50 px-3 py-2 text-sm dark:bg-amber-950/30">{ficha.aviso}</p>}
      {escrita.error && <p role="alert" className="mt-4 text-sm text-destructive">{escrita.error.message}</p>}

      {lista.length === 0
        ? <div className="mt-8 rounded-lg border border-dashed px-5 py-6 text-sm text-muted-foreground">Nenhuma procuração nesta aba{Object.values(filtros).some(Boolean) ? " com esses filtros" : ""}.</div>
        : <ul className="mt-8 space-y-4">
          {lista.map((p) => {
            const sit = situacaoProcuracao(p, hoje);
            const obs = data.observacoes.filter((o) => o.procuracao_id === p.id);
            return (
              <li key={p.id} id={`procuracao-${p.id}`} aria-current={ficha.alvo === p.id ? "true" : undefined} className={`rounded-lg border bg-card p-5 ${sit === "Vencida" ? "border-destructive/50" : ""} ${ficha.alvo === p.id ? "ring-2 ring-accent" : ""}`}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${COR[sit]}`}>{sit}</span>
                      {divergeDoStatus(p, sit) && <span className="inline-flex items-center gap-1 text-xs text-muted-foreground" title="A situação calculada difere do status gravado">
                        <Info className="h-3.5 w-3.5" />Status gravado: {p.status}</span>}
                      {p.codigo && <span className="text-xs text-muted-foreground">{p.codigo}</span>}
                    </div>
                    <p className="mt-2 font-medium">{p.outorgante ?? "—"}{p.sigla_outorgante && <Badge variant="secondary" className="ml-2">{p.sigla_outorgante}</Badge>}</p>
                    <p className="text-sm text-muted-foreground">para {p.outorgado ?? "—"}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <FormProcuracao direcao={aba} atual={p} gatilho={<Button size="icon" variant="ghost" aria-label={`Editar procuração ${p.codigo ?? p.outorgado ?? ""}`}><Pencil className="h-4 w-4" /></Button>} />
                    {sit !== "Encerrada" && <Confirmar titulo="Encerrar procuração?" descricao="O status gravado passará a ser “encerrada”." acao="Encerrar"
                      aoConfirmar={() => escrita.mutate(async () => { checar(await supabase.from("procuracoes").update({ status: "encerrada" }).eq("id", p.id)); })}
                      gatilho={<Button size="sm" variant="outline"><Ban className="h-3.5 w-3.5" />Encerrar</Button>} />}
                  </div>
                </div>
                {p.poderes && <p className="mt-3 whitespace-pre-wrap text-sm">{p.poderes}</p>}
                <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
                  <Dado r="Emissão" v={formatarData(p.emissao)} />
                  <Dado r="Validade" v={p.validade ? formatarData(p.validade) : (p.validade_texto ?? "—")} />
                  <Dado r="Instrumento" v={p.instrumento ?? "—"} />
                  <Dado r="Limite" v={p.limite_texto ?? simNao(p.limite)} />
                  <Dado r="Substabelece" v={simNao(p.substabelece)} />
                  <Dado r="Irrevogável" v={simNao(p.irrevogavel)} />
                </dl>
                <div className="mt-4 border-t pt-4">
                  <Observacoes itens={obs} ocupado={escrita.isPending}
                    adicionar={(o) => escrita.mutate(async () => { checar(await supabase.from("procuracoes_observacoes").insert({ procuracao_id: p.id, ...o })); })}
                    excluir={(id) => escrita.mutate(async () => { checar(await supabase.from("procuracoes_observacoes").delete().eq("id", id)); })} />
                </div>
              </li>
            );
          })}
        </ul>}
    </main>
  );
}

function Dado({ r, v }: { r: string; v: ReactNode }) {
  return <div className="min-w-0"><dt className="text-xs uppercase tracking-wide text-muted-foreground">{r}</dt><dd className="break-words">{v}</dd></div>;
}

const TRI = [{ v: "", r: "—" }, { v: "true", r: "Sim" }, { v: "false", r: "Não" }];
const triParaBool = (v: string) => (v === "" ? null : v === "true");
const boolParaTri = (b: boolean | null | undefined) => (b == null ? "" : String(b));

function FormProcuracao({ direcao, atual, gatilho }: { direcao: Direcao; atual?: Procuracao; gatilho: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const qc = useQueryClient();
  const salvar = useMutation({
    mutationFn: async (v: TablesInsert<"procuracoes">) => {
      const r = atual ? await supabase.from("procuracoes").update(v).eq("id", atual.id) : await supabase.from("procuracoes").insert(v);
      if (r.error?.code === "23505") throw new Error("Já existe uma procuração com esse código.");
      checar(r);
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: CHAVE_PROCURACOES }); setAberto(false); },
  });
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget); const g = (k: string) => vazioParaNull(String(f.get(k) ?? ""));
    salvar.mutate({
      codigo: g("codigo"), direcao: g("direcao"), emissao: g("emissao"), instrumento: g("instrumento"), outorgante: g("outorgante"), sigla_outorgante: g("sigla_outorgante"),
      outorgado: g("outorgado"), poderes: g("poderes"), status: g("status"), validade: g("validade"), validade_texto: g("validade_texto"), limite_texto: g("limite_texto"),
      limite: triParaBool(String(f.get("limite") ?? "")), substabelece: triParaBool(String(f.get("substabelece") ?? "")), irrevogavel: triParaBool(String(f.get("irrevogavel") ?? "")),
    });
  };
  const t = ({ n, r, ...p }: { n: string; r: string; type?: string; required?: boolean; full?: boolean }) => (
    <div className={`space-y-1.5 ${p.full ? "sm:col-span-2" : ""}`}><Label htmlFor={`pf-${n}`}>{r}</Label>
      <Input id={`pf-${n}`} name={n} type={p.type ?? "text"} required={p.required} defaultValue={String((atual as Record<string, unknown> | undefined)?.[n] ?? "")} /></div>
  );
  const s = ({ n, r }: { n: "limite" | "substabelece" | "irrevogavel"; r: string }) => (
    <div className="space-y-1.5"><Label htmlFor={`pf-${n}`}>{r}</Label>
      <select id={`pf-${n}`} name={n} className={classeSelect} defaultValue={boolParaTri(atual?.[n])}>{TRI.map((o) => <option key={o.v} value={o.v}>{o.r}</option>)}</select></div>
  );
  return (
    <Dialog open={aberto} onOpenChange={(v) => { setAberto(v); salvar.reset(); }}>
      <DialogTrigger asChild>{gatilho}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle className="font-display text-primary">{atual ? "Editar procuração" : "Nova procuração"}</DialogTitle></DialogHeader>
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={enviar}>
          {t({ n: "codigo", r: "Código" })}
          <div className="space-y-1.5"><Label htmlFor="pf-direcao">Direção</Label>
            <select id="pf-direcao" name="direcao" className={classeSelect} defaultValue={atual?.direcao ?? direcao}>{DIRECOES.map((d) => <option key={d.id} value={d.id}>{d.titulo}</option>)}</select></div>
          {t({ n: "outorgante", r: "Outorgante", required: true })}{t({ n: "sigla_outorgante", r: "Sigla do outorgante" })}
          {t({ n: "outorgado", r: "Outorgado", required: true, full: true })}
          <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="pf-poderes">Poderes</Label><Textarea id="pf-poderes" name="poderes" rows={3} defaultValue={atual?.poderes ?? ""} /></div>
          {t({ n: "emissao", r: "Emissão", type: "date" })}{t({ n: "instrumento", r: "Instrumento" })}
          {t({ n: "validade", r: "Validade", type: "date" })}{t({ n: "validade_texto", r: "Validade (texto, quando não há data)" })}
          {s({ n: "limite", r: "Tem limite?" })}{t({ n: "limite_texto", r: "Limite (valor/texto)" })}
          {s({ n: "substabelece", r: "Substabelece" })}{s({ n: "irrevogavel", r: "Irrevogável" })}
          <div className="space-y-1.5"><Label htmlFor="pf-status">Status gravado</Label>
            <select id="pf-status" name="status" className={classeSelect} defaultValue={atual?.status ?? "vigente"}>
              {[...new Set(["vigente", "minuta", "encerrada", ...(atual?.status ? [atual.status] : [])])].map((s) => <option key={s} value={s}>{s}</option>)}
            </select></div>
          {salvar.error && <p role="alert" className="text-sm text-destructive sm:col-span-2">{salvar.error.message}</p>}
          <DialogFooter className="sm:col-span-2"><Button type="button" variant="ghost" onClick={() => setAberto(false)}>Cancelar</Button><Button type="submit" disabled={salvar.isPending}>Salvar</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
