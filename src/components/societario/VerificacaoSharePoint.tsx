import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, FolderSearch, LoaderCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { verificarSharePointSocietario } from "@/lib/societario/sharepoint-societario.functions";
import { rotuloAlteracao } from "@/lib/societario/contratos-sociais";

function dataHora(valor: string | null): string {
  if (!valor) return "—";
  const data = new Date(valor);
  return Number.isNaN(data.getTime())
    ? valor
    : new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(data);
}

export function VerificacaoSharePoint() {
  const verificar = useServerFn(verificarSharePointSocietario);
  const mutacao = useMutation({ mutationFn: () => verificar() });
  const resultado = mutacao.data;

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
        Consulta somente de leitura, executada uma vez a cada clique.
      </p>

      {mutacao.error && (
        <p
          role="alert"
          className="mt-4 whitespace-pre-wrap break-words rounded-md border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive"
        >
          {mutacao.error.message}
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

          {resultado.sociedades.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              Nenhuma sociedade interna com pasta do SharePoint configurada.
            </p>
          ) : (
            <div className="mt-5 space-y-6">
              {resultado.sociedades.map((sociedade) => (
                <article key={sociedade.sociedadeId} className="rounded-lg border p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-lg font-semibold text-primary">
                      {sociedade.sigla}
                    </h3>
                    <span className="text-sm text-muted-foreground">{sociedade.nome}</span>
                  </div>

                  <dl className="mt-4 grid grid-cols-3 gap-2">
                    {(
                      [
                        ["Arquivos na pasta", sociedade.totais.arquivos],
                        ["Atos no banco", sociedade.totais.atos],
                        ["Casados", sociedade.totais.casados],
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

                  <div className="mt-5 grid gap-5 lg:grid-cols-2">
                    <div className="min-w-0">
                      <h4 className="text-sm font-semibold text-primary">
                        Arquivos novos na pasta (não cadastrados){" "}
                        <Badge variant="secondary" className="ml-1">
                          {sociedade.arquivosNovos.length}
                        </Badge>
                      </h4>
                      {sociedade.arquivosNovos.length === 0 ? (
                        <p className="mt-2 text-sm text-muted-foreground">Nenhum arquivo novo.</p>
                      ) : (
                        <ul className="mt-3 space-y-3">
                          {sociedade.arquivosNovos.map((arquivo) => (
                            <li key={arquivo.id} className="rounded-md border p-3 text-sm">
                              <p className="break-words font-medium">{arquivo.nome}</p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {arquivo.subpasta || "Pasta principal"} · Modificado em{" "}
                                {dataHora(arquivo.modificadoEm)}
                              </p>
                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                {arquivo.webUrl && /^https?:\/\//i.test(arquivo.webUrl) && (
                                  <a
                                    href={arquivo.webUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-sm text-accent underline-offset-2 hover:underline"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                    Abrir no SharePoint
                                  </a>
                                )}
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled
                                  className="h-auto whitespace-normal text-left"
                                >
                                  Cadastrar ato a partir do arquivo (em breve)
                                </Button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="min-w-0">
                      <h4 className="text-sm font-semibold text-primary">
                        Atos cadastrados sem arquivo na pasta{" "}
                        <Badge variant="secondary" className="ml-1">
                          {sociedade.atosSemArquivo.length}
                        </Badge>
                      </h4>
                      {sociedade.atosSemArquivo.length === 0 ? (
                        <p className="mt-2 text-sm text-muted-foreground">
                          Nenhum ato sem arquivo.
                        </p>
                      ) : (
                        <ul className="mt-3 space-y-2">
                          {sociedade.atosSemArquivo.map((ato) => (
                            <li
                              key={ato.id}
                              className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm"
                            >
                              <p className="font-medium">
                                {rotuloAlteracao(ato.numero)} · {ato.titulo}
                              </p>
                              <p className="mt-1 break-words text-xs text-muted-foreground">
                                {ato.arquivoNome || "Sem nome de arquivo cadastrado"}
                              </p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
