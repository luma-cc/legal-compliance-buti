import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Contador } from "@/components/societario/Comum";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { hojeSP } from "@/lib/societario/datas-sp";
import { formatarData } from "@/lib/societario/contratos-sociais";
import { complianceQuery, dias, indicadoresCompliance, indexar, pendenciasCompliance, statusPolitica, type PendenciaCompliance } from "@/lib/compliance/compliance";
import { destinoDe } from "@/lib/visao-geral/atencao";

interface Linha { chave: string; descricao: string; data: string; tipo: "obrigacao" | "politica"; id: string; empresas: string[] }

function Lista({ titulo, itens, hoje }: { titulo: string; itens: Linha[]; hoje: string }) {
  return (
    <section aria-label={titulo} className="rounded-lg border bg-card p-4">
      <h2 className="font-display text-lg font-semibold text-primary">{titulo}</h2>
      {itens.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Nada por aqui.</p> : <ul className="mt-3 divide-y">
        {itens.map((x) => { const n = dias(hoje, x.data); const d = destinoDe(x.tipo, x.id); return (
          <li key={x.chave} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2 text-sm">
            <div className="min-w-0"><p className="truncate">{x.descricao}</p>
              <p className="text-xs text-muted-foreground">{formatarData(x.data)} · {n < 0 ? `${-n}d atrasado` : n === 0 ? "hoje" : `em ${n}d`}{x.empresas.length ? ` · ${x.empresas.join(", ")}` : ""}</p></div>
            <Button asChild size="sm" variant="outline"><Link to={d.to} search={d.search}>Abrir</Link></Button>
          </li>); })}
      </ul>}
    </section>
  );
}

export function VisaoCompliance() {
  const { data } = useSuspenseQuery(complianceQuery);
  const hoje = hojeSP();
  const i = indicadoresCompliance(data, hoje);
  const ix = indexar(data);
  const atencao: Linha[] = pendenciasCompliance(data, hoje).map((p: PendenciaCompliance) => ({ chave: p.chave, descricao: p.descricao, data: p.data, tipo: p.tipo, id: p.origemId, empresas: p.empresas }));
  for (const p of data.politicas) if (statusPolitica(p, hoje) === "revisao90" && p.proxima_revisao)
    atencao.push({ chave: `politica:${p.id}:90`, descricao: `${p.titulo} — revisão em breve`, data: p.proxima_revisao, tipo: "politica", id: p.id, empresas: (ix.empPol.get(p.id) ?? []).map((s) => ix.sigla.get(s) ?? "") });
  for (const o of data.ocorrencias) if (!o.obrigacao_id && !o.finalizada)
    atencao.push({ chave: `ocorrencia:${o.id}:sem-vinculo`, descricao: `${o.titulo} — sem vínculo com obrigação`, data: o.prazo ?? hoje, tipo: "obrigacao", id: o.id, empresas: (ix.empOcorr.get(o.id) ?? []).map((s) => ix.sigla.get(s) ?? "") });
  atencao.sort((a, b) => a.data.localeCompare(b.data));
  const proximos: Linha[] = data.ocorrencias.filter((o) => !o.finalizada && o.prazo && dias(hoje, o.prazo) >= 0 && dias(hoje, o.prazo) <= 30)
    .map((o) => ({ chave: o.id, descricao: o.titulo, data: o.prazo!, tipo: "obrigacao" as const, id: o.id, empresas: (ix.empOcorr.get(o.id) ?? []).map((s) => ix.sigla.get(s) ?? "") }))
    .sort((a, b) => a.data.localeCompare(b.data));
  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <h1 className="font-display text-3xl font-semibold text-primary">Visão geral do Compliance</h1>
      <p className="mt-2 text-muted-foreground">Obrigações, ocorrências e políticas que exigem atenção.</p>
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">
        <Contador rotulo="Ocorrências atrasadas" valor={i.atrasadas} alerta />
        <Contador rotulo="Vencendo em 7 dias" valor={i.vence7} alerta />
        <Contador rotulo="Periódicas sem próximo prazo" valor={i.semPrazo} alerta />
        <Contador rotulo="Políticas com revisão vencida" valor={i.politicasVencidas} alerta />
        <Contador rotulo="Revisão em 90 dias" valor={i.revisao90} />
        <Contador rotulo="Ocorrências sem vínculo" valor={i.semVinculo} />
      </div>
      {data.obrigacoes.length + data.ocorrencias.length + data.politicas.length === 0 && <p className="mt-6 rounded-md border border-dashed p-4 text-sm text-muted-foreground">Ainda não há obrigações, ocorrências ou políticas cadastradas. <Badge variant="outline">Fase 1</Badge></p>}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Lista titulo="O que exige atenção" itens={atencao} hoje={hoje} />
        <Lista titulo="Próximos 30 dias" itens={proximos} hoje={hoje} />
      </div>
    </main>
  );
}
