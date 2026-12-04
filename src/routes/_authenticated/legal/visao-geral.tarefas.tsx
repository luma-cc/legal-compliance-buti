import { createFileRoute, type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Tarefas } from "@/components/tarefas/Tarefas";
import { tarefasQuery } from "@/lib/tarefas/tarefas";

const texto = () => fallback(z.string().optional(), undefined);
const busca = z.object({
  aba: texto(), abrir: texto(), status: texto(), responsavel: texto(), prioridade: texto(), origem: texto(), janela: texto(), busca: texto(),
  minhas: fallback(z.boolean().optional(), undefined),
});
const desc = "Tarefas da equipe Legal e pendências automáticas dos módulos.";

export const Route = createFileRoute("/_authenticated/legal/visao-geral/tarefas")({
  validateSearch: zodValidator(busca),
  head: () => ({
    meta: [
      { title: "Tarefas | Butiá GG, Legal & Compliance" },
      { name: "description", content: desc },
      { property: "og:title", content: "Tarefas | Butiá GG, Legal & Compliance" },
      { property: "og:description", content: desc },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(tarefasQuery),
  pendingComponent: () => <div className="p-5 text-sm text-muted-foreground" role="status">Carregando…</div>,
  errorComponent: Erro,
  notFoundComponent: () => <p className="p-5">Página não encontrada.</p>,
  component: Pagina,
});

function Erro({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main className="mx-auto max-w-4xl px-5 py-12">
      <p role="alert" className="text-destructive">{error instanceof Error ? error.message : "Erro ao carregar."}</p>
      <Button className="mt-4" onClick={() => { void router.invalidate(); reset(); }}>Tentar novamente</Button>
    </main>
  );
}

function Pagina() {
  const { aba, abrir, ...filtros } = Route.useSearch();
  const navigate = Route.useNavigate();
  return <Tarefas aba={aba === "pendencias" ? "pendencias" : "tarefas"} abrir={abrir} filtros={filtros}
    limparAbrir={() => void navigate({ to: ".", search: (p) => ({ ...p, abrir: undefined }), replace: true })}
    mudar={(a, f) => void navigate({ to: ".", search: { ...(a === "pendencias" ? { aba: a } : {}), ...f }, replace: true })} />;
}
