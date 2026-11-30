import { Suspense, useState, type ReactNode } from "react";
import { AlertTriangle, ExternalLink, FolderOpen, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatarData } from "@/lib/societario/contratos-sociais";
import { CATEGORIAS, formatarDataTexto, linhaDoTempo, situacaoContrato, type ArquivoContrato, type Contrato, type DadosContratos, type Indices } from "@/lib/contratos/contratos";
import { Confirmar } from "@/components/societario/Comum";
import { ROTULO_COMPLIANCE, ROTULO_RENOVACAO, ROTULO_RISCO, SeloDadoPessoal, SeloStatus } from "./Comum";
import { LeituraContratoIA } from "./LeituraContratoIA";

function Fato({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return <div className="min-w-0"><dt className="text-xs uppercase tracking-wide text-muted-foreground">{rotulo}</dt><dd className="mt-0.5 break-words text-sm">{children || "—"}</dd></div>;
}
function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return <section className="space-y-2"><h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{titulo}</h3>{children}</section>;
}

export function GavetaContrato({ contrato: c, dados, ix, hoje, aoFechar, editar, excluir }: {
  contrato: Contrato | null; dados: DadosContratos; ix: Indices; hoje: string; aoFechar: () => void; editar: (c: Contrato) => void; excluir: (c: Contrato) => void;
}) {
  if (!c) return <Sheet open={false} onOpenChange={aoFechar}><SheetContent /></Sheet>;
  const sit = situacaoContrato(c, hoje);
  const empresas = (ix.empresasPor.get(c.id) ?? []).map((id) => ix.sociedadePor.get(id)).filter((s) => !!s);
  const arquivos = ix.arquivosPor.get(c.id) ?? [];
  const eventos = linhaDoTempo(c, ix.aditivosPor.get(c.id) ?? [], arquivos);
  void dados;
  return (
    <Sheet open onOpenChange={(v) => { if (!v) aoFechar(); }}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle className="font-display text-2xl text-primary">{c.contraparte}</SheetTitle>
          <SheetDescription asChild>
            <div className="flex flex-wrap items-center gap-2">
            <SeloStatus status={sit.status} /><span>{c.tipo}</span>
            {empresas.length > 0 && <span>· {empresas.map((s) => s.sigla).join(", ")}</span>}
            {c.dado_pessoal && <SeloDadoPessoal />}
            </div>
          </SheetDescription>
        </SheetHeader>
        <div className="mt-4 flex gap-2">
          <Button size="sm" variant="outline" onClick={() => editar(c)}><Pencil className="h-4 w-4" />Editar</Button>
          <Confirmar titulo="Excluir contrato?" descricao="O contrato, seus aditivos e documentos cadastrados serão apagados do app. Nada muda na rede." acao="Excluir" aoConfirmar={() => excluir(c)}
            gatilho={<Button size="sm" variant="ghost" className="text-destructive"><Trash2 className="h-4 w-4" />Excluir</Button>} />
        </div>
        <div className="mt-6 space-y-6">
          <Suspense fallback={<p className="text-xs text-muted-foreground">Carregando controle de leitura…</p>}><LeituraContratoIA key={c.id} contrato={c} dados={dados} /></Suspense>
          {c.revisar_motivo?.trim() && (
            <div role="alert" className="flex gap-2 rounded-md border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
              <AlertTriangle className="h-4 w-4 shrink-0" /><div><strong>Atenção:</strong> {c.revisar_motivo}</div>
            </div>
          )}
          <Bloco titulo="Do que trata">
            <p className="text-sm font-medium">{c.objeto || "—"}</p>
            {c.resumo && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{c.resumo}</p>}
          </Bloco>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Fato rotulo={sit.status === "Renovado (automático)" ? "Fim do período atual" : "Vencimento"}>
              {c.vencimento_tipo === "indeterminado" ? "Indeterminado" : formatarData(sit.fimPeriodo)}
            </Fato>
            <Fato rotulo="Renovação">{c.renovacao ? `${ROTULO_RENOVACAO[c.renovacao] ?? c.renovacao}${c.renovacao_meses ? ` (${c.renovacao_meses} meses)` : ""}` : null}</Fato>
            <Fato rotulo="Aviso">{c.aviso || (c.aviso_dias != null ? `${c.aviso_dias} dias` : null)}</Fato>
            {sit.denunciarAte && <Fato rotulo="Denunciar até">{formatarData(sit.denunciarAte)}</Fato>}
            <Fato rotulo="Início">{formatarData(c.inicio)}</Fato>
            <Fato rotulo="Reajuste">{c.reajuste}</Fato>
          </dl>
          <Bloco titulo="Linha do tempo">
            <ol className="space-y-2 border-l pl-4">
              {eventos.map((e) => (
                <li key={e.chave} className={`relative text-sm ${e.tipo === "distrato" ? "rounded-md bg-destructive/10 p-2" : ""}`}>
                  <span className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ${e.tipo === "distrato" || e.tipo === "encerramento" ? "bg-destructive" : "bg-primary"}`} />
                  <span className="font-medium">{formatarDataTexto(e.data)}</span> — <span className="font-medium">{e.titulo}</span>
                  {e.provisorio && <span className="ml-2 text-xs italic text-muted-foreground">resumo provisório</span>}
                  {e.detalhe && <p className="text-muted-foreground">{e.detalhe}</p>}
                </li>
              ))}
            </ol>
          </Bloco>
          <Bloco titulo="Compliance">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Fato rotulo="Aprovado">{c.compliance_aprovado ? ROTULO_COMPLIANCE[c.compliance_aprovado] : null}</Fato>
              <Fato rotulo="Risco">{c.compliance_risco ? ROTULO_RISCO[c.compliance_risco] : null}</Fato>
              <Fato rotulo="Data">{formatarData(c.compliance_data)}</Fato>
              <Fato rotulo="Fonte">{c.compliance_fonte}</Fato>
            </dl>
          </Bloco>
          <Bloco titulo="Dados completos">
            <dl className="grid grid-cols-2 gap-4">
              <Fato rotulo="Empresas do grupo">
                {empresas.length ? empresas.map((s) => <span key={s.id} className="block">{s.sigla}{s.cnpj ? ` · ${s.cnpj}` : ""}</span>) : null}
                {!c.empresas_confirmadas && empresas.length > 0 && <span className="mt-1 block text-xs italic text-muted-foreground">empresa deduzida da pasta</span>}
              </Fato>
              <Fato rotulo="Razão social da contraparte">{c.razao_social}</Fato>
              <Fato rotulo="CNPJ da contraparte">{c.cnpj_contraparte}</Fato>
              <Fato rotulo="Categoria">{CATEGORIAS.find((cat) => cat.id === c.categoria)?.titulo ?? c.categoria}</Fato>
              <Fato rotulo="Subcategoria">{c.subcategoria}</Fato>
              <Fato rotulo="Multa">{c.multa}</Fato>
              <Fato rotulo="Exclusividade">{c.exclusividade}</Fato>
              <Fato rotulo="Origem">{c.origem}</Fato>
              <Fato rotulo="Fonte dos dados">{c.fonte_dados}</Fato>
            </dl>
            {c.obs && <p className="whitespace-pre-wrap text-sm"><span className="text-muted-foreground">Obs.: </span>{c.obs}</p>}
          </Bloco>
          <Bloco titulo="Documentos">
            {arquivos.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum documento ligado.</p> : <DocumentosAgrupados arquivos={arquivos} />}
            {c.pasta_web && <Button asChild size="sm" variant="outline"><a href={c.pasta_web} target="_blank" rel="noreferrer"><FolderOpen className="h-4 w-4" />Abrir pasta na rede</a></Button>}
          </Bloco>
        </div>
      </SheetContent>
    </Sheet>
  );
}

const ORDEM_TIPOS = ["contrato", "aditivo", "reajuste", "renovacao", "distrato", "anexo", "minuta"] as const;
const ROTULO_TIPO: Record<string, string> = { contrato: "Contratos", aditivo: "Aditivos", reajuste: "Reajustes", renovacao: "Renovações", distrato: "Distratos", anexo: "Anexos", minuta: "Minutas", sem: "Sem tipo" };
const MAX_GRUPO = 30;
function DocumentosAgrupados({ arquivos }: { arquivos: ArquivoContrato[] }) {
  const grupos = [...ORDEM_TIPOS, "sem"].map((t) => ({ tipo: t, itens: arquivos.filter((f) => (f.tipo ?? "sem") === t) })).filter((g) => g.itens.length > 0);
  const outros = arquivos.filter((f) => f.tipo === "outro");
  return <div className="space-y-3">
    {grupos.map((g) => <div key={g.tipo}><p className="mb-1 text-xs font-medium uppercase text-muted-foreground">{ROTULO_TIPO[g.tipo]} ({g.itens.length})</p><ListaDocs itens={g.itens} /></div>)}
    {outros.length > 0 && <details><summary className="cursor-pointer text-xs font-medium uppercase text-muted-foreground">Outros arquivos ({outros.length})</summary><div className="mt-1"><ListaDocs itens={outros} /></div></details>}
  </div>;
}
function ListaDocs({ itens }: { itens: ArquivoContrato[] }) {
  const [todos, setTodos] = useState(false);
  const visiveis = todos ? itens : itens.slice(0, MAX_GRUPO);
  return <>
    <ul className="space-y-1 text-sm">
      {visiveis.map((f) => (
        <li key={f.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <span className="min-w-0 truncate">{f.web && f.status_rede !== "removido" ? <a className="text-primary underline-offset-2 hover:underline" href={f.web} target="_blank" rel="noreferrer">{f.nome || "Documento"} <ExternalLink className="inline h-3 w-3" /></a> : (f.nome || "Documento")}{f.status_rede === "removido" && <span className="ml-2 text-xs text-muted-foreground">Sumiu da pasta</span>}</span>
          <span className="shrink-0 text-muted-foreground">{formatarDataTexto(f.data_texto)}</span>
        </li>
      ))}
    </ul>
    {itens.length > MAX_GRUPO && <button type="button" className="mt-1 text-xs text-primary hover:underline" onClick={() => setTodos((v) => !v)}>{todos ? "Mostrar menos" : `Ver todos (${itens.length})`}</button>}
  </>;
}
