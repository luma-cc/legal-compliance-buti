import { useSuspenseQuery } from "@tanstack/react-query";
import { AlertTriangle, ExternalLink, Pencil, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  alertasAbertos, atoVigente, atosDaSociedade, contratosSociaisQuery, formatarData, rotuloAlteracao, rotuloPontos,
  type DadosContratosSociais, type Sociedade,
} from "@/lib/societario/contratos-sociais";
import { FormAlerta, FormAto, FormSociedade, FormSocios, useResolverAlerta } from "./Formularios";
import { VerificacaoSharePoint } from "./VerificacaoSharePoint";
import { consolidarSocios, formatarPercentual, percentualSocio } from '@/lib/societario/organograma';
import { MembrosGrupo } from './MembrosGrupo';

export function ContratosSociais({ selecionada, selecionar }: { selecionada?: string | undefined; selecionar: (id: string | undefined) => void }) {
  const { data } = useSuspenseQuery(contratosSociaisQuery);
  const internas = data.sociedades.filter((s) => !s.externa);
  const atual = internas.find((s) => s.id === selecionada);
  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-semibold text-primary">Contratos sociais</h1>
          <p className="mt-2 text-muted-foreground">Sociedades do grupo, atos societários e quadro de sócios.</p>
        </div>
        <FormSociedade aoSalvar={selecionar} gatilho={<Button><Plus className="h-4 w-4" />Nova sociedade</Button>} />
      </div>

      <VerificacaoSharePoint />

      {internas.length === 0
        ? <div className="mt-8 rounded-lg border border-dashed px-5 py-6 text-sm text-muted-foreground">Nenhuma sociedade cadastrada ainda.</div>
        : <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {internas.map((s) => {
            const v = atoVigente(s, data.atos); const n = alertasAbertos(data.alertas, s.id).length;
            const ativa = s.id === selecionada;
            return (
              <button key={s.id} type="button" aria-pressed={ativa} onClick={() => selecionar(ativa ? undefined : s.id)}
                className={`group rounded-lg border bg-card p-5 text-left transition hover:border-accent hover:shadow-md ${ativa ? "border-accent shadow-md" : ""}`}>
                <div className="flex items-start justify-between gap-2">
                  <p className="font-display text-lg font-semibold text-primary group-hover:text-accent">{s.sigla}</p>
                  {n > 0 && <Badge variant="destructive" className="shrink-0">{rotuloPontos(n)}</Badge>}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{s.nome}</p>
                <p className="mt-3 text-sm">{v ? `${rotuloAlteracao(v.numero)} vigente` : "Sem ato registrado"}</p>
                {v && <p className="text-xs text-muted-foreground">Registro: {formatarData(v.data_registro)}</p>}
              </button>
            );
          })}
        </div>}

      {atual && <Detalhe sociedade={atual} dados={data} />}
    </main>
  );
}

function Detalhe({ sociedade: s, dados }: { sociedade: Sociedade; dados: DadosContratosSociais }) {
  const atos = atosDaSociedade(dados.atos, s.id, s.ordenacao_atos === "data" ? "data" : "numero");
  const vigente = atoVigente(s, dados.atos);
  const alertas = alertasAbertos(dados.alertas, s.id);
  const socios = dados.socios.filter((x) => x.sociedade_id === s.id);
  const entradas = consolidarSocios(dados.socios).filter(x => x.sociedade_id === s.id);
  const resolver = useResolverAlerta();
  const campos: [string, string | null][] = [
    ["Nome fantasia", s.nome_fantasia], ["Tipo societário", s.tipo_societario], ["CNPJ", s.cnpj], ["NIRE", s.nire],
    ["Capital social", s.capital_social], ["Administração", s.administracao], ["Objeto social", s.objeto_social],
    ["Sede", s.sede], ["Início", s.data_inicio ? formatarData(s.data_inicio) : null], ["Prazo", s.prazo],
  ];
  return (
    <section aria-label={`Detalhe ${s.sigla}`} className="mt-10 border-t border-accent pt-8">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-semibold text-primary">{s.sigla}</h2>
          <p className="text-muted-foreground">{s.nome}</p>
        </div>
        <FormSociedade sociedade={s} gatilho={<Button variant="outline" size="sm"><Pencil className="h-4 w-4" />Editar</Button>} />
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        <div className="min-w-0 space-y-6">
          <dl className="grid gap-x-6 gap-y-3 rounded-lg border bg-card p-5 sm:grid-cols-2">
            {campos.map(([r, v]) => <div key={r} className={r === "Objeto social" || r === "Administração" ? "sm:col-span-2" : ""}>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{r}</dt>
              <dd className="mt-0.5 whitespace-pre-line text-sm">{v || "—"}</dd>
            </div>)}
          </dl>

          {vigente && <div className="rounded-md bg-primary px-4 py-3 text-sm font-medium text-primary-foreground">Vigente: {vigente.titulo}</div>}

          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold uppercase text-primary">Pontos de atenção</h3>
              <FormAlerta sociedade={s} />
            </div>
            {alertas.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Nenhum alerta aberto.</p>
              : <ul className="mt-3 space-y-2">{alertas.map((a) => (
                <li key={a.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
                  <AlertTriangle className="mt-0.5 h-4 w-4 text-destructive" />
                  <span className="whitespace-pre-line">{a.texto}</span>
                  <Button size="sm" variant="ghost" disabled={resolver.isPending} onClick={() => resolver.mutate(a.id)}>Resolver</Button>
                </li>))}</ul>}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold uppercase text-primary">Quadro societário</h3>
              <FormSocios sociedade={s} socios={socios} sociedades={dados.sociedades} />
            </div>
            {socios.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Nenhum sócio cadastrado.</p>
              : <div className="mt-3 rounded-lg border"><Table>
                <TableHeader><TableRow><TableHead>Sócio</TableHead><TableHead>Quotas</TableHead><TableHead className="text-right">%</TableHead></TableRow></TableHeader>
                <TableBody>{entradas.map((x) => {
                  const grupo = dados.sociedades.find((g) => g.id === x.sociedade_socia_id);
                  return <TableRow key={x.id}>
                    <TableCell>{x.nome}{grupo && <Badge variant="secondary" className="ml-2">{grupo.sigla}</Badge>}{x.membros.length > 0 && <MembrosGrupo membros={x.membros} />}</TableCell>
                    <TableCell>{x.quotas ?? "—"}</TableCell>
                    <TableCell className="text-right">{x.grupo_consolidado ? formatarPercentual(x.percentual) : percentualSocio(x, dados.socios)}</TableCell>
                  </TableRow>;
                })}</TableBody>
              </Table></div>}
          </div>
        </div>

        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold uppercase text-primary">Histórico de alterações</h3>
            <FormAto sociedade={s} atos={atos} />
          </div>
          {atos.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Nenhum ato registrado.</p>
            : <ol className="mt-4 space-y-4 border-l-2 border-border pl-5">{atos.map((a) => {
              const assinada = dados.assinadas?.find((f) => f.ato_id === a.id);
              const ehVigente = a.id === vigente?.id;
              return (
                <li key={a.id} className={`relative rounded-lg border p-4 ${ehVigente ? "border-accent bg-accent/10" : "bg-card"}`}>
                  <span aria-hidden className={`absolute -left-[1.85rem] top-5 h-3 w-3 rounded-full border-2 border-background ${ehVigente ? "bg-accent" : "bg-muted-foreground"}`} />
                   <div className="flex flex-wrap items-start justify-between gap-2">
                     <div className="min-w-0 flex-1"><p className="break-words font-semibold text-primary">{a.titulo}</p>
                     {ehVigente && <Badge>Vigente</Badge>}</div>
                     <FormAto sociedade={s} atos={atos} ato={a} />
                  </div>
                  <p className="text-xs text-muted-foreground">{rotuloAlteracao(a.numero)} · Registro: {formatarData(a.data_registro)}{a.data_efeitos ? ` · Efeitos: ${formatarData(a.data_efeitos)}` : ""}</p>
                  {a.atos && <p className="mt-2 whitespace-pre-line text-sm"><span className="font-medium">Atos: </span>{a.atos}</p>}
                  {a.resumo && <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{a.resumo}</p>}
                  {a.arquivo_url && /^https?:\/\//i.test(a.arquivo_url) && <a href={a.arquivo_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm text-accent underline-offset-2 hover:underline">
                    <ExternalLink className="h-3.5 w-3.5" />{a.arquivo_nome || "Abrir documento"}</a>}
                  {assinada?.web_url && /^https?:\/\//i.test(assinada.web_url) && <a href={assinada.web_url} target="_blank" rel="noopener noreferrer" className="mt-2 flex w-fit items-center gap-1 text-sm text-accent underline-offset-2 hover:underline"><ExternalLink className="h-3.5 w-3.5" />Versão assinada</a>}
                </li>
              );
            })}</ol>}
        </div>
      </div>
    </section>
  );
}
