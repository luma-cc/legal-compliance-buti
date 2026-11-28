import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, FolderSearch, LoaderCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  alterarStatusArquivo,
  alterarVersaoAssinada,
  verificarSharePointSocietario,
  vincularArquivoAto,
  lerArquivoSocietario,
  type ArquivoPainel,
  type LeituraIA,
  type ResultadoPainelSharePoint,
} from "@/lib/societario/sharepoint-societario.functions";
import { CHAVE_CONTRATOS_SOCIAIS, rotuloAlteracao } from "@/lib/societario/contratos-sociais";
import { contarArquivos } from "@/lib/societario/sharepoint";
import { RevisaoLeituraIA, type DecisaoLeitura } from "./RevisaoLeituraIA";

function dataHora(valor: string | null): string {
  if (!valor) return "—";
  const data = new Date(valor);
  return Number.isNaN(data.getTime())
    ? valor
    : new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(data);
}

function LinkSharePoint({ url }: { url: string | null }) {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-sm text-accent underline-offset-2 hover:underline"
    >
      <ExternalLink className="h-3.5 w-3.5" />
      Abrir no SharePoint
    </a>
  );
}

export function VerificacaoSharePoint() {
  const verificar = useServerFn(verificarSharePointSocietario);
  const alterar = useServerFn(alterarStatusArquivo);
  const vincular = useServerFn(vincularArquivoAto);
  const alterarAssinada = useServerFn(alterarVersaoAssinada);
  const lerIA = useServerFn(lerArquivoSocietario);
  const [revisao, setRevisao] = useState<{ arquivo: ArquivoPainel; leitura: LeituraIA } | null>(null);
  const [assinatura, setAssinatura] = useState<{ arquivo: ArquivoPainel; atoId: string | null } | null>(null);
  const [confirmarAssinatura, setConfirmarAssinatura] = useState(false);
  const queryClient = useQueryClient();
  const [vinculo, setVinculo] = useState<{ sociedadeId: string; atoId: string; titulo: string } | null>(null);
  const [arquivoEscolhido, setArquivoEscolhido] = useState<ArquivoPainel | null>(null);
  const [resultado, setResultado] = useState<ResultadoPainelSharePoint | null>(null);
  const [mostrarIgnorados, setMostrarIgnorados] = useState(false);
  const [motivos, setMotivos] = useState<Record<string, string>>({});
  const mutacao = useMutation({
    mutationFn: () => verificar(),
    onSuccess: (dados) => {
      setResultado(dados);
      void queryClient.invalidateQueries({ queryKey: CHAVE_CONTRATOS_SOCIAIS });
    },
  });
  const mudanca = useMutation({
    mutationFn: (v: { id: string; acao: "ignorar" | "desfazer"; motivo?: string | undefined }) =>
      alterar({ data: v }),
    onSuccess: (campos, v) =>
      setResultado((r) =>
        r && {
          ...r,
          sociedades: r.sociedades.map((s) => {
            const arquivos = s.arquivos.map((a) =>
              a.id === v.id ? { ...a, ...campos, statusManual: true } : a,
            );
            return {
              ...s,
              arquivos,
               contadores: contarArquivos(arquivos),
            };
          }),
        },
      ),
  });

  const vinculacao = useMutation({
    mutationFn: (v: { atoId: string; arquivoId: string }) => vincular({ data: v }),
    onSuccess: (v) => {
      setResultado((r) => r && ({ ...r, sociedades: r.sociedades.map((s) => {
        const arquivos = s.arquivos.map((a) => a.id === v.arquivoId
          ? { ...a, status: "cadastrado", motivo: null, statusManual: false, possivelVersaoDe: null }
          : a);
        return { ...s, arquivos, contadores: contarArquivos(arquivos), atosSemArquivo: s.atosSemArquivo.filter((a) => a.id !== v.atoId) };
      }) }));
      setVinculo(null);
      setArquivoEscolhido(null);
      void queryClient.invalidateQueries({ queryKey: CHAVE_CONTRATOS_SOCIAIS });
    },
  });

  const versao = useMutation({
    mutationFn: (v: { arquivoId: string; atoId: string | null }) => alterarAssinada({ data: v }),
    onSuccess: (v) => {
      setResultado((r) => r && ({ ...r, sociedades: r.sociedades.map((s) => {
        const arquivos = s.arquivos.map((a) => a.id === v.arquivoId ? { ...a,
          status: v.atoId ? "complementar" : "novo", atoId: v.atoId, papel: v.atoId ? "assinada" : null,
          motivo: null, statusManual: true, possivelVersaoDe: null } : a);
        return { ...s, arquivos, contadores: contarArquivos(arquivos) };
      }) }));
      setAssinatura(null);
      setConfirmarAssinatura(false);
      void queryClient.invalidateQueries({ queryKey: CHAVE_CONTRATOS_SOCIAIS });
    },
  });

  const leitura = useMutation({
    mutationFn: (a: ArquivoPainel) => lerIA({ data: { arquivoId: a.id } }),
    onSuccess: (l, a) => setRevisao({ arquivo: a, leitura: l }),
  });

  function aplicarDecisao(arquivoId: string, d: DecisaoLeitura) {
    setRevisao(null);
    if (d.acao === "descartar") return;
    const campos = d.acao === "cadastrar"
      ? { status: "cadastrado", motivo: null, statusManual: false }
      : { status: "ignorado", motivo: d.acao === "copia" ? `cópia do ato ${d.numero}` : d.motivo, statusManual: true };
    setResultado((r) => r && ({ ...r, sociedades: r.sociedades.map((s) => {
      const arquivos = s.arquivos.map((a) => a.id === arquivoId ? { ...a, ...campos, possivelVersaoDe: null } : a);
      return { ...s, arquivos, contadores: contarArquivos(arquivos) };
    }) }));
  }

  const comLinks = resultado?.sociedades.filter((s) => s.linksAtualizados.length > 0) ?? [];

  function itemArquivo(a: ArquivoPainel) {
    return (
      <li key={a.id} className="rounded-md border p-3 text-sm">
        <p className="break-words font-medium">{a.nome}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {a.subpasta || "Pasta principal"} · Modificado em {dataHora(a.modificadoEm)}
          {a.numeroDetectado !== null && ` · Nº detectado: ${a.numeroDetectado}`}
          {a.etiquetas && ` · ${a.etiquetas}`}
        </p>
        {a.naoEncontrado && (
          <p className="mt-1 text-xs text-destructive">não encontrado na última verificação</p>
        )}
        {a.status === "novo" && a.possivelVersaoDe !== null && (
          <p className="mt-1 text-xs font-medium text-primary">
            Possível cópia ou versão anterior do ato {a.possivelVersaoDe} (já cadastrado)
          </p>
        )}
        {a.sociedadeSugerida && (
          <p className="mt-1 text-xs font-medium text-primary">Parece ser da {a.sociedadeSugerida}: mover para a pasta dela</p>
        )}
        {a.motivo && (
          <p className="mt-1 text-xs text-muted-foreground">Motivo: {a.motivo}</p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <LinkSharePoint url={a.webUrl} />
          {a.status === "novo" ? (
            <>
              <Input
                aria-label={`Motivo para ignorar ${a.nome}`}
                placeholder="Motivo curto"
                className="h-8 w-40"
                maxLength={200}
                value={motivos[a.id] ?? ""}
                onChange={(e) => setMotivos((m) => ({ ...m, [a.id]: e.target.value }))}
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={mudanca.isPending}
                onClick={() => mudanca.mutate({ id: a.id, acao: "ignorar", motivo: motivos[a.id] })}
              >
                Ignorar
              </Button>
              <Button type="button" size="sm" variant="outline" disabled={a.naoEncontrado}
                onClick={() => { setAssinatura({ arquivo: a, atoId: null }); setConfirmarAssinatura(false); versao.reset(); }}>
                Marcar como versão assinada do ato…
              </Button>
              <Button type="button" size="sm" variant="outline"
                disabled={a.naoEncontrado || leitura.isPending}
                onClick={() => leitura.mutate(a)}>
                {leitura.isPending && leitura.variables?.id === a.id ? "Lendo com IA…" : "Ler com IA"}
              </Button>
              <span className="text-xs text-muted-foreground">O conteúdo do arquivo será enviado ao modelo de IA do Lovable para leitura.</span>
            </>
          ) : a.status === "ignorado" ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={mudanca.isPending}
              onClick={() => mudanca.mutate({ id: a.id, acao: "desfazer" })}
            >
              Desfazer
            </Button>
          ) : a.status === "complementar" ? <Button type="button" size="sm" variant="outline" disabled={versao.isPending}
            onClick={() => versao.mutate({ arquivoId: a.id, atoId: null })}>Desvincular</Button> : null}
        </div>
      </li>
    );
  }

  return (
    <section aria-label="Verificação do SharePoint" className="mt-6">
      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          disabled={mutacao.isPending}
          onClick={() => mutacao.mutate()}
        >
          {mutacao.isPending ? (
            <LoaderCircle className="h-4 w-4 animate-spin" />
          ) : (
            <FolderSearch className="h-4 w-4" />
          )}
          {mutacao.isPending ? "Verificando SharePoint…" : "Verificar SharePoint"}
        </Button>
      </div>
      <p className="mt-2 text-right text-xs text-muted-foreground">
        Somente leitura no SharePoint; executada uma vez a cada clique.
      </p>

      {(mutacao.error ?? mudanca.error ?? vinculacao.error ?? versao.error ?? leitura.error) && (
        <p
          role="alert"
          className="mt-4 whitespace-pre-wrap break-words rounded-md border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive"
        >
          {(mutacao.error ?? mudanca.error ?? vinculacao.error ?? versao.error ?? leitura.error)?.message}
        </p>
      )}

      {resultado && (
        <div className="mt-5 rounded-lg border bg-card p-5" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-semibold text-primary">
              Resultado da verificação
            </h2>
            <p className="text-sm text-muted-foreground">
              Verificado em {dataHora(resultado.verificadoEm)}
            </p>
          </div>

          <div className="mt-4 rounded-md bg-muted/50 p-3 text-sm">
            <p className="font-medium text-primary">
              Links de atos atualizados: {resultado.totalLinksAtualizados}
            </p>
            {comLinks.length > 0 && (
              <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                {comLinks.map((s) => (
                  <li key={s.sociedadeId}>
                    <span className="font-medium text-foreground">{s.sigla}</span> (
                    {s.linksAtualizados.length}):{" "}
                    {s.linksAtualizados.map((l) => rotuloAlteracao(l.numero)).join(", ")}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {resultado.sociedades.length > 0 && (
            <label className="mt-4 flex items-center gap-2 text-sm">
              <Checkbox
                id="mostrar-ignorados"
                checked={mostrarIgnorados}
                onCheckedChange={(v) => setMostrarIgnorados(v === true)}
              />
              Mostrar ignorados
            </label>
          )}

          {resultado.sociedades.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              Nenhuma sociedade interna com pasta do SharePoint configurada.
            </p>
          ) : (
            <div className="mt-5 space-y-6">
              {resultado.sociedades.map((s) => {
                const novos = s.arquivos.filter((a) => a.status === "novo" && !a.naoEncontrado);
                const ignorados = s.arquivos.filter((a) => a.status === "ignorado" && !a.naoEncontrado);
                const complementares = s.arquivos.filter((a) => a.status === "complementar" && !a.naoEncontrado);
                const ausentes = s.arquivos.filter((a) => a.naoEncontrado && a.status !== "removido");
                const removidos = s.arquivos.filter((a) => a.status === "removido");
                return (
                  <article key={s.sociedadeId} className="rounded-lg border p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-lg font-semibold text-primary">{s.sigla}</h3>
                      <span className="text-sm text-muted-foreground">{s.nome}</span>
                    </div>
                    <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {(
                        [
                          ["Novos", s.contadores.novos],
                          ["Ignorados", s.contadores.ignorados],
                          ["Cadastrados", s.contadores.cadastrados],
                          ["Complementares", s.contadores.complementares],
                        ] as const
                      ).map(([rotulo, total]) => (
                        <div key={rotulo} className="rounded-md bg-muted/50 p-3 text-center">
                          <dt className="text-xs text-muted-foreground">{rotulo}</dt>
                          <dd className="mt-1 font-display text-2xl font-semibold text-primary">
                            {total}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    <h4 className="mt-5 text-sm font-semibold text-primary">
                      Arquivos novos{" "}
                      <Badge variant="secondary" className="ml-1">
                        {novos.length}
                      </Badge>
                    </h4>
                    {novos.length === 0 ? (
                      <p className="mt-2 text-sm text-muted-foreground">Nenhum arquivo novo.</p>
                    ) : (
                      <ul className="mt-3 space-y-3">{novos.map(itemArquivo)}</ul>
                    )}
                    <h4 className="mt-5 text-sm font-semibold text-primary">Complementares <Badge variant="secondary" className="ml-1">{complementares.length}</Badge></h4>
                    {complementares.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Nenhuma versão assinada vinculada.</p> : <ul className="mt-3 space-y-3">{complementares.map((a) => <li key={a.id}>
                      <p className="mb-1 text-xs text-muted-foreground">Versão assinada · {s.atos?.find((ato) => ato.id === a.atoId)?.titulo ?? "Ato vinculado"}</p>
                      <ul>{itemArquivo(a)}</ul>
                    </li>)}</ul>}
                    {mostrarIgnorados && (
                      <>
                        <h4 className="mt-5 text-sm font-semibold text-primary">
                          Ignorados{" "}
                          <Badge variant="secondary" className="ml-1">
                            {ignorados.length}
                          </Badge>
                        </h4>
                        <ul className="mt-3 space-y-3">{ignorados.map(itemArquivo)}</ul>
                      </>
                    )}
                    <h4 className="mt-5 text-sm font-semibold text-primary">Atos sem arquivo na pasta <Badge variant="secondary" className="ml-1">{s.atosSemArquivo.length}</Badge></h4>
                    {s.atosSemArquivo.length === 0 ? (
                      <p className="mt-2 text-sm text-muted-foreground">Nenhum ato sem arquivo na pasta.</p>
                    ) : (
                      <ul className="mt-3 space-y-3">
                        {s.atosSemArquivo.map((a) => (
                          <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 text-sm">
                            <span className="min-w-0 break-words">{rotuloAlteracao(a.numero)} · {a.titulo}</span>
                            <Button type="button" size="sm" variant="outline" disabled={novos.length === 0}
                              onClick={() => { setVinculo({ sociedadeId: s.sociedadeId, atoId: a.id, titulo: a.titulo }); setArquivoEscolhido(null); vinculacao.reset(); }}>
                              Vincular a um arquivo novo
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                    {ausentes.length > 0 && <>
                      <h4 className="mt-5 text-sm font-semibold text-primary">Arquivos não encontrados na última verificação</h4>
                      <ul className="mt-3 space-y-3">{ausentes.map(itemArquivo)}</ul>
                    </>}
                    {removidos.length > 0 && (
                      <details className="mt-5">
                        <summary className="cursor-pointer text-sm font-semibold text-primary">
                          Removidos do SharePoint <Badge variant="secondary" className="ml-1">{removidos.length}</Badge>
                        </summary>
                        <ul className="mt-3 space-y-3">{removidos.map(itemArquivo)}</ul>
                      </details>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {resultado.pastasNovas.length > 0 && (
            <div className="mt-6 rounded-lg border border-dashed p-4">
              <h3 className="font-display text-lg font-semibold text-primary">
                Pastas novas no SharePoint
              </h3>
              <ul className="mt-2 space-y-2 text-sm">
                {resultado.pastasNovas.map((p) => (
                  <li key={p.nome} className="flex flex-wrap items-center gap-2">
                    <span>{p.nome}</span>
                    <LinkSharePoint url={p.webUrl} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      <Dialog open={vinculo !== null} onOpenChange={(aberto) => { if (!aberto && !vinculacao.isPending) { setVinculo(null); setArquivoEscolhido(null); } }}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{arquivoEscolhido ? "Confirmar vinculação" : "Vincular a um arquivo novo"}</DialogTitle>
            <DialogDescription className="break-words">{vinculo?.titulo}</DialogDescription>
          </DialogHeader>
          {arquivoEscolhido ? <>
            <p className="break-words text-sm">Vincular “{arquivoEscolhido.nome}” a este ato e substituir o nome, o link e a referência atuais?</p>
            <LinkSharePoint url={arquivoEscolhido.webUrl} />
            {vinculacao.error && <p role="alert" className="break-words text-sm text-destructive">{vinculacao.error.message}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" disabled={vinculacao.isPending} onClick={() => setArquivoEscolhido(null)}>Voltar</Button>
              <Button disabled={vinculacao.isPending} onClick={() => { if (vinculo) vinculacao.mutate({ atoId: vinculo.atoId, arquivoId: arquivoEscolhido.id }); }}>
                {vinculacao.isPending ? "Vinculando…" : "Confirmar vinculação"}
              </Button>
            </div>
          </> : <ul className="space-y-3">
            {resultado?.sociedades.find((s) => s.sociedadeId === vinculo?.sociedadeId)?.arquivos
              .filter((a) => a.status === "novo" && !a.naoEncontrado).map((a) => <li key={a.id} className="border-b pb-3">
                <p className="break-words text-sm">{a.nome}</p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2"><LinkSharePoint url={a.webUrl} /><Button size="sm" variant="outline" onClick={() => setArquivoEscolhido(a)}>Escolher</Button></div>
              </li>)}
          </ul>}
        </DialogContent>
      </Dialog>
      <Dialog open={assinatura !== null} onOpenChange={(aberto) => { if (!aberto && !versao.isPending) setAssinatura(null); }}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{confirmarAssinatura ? "Confirmar versão assinada" : "Marcar como versão assinada do ato…"}</DialogTitle>
            <DialogDescription className="break-words">{assinatura?.arquivo.nome}</DialogDescription>
          </DialogHeader>
          {versao.error && <p role="alert" className="break-words text-sm text-destructive">{versao.error.message}</p>}
          {confirmarAssinatura ? <>
            <p className="break-words text-sm">Vincular este arquivo como versão assinada de “{resultado?.sociedades.flatMap((s) => s.atos ?? []).find((a) => a.id === assinatura?.atoId)?.titulo}”, mantendo o documento principal?</p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" disabled={versao.isPending} onClick={() => setConfirmarAssinatura(false)}>Voltar</Button>
              <Button disabled={versao.isPending} onClick={() => { if (assinatura?.atoId) versao.mutate({ arquivoId: assinatura.arquivo.id, atoId: assinatura.atoId }); }}>Confirmar versão assinada</Button>
            </div>
          </> : <ul className="space-y-3">{resultado?.sociedades.find((s) => s.arquivos.some((a) => a.id === assinatura?.arquivo.id))?.atos?.map((ato) => <li key={ato.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <span className="min-w-0 break-words text-sm">{rotuloAlteracao(ato.numero)} · {ato.titulo}</span>
            <Button size="sm" variant="outline" onClick={() => { setAssinatura((v) => v && ({ ...v, atoId: ato.id })); setConfirmarAssinatura(true); }}>Escolher ato</Button>
          </li>)}</ul>}
        </DialogContent>
      </Dialog>
      {revisao && (
        <RevisaoLeituraIA
          arquivo={revisao.arquivo}
          leitura={revisao.leitura}
          onFechar={() => setRevisao(null)}
          onDecidido={(d) => aplicarDecisao(revisao.arquivo.id, d)}
        />
      )}
    </section>
  );
}
