import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { contratosQuery } from "@/lib/contratos/contratos";
import { procuracoesQuery } from "@/lib/societario/procuracoes";
import { agendaQuery } from "@/lib/societario/agenda";
import { processosQuery, formatarReais } from "@/lib/processos/processos";
import { hojeSP } from "@/lib/societario/datas-sp";
import { complianceQuery } from "@/lib/compliance/compliance";
import { blocos, filtrarAtencao, itensAtencao, JANELAS, paginar, POR_PAGINA, TIPOS_ATENCAO, type Janela } from "@/lib/visao-geral/atencao";
import { atencaoComTarefas, indicadoresTarefas, tarefasQuery } from "@/lib/tarefas/tarefas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const fmtData = (iso: string) => iso.split("-").reverse().join("/");
const TIPOS_VISAO: { id: string; rotulo: string }[] = [...TIPOS_ATENCAO, { id: "tarefa", rotulo: "Tarefa" }];
const rotuloTipo = (t: string) => TIPOS_VISAO.find((x) => x.id === t)?.rotulo ?? t;

function Numero({ valor, rotulo, children }: { valor: number | string | null | undefined; rotulo: string; children: (conteudo: React.ReactNode) => React.ReactNode }) {
  const conteudo = <><span className="block font-display text-2xl font-semibold text-primary">{valor ?? "—"}</span><span className="text-xs text-muted-foreground">{rotulo}</span></>;
  return <li>{children(conteudo)}</li>;
}
const cls = "block rounded-md px-2 py-1.5 transition hover:bg-muted";

function Bloco({ titulo, carregando, erro, children }: { titulo: string; carregando: boolean; erro: boolean; children: React.ReactNode }) {
  return (
    <section aria-label={titulo} className="rounded-lg border bg-card p-4">
      <h2 className="font-display text-sm font-semibold uppercase text-primary">{titulo}</h2>
      {carregando ? <p role="status" className="mt-3 text-sm text-muted-foreground">Carregando…</p>
        : erro ? <p role="alert" className="mt-3 text-sm text-destructive">Não foi possível carregar.</p>
        : <ul className="mt-2 grid grid-cols-2 gap-1">{children}</ul>}
    </section>
  );
}

export function PainelVisaoGeral() {
  const hoje = hojeSP();
  const qc = useQuery(contratosQuery), qp = useQuery(procuracoesQuery), qa = useQuery(agendaQuery), qz = useQuery(processosQuery), qt = useQuery(tarefasQuery), qco = useQuery(complianceQuery);
  const dados = useMemo(() => ({ contratos: qc.data, procuracoes: qp.data, agenda: qa.data, processos: qz.data, compliance: qco.data }), [qc.data, qp.data, qa.data, qz.data, qco.data]);
  const b = useMemo(() => blocos(dados, hoje), [dados, hoje]);
  const todos = useMemo(() => atencaoComTarefas(itensAtencao(dados, hoje), qt.data?.tarefas ?? [], hoje), [dados, hoje, qt.data]);
  const it = qt.data ? indicadoresTarefas(qt.data.tarefas, hoje, qt.data.usuarioEmail) : null;
  const [tipos, setTipos] = useState<string[]>([]);
  const [empresa, setEmpresa] = useState("");
  const [janela, setJanela] = useState<Janela>("60");
  const [pagina, setPagina] = useState(1);
  const filtrados = useMemo(() => filtrarAtencao(todos, { tipos, empresa: empresa || undefined, janela }), [todos, tipos, empresa, janela]);
  const empresas = useMemo(() => [...new Set(todos.flatMap((x) => x.empresas))].sort(), [todos]);
  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const pag = Math.min(pagina, paginas);
  const carregando = qc.isPending || qp.isPending || qa.isPending || qz.isPending || qt.isPending || qco.isPending;

  return (
    <main className="mx-auto max-w-6xl px-5 py-8">
      <h1 className="font-display text-2xl font-semibold text-primary">Visão geral</h1>
      <p className="mt-1 text-sm text-muted-foreground">Resumo dos módulos Legal. Somente leitura.</p>

      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Bloco titulo="Contratos" carregando={qc.isPending} erro={qc.isError}>
          <Numero valor={b.contratos?.vencidos} rotulo="vencidos">{(c) => <Link className={cls} to="/legal/contratos/todos" search={{ status: "Vencido" }}>{c}</Link>}</Numero>
          <Numero valor={b.contratos?.aVencer} rotulo="a vencer (90 dias)">{(c) => <Link className={cls} to="/legal/contratos/todos" search={{ status: "A vencer" }}>{c}</Link>}</Numero>
          <Numero valor={b.contratos?.semDocumento} rotulo="sem documento">{(c) => <Link className={cls} to="/legal/contratos/todos" search={{ semdoc: true }}>{c}</Link>}</Numero>
          <Numero valor={b.contratos?.revisar} rotulo="a revisar">{(c) => <Link className={cls} to="/legal/contratos/todos" search={{ revisar: true }}>{c}</Link>}</Numero>
        </Bloco>
        <Bloco titulo="Procurações" carregando={qp.isPending} erro={qp.isError}>
          <Numero valor={b.procuracoes?.vencidas} rotulo="vencidas">{(c) => <Link className={cls} to="/legal/societario/procuracoes" search={{ situacao: "Vencida" }}>{c}</Link>}</Numero>
          <Numero valor={b.procuracoes?.aVencer} rotulo="a vencer (60 dias)">{(c) => <Link className={cls} to="/legal/societario/procuracoes" search={{ situacao: "A vencer" }}>{c}</Link>}</Numero>
        </Bloco>
        <Bloco titulo="Societário" carregando={qa.isPending} erro={qa.isError}>
          <Numero valor={b.agenda?.abertos} rotulo="itens abertos">{(c) => <Link className={cls} to="/legal/societario/agenda-societaria">{c}</Link>}</Numero>
          <Numero valor={b.agenda?.proximos30} rotulo="próximos 30 dias">{(c) => <Link className={cls} to="/legal/societario/agenda-societaria">{c}</Link>}</Numero>
        </Bloco>
        <Bloco titulo="Processos" carregando={qz.isPending} erro={qz.isError}>
          <Numero valor={b.processos ? `${b.processos.emAndamento}` : undefined} rotulo={`em andamento${b.processos ? ` (${b.processos.comGrave} com alerta grave)` : ""}`}>{(c) => <Link className={cls} to="/legal/contencioso/processos" search={{ abertos: true }}>{c}</Link>}</Numero>
          <Numero valor={b.processos?.prazoVencido} rotulo="prazos vencidos">{(c) => <Link className={cls} to="/legal/contencioso/processos" search={{ abertos: true }}>{c}</Link>}</Numero>
          <Numero valor={b.processos?.andamentosNovos} rotulo="andamentos novos">{(c) => <Link className={cls} to="/legal/contencioso/processos">{c}</Link>}</Numero>
          <Numero valor={b.processos ? formatarReais(b.processos.riscoProvavel) : undefined} rotulo="risco provável — base para provisão contábil">{(c) => <Link className={cls} to="/legal/contencioso/processos" search={{ risco: "provavel" }}>{c}</Link>}</Numero>
        </Bloco>
        <Bloco titulo="Compliance" carregando={qco.isPending} erro={qco.isError}>
          <Numero valor={b.compliance?.atrasadas} rotulo="ocorrências atrasadas">{(c) => <Link className={cls} to="/legal/compliance/visao-geral">{c}</Link>}</Numero>
          <Numero valor={b.compliance?.vence7} rotulo="vencendo em 7 dias">{(c) => <Link className={cls} to="/legal/compliance/visao-geral">{c}</Link>}</Numero>
          <Numero valor={b.compliance?.politicasVencidas} rotulo="políticas com revisão vencida">{(c) => <Link className={cls} to="/legal/compliance/politicas-e-normativos" search={{ filtro: "vencidas" }}>{c}</Link>}</Numero>
          <Numero valor={b.compliance?.semPrazo} rotulo="obrigações sem próximo prazo">{(c) => <Link className={cls} to="/legal/compliance/visao-geral">{c}</Link>}</Numero>
        </Bloco>
        <Bloco titulo="Tarefas" carregando={qt.isPending} erro={qt.isError}>
          <Numero valor={it?.abertas} rotulo="abertas">{(c) => <Link className={cls} to="/legal/visao-geral/tarefas">{c}</Link>}</Numero>
          <Numero valor={it?.vencidas} rotulo="vencidas">{(c) => <Link className={cls} to="/legal/visao-geral/tarefas" search={{ janela: "vencidas" }}>{c}</Link>}</Numero>
          <Numero valor={it?.minhasAbertas} rotulo="minhas abertas">{(c) => <Link className={cls} to="/legal/visao-geral/tarefas" search={{ minhas: true }}>{c}</Link>}</Numero>
        </Bloco>
      </div>

      <section aria-label="O que exige atenção" className="mt-8 rounded-lg border bg-card p-4">
        <h2 className="font-display text-lg font-semibold text-primary">O que exige atenção</h2>
        <div className="mt-3 flex flex-wrap items-end gap-4 text-sm">
          <fieldset className="flex flex-wrap gap-3"><legend className="sr-only">Tipo</legend>
            {TIPOS_VISAO.map((t) => <label key={t.id} className="flex items-center gap-1.5">
              <input type="checkbox" checked={tipos.includes(t.id)} onChange={(e) => { setPagina(1); setTipos(e.target.checked ? [...tipos, t.id] : tipos.filter((x) => x !== t.id)); }} />{t.rotulo}
            </label>)}
          </fieldset>
          <label className="flex items-center gap-2">Empresa
            <select className="rounded-md border bg-background px-2 py-1" value={empresa} onChange={(e) => { setPagina(1); setEmpresa(e.target.value); }}>
              <option value="">Todas</option>{empresas.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2">Janela
            <select className="rounded-md border bg-background px-2 py-1" value={janela} onChange={(e) => { setPagina(1); setJanela(e.target.value as Janela); }}>
              {JANELAS.map((j) => <option key={j.id} value={j.id}>{j.rotulo}</option>)}
            </select>
          </label>
        </div>
        {carregando && <p role="status" className="mt-4 text-sm text-muted-foreground">Carregando…</p>}
        {!carregando && filtrados.length === 0 && <p className="mt-4 text-sm text-muted-foreground">Nada exige atenção nesta janela.</p>}
        {filtrados.length > 0 && <div className="mt-4 overflow-x-auto"><table className="w-full text-sm">
          <thead><tr className="border-b text-left text-xs uppercase text-muted-foreground"><th className="py-2 pr-3">Tipo</th><th className="pr-3">Descrição</th><th className="pr-3">Empresa(s)</th><th className="pr-3">Data</th><th className="pr-3">Prazo</th><th /></tr></thead>
          <tbody>{paginar(filtrados, pag).map((x) => <tr key={x.chave} className="border-b last:border-0">
            <td className="py-2 pr-3 whitespace-nowrap">{rotuloTipo(x.tipo)}</td>
            <td className="pr-3">{x.descricao}{x.comTarefa && <Badge variant="secondary" className="ml-2">com tarefa</Badge>}</td>
            <td className="pr-3">{x.empresas.join(", ") || "—"}</td>
            <td className="pr-3 whitespace-nowrap">{fmtData(x.data)}</td>
            <td className={`pr-3 whitespace-nowrap ${x.dias < 0 ? "font-medium text-destructive" : ""}`}>{x.dias < 0 ? `vencido há ${-x.dias} dia${x.dias === -1 ? "" : "s"}` : x.dias === 0 ? "hoje" : `${x.dias} dia${x.dias === 1 ? "" : "s"}`}</td>
            <td className="whitespace-nowrap text-right"><Link className="text-accent underline-offset-2 hover:underline" to={x.destino.to} search={x.destino.search as never}>Abrir</Link></td>
          </tr>)}</tbody>
        </table></div>}
        {paginas > 1 && <div className="mt-3 flex items-center gap-3 text-sm">
          <Button variant="outline" size="sm" disabled={pag <= 1} onClick={() => setPagina(pag - 1)}>Anterior</Button>
          <span>Página {pag} de {paginas}</span>
          <Button variant="outline" size="sm" disabled={pag >= paginas} onClick={() => setPagina(pag + 1)}>Próxima</Button>
        </div>}
      </section>

      <section aria-label="Dados a completar" className="mt-8 rounded-lg border bg-card p-4">
        <h2 className="font-display text-lg font-semibold text-primary">Dados a completar</h2>
        {qc.isPending ? <p role="status" className="mt-3 text-sm text-muted-foreground">Carregando…</p> : <ul className="mt-3 grid gap-2 sm:grid-cols-3 text-sm">
          <li><Link className={cls} to="/legal/contratos/todos" search={{ status: "A confirmar" }}><b>{b.contratos?.aConfirmar ?? "—"}</b> contratos "A confirmar"</Link></li>
          <li><Link className={cls} to="/legal/contratos/todos" search={{ revisar: true }}><b>{b.contratos?.revisar ?? "—"}</b> contratos "A revisar"</Link></li>
          <li><Link className={cls} to="/legal/contratos/todos" search={{ semdoc: true }}><b>{b.contratos?.semDocumento ?? "—"}</b> contratos "Sem documento"</Link></li>
        </ul>}
      </section>
    </main>
  );
}
