import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { classeSelect } from "@/components/societario/Comum";
import type { Papel, SociedadeMin, StatusOcorrencia, StatusPolitica } from "@/lib/compliance/compliance";
import { ROTULO_POLITICA } from "@/lib/compliance/compliance";

export const checar = (r: { error: unknown }) => { if (r.error) throw new Error("Não foi possível salvar. Tente novamente."); };
export const vazio = (s: string | null | undefined) => (s && s.trim() ? s.trim() : null);

const COR_OC: Record<StatusOcorrencia["grupo"], string> = {
  atrasada: "bg-destructive text-destructive-foreground",
  vence: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  no_prazo: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  a_finalizar: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  cumprida: "bg-muted text-muted-foreground",
  nao_cumprida: "bg-destructive/15 text-destructive",
  sem_prazo: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
};
export const EtiquetaOcorrencia = ({ s }: { s: StatusOcorrencia }) => <Badge className={`border-0 ${COR_OC[s.grupo]}`}>{s.rotulo}</Badge>;

const COR_POL: Record<StatusPolitica, string> = {
  vigente: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  revisao90: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  vencida: "bg-destructive text-destructive-foreground",
  sugerida: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
};
export const EtiquetaPolitica = ({ s }: { s: StatusPolitica }) => <Badge className={`border-0 ${COR_POL[s]}`}>{ROTULO_POLITICA[s]}</Badge>;

export function Campo({ id, rotulo, children, className }: { id?: string; rotulo: string; children: ReactNode; className?: string }) {
  return <div className={`space-y-1 ${className ?? ""}`}><Label htmlFor={id}>{rotulo}</Label>{children}</div>;
}

export function SelectPapel({ id, valor, papeis, mudar, vazioRotulo = "—" }: { id: string; valor: string | null; papeis: Papel[]; mudar: (v: string | null) => void; vazioRotulo?: string }) {
  return (
    <select id={id} className={classeSelect} value={valor ?? ""} onChange={(e) => mudar(e.target.value || null)}>
      <option value="">{vazioRotulo}</option>{papeis.map((p) => <option key={p.papel} value={p.papel}>{p.descricao ?? p.papel}</option>)}
    </select>
  );
}

export function Empresas({ sociedades, valor, mudar }: { sociedades: SociedadeMin[]; valor: string[]; mudar: (v: string[]) => void }) {
  return (
    <fieldset className="space-y-1"><legend className="text-sm font-medium">Empresas</legend>
      <div className="flex flex-wrap gap-3 text-sm">
        {sociedades.map((s) => <label key={s.id} className="flex items-center gap-1.5">
          <input type="checkbox" checked={valor.includes(s.id)} onChange={(e) => mudar(e.target.checked ? [...valor, s.id] : valor.filter((x) => x !== s.id))} />{s.sigla}
        </label>)}
      </div>
    </fieldset>
  );
}
