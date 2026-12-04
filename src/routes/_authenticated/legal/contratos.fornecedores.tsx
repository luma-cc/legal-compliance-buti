import { createFileRoute, type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { Button } from "@/components/ui/button";
import { ListaContratos } from "@/components/contratos/ListaContratos";
import { contratosQuery } from "@/lib/contratos/contratos";
import { buscaContratos } from "@/lib/contratos/busca";

export const Route = createFileRoute("/_authenticated/legal/contratos/fornecedores")({
  validateSearch: zodValidator(buscaContratos),
  head: () => ({
    meta: [
      { title: "Fornecedores | Butiá GG, Legal & Compliance" },
      { name: "description", content: "Contratos com fornecedores." },
      { property: "og:title", content: "Fornecedores | Butiá GG, Legal & Compliance" },
      { property: "og:description", content: "Contratos com fornecedores." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(contratosQuery),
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
  const filtros = Route.useSearch();
  const navigate = Route.useNavigate();
  return <ListaContratos titulo="Fornecedores" descricao="Contratos com fornecedores." categoria="fornecedor" filtros={filtros} mudar={(f) => void navigate({ to: ".", search: f, replace: true })} />;
}
