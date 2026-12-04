import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { CalendarPlus, Check, ExternalLink, Link2, Pencil, Plus, RotateCcw, Trash2, Zap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from "@/integrations/supabase/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Confirmar, classeSelect } from "@/components/societario/Comum";
import { useAbrirFicha } from "@/lib/abrir";
import { hojeSP } from "@/lib/societario/datas-sp";
import { formatarData } from "@/lib/societario/contratos-sociais";
import {
  CHAVE_COMPLIANCE, FRENTES, GRUPOS_STATUS, NATUREZAS, ORGAOS, PERIODICIDADES, TIPOS, complianceQuery, gerarIcs, impedimentoFinalizar, indexar,
  prazoPadraoGeracao, rotuloPapel, sociedadeSugerida, rotuloFrente, AVISO_SEM_PERIODICIDADE, type Frente, statusOcorrencia, sugerirObrigacoes, sugerirProximoPrazo,
  type DadosCompliance, type Obrigacao, type Ocorrencia,
} from "@/lib/compliance/compliance";
import { Campo, Empresas, EtiquetaOcorrencia, SelectPapel, checar, vazio } from "./Comum";

export interface FiltrosAgenda {
  frente?: string | undefined; tipo?: string | undefined; periodicidade?: string | undefined; orgao?: string | undefined; natureza?: string | undefined;
  responsavel?: string | undefined; de?: string | undefined; ate?: string | undefined; tipoOc?: string | undefined; status?: string | undefined;
}
type RascunhoOc = Partial<Ocorrencia> & { empresas: string[] };

function useEscrita() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: async (fn: () => Promise<void>) => fn(), onSettled: () => qc.invalidateQueries({ queryKey: CHAVE_COMPLIANCE }) });
}
async function gravarEmpresas(tabela: "compliance_obrigacoes_empresas" | "compliance_ocorrencias_empresas", coluna: "obrigacao_id" | "ocorrencia_id", id: string, empresas: string[]) {
  checar(await supabase.from(tabela).delete().eq(coluna as never, id as never));
  if (empresas.length) checar(await supabase.from(tabela).insert(empresas.map((s) => ({ [coluna]: id, sociedade_id: s })) as never));
}

export function AgendaRegulatoria({ filtros, mudar, abrir, limparAbrir }: { filtros: FiltrosAgenda; mudar: (f: FiltrosAgenda) => void; abrir?: string | undefined; limparAbrir?: () => void }) {
  const { data } = useSuspenseQuery(complianceQuery);
  const hoje = hojeSP();
  const ix = useMemo(() => indexar(data), [data]);
  const escrita = useEscrita();
  const [editObrig, setEditObrig] = useState<Obrigacao | "nova" | null>(null);
  const [fichaObrig, setFichaObrig] = useState<string | null>(null);
  const [editOc, setEditOc] = useState<RascunhoOc | null>(null);
  const [finalizar, setFinalizar] = useState<Ocorrencia | null>(null);
  const [proxima, setProxima] = useState<{ oc: Ocorrencia; ob: Obrigacao; prazo: string } | null>(null);
  const [vincular, setVincular] = useState<Ocorrencia | null>(null);
  const [destaque, setDestaque] = useState<string | null>(null);
  const [avisoPeriodicidade, setAvisoPeriodicidade] = useState(false);

  const ids = [...data.ocorrencias.map((o) => o.id), ...data.obrigacoes.map((o) => o.id)];
  useAbrirFicha(abrir, ids, (id) => {
    if (ix.obrigPor.has(id)) setFichaObrig(id);
    else { setDestaque(id); setTimeout(() => document.getElementById(`ocorrencia-${id}`)?.scrollIntoView({ block: "center" }), 50); }
  }, () => { if (filtros.frente) mudar({ ...filtros, frente: undefined }); else limparAbrir?.(); });

  const frenteAtiva = FRENTES.find((f) => f.id === filtros.frente)?.id;
  const soc = frenteAtiva ? sociedadeSugerida(frenteAtiva, data.sociedades) : undefined;
  const daFrente = (f: string) => !frenteAtiva || f === frenteAtiva;
  const obrigacoes = data.obrigacoes.filter((o) => daFrente(o.frente)
    && (!filtros.tipo || o.tipo === filtros.tipo) && (!filtros.periodicidade || o.periodicidade === filtros.periodicidade)
    && (!filtros.orgao || o.orgaos.includes(filtros.orgao)) && (!filtros.natureza || o.natureza === filtros.natureza)
    && (!filtros.responsavel || o.responsavel_papel === filtros.responsavel));
  const ocorrencias = data.ocorrencias.filter((o) => {
    if (!daFrente(o.frente)) return false;
    if (filtros.de && (!o.prazo || o.prazo < filtros.de)) return false;
    if (filtros.ate && (!o.prazo || o.prazo > filtros.ate)) return false;
    if (filtros.tipoOc) { const ob = o.obrigacao_id ? ix.obrigPor.get(o.obrigacao_id) : undefined; if ((ob?.tipo ?? "avulsa") !== filtros.tipoOc) return false; }
    if (filtros.status && statusOcorrencia(o, hoje).grupo !== filtros.status) return false;
    return true;
  }).sort((a, b) => Number(a.finalizada) - Number(b.finalizada) || (a.prazo ?? "9999").localeCompare(b.prazo ?? "9999"));
  const set = (p: Partial<FiltrosAgenda>) => mudar({ ...filtros, ...p });
  const frenteAusente = soc === null;

  const gerarDe = (ob: Obrigacao) => setEditOc({ obrigacao_id: ob.id, frente: ob.frente, titulo: ob.titulo, norma: ob.norma_origem, prazo: prazoPadraoGeracao(ob, hoje), responsavel_papel: ob.responsavel_papel, origem: "gerada", empresas: ix.empObrig.get(ob.id) ?? [] });
  const aposFinalizar = (oc: Ocorrencia) => {
    const ob = oc.obrigacao_id ? ix.obrigPor.get(oc.obrigacao_id) : undefined;
    if (ob?.periodicidade === "a_definir") { setAvisoPeriodicidade(true); return; }
    const prazo = ob ? sugerirProximoPrazo(oc.prazo, ob.periodicidade, hoje) : null;
    if (ob && prazo) setProxima({ oc, ob, prazo });
  };
  const opc = (r: Record<string, string>) => Object.entries(r).map(([k, v]) => <option key={k} value={k}>{v}</option>);

  return (
    <main className="mx-auto max-w-7xl px-5 py-12">
      <h1 className="font-display text-3xl font-semibold text-primary">Agenda regulatória</h1>
      <p className="mt-2 text-muted-foreground">Obrigações recorrentes e suas ocorrências, por frente do grupo.</p>
      <Tabs value={filtros.frente ?? "todas"} onValueChange={(v) => set({ frente: v === "todas" ? undefined : v })} className="mt-6">
        <TabsList className="h-auto flex-wrap"><TabsTrigger value="todas">Todas</TabsTrigger>{FRENTES.map((f) => <TabsTrigger key={f.id} value={f.id}>{f.rotulo}</TabsTrigger>)}</TabsList>
      </Tabs>
      {avisoPeriodicidade && <div role="status" className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-accent bg-accent/10 p-3 text-sm"><span>{AVISO_SEM_PERIODICIDADE}.</span><Button size="sm" variant="ghost" onClick={() => setAvisoPeriodicidade(false)}>Fechar</Button></div>}
      {frenteAusente && <p role="status" className="mt-4 rounded-md border border-dashed p-3 text-sm text-muted-foreground">A sociedade desta frente ainda não está cadastrada em Contratos sociais.</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section aria-label="Obrigações" className="min-w-0 space-y-3">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <h2 className="font-display text-lg font-semibold text-primary">Obrigações ({obrigacoes.length})</h2>
            <Button size="sm" onClick={() => setEditObrig("nova")}><Plus className="h-4 w-4" />Nova</Button>
          </div>
          <div className="grid gap-2 rounded-lg border bg-card p-3 sm:grid-cols-2">
            <select aria-label="Tipo" className={classeSelect} value={filtros.tipo ?? ""} onChange={(e) => set({ tipo: e.target.value || undefined })}><option value="">Todos os tipos</option>{opc(TIPOS)}</select>
            <select aria-label="Periodicidade" className={classeSelect} value={filtros.periodicidade ?? ""} onChange={(e) => set({ periodicidade: e.target.value || undefined })}><option value="">Toda periodicidade</option>{opc(PERIODICIDADES)}</select>
            <select aria-label="Órgão" className={classeSelect} value={filtros.orgao ?? ""} onChange={(e) => set({ orgao: e.target.value || undefined })}><option value="">Todos os órgãos</option>{ORGAOS.map((o) => <option key={o}>{o}</option>)}</select>
            <select aria-label="Natureza" className={classeSelect} value={filtros.natureza ?? ""} onChange={(e) => set({ natureza: e.target.value || undefined })}><option value="">Toda natureza</option>{opc(NATUREZAS)}</select>
            <SelectPapel id="f-resp" valor={filtros.responsavel ?? null} papeis={data.papeis} mudar={(v) => set({ responsavel: v ?? undefined })} vazioRotulo="Todos os responsáveis" />
          </div>
          {obrigacoes.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma obrigação.</p> : <ul className="space-y-2">
            {obrigacoes.map((o) => <li key={o.id} className={`rounded-lg border bg-card p-3 ${o.ativa ? "" : "opacity-60"}`}>
              <button type="button" className="block w-full text-left" onClick={() => setFichaObrig(o.id)}>
                <p className="font-medium text-primary">{o.titulo}</p>
                <p className="mt-1 text-xs text-muted-foreground">{[rotuloFrente(o.frente), o.norma_origem, TIPOS[o.tipo as keyof typeof TIPOS], o.periodicidade ? PERIODICIDADES[o.periodicidade as keyof typeof PERIODICIDADES] : null, rotuloPapel(data.papeis, o.responsavel_papel)].filter(Boolean).join(" · ")}</p>
                <p className="mt-1 text-xs">Próximo prazo: <strong>{o.proximo_prazo ? formatarData(o.proximo_prazo) : "—"}</strong>{!o.ativa && " · inativa"}</p>
              </button>
              <div className="mt-2 flex flex-wrap gap-1">
                {(ix.empObrig.get(o.id) ?? []).map((s) => <Badge key={s} variant="outline">{ix.sigla.get(s)}</Badge>)}
                <span className="ml-auto flex gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setEditObrig(o)}><Pencil className="h-3.5 w-3.5" />Editar</Button>
                  <Button size="sm" variant="outline" onClick={() => gerarDe(o)}><Zap className="h-3.5 w-3.5" />Gerar ocorrência</Button>
                </span>
              </div>
            </li>)}
          </ul>}
        </section>

        <section aria-label="Ocorrências" className="min-w-0 space-y-3">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <h2 className="font-display text-lg font-semibold text-primary">Ocorrências ({ocorrencias.length})</h2>
            <Button size="sm" onClick={() => setEditOc({ origem: "manual", frente: frenteAtiva ?? "gestora", prazo: hoje, empresas: (() => { const e = sociedadeSugerida(frenteAtiva ?? "gestora", data.sociedades); return e ? [e] : []; })() })}><Plus className="h-4 w-4" />Nova ocorrência avulsa</Button>
          </div>
          <div className="grid gap-2 rounded-lg border bg-card p-3 sm:grid-cols-4">
            <Input aria-label="Prazo de" type="date" value={filtros.de ?? ""} onChange={(e) => set({ de: e.target.value || undefined })} />
            <Input aria-label="Prazo até" type="date" value={filtros.ate ?? ""} onChange={(e) => set({ ate: e.target.value || undefined })} />
            <select aria-label="Tipo da ocorrência" className={classeSelect} value={filtros.tipoOc ?? ""} onChange={(e) => set({ tipoOc: e.target.value || undefined })}><option value="">Todos os tipos</option>{opc(TIPOS)}<option value="avulsa">Avulsa</option></select>
            <select aria-label="Status" className={classeSelect} value={filtros.status ?? ""} onChange={(e) => set({ status: e.target.value || undefined })}><option value="">Todos os status</option>{GRUPOS_STATUS.map((g) => <option key={g.id} value={g.id}>{g.rotulo}</option>)}</select>
          </div>
          {ocorrencias.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma ocorrência.</p> : <ul className="grid gap-3 xl:grid-cols-2">
            {ocorrencias.map((o) => <CartaoOcorrencia key={o.id} o={o} d={data} destaque={destaque === o.id}
              editar={() => setEditOc({ ...o, empresas: ix.empOcorr.get(o.id) ?? [] })} finalizar={() => setFinalizar(o)} vincular={() => setVincular(o)}
              mudar={(patch) => escrita.mutate(async () => { checar(await supabase.from("compliance_ocorrencias").update(patch).eq("id", o.id)); })}
              excluir={() => escrita.mutate(async () => { checar(await supabase.from("compliance_ocorrencias").delete().eq("id", o.id)); })} />)}
          </ul>}
          {escrita.isError && <p role="alert" className="text-sm text-destructive">{escrita.error.message}</p>}
        </section>
      </div>

      {editObrig && <FormObrigacao d={data} ob={editObrig === "nova" ? null : editObrig} aoFechar={() => setEditObrig(null)} padraoFrente={frenteAtiva ?? "gestora"} />}
      {editOc && <FormOcorrencia d={data} r={editOc} aoFechar={() => setEditOc(null)} />}
      {finalizar && <DialogoFinalizar oc={finalizar} aoFechar={() => setFinalizar(null)} aoFinalizar={(oc) => { setFinalizar(null); aposFinalizar(oc); }} />}
      {proxima && <DialogoProxima {...proxima} empresas={ix.empOcorr.get(proxima.oc.id) ?? []} aoFechar={() => setProxima(null)} />}
      {vincular && <DialogoVincular oc={vincular} obrigacoes={data.obrigacoes} aoFechar={() => setVincular(null)} />}
      <FichaObrigacao d={data} id={fichaObrig} aoFechar={() => setFichaObrig(null)} />
    </main>
  );
}

function CartaoOcorrencia({ o, d, destaque, editar, finalizar, vincular, mudar, excluir }: {
  o: Ocorrencia; d: DadosCompliance; destaque: boolean; editar: () => void; finalizar: () => void; vincular: () => void;
  mudar: (p: Partial<Ocorrencia>) => void; excluir: () => void;
}) {
  const s = statusOcorrencia(o, hojeSP());
  const ix = indexar(d);
  const baixarIcs = () => {
    const txt = gerarIcs(o); if (!txt) return;
    const url = URL.createObjectURL(new Blob([txt], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `compliance-${o.prazo}.ics`; a.click(); URL.revokeObjectURL(url);
  };
  return (
    <li id={`ocorrencia-${o.id}`} className={`flex flex-col gap-2 rounded-lg border bg-card p-3 text-sm ${destaque ? "ring-2 ring-accent" : ""}`}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2"><p className="min-w-0 font-medium text-primary">{o.titulo}</p><EtiquetaOcorrencia s={s} /></div>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-xs">
        <dt className="text-muted-foreground">Frente</dt><dd>{rotuloFrente(o.frente)}</dd>
        <dt className="text-muted-foreground">Prazo</dt><dd>{o.prazo ? formatarData(o.prazo) : "—"}</dd>
        <dt className="text-muted-foreground">Responsável</dt><dd>{rotuloPapel(d.papeis, o.responsavel_papel)}</dd>
        <dt className="text-muted-foreground">Norma</dt><dd className="break-words">{o.norma ?? "—"}</dd>
        {o.motivo_evidencia && <><dt className="text-muted-foreground">Motivo/evidência</dt><dd className="whitespace-pre-wrap break-words">{o.motivo_evidencia}</dd></>}
      </dl>
      <div className="flex flex-wrap gap-1">{(ix.empOcorr.get(o.id) ?? []).map((x) => <Badge key={x} variant="outline">{ix.sigla.get(x)}</Badge>)}{!o.obrigacao_id && <Badge variant="secondary">Sem vínculo</Badge>}</div>
      {o.evidencia_url && <a href={o.evidencia_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-accent underline"><ExternalLink className="h-3 w-3" />Evidência</a>}
      {!o.finalizada && <div className="flex items-center gap-2 text-xs"><span>Cumprido?</span>
        <Button size="sm" variant={o.cumprido === true ? "default" : "outline"} className="h-7" onClick={() => mudar({ cumprido: o.cumprido === true ? null : true })}>Sim</Button>
        <Button size="sm" variant={o.cumprido === false ? "default" : "outline"} className="h-7" onClick={() => mudar({ cumprido: o.cumprido === false ? null : false })}>Não</Button>
      </div>}
      <div className="mt-auto flex flex-wrap gap-1 border-t pt-2">
        <Button size="sm" variant="ghost" onClick={editar}><Pencil className="h-3.5 w-3.5" />Editar</Button>
        {o.finalizada ? <Button size="sm" variant="ghost" onClick={() => mudar({ finalizada: false })}><RotateCcw className="h-3.5 w-3.5" />Reabrir</Button>
          : <Button size="sm" variant="ghost" onClick={finalizar}><Check className="h-3.5 w-3.5" />Finalizar</Button>}
        {!o.obrigacao_id && <Button size="sm" variant="ghost" onClick={vincular}><Link2 className="h-3.5 w-3.5" />Vincular a uma obrigação</Button>}
        {o.prazo && <Button size="sm" variant="ghost" onClick={baixarIcs} aria-label="Baixar convite .ics"><CalendarPlus className="h-3.5 w-3.5" />.ics</Button>}
        <Confirmar titulo="Excluir ocorrência?" descricao="A ocorrência será apagada definitivamente." acao="Excluir" aoConfirmar={excluir}
          gatilho={<Button size="sm" variant="ghost" className="text-destructive"><Trash2 className="h-3.5 w-3.5" />Excluir</Button>} />
      </div>
    </li>
  );
}

function FormObrigacao({ d, ob, aoFechar, padraoFrente }: { d: DadosCompliance; ob: Obrigacao | null; aoFechar: () => void; padraoFrente: Frente }) {
  const ix = indexar(d);
  const sugerida = sociedadeSugerida(padraoFrente, d.sociedades);
  const padraoEmpresas = sugerida ? [sugerida] : [];
  const [f, setF] = useState<Partial<Obrigacao>>(ob ?? { frente: padraoFrente, natureza: "regulatoria", tipo: "periodica", periodicidade: "anual", orgaos: [], ativa: true, ordem: 0 });
  const [emp, setEmp] = useState<string[]>(ob ? ix.empObrig.get(ob.id) ?? [] : padraoEmpresas);
  const escrita = useEscrita();
  const s = (p: Partial<Obrigacao>) => setF((x) => ({ ...x, ...p }));
  const salvar = (e: FormEvent) => {
    e.preventDefault();
    const linha: TablesInsert<"compliance_obrigacoes"> = {
      titulo: (f.titulo ?? "").trim(), frente: f.frente ?? "gestora", norma_origem: vazio(f.norma_origem), orgaos: f.orgaos ?? [], natureza: f.natureza ?? "regulatoria", tipo: f.tipo ?? "periodica",
      periodicidade: f.periodicidade || null, regra_prazo: vazio(f.regra_prazo), proximo_prazo: f.proximo_prazo || null, responsavel_papel: f.responsavel_papel || null,
      descricao: vazio(f.descricao), ativa: f.ativa ?? true, ordem: Number(f.ordem) || 0,
    };
    escrita.mutate(async () => {
      let id = ob?.id;
      if (id) checar(await supabase.from("compliance_obrigacoes").update(linha).eq("id", id));
      else { const r = await supabase.from("compliance_obrigacoes").insert(linha).select("id").single(); checar(r); id = r.data!.id; }
      await gravarEmpresas("compliance_obrigacoes_empresas", "obrigacao_id", id, emp);
    }, { onSuccess: aoFechar });
  };
  return (
    <Dialog open onOpenChange={(v) => { if (!v) aoFechar(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>{ob ? "Editar obrigação" : "Nova obrigação"}</DialogTitle></DialogHeader>
        <form id="form-obrig" onSubmit={salvar} className="grid gap-3 sm:grid-cols-2">
          <Campo id="ob-tit" rotulo="Título" className="sm:col-span-2"><Input id="ob-tit" required value={f.titulo ?? ""} onChange={(e) => s({ titulo: e.target.value })} /></Campo>
          <Campo id="ob-frente" rotulo="Frente"><SelectFrente id="ob-frente" valor={f.frente ?? "gestora"} mudar={(v) => { s({ frente: v }); const e = sociedadeSugerida(v, d.sociedades); if (e) setEmp([e]); }} /></Campo>
          <Campo id="ob-norma" rotulo="Norma de origem"><Input id="ob-norma" placeholder="Res. CVM 21, art. 25" value={f.norma_origem ?? ""} onChange={(e) => s({ norma_origem: e.target.value })} /></Campo>
          <fieldset className="space-y-1 sm:col-span-2"><legend className="text-sm font-medium">Órgãos</legend>
            <div className="flex flex-wrap gap-3 text-sm">{ORGAOS.map((o) => <label key={o} className="flex items-center gap-1.5"><input type="checkbox" checked={(f.orgaos ?? []).includes(o)} onChange={(e) => s({ orgaos: e.target.checked ? [...(f.orgaos ?? []), o] : (f.orgaos ?? []).filter((x) => x !== o) })} />{o}</label>)}</div>
          </fieldset>
          <Campo id="ob-nat" rotulo="Natureza"><select id="ob-nat" className={classeSelect} value={f.natureza ?? ""} onChange={(e) => s({ natureza: e.target.value })}>{Object.entries(NATUREZAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
          <Campo id="ob-tipo" rotulo="Tipo"><select id="ob-tipo" className={classeSelect} value={f.tipo ?? ""} onChange={(e) => s({ tipo: e.target.value })}>{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
          <Campo id="ob-per" rotulo="Periodicidade"><select id="ob-per" className={classeSelect} value={f.periodicidade ?? ""} onChange={(e) => s({ periodicidade: e.target.value || null })}><option value="">—</option>{Object.entries(PERIODICIDADES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
          <Campo id="ob-prox" rotulo="Próximo prazo"><Input id="ob-prox" type="date" value={f.proximo_prazo ?? ""} onChange={(e) => s({ proximo_prazo: e.target.value || null })} /></Campo>
          <Campo id="ob-regra" rotulo="Regra de prazo" className="sm:col-span-2"><Input id="ob-regra" placeholder="Até o último dia útil de março" value={f.regra_prazo ?? ""} onChange={(e) => s({ regra_prazo: e.target.value })} /></Campo>
          <Campo id="ob-resp" rotulo="Responsável"><SelectPapel id="ob-resp" valor={f.responsavel_papel ?? null} papeis={d.papeis} mudar={(v) => s({ responsavel_papel: v })} /></Campo>
          <Campo id="ob-ordem" rotulo="Ordem"><Input id="ob-ordem" type="number" value={f.ordem ?? 0} onChange={(e) => s({ ordem: Number(e.target.value) })} /></Campo>
          <Campo id="ob-desc" rotulo="Descrição" className="sm:col-span-2"><Textarea id="ob-desc" value={f.descricao ?? ""} onChange={(e) => s({ descricao: e.target.value })} /></Campo>
          <div className="sm:col-span-2"><Empresas sociedades={d.sociedades} valor={emp} mudar={setEmp} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.ativa ?? true} onChange={(e) => s({ ativa: e.target.checked })} />Ativa</label>
        </form>
        {escrita.isError && <p role="alert" className="text-sm text-destructive">{escrita.error.message}</p>}
        <DialogFooter><Button variant="outline" onClick={aoFechar}>Cancelar</Button><Button type="submit" form="form-obrig" disabled={escrita.isPending}>Salvar</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FormOcorrencia({ d, r, aoFechar }: { d: DadosCompliance; r: RascunhoOc; aoFechar: () => void }) {
  const [f, setF] = useState<RascunhoOc>(r);
  const escrita = useEscrita();
  const s = (p: Partial<RascunhoOc>) => setF((x) => ({ ...x, ...p }));
  const salvar = (e: FormEvent) => {
    e.preventDefault();
    const linha = {
      titulo: (f.titulo ?? "").trim(), frente: f.frente ?? "gestora", norma: vazio(f.norma), prazo: f.prazo || null, responsavel_papel: f.responsavel_papel || null,
      cumprido: f.cumprido ?? null, motivo_evidencia: vazio(f.motivo_evidencia), evidencia_url: vazio(f.evidencia_url),
    };
    escrita.mutate(async () => {
      let id = f.id;
      if (id) checar(await supabase.from("compliance_ocorrencias").update(linha).eq("id", id));
      else {
        const res = await supabase.from("compliance_ocorrencias").insert({ ...linha, obrigacao_id: f.obrigacao_id ?? null, origem: f.origem ?? "manual" }).select("id").single();
        checar(res); id = res.data!.id;
      }
      await gravarEmpresas("compliance_ocorrencias_empresas", "ocorrencia_id", id, f.empresas);
    }, { onSuccess: aoFechar });
  };
  const ob = f.obrigacao_id ? d.obrigacoes.find((o) => o.id === f.obrigacao_id) : undefined;
  return (
    <Dialog open onOpenChange={(v) => { if (!v) aoFechar(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>{f.id ? "Editar ocorrência" : ob ? "Gerar ocorrência" : "Nova ocorrência avulsa"}</DialogTitle>
          {ob && <DialogDescription>Obrigação: {ob.titulo}</DialogDescription>}</DialogHeader>
        <form id="form-oc" onSubmit={salvar} className="grid gap-3 sm:grid-cols-2">
          <Campo id="oc-tit" rotulo="Título" className="sm:col-span-2"><Input id="oc-tit" required value={f.titulo ?? ""} onChange={(e) => s({ titulo: e.target.value })} /></Campo>
          <Campo id="oc-norma" rotulo="Norma" className="sm:col-span-2"><Input id="oc-norma" value={f.norma ?? ""} onChange={(e) => s({ norma: e.target.value })} /></Campo>
          <Campo id="oc-frente" rotulo="Frente"><SelectFrente id="oc-frente" valor={f.frente ?? "gestora"} mudar={(v) => { const e = sociedadeSugerida(v, d.sociedades); s({ frente: v, ...(e ? { empresas: [e] } : {}) }); }} /></Campo>
          <Campo id="oc-prazo" rotulo="Prazo"><Input id="oc-prazo" type="date" value={f.prazo ?? ""} onChange={(e) => s({ prazo: e.target.value || null })} /></Campo>
          <Campo id="oc-resp" rotulo="Responsável"><SelectPapel id="oc-resp" valor={f.responsavel_papel ?? null} papeis={d.papeis} mudar={(v) => s({ responsavel_papel: v })} /></Campo>
          <Campo id="oc-cump" rotulo="Cumprido?"><select id="oc-cump" className={classeSelect} value={f.cumprido == null ? "" : String(f.cumprido)} onChange={(e) => s({ cumprido: e.target.value === "" ? null : e.target.value === "true" })}>
            <option value="">—</option><option value="true">Sim</option><option value="false">Não</option></select></Campo>
          <Campo id="oc-url" rotulo="Link da evidência (SharePoint)"><Input id="oc-url" type="url" placeholder="https://…" value={f.evidencia_url ?? ""} onChange={(e) => s({ evidencia_url: e.target.value })} /></Campo>
          <Campo id="oc-mot" rotulo="Motivo / evidência" className="sm:col-span-2"><Textarea id="oc-mot" value={f.motivo_evidencia ?? ""} onChange={(e) => s({ motivo_evidencia: e.target.value })} /></Campo>
          <div className="sm:col-span-2"><Empresas sociedades={d.sociedades} valor={f.empresas} mudar={(v) => s({ empresas: v })} /></div>
        </form>
        {escrita.isError && <p role="alert" className="text-sm text-destructive">{escrita.error.message}</p>}
        <DialogFooter><Button variant="outline" onClick={aoFechar}>Cancelar</Button><Button type="submit" form="form-oc" disabled={escrita.isPending}>Salvar</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DialogoFinalizar({ oc, aoFechar, aoFinalizar }: { oc: Ocorrencia; aoFechar: () => void; aoFinalizar: (oc: Ocorrencia) => void }) {
  const [cumprido, setCumprido] = useState<boolean | null>(oc.cumprido);
  const [motivo, setMotivo] = useState(oc.motivo_evidencia ?? "");
  const escrita = useEscrita();
  const impedimento = impedimentoFinalizar({ cumprido, motivo_evidencia: motivo });
  return (
    <Dialog open onOpenChange={(v) => { if (!v) aoFechar(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Finalizar ocorrência</DialogTitle><DialogDescription>{oc.titulo}</DialogDescription></DialogHeader>
        <div className="space-y-3">
          <Campo id="fin-c" rotulo="Cumprido?"><select id="fin-c" className={classeSelect} value={cumprido == null ? "" : String(cumprido)} onChange={(e) => setCumprido(e.target.value === "" ? null : e.target.value === "true")}>
            <option value="">—</option><option value="true">Sim</option><option value="false">Não</option></select></Campo>
          <Campo id="fin-m" rotulo="Motivo / evidência"><Textarea id="fin-m" value={motivo} onChange={(e) => setMotivo(e.target.value)} /></Campo>
          {impedimento && <p className="text-sm text-muted-foreground">{impedimento}</p>}
          {escrita.isError && <p role="alert" className="text-sm text-destructive">{escrita.error.message}</p>}
        </div>
        <DialogFooter><Button variant="outline" onClick={aoFechar}>Cancelar</Button>
          <Button disabled={!!impedimento || escrita.isPending} onClick={() => escrita.mutate(async () => {
            checar(await supabase.from("compliance_ocorrencias").update({ cumprido, motivo_evidencia: vazio(motivo), finalizada: true }).eq("id", oc.id));
          }, { onSuccess: () => aoFinalizar({ ...oc, cumprido, motivo_evidencia: vazio(motivo), finalizada: true }) })}>Finalizar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DialogoProxima({ oc, ob, prazo: sugerido, empresas, aoFechar }: { oc: Ocorrencia; ob: Obrigacao; prazo: string; empresas: string[]; aoFechar: () => void }) {
  const [prazo, setPrazo] = useState(sugerido);
  const escrita = useEscrita();
  return (
    <Dialog open onOpenChange={(v) => { if (!v) aoFechar(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Gerar a próxima ocorrência?</DialogTitle>
          <DialogDescription>{ob.titulo} · {PERIODICIDADES[ob.periodicidade as keyof typeof PERIODICIDADES]}{ob.regra_prazo ? ` · Regra: ${ob.regra_prazo}` : ""}</DialogDescription></DialogHeader>
        <Campo id="prox-p" rotulo="Prazo sugerido"><Input id="prox-p" type="date" required value={prazo} onChange={(e) => setPrazo(e.target.value)} /></Campo>
        {escrita.isError && <p role="alert" className="text-sm text-destructive">{escrita.error.message}</p>}
        <DialogFooter><Button variant="outline" onClick={aoFechar}>Agora não</Button>
          <Button disabled={!prazo || escrita.isPending} onClick={() => escrita.mutate(async () => {
            const r = await supabase.from("compliance_ocorrencias").insert({ obrigacao_id: ob.id, frente: ob.frente, titulo: ob.titulo, norma: ob.norma_origem ?? oc.norma, prazo, responsavel_papel: ob.responsavel_papel ?? oc.responsavel_papel, origem: "gerada" }).select("id").single();
            checar(r);
            await gravarEmpresas("compliance_ocorrencias_empresas", "ocorrencia_id", r.data!.id, empresas);
            checar(await supabase.from("compliance_obrigacoes").update({ proximo_prazo: prazo }).eq("id", ob.id));
          }, { onSuccess: aoFechar })}>Gerar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DialogoVincular({ oc, obrigacoes, aoFechar }: { oc: Ocorrencia; obrigacoes: Obrigacao[]; aoFechar: () => void }) {
  const sugestoes = sugerirObrigacoes(oc.titulo, obrigacoes);
  const [escolha, setEscolha] = useState(sugestoes[0]?.obrigacao.id ?? "");
  const escrita = useEscrita();
  return (
    <Dialog open onOpenChange={(v) => { if (!v) aoFechar(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Vincular a uma obrigação</DialogTitle><DialogDescription>{oc.titulo}</DialogDescription></DialogHeader>
        {sugestoes.length > 0 && <div className="space-y-1 text-sm"><p className="font-medium">Sugestões por semelhança</p>
          {sugestoes.map((x) => <label key={x.obrigacao.id} className="flex items-center gap-2"><input type="radio" name="vinc" checked={escolha === x.obrigacao.id} onChange={() => setEscolha(x.obrigacao.id)} />{x.obrigacao.titulo}</label>)}</div>}
        <Campo id="vinc-sel" rotulo="Ou escolha qualquer obrigação"><select id="vinc-sel" className={classeSelect} value={escolha} onChange={(e) => setEscolha(e.target.value)}>
          <option value="">—</option>{obrigacoes.map((o) => <option key={o.id} value={o.id}>{o.titulo}</option>)}</select></Campo>
        {escrita.isError && <p role="alert" className="text-sm text-destructive">{escrita.error.message}</p>}
        <DialogFooter><Button variant="outline" onClick={aoFechar}>Cancelar</Button>
          <Button disabled={!escolha || escrita.isPending} onClick={() => escrita.mutate(async () => { checar(await supabase.from("compliance_ocorrencias").update({ obrigacao_id: escolha }).eq("id", oc.id)); }, { onSuccess: aoFechar })}>Vincular</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FichaObrigacao({ d, id, aoFechar }: { d: DadosCompliance; id: string | null; aoFechar: () => void }) {
  const ob = id ? d.obrigacoes.find((o) => o.id === id) : undefined;
  const hoje = hojeSP();
  const ix = indexar(d);
  const historico = ob ? d.ocorrencias.filter((o) => o.obrigacao_id === ob.id).sort((a, b) => (b.prazo ?? "").localeCompare(a.prazo ?? "")) : [];
  useEffect(() => { if (id && !ob) aoFechar(); }, [id, ob, aoFechar]);
  return (
    <Sheet open={!!ob} onOpenChange={(v) => { if (!v) aoFechar(); }}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        {ob && <>
          <SheetHeader><SheetTitle className="font-display text-primary">{ob.titulo}</SheetTitle></SheetHeader>
          <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Frente</dt><dd>{rotuloFrente(ob.frente)}</dd>
            <dt className="text-muted-foreground">Norma</dt><dd>{ob.norma_origem ?? "—"}</dd>
            <dt className="text-muted-foreground">Órgãos</dt><dd>{ob.orgaos.join(", ") || "—"}</dd>
            <dt className="text-muted-foreground">Natureza</dt><dd>{NATUREZAS[ob.natureza as keyof typeof NATUREZAS]}</dd>
            <dt className="text-muted-foreground">Tipo</dt><dd>{TIPOS[ob.tipo as keyof typeof TIPOS]}</dd>
            <dt className="text-muted-foreground">Periodicidade</dt><dd>{ob.periodicidade ? PERIODICIDADES[ob.periodicidade as keyof typeof PERIODICIDADES] : "—"}</dd>
            <dt className="text-muted-foreground">Regra de prazo</dt><dd>{ob.regra_prazo ?? "—"}</dd>
            <dt className="text-muted-foreground">Próximo prazo</dt><dd>{ob.proximo_prazo ? formatarData(ob.proximo_prazo) : "—"}</dd>
            <dt className="text-muted-foreground">Responsável</dt><dd>{rotuloPapel(d.papeis, ob.responsavel_papel)}</dd>
            <dt className="text-muted-foreground">Empresas</dt><dd>{(ix.empObrig.get(ob.id) ?? []).map((s) => ix.sigla.get(s)).join(", ") || "—"}</dd>
          </dl>
          {ob.descricao && <p className="mt-3 whitespace-pre-wrap text-sm">{ob.descricao}</p>}
          <h3 className="mt-6 font-display font-semibold text-primary">Histórico de ocorrências ({historico.length})</h3>
          {historico.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Nenhuma ocorrência ainda.</p> : <ul className="mt-2 space-y-2">
            {historico.map((o) => <li key={o.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md bg-muted/50 px-3 py-2 text-sm">
              <span className="min-w-0">{o.prazo ? formatarData(o.prazo) : "Sem prazo"}{o.motivo_evidencia ? ` — ${o.motivo_evidencia}` : ""}</span>
              <EtiquetaOcorrencia s={statusOcorrencia(o, hoje)} />
            </li>)}
          </ul>}
        </>}
      </SheetContent>
    </Sheet>
  );
}

function SelectFrente({ id, valor, mudar }: { id: string; valor: string; mudar: (v: Frente) => void }) {
  return <select id={id} className={classeSelect} value={valor} onChange={(e) => mudar(e.target.value as Frente)}>{FRENTES.map((f) => <option key={f.id} value={f.id}>{f.rotulo}</option>)}</select>;
}
