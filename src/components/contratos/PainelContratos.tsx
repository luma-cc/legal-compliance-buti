import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { formatarData } from "@/lib/societario/contratos-sociais";
import { hojeSP } from "@/lib/societario/datas-sp";
import { CATEGORIAS, contratosQuery, indexar, indicadores, secoesVencimento, situacaoContrato, type FiltrosContratos } from "@/lib/contratos/contratos";
import { ROTAS_LEGAL } from "@/config/rotas";
import { SeloStatus } from "./Comum";
import { useDetalheContrato } from "./ListaContratos";

function Indicador({ rotulo, valor, busca, alerta }: { rotulo: string; valor: number; busca: FiltrosContratos; alerta?: boolean }) {
  return (
    <Link to={ROTAS_LEGAL.todos} search={busca} className={`rounded-lg border bg-card p-4 transition-colors hover:border-primary ${alerta && valor > 0 ? "border-destructive/50" : ""}`}>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{rotulo}</p>
      <p className={`mt-1 font-display text-2xl font-semibold ${alerta && valor > 0 ? "text-destructive" : "text-primary"}`}>{valor}</p>
    </Link>
  );
}

export function PainelContratos() {
  const { data } = useSuspenseQuery(contratosQuery);
  const hoje = hojeSP();
  const ix = indexar(data);
  const ind = indicadores(data.contratos, ix, hoje);
  const det = useDetalheContrato(data, ix);
  const porCat = CATEGORIAS.map((c) => ({ ...c, n: data.contratos.filter((x) => x.categoria === c.id).length }));
  const max = Math.max(1, ...porCat.map((c) => c.n));
  const ativosStatus = new Set(["Ativo", "A vencer", "Renovado (automático)"]);
  const porEmpresa = data.sociedades.filter((s) => !s.externa).map((s) => {
    const cs = data.contratos.filter((c) => (ix.empresasPor.get(c.id) ?? []).includes(s.id));
    const st = cs.map((c) => situacaoContrato(c, hoje).status);
    return { s, total: cs.length, ativos: st.filter((x) => ativosStatus.has(x)).length, aVencer: st.filter((x) => x === "A vencer").length, vencidos: st.filter((x) => x === "Vencido").length };
  });
  const sec = secoesVencimento(data.contratos, hoje);
  const proximos = [...sec.aVencer, ...sec.renovados, ...sec.proximos12].sort((a, b) => (a.s.fimPeriodo ?? "").localeCompare(b.s.fimPeriodo ?? "")).slice(0, 10);

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <h1 className="font-display text-3xl font-semibold text-primary">Painel de contratos</h1>
      <p className="mt-2 text-muted-foreground">Situação calculada pelo vencimento e pela renovação de cada contrato.</p>
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Indicador rotulo="Ativos" valor={ind.ativos} busca={{ status: "Ativo" }} />
        <Indicador rotulo="A vencer em 90 dias" valor={ind.aVencer} busca={{ status: "A vencer" }} alerta />
        <Indicador rotulo="Vencidos" valor={ind.vencidos} busca={{ status: "Vencido" }} alerta />
        <Indicador rotulo="Renovados automaticamente" valor={ind.renovados} busca={{ status: "Renovado (automático)" }} />
        <Indicador rotulo="A confirmar" valor={ind.aConfirmar} busca={{ status: "A confirmar" }} />
        <Indicador rotulo="Compliance pendente" valor={ind.compliancePendente} busca={{ compliance: "pendente_calc" }} alerta />
        <Indicador rotulo="A revisar" valor={ind.revisar} busca={{ revisar: true }} />
        <Indicador rotulo="Sem documento" valor={ind.semDocumento} busca={{ semdoc: true }} />
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border bg-card p-5">
          <h2 className="font-display text-lg font-semibold text-primary">Por categoria</h2>
          <ul className="mt-4 space-y-3">
            {porCat.map((c) => (
              <li key={c.id} className="grid grid-cols-[8rem_minmax(0,1fr)_2.5rem] items-center gap-3 text-sm">
                <span>{c.titulo}</span>
                <span className="h-3 rounded bg-muted"><span className="block h-3 rounded bg-primary" style={{ width: `${(c.n / max) * 100}%` }} /></span>
                <span className="text-right font-medium">{c.n}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-lg border bg-card p-5">
          <h2 className="font-display text-lg font-semibold text-primary">Por empresa do grupo</h2>
          <table className="mt-4 w-full text-sm">
            <thead className="text-left text-xs uppercase text-muted-foreground"><tr><th className="py-1">Empresa</th><th className="text-right">Total</th><th className="text-right">Vigentes</th><th className="text-right">A vencer</th><th className="text-right">Vencidos</th></tr></thead>
            <tbody>{porEmpresa.map((e) => (
              <tr key={e.s.id} className="border-t"><td className="py-1.5">{e.s.sigla}</td><td className="text-right">{e.total}</td><td className="text-right">{e.ativos}</td><td className="text-right">{e.aVencer}</td><td className={`text-right ${e.vencidos ? "text-destructive" : ""}`}>{e.vencidos}</td></tr>
            ))}</tbody>
          </table>
        </section>
      </div>
      <section className="mt-6 rounded-lg border bg-card p-5">
        <h2 className="font-display text-lg font-semibold text-primary">Próximos vencimentos</h2>
        {proximos.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Nenhum vencimento nos próximos 12 meses.</p> : (
          <ul className="mt-3 divide-y">
            {proximos.map(({ c, s }) => (
              <li key={c.id} className="grid grid-cols-[6rem_minmax(0,1fr)_auto] items-center gap-3 py-2 text-sm">
                <span className="font-medium">{formatarData(s.fimPeriodo)}</span>
                <button type="button" className="min-w-0 truncate text-left text-primary hover:underline" onClick={() => det.abrir(c.id)}>{c.contraparte}</button>
                <SeloStatus status={s.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
      {det.elemento}
    </main>
  );
}
