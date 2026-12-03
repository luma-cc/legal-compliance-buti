import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { BookOpen } from "lucide-react";
import { ROTAS_LEGAL } from "@/config/rotas";
import { SEM_TEXTOS, definirModoEstudo, resolver, textosQuery, useModoEstudo, type MapaTextos, type Resolvido } from "@/lib/wealth/textos";

export function useTextos(): MapaTextos {
  return useQuery(textosQuery).data ?? SEM_TEXTOS;
}

export function TextoPadrao() {
  return <span className="ml-1 rounded border border-dashed px-1 text-[10px] uppercase tracking-wide text-muted-foreground" title="Chave ausente na tabela de textos">Texto padrão</span>;
}
export function Txt({ r }: { r: Resolvido }) {
  return <>{r.texto}{r.padrao && <TextoPadrao />}</>;
}

export function LinkGuia({ tema, children }: { tema: string | null; children: ReactNode }) {
  return <Link to={ROTAS_LEGAL.guia} search={tema ? { tema } : {}} className="whitespace-nowrap text-xs font-medium text-primary hover:underline">{children}</Link>;
}

/** Blue "Para estudar" box; rendered only in study mode. */
export function ParaEstudar({ chave, mapa }: { chave: string; mapa: MapaTextos }) {
  const ligado = useModoEstudo();
  if (!ligado) return null;
  const r = resolver(mapa, chave, "consulte o Guia de estudo.");
  return (
    <div data-testid={`estudar-${chave}`} className="my-3 flex gap-2 rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-sm text-primary">
      <BookOpen className="mt-0.5 h-4 w-4 shrink-0" />
      <p className="min-w-0"><span className="font-semibold">Para estudar:</span> <Txt r={r} /> <LinkGuia tema={r.tema}>ver no guia →</LinkGuia></p>
    </div>
  );
}

export function CaixaModoEstudo() {
  const ligado = useModoEstudo();
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={ligado} onChange={(e) => definirModoEstudo(e.target.checked)} />Modo estudo
    </label>
  );
}
