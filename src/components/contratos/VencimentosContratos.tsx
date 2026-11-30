import { useSuspenseQuery } from "@tanstack/react-query";
import { formatarData } from "@/lib/societario/contratos-sociais";
import { diasEntre, hojeSP } from "@/lib/societario/datas-sp";
import { contratosQuery, indexar, secoesVencimento, type Contrato, type Situacao } from "@/lib/contratos/contratos";
import { SeloDadoPessoal, SeloStatus } from "./Comum";
import { useDetalheContrato } from "./ListaContratos";

export function VencimentosContratos() {
  const { data } = useSuspenseQuery(contratosQuery);
  const hoje = hojeSP();
  const ix = indexar(data);
  const sec = secoesVencimento(data.contratos, hoje);
  const det = useDetalheContrato(data, ix);
  const grupos: [string, { c: Contrato; s: Situacao }[], string][] = [
    ["Vencidos", sec.vencidos, "border-destructive/50"],
    ["A vencer em 90 dias", sec.aVencer, "border-amber-400"],
    ["Renovados automaticamente", sec.renovados, ""],
    ["Vencem nos próximos 12 meses", sec.proximos12, ""],
    ["A confirmar", sec.aConfirmar, ""],
  ];
  return (
    <main className="mx-auto max-w-5xl px-5 py-12">
      <h1 className="font-display text-3xl font-semibold text-primary">Vencimentos de contratos</h1>
      <p className="mt-2 text-muted-foreground">Contratos renovados mostram o fim do período atual.</p>
      <div className="mt-6 space-y-4">
        {grupos.map(([titulo, itens, borda]) => (
          <details key={titulo} open={itens.length > 0 && titulo !== "A confirmar"} className={`rounded-lg border bg-card ${borda}`}>
            <summary className="cursor-pointer px-5 py-3 font-display text-lg font-semibold text-primary">{titulo} ({itens.length})</summary>
            {itens.length === 0 ? <p className="px-5 pb-4 text-sm text-muted-foreground">Nenhum contrato.</p> : (
              <ul className="divide-y border-t">
                {itens.map(({ c, s }) => (
                  <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-2.5 text-sm">
                    <div className="min-w-0">
                      <button type="button" className="text-left font-medium text-primary hover:underline" onClick={() => det.abrir(c.id)}>{c.contraparte}</button>
                      {c.dado_pessoal && <span className="ml-2"><SeloDadoPessoal /></span>}
                      <p className="truncate text-xs text-muted-foreground">
                        {(ix.empresasPor.get(c.id) ?? []).map((id) => ix.sociedadePor.get(id)?.sigla).join(", ") || "—"} · {c.objeto ?? "—"}
                        {s.denunciarAte && <> · <strong className="text-foreground">denunciar até {formatarData(s.denunciarAte)}</strong></>}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <SeloStatus status={s.status} />
                      <p className="mt-1 text-xs">{formatarData(s.fimPeriodo)}{s.status === "Vencido" && s.fimPeriodo ? ` · ${diasEntre(s.fimPeriodo, hoje)} dia(s) de atraso` : ""}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </details>
        ))}
      </div>
      {det.elemento}
    </main>
  );
}
