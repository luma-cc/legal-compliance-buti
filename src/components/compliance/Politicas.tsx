import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { ExternalLink, FilePlus2, Lightbulb, Pencil, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from "@/integrations/supabase/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { Confirmar, classeSelect } from "@/components/societario/Comum";
import { useAbrirFicha } from "@/lib/abrir";
import { hojeSP } from "@/lib/societario/datas-sp";
import { formatarData } from "@/lib/societario/contratos-sociais";
import {
  CATEGORIAS, CHAVE_COMPLIANCE, complianceQuery, contadoresPoliticas, filtrarPoliticas, indexar, rotuloPapel, statusPolitica,
  type DadosCompliance, type FiltroPolitica, type Politica,
} from "@/lib/compliance/compliance";
import { Campo, Empresas, EtiquetaPolitica, SelectPapel, checar, vazio } from "./Comum";

function useEscrita() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: async (fn: () => Promise<void>) => fn(), onSettled: () => qc.invalidateQueries({ queryKey: CHAVE_COMPLIANCE }) });
}
async function gravarEmpresas(id: string, empresas: string[]) {
  checar(await supabase.from("compliance_politicas_empresas").delete().eq("politica_id", id));
  if (empresas.length) checar(await supabase.from("compliance_politicas_empresas").insert(empresas.map((s) => ({ politica_id: id, sociedade_id: s }))));
}
const mesAtual = () => hojeSP().slice(0, 7);

export function Politicas({ filtro, mudar, abrir, limparAbrir }: { filtro: FiltroPolitica; mudar: (f: FiltroPolitica) => void; abrir?: string | undefined; limparAbrir?: () => void }) {
  const { data } = useSuspenseQuery(complianceQuery);
  const hoje = hojeSP();
  const [ficha, setFicha] = useState<string | null>(null);
  const [form, setForm] = useState<{ p: Politica | null; sugestao: boolean } | null>(null);
  useAbrirFicha(abrir, data.politicas.map((p) => p.id), setFicha, limparAbrir);
  const c = contadoresPoliticas(data.politicas, hoje);
  const lista = filtrarPoliticas(data.politicas, filtro, hoje);
  const ix = indexar(data);
  const cont: { id: FiltroPolitica; rotulo: string; valor: number; alerta?: boolean }[] = [
    { id: "todas", rotulo: "Todas", valor: c.todas }, { id: "vigentes", rotulo: "Vigentes", valor: c.vigentes },
    { id: "vencidas", rotulo: "Revisão vencida", valor: c.vencidas, alerta: true }, { id: "revisao90", rotulo: "Revisão em 90 dias", valor: c.revisao90, alerta: true },
    { id: "sugeridas", rotulo: "Sugeridas", valor: c.sugeridas },
  ];
  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
        <div className="min-w-0"><h1 className="font-display text-3xl font-semibold text-primary">Políticas e normativos</h1>
          <p className="mt-2 text-muted-foreground">Políticas internas, versões e revisões periódicas.</p></div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => setForm({ p: null, sugestao: true })}><Lightbulb className="h-4 w-4" />Sugerir política</Button>
          <Button onClick={() => setForm({ p: null, sugestao: false })}><Plus className="h-4 w-4" />Nova política</Button>
        </div>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        {cont.map((x) => <button key={x.id} type="button" aria-pressed={filtro === x.id} onClick={() => mudar(x.id)}
          className={`rounded-lg border bg-card p-4 text-left transition hover:border-accent ${filtro === x.id ? "border-accent ring-1 ring-accent" : ""} ${x.alerta && x.valor > 0 ? "border-destructive/50" : ""}`}>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">{x.rotulo}</p>
          <p className={`mt-1 font-display text-2xl font-semibold ${x.alerta && x.valor > 0 ? "text-destructive" : "text-primary"}`}>{x.valor}</p>
        </button>)}
      </div>
      {lista.length === 0 ? <p className="mt-8 text-muted-foreground">Nenhuma política.</p> : <ul className="mt-6 divide-y rounded-lg border bg-card">
        {lista.map((p) => <li key={p.id}><button type="button" onClick={() => setFicha(p.id)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-left hover:bg-muted/50">
          <div className="min-w-0"><p className="truncate font-medium text-primary">{p.titulo}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{[p.categoria, p.versao_atual ? `Versão ${p.versao_atual}` : null, p.proxima_revisao ? `Revisão ${formatarData(p.proxima_revisao)}` : null, (ix.empPol.get(p.id) ?? []).map((s) => ix.sigla.get(s)).join(", ") || null].filter(Boolean).join(" · ")}</p></div>
          <EtiquetaPolitica s={statusPolitica(p, hoje)} />
        </button></li>)}
      </ul>}
      {form && <FormPolitica d={data} p={form.p} sugestao={form.sugestao} aoFechar={() => setForm(null)} />}
      <Ficha d={data} id={ficha} aoFechar={() => setFicha(null)} editar={(p) => setForm({ p, sugestao: p.sugestao })} />
    </main>
  );
}

function FormPolitica({ d, p, sugestao, aoFechar }: { d: DadosCompliance; p: Politica | null; sugestao: boolean; aoFechar: () => void }) {
  const ix = indexar(d);
  const [f, setF] = useState<Partial<Politica>>(p ?? { sugestao });
  const [emp, setEmp] = useState<string[]>(p ? ix.empPol.get(p.id) ?? [] : []);
  const escrita = useEscrita();
  const s = (x: Partial<Politica>) => setF((y) => ({ ...y, ...x }));
  const salvar = (e: FormEvent) => {
    e.preventDefault();
    const linha: TablesInsert<"compliance_politicas"> = {
      titulo: (f.titulo ?? "").trim(), categoria: f.categoria || null, norma_base: vazio(f.norma_base), sugestao: f.sugestao ?? false,
      justificativa_sugestao: vazio(f.justificativa_sugestao), proxima_revisao: f.proxima_revisao || null, responsavel_papel: f.responsavel_papel || null, arquivo_url: vazio(f.arquivo_url),
    };
    escrita.mutate(async () => {
      let id = p?.id;
      if (id) checar(await supabase.from("compliance_politicas").update(linha).eq("id", id));
      else { const r = await supabase.from("compliance_politicas").insert(linha).select("id").single(); checar(r); id = r.data!.id; }
      await gravarEmpresas(id, emp);
    }, { onSuccess: aoFechar });
  };
  return (
    <Dialog open onOpenChange={(v) => { if (!v) aoFechar(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>{p ? "Editar política" : f.sugestao ? "Sugerir política" : "Nova política"}</DialogTitle></DialogHeader>
        <form id="form-pol" onSubmit={salvar} className="grid gap-3 sm:grid-cols-2">
          <Campo id="po-tit" rotulo="Título" className="sm:col-span-2"><Input id="po-tit" required value={f.titulo ?? ""} onChange={(e) => s({ titulo: e.target.value })} /></Campo>
          <Campo id="po-cat" rotulo="Categoria"><select id="po-cat" className={classeSelect} value={f.categoria ?? ""} onChange={(e) => s({ categoria: e.target.value || null })}><option value="">—</option>{CATEGORIAS.map((c) => <option key={c}>{c}</option>)}</select></Campo>
          <Campo id="po-resp" rotulo="Responsável"><SelectPapel id="po-resp" valor={f.responsavel_papel ?? null} papeis={d.papeis} mudar={(v) => s({ responsavel_papel: v })} /></Campo>
          <Campo id="po-norma" rotulo="Norma base" className="sm:col-span-2"><Input id="po-norma" value={f.norma_base ?? ""} onChange={(e) => s({ norma_base: e.target.value })} /></Campo>
          {f.sugestao ? <Campo id="po-just" rotulo="Justificativa da sugestão" className="sm:col-span-2"><Textarea id="po-just" value={f.justificativa_sugestao ?? ""} onChange={(e) => s({ justificativa_sugestao: e.target.value })} /></Campo>
            : <Campo id="po-rev" rotulo="Próxima revisão"><Input id="po-rev" type="date" value={f.proxima_revisao ?? ""} onChange={(e) => s({ proxima_revisao: e.target.value || null })} /></Campo>}
          <Campo id="po-url" rotulo="Link do arquivo (SharePoint)" className="sm:col-span-2"><Input id="po-url" type="url" placeholder="https://…" value={f.arquivo_url ?? ""} onChange={(e) => s({ arquivo_url: e.target.value })} /></Campo>
          <div className="sm:col-span-2"><Empresas sociedades={d.sociedades} valor={emp} mudar={setEmp} /></div>
        </form>
        {escrita.isError && <p role="alert" className="text-sm text-destructive">{escrita.error.message}</p>}
        <DialogFooter><Button variant="outline" onClick={aoFechar}>Cancelar</Button><Button type="submit" form="form-pol" disabled={escrita.isPending}>Salvar</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Ficha({ d, id, aoFechar, editar }: { d: DadosCompliance; id: string | null; aoFechar: () => void; editar: (p: Politica) => void }) {
  const p = id ? d.politicas.find((x) => x.id === id) : undefined;
  const ix = indexar(d);
  const escrita = useEscrita();
  const [versao, setVersao] = useState<"registrar" | "criar" | null>(null);
  useEffect(() => { if (id && !p) aoFechar(); }, [id, p, aoFechar]);
  const versoes = p ? d.versoes.filter((v) => v.politica_id === p.id) : [];
  return (
    <Sheet open={!!p} onOpenChange={(v) => { if (!v) aoFechar(); }}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        {p && <>
          <SheetHeader><SheetTitle className="font-display text-primary">{p.titulo}</SheetTitle></SheetHeader>
          <div className="mt-2"><EtiquetaPolitica s={statusPolitica(p, hojeSP())} /></div>
          <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Categoria</dt><dd>{p.categoria ?? "—"}</dd>
            <dt className="text-muted-foreground">Norma base</dt><dd>{p.norma_base ?? "—"}</dd>
            <dt className="text-muted-foreground">Versão atual</dt><dd>{p.versao_atual ?? "—"}</dd>
            <dt className="text-muted-foreground">Próxima revisão</dt><dd>{p.proxima_revisao ? formatarData(p.proxima_revisao) : "—"}</dd>
            <dt className="text-muted-foreground">Responsável</dt><dd>{rotuloPapel(d.papeis, p.responsavel_papel)}</dd>
            <dt className="text-muted-foreground">Empresas</dt><dd>{(ix.empPol.get(p.id) ?? []).map((s) => ix.sigla.get(s)).join(", ") || "—"}</dd>
            {p.sugestao && <><dt className="text-muted-foreground">Justificativa</dt><dd className="whitespace-pre-wrap">{p.justificativa_sugestao ?? "—"}</dd></>}
          </dl>
          {p.arquivo_url && <a href={p.arquivo_url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm text-accent underline"><ExternalLink className="h-3.5 w-3.5" />Abrir arquivo</a>}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => editar(p)}><Pencil className="h-3.5 w-3.5" />Editar</Button>
            {p.sugestao ? <Button size="sm" onClick={() => setVersao("criar")}><FilePlus2 className="h-3.5 w-3.5" />Marcar como criada</Button>
              : <Button size="sm" onClick={() => setVersao("registrar")}><FilePlus2 className="h-3.5 w-3.5" />Registrar versão</Button>}
            <Confirmar titulo="Excluir política?" descricao="A política e seu histórico de versões serão apagados." acao="Excluir"
              aoConfirmar={() => escrita.mutate(async () => { checar(await supabase.from("compliance_politicas").delete().eq("id", p.id)); }, { onSuccess: aoFechar })}
              gatilho={<Button size="sm" variant="ghost" className="text-destructive"><Trash2 className="h-3.5 w-3.5" />Excluir</Button>} />
          </div>
          <h3 className="mt-6 font-display font-semibold text-primary">Histórico de versões ({versoes.length})</h3>
          {versoes.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Nenhuma versão registrada.</p> : <ol className="mt-2 space-y-2">
            {versoes.map((v) => <li key={v.id} className="rounded-md bg-muted/50 px-3 py-2 text-sm">
              <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{v.versao}</Badge><span>{v.data ? formatarData(v.data) : "—"}</span>
                {v.link && <a href={v.link} target="_blank" rel="noreferrer" className="ml-auto text-xs text-accent underline">Arquivo</a>}</div>
              {v.resumo && <p className="mt-1 whitespace-pre-wrap">{v.resumo}</p>}
              <p className="mt-1 text-xs text-muted-foreground">{[v.autor && `Autor: ${v.autor}`, v.aprovado_por && `Aprovado por: ${v.aprovado_por}`].filter(Boolean).join(" · ")}</p>
            </li>)}
          </ol>}
          {escrita.isError && <p role="alert" className="mt-2 text-sm text-destructive">{escrita.error.message}</p>}
          {versao && <RegistrarVersao p={p} criar={versao === "criar"} aoFechar={() => setVersao(null)} />}
        </>}
      </SheetContent>
    </Sheet>
  );
}

function RegistrarVersao({ p, criar, aoFechar }: { p: Politica; criar: boolean; aoFechar: () => void }) {
  const hoje = hojeSP();
  const [f, setF] = useState({ versao: mesAtual(), data: hoje, resumo: criar ? "Primeira versão" : "", autor: "", aprovado_por: "", link: p.arquivo_url ?? "", proxima_revisao: p.proxima_revisao ?? "" });
  const escrita = useEscrita();
  const s = (x: Partial<typeof f>) => setF((y) => ({ ...y, ...x }));
  const valida = /^\d{4}-(0[1-9]|1[0-2])$/.test(f.versao);
  return (
    <Dialog open onOpenChange={(v) => { if (!v) aoFechar(); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>{criar ? "Marcar como criada" : "Registrar versão"}</DialogTitle>
          <DialogDescription>{criar ? "A sugestão vira política, com esta primeira versão." : "Atualiza a versão atual e a próxima revisão."}</DialogDescription></DialogHeader>
        <form id="form-ver" className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); if (!valida) return; escrita.mutate(async () => {
          checar(await supabase.from("compliance_politicas_versoes").insert({ politica_id: p.id, versao: f.versao, data: f.data || null, resumo: vazio(f.resumo), autor: vazio(f.autor), aprovado_por: vazio(f.aprovado_por), link: vazio(f.link) }));
          checar(await supabase.from("compliance_politicas").update({ versao_atual: f.versao, proxima_revisao: f.proxima_revisao || null, ...(criar ? { sugestao: false } : {}), ...(f.link ? { arquivo_url: f.link } : {}) }).eq("id", p.id));
        }, { onSuccess: aoFechar }); }}>
          <Campo id="v-ver" rotulo="Versão (AAAA-MM)"><Input id="v-ver" required pattern="\d{4}-(0[1-9]|1[0-2])" value={f.versao} onChange={(e) => s({ versao: e.target.value })} /></Campo>
          <Campo id="v-data" rotulo="Data"><Input id="v-data" type="date" value={f.data} onChange={(e) => s({ data: e.target.value })} /></Campo>
          <Campo id="v-rev" rotulo="Próxima revisão"><Input id="v-rev" type="date" value={f.proxima_revisao} onChange={(e) => s({ proxima_revisao: e.target.value })} /></Campo>
          <Campo id="v-link" rotulo="Link do arquivo"><Input id="v-link" type="url" value={f.link} onChange={(e) => s({ link: e.target.value })} /></Campo>
          <Campo id="v-autor" rotulo="Autor"><Input id="v-autor" value={f.autor} onChange={(e) => s({ autor: e.target.value })} /></Campo>
          <Campo id="v-apr" rotulo="Aprovado por"><Input id="v-apr" value={f.aprovado_por} onChange={(e) => s({ aprovado_por: e.target.value })} /></Campo>
          <Campo id="v-res" rotulo="Resumo" className="sm:col-span-2"><Textarea id="v-res" value={f.resumo} onChange={(e) => s({ resumo: e.target.value })} /></Campo>
        </form>
        {escrita.isError && <p role="alert" className="text-sm text-destructive">{escrita.error.message}</p>}
        <DialogFooter><Button variant="outline" onClick={aoFechar}>Cancelar</Button><Button type="submit" form="form-ver" disabled={!valida || escrita.isPending}>Salvar</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
