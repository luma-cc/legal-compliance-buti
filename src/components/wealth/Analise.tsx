import type { ReactNode } from "react";
import { ListPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AVISO_ESTRUTURAS, PREMISSAS2_PADRAO, type Analise, type EntradaFamilia, type NivelAlerta, type Premissas2, type SugestaoEtapa } from "@/lib/wealth/calculos";
import { AVISOS_PADRAO, SUCESSAO_PADRAO, aplicarTextosAlertas, chavesSucessao, resolver, textosCenario, useModoEstudo, varsComparacao, type MapaTextos } from "@/lib/wealth/textos";
import { formatarReais, lerValor, validarValor } from "@/lib/wealth/wealth";
import { CampoAuto, Secao } from "./Campos";
import { LinkGuia, ParaEstudar, Txt } from "./Estudo";

const R = (v: number) => formatarReais(Math.round(v * 100) / 100);
const corNivel: Record<NivelAlerta, string> = { critico: "border-destructive/50 bg-destructive/10 text-destructive", atencao: "border-amber-400/60 bg-amber-50 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200", info: "border-border bg-muted/40" };
const rotuloNivel: Record<NivelAlerta, string> = { critico: "Crítico", atencao: "Atenção", info: "Informação" };
const aviso = (mapa: MapaTextos, chave: string, vars?: Record<string, string | number>) => resolver(mapa, chave, AVISOS_PADRAO[chave] ?? "", vars);
const Nota = ({ children }: { children: ReactNode }) => <p role="note" className="mt-2 rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">{children}</p>;

function Ind({ rotulo, valor, legenda, alerta }: { rotulo: string; valor: string; legenda?: string; alerta?: boolean }) {
  return (
    <div className={`rounded-lg border p-3 ${alerta ? "border-destructive/50" : ""}`}>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{rotulo}</p>
      <p className={`mt-1 font-display text-lg font-semibold ${alerta ? "text-destructive" : "text-primary"}`}>{valor}</p>
      {legenda && <p className="text-xs text-muted-foreground">{legenda}</p>}
    </div>
  );
}

export function IndicadoresFicha({ a, mapa }: { a: Analise; mapa: MapaTextos }) {
  const d = a.diagnostico;
  return (
    <>
      <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4" aria-label="Indicadores da família">
        <Ind rotulo="Herança" valor={R(d.heranca)} legenda={`Legítima ${R(d.legitima)}`} />
        <Ind rotulo="Meação" valor={R(d.meacao)} />
        <Ind rotulo="Fora do inventário" valor={R(d.fora)} {...(d.estruturas > 0 ? { legenda: `Em estruturas (fora da herança) ${R(d.estruturas)}` } : {})} />
        <Ind rotulo="Custo estimado" valor={R(d.custo)} legenda={d.liquidezInsuficiente ? `Liquidez ${R(d.liquidez)} não cobre` : `Liquidez ${R(d.liquidez)}`} alerta={d.liquidezInsuficiente} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground"><Txt r={aviso(mapa, "aviso.indicadores")} /></p>
    </>
  );
}

export function AbaDiagnostico({ a, e, mapa, sugestoes, sugerir }: { a: Analise; e: EntradaFamilia; mapa: MapaTextos; sugestoes: SugestaoEtapa[]; sugerir: () => void }) {
  const estudo = useModoEstudo();
  const d = a.diagnostico, p = a.partilha;
  const alertas = aplicarTextosAlertas(a.alertas, a, mapa);
  const linhas: [string, number][] = [
    ["Bens comuns", d.comum], ["Bens particulares", d.partic], ["Dívidas", d.dividas], ["Meação", d.meacao], ["Herança", d.heranca],
    ["Legítima", d.legitima], ["Disponível", d.disponivel], ["Fora do inventário", d.fora], ["Em estruturas (fora da herança)", d.estruturas], ["Liquidez", d.liquidez],
  ];
  const custos: [string, number][] = [...Object.entries(d.itcmdPorUF).map(([uf, v]) => [`ITCMD ${uf}`, v] as [string, number]), ["Honorários", d.honorarios], ["Custas", d.custas], ["Custo total", d.custo]];
  const lista = (ls: [string, number][]) => (
    <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">{ls.map(([r, v]) => (
      <div key={r} className="flex justify-between gap-2 border-b py-1"><dt className="text-muted-foreground">{r}</dt><dd className="font-medium tabular-nums">{R(v)}</dd></div>))}</dl>
  );
  const frases = chavesSucessao(e).map((k) => ({ k, r: resolver(mapa, `sucessao.${k}`, SUCESSAO_PADRAO[k] ?? "") }));
  return (
    <div>
      <Nota><Txt r={aviso(mapa, "aviso.legendas_diagnostico")} /></Nota>
      <Secao titulo="Alertas" acao={<Button size="sm" variant="outline" onClick={sugerir} disabled={sugestoes.length === 0}><ListPlus className="h-4 w-4" />Sugerir plano de ação a partir dos alertas</Button>}>
        <ul className="space-y-2">{alertas.map((x) => (
          <li key={x.chave} data-testid={`alerta-${x.chave}`} data-nivel={x.nivel} className={`rounded-md border px-3 py-2 text-sm ${corNivel[x.nivel]}`}>
            <span className="font-semibold">{x.titulo}</span> <Badge variant="outline" className="ml-1">{rotuloNivel[x.nivel]}</Badge>
            {estudo && x.tema && <span className="ml-2"><LinkGuia tema={x.tema}>guia →</LinkGuia></span>}
            <p className="text-xs">{x.texto}{x.padrao && <span className="ml-1 rounded border border-dashed px-1 text-[10px] uppercase">Texto padrão</span>}</p>
          </li>))}</ul>
        {sugestoes.length === 0 && <p className="mt-2 text-xs text-muted-foreground">As etapas sugeridas já estão no plano.</p>}
      </Secao>
      <Secao titulo="Como fica a sucessão hoje">
        <ParaEstudar chave="estudar.diagnostico" mapa={mapa} />
        {lista(linhas)}
        {frases.length > 0 && <ul className="mt-3 space-y-1 text-sm">{frases.map(({ k, r }) => <li key={k} data-testid={`sucessao-${k}`}><Txt r={r} /></li>)}</ul>}
      </Secao>
      <Secao titulo="Custo e prazo do inventário">
        <ParaEstudar chave="estudar.custo_inventario" mapa={mapa} />
        {lista(custos)}
        <Nota><Txt r={aviso(mapa, "aviso.prazo_inventario")} /></Nota>
      </Secao>
      <Secao titulo="Quem recebe o quê">
        <p className="mb-2 text-xs text-muted-foreground"><Txt r={aviso(mapa, "aviso.quem_recebe")} /></p>
        {p.concorre && <p className="mb-2 text-xs text-muted-foreground">Base de concorrência do cônjuge: {R(p.base)}</p>}
        <div className="overflow-x-auto rounded-md border"><table className="w-full text-sm">
          <thead><tr className="border-b text-left text-xs uppercase text-muted-foreground"><th className="p-2">Quem</th><th className="p-2">Papel</th><th className="p-2 text-right">Meação</th><th className="p-2 text-right">Herança</th><th className="p-2 text-right">Fora do inventário</th></tr></thead>
          <tbody>{p.quinhoes.map((q, i) => <tr key={i} className="border-b"><td className="p-2">{q.quem}</td><td className="p-2 text-muted-foreground">{q.papel}</td><td className="p-2 text-right tabular-nums">{R(q.meacao)}</td><td className="p-2 text-right tabular-nums">{R(q.heranca)}</td><td className="p-2 text-right tabular-nums">{R(q.fora)}</td></tr>)}</tbody>
          <tfoot><tr className="font-semibold"><td className="p-2" colSpan={2}>Totais</td><td className="p-2 text-right tabular-nums">{R(p.totais.meacao)}</td><td className="p-2 text-right tabular-nums">{R(p.totais.heranca)}</td><td className="p-2 text-right tabular-nums">{R(p.totais.fora)}</td></tr></tfoot>
        </table></div>
        {d.estruturas > 0 && <Nota>{AVISO_ESTRUTURAS}</Nota>}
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
const DICAS: Partial<Record<keyof Premissas2, string>> = { aliqFutura: "dica.aliquota_obito", manutHolding: "dica.manutencao_holding" };
export function AbaCenarios({ a, e, mapa, p2, salvarP2, levar, jaNoPlano }: { a: Analise; e: EntradaFamilia; mapa: MapaTextos; p2: Record<string, unknown>; salvarP2: (k: string, v: number | null) => void; levar: (id: string, nome: string) => void; jaNoPlano: (id: string) => boolean }) {
  const cs = a.cenarios.map((c) => ({ c, t: textosCenario(c, e, a, mapa) }));
  type L = (typeof cs)[number];
  const linhas: [string, (x: L) => ReactNode][] = [
    ["Implantação", ({ c }) => R(c.implantacao)], ["Custo recorrente (ano)", ({ c }) => R(c.recorrente)], ["ITCMD agora", ({ c }) => R(c.itcmdAgora)], ["ITCMD depois", ({ c }) => R(c.itcmdDepois)],
    ["Inventário", ({ c }) => R(c.inventario)], ["Total no horizonte", ({ c }) => R(c.total)], ["Economia contra não planejar", ({ c }) => R(c.economia)],
    ["Mais liquidez", ({ t }) => <Txt r={t.liquidez} />], ["Proteção", ({ t }) => <Txt r={t.protecao} />], ["Nota", ({ t }) => <Txt r={t.nota} />],
  ];
  return (
    <div>
      <Secao titulo="Premissas da comparação">
        <ParaEstudar chave="estudar.premissas_comparacao" mapa={mapa} />
        <div className="grid gap-3 sm:grid-cols-3">{(Object.keys(PREMISSAS2_PADRAO) as (keyof Premissas2)[]).map((k) => {
          const v = p2[k]; const dica = DICAS[k];
          return <div key={k}>
            <CampoAuto id={`p2-${k}`} rotulo={ROTULOS_P2[k]} valor={typeof v === "number" ? String(v).replace(".", ",") : null} placeholder={`Padrão: ${String(PREMISSAS2_PADRAO[k]).replace(".", ",")}`}
              validar={(s) => { const n = s === null ? null : lerValor(s); return n !== null && Number.isNaN(n) ? "Informe um número." : validarValor(n); }}
              aoSalvar={(s) => salvarP2(k, s === null ? null : lerValor(s))} />
            {dica && <p className="mt-1 text-xs text-muted-foreground"><Txt r={aviso(mapa, dica)} /></p>}
          </div>;
        })}</div>
        <p className="mt-2 text-xs text-muted-foreground"><Txt r={aviso(mapa, "aviso.premissas_comparacao", varsComparacao(e, a))} /></p>
      </Secao>
      <Secao titulo="Planejar agora × inventário">
        <ParaEstudar chave="estudar.planejar_vs_inventario" mapa={mapa} />
        <div className="overflow-x-auto rounded-md border"><table className="w-full text-sm">
          <thead><tr className="border-b text-left text-xs uppercase text-muted-foreground"><th className="p-2" />{cs.map(({ c }) => <th key={c.id} className="p-2">{c.nome}</th>)}</tr></thead>
          <tbody>{linhas.map(([r, f]) => <tr key={r} className="border-b"><td className="p-2 text-muted-foreground">{r}</td>{cs.map((x) => <td key={x.c.id} className={`p-2 align-top ${r === "Nota" ? "text-xs" : "tabular-nums"}`}>{f(x)}</td>)}</tr>)}
            <tr><td className="p-2" />{cs.map(({ c }) => <td key={c.id} className="p-2">{jaNoPlano(c.id) ? <Badge variant="secondary">no plano</Badge> : <Button size="sm" variant="outline" onClick={() => levar(c.id, c.nome)}>Levar para o plano de ação</Button>}</td>)}</tr>
          </tbody>
        </table></div>
      </Secao>
    </div>
  );
}
