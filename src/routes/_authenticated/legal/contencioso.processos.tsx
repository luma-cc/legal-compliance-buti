import { createFileRoute, type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { Button } from "@/components/ui/button";
import { ListaProcessos } from "@/components/processos/ListaProcessos";
import { processosQuery } from "@/lib/processos/processos";
import { buscaProcessos } from "@/lib/processos/busca";

export const Route = createFileRoute("/_authenticated/legal/contencioso/processos")({
  validateSearch: zodValidator(buscaProcessos),
  head: () => ({
    meta: [
      { title: "Processos | Butiá GG, Legal & Compliance" },
      { name: "description", content: "Processos do contencioso, com prazos, andamentos e alertas." },
      { property: "og:title", content: "Processos | Butiá GG, Legal & Compliance" },
      { property: "og:description", content: "Processos do contencioso, com prazos, andamentos e alertas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(processosQuery),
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
  const { abrir, ...filtros } = Route.useSearch();
  const navigate = Route.useNavigate();
  return <ListaProcessos abrir={abrir} limparAbrir={() => void navigate({ to: ".", search: (p) => ({ ...p, abrir: undefined }), replace: true })} filtros={filtros} mudar={(f) => void navigate({ to: ".", search: f, replace: true })} />;
}
