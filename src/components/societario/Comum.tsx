import { useState, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatarData } from "@/lib/societario/contratos-sociais";
import { hojeSP } from "@/lib/societario/datas-sp";

export const classeSelect = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";

export function Confirmar({ gatilho, titulo, descricao, acao, aoConfirmar }: {
  gatilho: ReactNode; titulo: string; descricao: string; acao: string; aoConfirmar: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{gatilho}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{titulo}</AlertDialogTitle><AlertDialogDescription>{descricao}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={aoConfirmar}>{acao}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export interface Obs { id: string; data: string | null; texto: string | null }

/** Histórico de observações em ordem cronológica, com inclusão e exclusão confirmada. */
export function Observacoes({ itens, adicionar, excluir, ocupado }: {
  itens: Obs[]; adicionar: (o: { data: string; texto: string }) => void; excluir: (id: string) => void; ocupado?: boolean;
}) {
  const [data, setData] = useState(hojeSP());
  const [texto, setTexto] = useState("");
  const lista = [...itens].sort((a, b) => (a.data ?? "").localeCompare(b.data ?? ""));
  return (
    <div className="space-y-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Observações</p>
      {lista.length === 0 ? <p className="text-sm text-muted-foreground">Sem observações.</p> : (
        <ul className="space-y-2">
          {lista.map((o) => (
            <li key={o.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-md bg-muted/50 px-3 py-2 text-sm">
              <div className="min-w-0"><span className="font-medium">{formatarData(o.data)}</span> — <span className="whitespace-pre-wrap">{o.texto}</span></div>
              <Confirmar titulo="Excluir observação?" descricao="A observação será apagada definitivamente." acao="Excluir" aoConfirmar={() => excluir(o.id)}
                gatilho={<Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" aria-label="Excluir observação"><Trash2 className="h-3.5 w-3.5" /></Button>} />
            </li>
          ))}
        </ul>
      )}
      <form className="grid gap-2 sm:grid-cols-[10rem_minmax(0,1fr)_auto] sm:items-end"
        onSubmit={(e) => { e.preventDefault(); if (!texto.trim()) return; adicionar({ data, texto: texto.trim() }); setTexto(""); }}>
        <div className="space-y-1"><Label className="text-xs">Data</Label><Input type="date" value={data} onChange={(e) => setData(e.target.value)} required /></div>
        <div className="space-y-1"><Label className="text-xs">Nova observação</Label><Textarea rows={1} value={texto} onChange={(e) => setTexto(e.target.value)} /></div>
        <Button type="submit" size="sm" variant="outline" disabled={ocupado || !texto.trim()}>Adicionar observação</Button>
      </form>
    </div>
  );
}

export function Contador({ rotulo, valor, alerta }: { rotulo: string; valor: number; alerta?: boolean }) {
  return (
    <div className={`rounded-lg border bg-card p-4 ${alerta && valor > 0 ? "border-destructive/50" : ""}`}>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{rotulo}</p>
      <p className={`mt-1 font-display text-2xl font-semibold ${alerta && valor > 0 ? "text-destructive" : "text-primary"}`}>{valor}</p>
    </div>
  );
}
