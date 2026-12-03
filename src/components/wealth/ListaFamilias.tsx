import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAbrirFicha } from "@/lib/abrir";
import { CHAVE_WEALTH, ERRO_WEALTH, filtrarFamilias, proximoCodigo, resumoFamilia, wealthQuery } from "@/lib/wealth/wealth";
import { FichaFamilia } from "./FichaFamilia";
import { analisar, contarAlertas, entradaDe } from "@/lib/wealth/calculos";
import { AVISOS_PADRAO, aplicarTextosAlertas, resolver } from "@/lib/wealth/textos";
import { Txt, useTextos } from "./Estudo";

const R = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export function ListaFamilias({ abrir, limparAbrir }: { abrir?: string | undefined; limparAbrir?: () => void }) {
  const { data } = useSuspenseQuery(wealthQuery);
  const mapa = useTextos();
  const aviso = (k: string) => resolver(mapa, k, AVISOS_PADRAO[k] ?? "");
  const [busca, setBusca] = useState("");
  const [exemplos, setExemplos] = useState(false);
  const [abertoId, setAbertoId] = useState<string | null>(null);
  const [nova, setNova] = useState(false);
  const ficha = useAbrirFicha(abrir, data.familias.map((f) => f.id), setAbertoId, limparAbrir);
  const lista = filtrarFamilias(data.familias, busca, exemplos);
  const aberta = data.familias.find((f) => f.id === abertoId) ?? null;

  return (
    <main className="mx-auto max-w-7xl px-5 py-12">
      {ficha.aviso && <p role="status" className="mb-4 rounded-md border border-amber-400/60 bg-amber-50 px-3 py-2 text-sm dark:bg-amber-950/30">{ficha.aviso}</p>}
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-semibold text-primary">Famílias</h1>
          <p className="mt-2 text-muted-foreground"><Txt r={aviso("aviso.lista_cabecalho")} /></p>
        </div>
        <Button onClick={() => setNova(true)}><Plus className="h-4 w-4" />Nova família</Button>
      </div>


      <div className="mt-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar por nome" aria-label="Buscar por nome" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={exemplos} onChange={(e) => setExemplos(e.target.checked)} />Mostrar casos de exemplo</label>
      </div>

      {data.familias.length === 0 ? <p className="mt-10 text-muted-foreground"><Txt r={aviso("aviso.lista_vazia")} /></p>
        : lista.length === 0 ? <p className="mt-10 text-muted-foreground">Nenhuma família encontrada.</p> : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {lista.map((f) => {
            const r = resumoFamilia(data, f.id);
            const a = analisar(entradaDe(data, f));
            const n = contarAlertas(aplicarTextosAlertas(a.alertas, a, mapa));
            return (
              <button key={f.id} type="button" onClick={() => setAbertoId(f.id)} className="rounded-lg border bg-card p-4 text-left transition-colors hover:border-primary">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                  <div className="min-w-0"><p className="text-xs text-muted-foreground">{f.codigo}</p><p className="truncate font-display text-lg font-semibold text-primary">{f.nome}</p></div>
                  {f.exemplo && <Badge variant="secondary">exemplo</Badge>}
                </div>
                <p className="mt-1 truncate text-sm text-muted-foreground">Conduz: {f.responsavel || "—"}</p>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  <span>{r.membros} membro(s)</span><span>{r.bens} bem(ns)</span><span>Etapas {r.feitas}/{r.total}</span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 border-t pt-3 text-sm">
                  <div><p className="text-xs text-muted-foreground">Patrimônio do titular</p><p className="font-medium tabular-nums">{R(a.patrimonio)}</p></div>
                  <div><p className="text-xs text-muted-foreground">Custo do inventário</p><p className={`font-medium tabular-nums ${a.diagnostico.liquidezInsuficiente ? "text-destructive" : ""}`}>{R(a.diagnostico.custo)}</p></div>
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  {n.critico > 0 && <span className="rounded bg-destructive/10 px-1.5 py-0.5 font-semibold text-destructive">{n.critico} crítico(s)</span>}
                  {n.atencao > 0 && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">{n.atencao} de atenção</span>}
                </div>
              </button>
            );
          })}
        </div>
      )}
      {nova && <NovaFamilia codigos={data.familias.map((f) => f.codigo)} aoFechar={() => setNova(false)} aoCriar={(id) => { setNova(false); setAbertoId(id); }} />}
      <FichaFamilia familia={aberta} dados={data} aoFechar={() => setAbertoId(null)} />
    </main>
  );
}

function NovaFamilia({ codigos, aoFechar, aoCriar }: { codigos: string[]; aoFechar: () => void; aoCriar: (id: string) => void }) {
  const qc = useQueryClient();
  const criar = useMutation({
    mutationFn: async (v: { nome: string; responsavel: string | null; cliente_ref: string | null }) => {
      const r = await supabase.from("wealth_familias").insert({ ...v, codigo: proximoCodigo(codigos) }).select("id").single();
      if (r.error || !r.data) throw new Error(ERRO_WEALTH);
      return r.data.id;
    },
    onSuccess: async (id) => { await qc.invalidateQueries({ queryKey: CHAVE_WEALTH }); aoCriar(id); },
  });
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "").trim() || null;
    const nome = g("nome"); if (!nome) return;
    criar.mutate({ nome, responsavel: g("responsavel"), cliente_ref: g("cliente_ref") });
  }
  return (
    <Dialog open onOpenChange={(v) => { if (!v) aoFechar(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Nova família</DialogTitle></DialogHeader>
        <form id="form-familia" onSubmit={enviar} className="space-y-3">
          <p className="text-xs text-muted-foreground">Código: {proximoCodigo(codigos)}</p>
          <div className="space-y-1"><Label htmlFor="nf-nome">Nome da família</Label><Input id="nf-nome" name="nome" required /></div>
          <div className="space-y-1"><Label htmlFor="nf-resp">Quem conduz</Label><Input id="nf-resp" name="responsavel" placeholder="Equipe interna ou escritório externo" /></div>
          <div className="space-y-1"><Label htmlFor="nf-ref">Ficha KYC (opcional)</Label><Input id="nf-ref" name="cliente_ref" /></div>
          {criar.error && <p role="alert" className="text-sm text-destructive">{criar.error.message}</p>}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={aoFechar}>Cancelar</Button>
          <Button type="submit" form="form-familia" disabled={criar.isPending}>{criar.isPending ? "Criando…" : "Criar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
