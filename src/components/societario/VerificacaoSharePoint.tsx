import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, FolderSearch, LoaderCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  alterarStatusArquivo,
  verificarSharePointSocietario,
  type ArquivoPainel,
  type ResultadoPainelSharePoint,
} from "@/lib/societario/sharepoint-societario.functions";
import { rotuloAlteracao } from "@/lib/societario/contratos-sociais";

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
  const [resultado, setResultado] = useState<ResultadoPainelSharePoint | null>(null);
  const [mostrarIgnorados, setMostrarIgnorados] = useState(false);
  const [motivos, setMotivos] = useState<Record<string, string>>({});
  const mutacao = useMutation({
    mutationFn: () => verificar(),
    onSuccess: (dados) => setResultado(dados),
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
            const presentes = arquivos.filter((a) => !a.naoEncontrado);
            return {
              ...s,
              arquivos,
              contadores: {
                novos: presentes.filter((a) => a.status === "novo").length,
                ignorados: presentes.filter((a) => a.status === "ignorado").length,
                cadastrados: presentes.filter((a) => a.status === "cadastrado").length,
              },
            };
          }),
        },
      ),
  });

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
            Possível versão do ato {a.possivelVersaoDe} (já cadastrado)
          </p>
        )}
        {a.status === "ignorado" && a.motivo && (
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
              <Button type="button" size="sm" variant="outline" disabled>
                Cadastrar ato (em breve)
              </Button>
            </>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={mudanca.isPending}
              onClick={() => mudanca.mutate({ id: a.id, acao: "desfazer" })}
            >
              Desfazer
            </Button>
          )}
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

      {(mutacao.error ?? mudanca.error) && (
        <p
          role="alert"
          className="mt-4 whitespace-pre-wrap break-words rounded-md border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive"
        >
          {(mutacao.error ?? mudanca.error)?.message}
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
              <input
                type="checkbox"
                checked={mostrarIgnorados}
                onChange={(e) => setMostrarIgnorados(e.target.checked)}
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
                const novos = s.arquivos.filter((a) => a.status === "novo");
                const ignorados = s.arquivos.filter((a) => a.status === "ignorado");
                return (
                  <article key={s.sociedadeId} className="rounded-lg border p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-lg font-semibold text-primary">{s.sigla}</h3>
                      <span className="text-sm text-muted-foreground">{s.nome}</span>
                    </div>
                    <dl className="mt-4 grid grid-cols-3 gap-2">
                      {(
                        [
                          ["Novos", s.contadores.novos],
                          ["Ignorados", s.contadores.ignorados],
                          ["Cadastrados", s.contadores.cadastrados],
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
    </section>
  );
}
