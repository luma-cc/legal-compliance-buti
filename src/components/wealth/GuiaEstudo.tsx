import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { CalendarCheck, Pencil } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { hojeSP } from "@/lib/societario/datas-sp";
import { CHAVE_GUIA, guiaQuery, resolver, seloRevisao, type TemaGuia } from "@/lib/wealth/textos";
import { ERRO_WEALTH } from "@/lib/wealth/wealth";
import { Txt, useTextos } from "./Estudo";

export const AVISO_TEMA = "Tema não encontrado no guia.";
const ancora = (codigo: string) => `tema-${codigo}`;

export function GuiaEstudo({ tema, hoje = hojeSP() }: { tema?: string | undefined; hoje?: string }) {
  const { data: temas } = useSuspenseQuery(guiaQuery);
  const mapa = useTextos();
  const [editar, setEditar] = useState<TemaGuia | null>(null);
  const existe = !!tema && temas.some((t) => t.codigo === tema);
  useEffect(() => {
    if (existe && tema) document.getElementById(ancora(tema))?.scrollIntoView?.({ block: "start" });
  }, [existe, tema]);

  return (
    <main className="mx-auto max-w-5xl px-5 py-12">
      <h1 className="font-display text-3xl font-semibold text-primary">Guia de estudo</h1>
      <p className="mt-2 text-muted-foreground"><Txt r={resolver(mapa, "guia.cabecalho", "Temas de planejamento patrimonial e sucessório para estudo e revisão.")} /></p>
      {tema && !existe && <p role="status" className="mt-4 rounded-md border border-amber-400/60 bg-amber-50 px-3 py-2 text-sm dark:bg-amber-950/30">{AVISO_TEMA}</p>}
      {temas.length === 0 ? <p className="mt-10 text-muted-foreground">Nenhum tema cadastrado ainda.</p> : (
        <>
          <nav aria-label="Temas" className="mt-6 flex flex-wrap gap-2">
            {temas.map((t) => <a key={t.id} href={`#${ancora(t.codigo)}`} className="rounded-full border px-3 py-1 text-xs hover:border-primary hover:text-primary">{t.titulo}</a>)}
          </nav>
          <div className="mt-6 space-y-4">{temas.map((t) => <Cartao key={t.id} t={t} hoje={hoje} destacado={t.codigo === tema} aoEditar={() => setEditar(t)} />)}</div>
        </>
      )}
      {editar && <EditarTema t={editar} aoFechar={() => setEditar(null)} />}
    </main>
  );
}

function useSalvarTema() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<TemaGuia> }) => {
      const r = await supabase.from("wealth_guia_temas").update(patch).eq("id", id);
      if (r.error) throw new Error(ERRO_WEALTH);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: CHAVE_GUIA }),
  });
}

function Cartao({ t, hoje, destacado, aoEditar }: { t: TemaGuia; hoje: string; destacado: boolean; aoEditar: () => void }) {
  const [ver, setVer] = useState(false);
  const salvar = useSalvarTema();
  const selo = seloRevisao(t.revisado_em, hoje);
  return (
    <article id={ancora(t.codigo)} data-testid={`tema-${t.codigo}`} data-destacado={destacado || undefined}
      className={`scroll-mt-20 rounded-lg border bg-card p-5 ${destacado ? "border-2 border-primary" : ""}`}>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
        <h2 className="min-w-0 font-display text-xl font-semibold text-primary">{t.titulo}</h2>
        <span data-testid="selo-revisao" className={`justify-self-start rounded px-2 py-0.5 text-xs ${selo.tipo === "ok" ? "bg-muted text-muted-foreground" : "bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"}`}>{selo.texto}</span>
      </div>
      {t.resumo && <p className="mt-2 font-semibold">{t.resumo}</p>}
      {t.base_legal && <p className="mt-2 text-sm text-muted-foreground"><span className="font-medium">Base legal:</span> {t.base_legal}</p>}
      {t.explicacao && <p className="mt-2 whitespace-pre-line text-sm">{t.explicacao}</p>}
      {t.pergunta && (
        <div className="mt-3 rounded-md border bg-muted/30 p-3 text-sm">
          <p><span className="font-medium">Pergunta de revisão:</span> {t.pergunta}</p>
          {ver ? <p className="mt-2 whitespace-pre-line" data-testid="resposta">{t.resposta || "—"}</p>
            : <Button size="sm" variant="outline" className="mt-2" onClick={() => setVer(true)}>Ver resposta</Button>}
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={aoEditar}><Pencil className="h-4 w-4" />Editar tema</Button>
        <Button size="sm" variant="outline" disabled={salvar.isPending} onClick={() => salvar.mutate({ id: t.id, patch: { revisado_em: hoje } })}><CalendarCheck className="h-4 w-4" />Marcar como revisado hoje</Button>
      </div>
      {salvar.error && <p role="alert" className="mt-2 text-sm text-destructive">{salvar.error.message}</p>}
    </article>
  );
}

const CAMPOS: { k: "titulo" | "resumo" | "base_legal" | "explicacao" | "pergunta" | "resposta"; rotulo: string; longo?: boolean }[] = [
  { k: "titulo", rotulo: "Título" }, { k: "resumo", rotulo: "Resumo" }, { k: "base_legal", rotulo: "Base legal" },
  { k: "explicacao", rotulo: "Explicação", longo: true }, { k: "pergunta", rotulo: "Pergunta de revisão" }, { k: "resposta", rotulo: "Resposta", longo: true },
];
function EditarTema({ t, aoFechar }: { t: TemaGuia; aoFechar: () => void }) {
  const salvar = useSalvarTema();
  const [erro, setErro] = useState<string | null>(null);
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const g = (k: string) => String(fd.get(k) ?? "").trim() || null;
    const titulo = g("titulo"); if (!titulo) { setErro("Informe o título."); return; }
    const ordem = Number(g("ordem") ?? "0"); if (!Number.isInteger(ordem)) { setErro("Ordem deve ser um número inteiro."); return; }
    salvar.mutate({ id: t.id, patch: { titulo, resumo: g("resumo"), base_legal: g("base_legal"), explicacao: g("explicacao"), pergunta: g("pergunta"), resposta: g("resposta"), revisado_em: g("revisado_em"), ordem } }, { onSuccess: aoFechar });
  }
  return (
    <Dialog open onOpenChange={(v) => { if (!v) aoFechar(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Editar tema · {t.codigo}</DialogTitle></DialogHeader>
        <form id="form-tema" onSubmit={enviar} className="space-y-3">
          {CAMPOS.map(({ k, rotulo, longo }) => (
            <div key={k} className="space-y-1"><Label htmlFor={`gt-${k}`}>{rotulo}</Label>
              {longo ? <Textarea id={`gt-${k}`} name={k} rows={4} defaultValue={t[k] ?? ""} /> : <Input id={`gt-${k}`} name={k} defaultValue={t[k] ?? ""} />}</div>
          ))}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1"><Label htmlFor="gt-ordem">Ordem</Label><Input id="gt-ordem" name="ordem" inputMode="numeric" defaultValue={String(t.ordem)} /></div>
            <div className="space-y-1"><Label htmlFor="gt-rev">Revisado em</Label><Input id="gt-rev" name="revisado_em" type="date" defaultValue={t.revisado_em ?? ""} /></div>
          </div>
          {(erro || salvar.error) && <p role="alert" className="text-sm text-destructive">{erro ?? salvar.error?.message}</p>}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={aoFechar}>Cancelar</Button>
          <Button type="submit" form="form-tema" disabled={salvar.isPending}>{salvar.isPending ? "Salvando…" : "Salvar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
