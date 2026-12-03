import { useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { classeSelect } from "@/components/societario/Comum";

/** Commits on blur only when the value changed; `validar` blocks the save with a message that never echoes the value. */
export function CampoAuto({ id, rotulo, valor, tipo = "text", aoSalvar, validar, transformar, placeholder, className }: {
  id: string; rotulo: string; valor: string | null; tipo?: "text" | "date" | "number"; placeholder?: string; className?: string;
  aoSalvar: (v: string | null) => void; validar?: (v: string | null) => string | null; transformar?: (v: string) => string;
}) {
  const [erro, setErro] = useState<string | null>(null);
  return (
    <div className={`space-y-1 ${className ?? ""}`}>
      <Label htmlFor={id} className="text-xs">{rotulo}</Label>
      <Input id={id} key={valor ?? ""} type={tipo} defaultValue={valor ?? ""} placeholder={placeholder} aria-invalid={!!erro}
        onBlur={(e) => {
          const bruto = transformar ? transformar(e.currentTarget.value) : e.currentTarget.value;
          const v = bruto.trim() === "" ? null : bruto.trim();
          if (v === (valor ?? null)) { setErro(null); return; }
          const msg = validar?.(v) ?? null;
          setErro(msg);
          if (!msg) aoSalvar(v);
        }} />
      {erro && <p role="alert" className="text-xs text-destructive">{erro}</p>}
    </div>
  );
}

export function SelectAuto({ id, rotulo, valor, opcoes, aoSalvar, vazio, className, validar }: {
  id: string; rotulo: string; valor: string | null; opcoes: Record<string, string>; aoSalvar: (v: string | null) => void; vazio?: string; className?: string;
  validar?: (v: string | null) => string | null;
}) {
  const [erro, setErro] = useState<string | null>(null);
  return (
    <div className={`space-y-1 ${className ?? ""}`}>
      <Label htmlFor={id} className="text-xs">{rotulo}</Label>
      <select id={id} className={classeSelect} value={valor ?? ""} onChange={(e) => {
        const v = e.target.value || null; const msg = validar?.(v) ?? null; setErro(msg); if (!msg) aoSalvar(v);
      }}>
        {vazio !== undefined && <option value="">{vazio}</option>}
        {Object.entries(opcoes).map(([k, r]) => <option key={k} value={k}>{r}</option>)}
      </select>
      {erro && <p role="alert" className="text-xs text-destructive">{erro}</p>}
    </div>
  );
}

export function CaixaAuto({ id, rotulo, valor, aoSalvar }: { id: string; rotulo: string; valor: boolean | null; aoSalvar: (v: boolean) => void }) {
  return <label htmlFor={id} className="flex items-center gap-2 text-sm"><input id={id} type="checkbox" checked={!!valor} onChange={(e) => aoSalvar(e.target.checked)} />{rotulo}</label>;
}

export function Secao({ titulo, acao, children }: { titulo: string; acao?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-6">
      <div className="mb-2 flex items-center justify-between gap-2"><h3 className="font-display text-lg font-semibold text-primary">{titulo}</h3>{acao}</div>
      {children}
    </section>
  );
}
