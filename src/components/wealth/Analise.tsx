import { ListPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AVISO_COLATERAIS, AVISO_ESTRUTURAS, AVISO_SIMPLIFICADO, PREMISSAS2_PADRAO, type Analise, type NivelAlerta, type Premissas2, type SugestaoEtapa } from "@/lib/wealth/calculos";
import { formatarReais, lerValor, validarValor } from "@/lib/wealth/wealth";
import { CampoAuto, Secao } from "./Campos";

const R = (v: number) => formatarReais(Math.round(v * 100) / 100);
const corNivel: Record<NivelAlerta, string> = { critico: "border-destructive/50 bg-destructive/10 text-destructive", atencao: "border-amber-400/60 bg-amber-50 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200", info: "border-border bg-muted/40" };
const rotuloNivel: Record<NivelAlerta, string> = { critico: "Crítico", atencao: "Atenção", info: "Informação" };

function Ind({ rotulo, valor, legenda, alerta }: { rotulo: string; valor: string; legenda?: string; alerta?: boolean }) {
  return (
    <div className={`rounded-lg border p-3 ${alerta ? "border-destructive/50" : ""}`}>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{rotulo}</p>
      <p className={`mt-1 font-display text-lg font-semibold ${alerta ? "text-destructive" : "text-primary"}`}>{valor}</p>
      {legenda && <p className="text-xs text-muted-foreground">{legenda}</p>}
    </div>
  );
}

export function IndicadoresFicha({ a }: { a: Analise }) {
  const d = a.diagnostico;
  return (
    <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4" aria-label="Indicadores da família">
      <Ind rotulo="Herança" valor={R(d.heranca)} legenda={`Legítima ${R(d.legitima)}`} />
      <Ind rotulo="Meação" valor={R(d.meacao)} />
      <Ind rotulo="Fora do inventário" valor={R(d.fora)} {...(d.estruturas > 0 ? { legenda: `Em estruturas (fora da herança) ${R(d.estruturas)}` } : {})} />
      <Ind rotulo="Custo estimado" valor={R(d.custo)} legenda={d.liquidezInsuficiente ? `Liquidez ${R(d.liquidez)} não cobre` : `Liquidez ${R(d.liquidez)}`} alerta={d.liquidezInsuficiente} />
    </div>
  );
}

export function AbaDiagnostico({ a, sugestoes, sugerir }: { a: Analise; sugestoes: SugestaoEtapa[]; sugerir: () => void }) {
  const d = a.diagnostico, p = a.partilha;
  const linhas: [string, number][] = [
    ["Bens comuns", d.comum], ["Bens particulares", d.partic], ["Dívidas", d.dividas], ["Meação", d.meacao], ["Herança", d.heranca],
    ["Legítima", d.legitima], ["Disponível", d.disponivel], ["Fora do inventário", d.fora], ["Em estruturas (fora da herança)", d.estruturas], ["Liquidez", d.liquidez],
    ...Object.entries(d.itcmdPorUF).map(([uf, v]) => [`ITCMD ${uf}`, v] as [string, number]),
    ["Honorários", d.honorarios], ["Custas", d.custas], ["Custo total", d.custo],
  ];
  return (
    <div>
      <p role="note" className="mt-4 rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">{AVISO_SIMPLIFICADO}</p>
      <Secao titulo="Alertas" acao={<Button size="sm" variant="outline" onClick={sugerir} disabled={sugestoes.length === 0}><ListPlus className="h-4 w-4" />Sugerir plano de ação a partir dos alertas</Button>}>
        <ul className="space-y-2">{a.alertas.map((x) => (
          <li key={x.chave} data-testid={`alerta-${x.chave}`} className={`rounded-md border px-3 py-2 text-sm ${corNivel[x.nivel]}`}>
            <span className="font-semibold">{x.titulo}</span> <Badge variant="outline" className="ml-1">{rotuloNivel[x.nivel]}</Badge><p className="text-xs">{x.texto}</p>
          </li>))}</ul>
        {sugestoes.length === 0 && <p className="mt-2 text-xs text-muted-foreground">As etapas sugeridas já estão no plano.</p>}
      </Secao>
      <Secao titulo="Diagnóstico">
        <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">{linhas.map(([r, v]) => (
          <div key={r} className="flex justify-between gap-2 border-b py-1"><dt className="text-muted-foreground">{r}</dt><dd className="font-medium tabular-nums">{R(v)}</dd></div>))}</dl>
      </Secao>
      <Secao titulo="Quem recebe o quê">
        {p.concorre && <p className="mb-2 text-xs text-muted-foreground">Base de concorrência do cônjuge: {R(p.base)}</p>}
        <div className="overflow-x-auto rounded-md border"><table className="w-full text-sm">
          <thead><tr className="border-b text-left text-xs uppercase text-muted-foreground"><th className="p-2">Quem</th><th className="p-2">Papel</th><th className="p-2 text-right">Meação</th><th className="p-2 text-right">Herança</th><th className="p-2 text-right">Fora do inventário</th></tr></thead>
          <tbody>{p.quinhoes.map((q, i) => <tr key={i} className="border-b"><td className="p-2">{q.quem}</td><td className="p-2 text-muted-foreground">{q.papel}</td><td className="p-2 text-right tabular-nums">{R(q.meacao)}</td><td className="p-2 text-right tabular-nums">{R(q.heranca)}</td><td className="p-2 text-right tabular-nums">{R(q.fora)}</td></tr>)}</tbody>
          <tfoot><tr className="font-semibold"><td className="p-2" colSpan={2}>Totais</td><td className="p-2 text-right tabular-nums">{R(p.totais.meacao)}</td><td className="p-2 text-right tabular-nums">{R(p.totais.heranca)}</td><td className="p-2 text-right tabular-nums">{R(p.totais.fora)}</td></tr></tfoot>
        </table></div>
        {p.colaterais && <p role="note" className="mt-2 rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">{AVISO_COLATERAIS}</p>}
        {d.estruturas > 0 && <p role="note" className="mt-2 rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">{AVISO_ESTRUTURAS}</p>}
        {p.quinhoes.length === 0 && <p className="mt-2 text-xs text-muted-foreground">Cadastre os membros da família para ver a partilha.</p>}
      </Secao>
    </div>
  );
}

const ROTULOS_P2: Record<keyof Premissas2, string> = {
  aliqFutura: "Alíquota futura (%)", honorPlan: "Honorários do planejamento (R$)", honorPlanPct: "Honorários do planejamento (% da herança)", cartorio: "Cartório (% dos imóveis)",
  manutHolding: "Manutenção da holding (R$/ano)", previPct: "Aporte em previdência (% da liquidez)", taxaPrevi: "Taxa da previdência (%/ano)", testamentoCusto: "Custo do testamento (R$)",
  horizonte: "Horizonte (anos)", itcmdNua: "ITCMD sobre a nua-propriedade (%)",
};
export function AbaCenarios({ a, p2, salvarP2, levar, jaNoPlano }: { a: Analise; p2: Record<string, unknown>; salvarP2: (k: string, v: number | null) => void; levar: (id: string, nome: string) => void; jaNoPlano: (id: string) => boolean }) {
  const cs = a.cenarios;
  const linhas: [string, (c: (typeof cs)[number]) => string][] = [
    ["Implantação", (c) => R(c.implantacao)], ["Custo recorrente (ano)", (c) => R(c.recorrente)], ["ITCMD agora", (c) => R(c.itcmdAgora)], ["ITCMD depois", (c) => R(c.itcmdDepois)],
    ["Inventário", (c) => R(c.inventario)], ["Total no horizonte", (c) => R(c.total)], ["Economia contra não planejar", (c) => R(c.economia)],
    ["Mais liquidez", (c) => c.maisLiquidez], ["Proteção", (c) => c.protecao], ["Nota", (c) => c.nota],
  ];
  return (
    <div>
      <Secao titulo="Premissas dos cenários">
        <div className="grid gap-3 sm:grid-cols-3">{(Object.keys(PREMISSAS2_PADRAO) as (keyof Premissas2)[]).map((k) => {
          const v = p2[k];
          return <CampoAuto key={k} id={`p2-${k}`} rotulo={ROTULOS_P2[k]} valor={typeof v === "number" ? String(v).replace(".", ",") : null} placeholder={`Padrão: ${String(PREMISSAS2_PADRAO[k]).replace(".", ",")}`}
            validar={(s) => { const n = s === null ? null : lerValor(s); return n !== null && Number.isNaN(n) ? "Informe um número." : validarValor(n); }}
            aoSalvar={(s) => salvarP2(k, s === null ? null : lerValor(s))} />;
        })}</div>
        <p className="mt-2 text-xs text-muted-foreground">Campo vazio usa o padrão. Valores nominais, sem correção.</p>
      </Secao>
      <Secao titulo="Cenários">
        <div className="overflow-x-auto rounded-md border"><table className="w-full text-sm">
          <thead><tr className="border-b text-left text-xs uppercase text-muted-foreground"><th className="p-2" />{cs.map((c) => <th key={c.id} className="p-2">{c.nome}</th>)}</tr></thead>
          <tbody>{linhas.map(([r, f]) => <tr key={r} className="border-b"><td className="p-2 text-muted-foreground">{r}</td>{cs.map((c) => <td key={c.id} className={`p-2 align-top ${r === "Nota" ? "text-xs" : "tabular-nums"}`}>{f(c)}</td>)}</tr>)}
            <tr><td className="p-2" />{cs.map((c) => <td key={c.id} className="p-2">{jaNoPlano(c.id) ? <Badge variant="secondary">no plano</Badge> : <Button size="sm" variant="outline" onClick={() => levar(c.id, c.nome)}>Levar para o plano de ação</Button>}</td>)}</tr>
          </tbody>
        </table></div>
      </Secao>
    </div>
  );
}
