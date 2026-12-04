import { createFileRoute, type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { Button } from "@/components/ui/button";
import { ListaFamilias } from "@/components/wealth/ListaFamilias";
import { wealthQuery } from "@/lib/wealth/wealth";
import { buscaFamilias } from "@/lib/wealth/busca";


export const Route = createFileRoute("/_authenticated/legal/wealth-planning/familias")({
  validateSearch: zodValidator(buscaFamilias),
  head: () => ({
    meta: [
      { title: "Famílias | Butiá GG, Legal & Compliance" },
      { name: "description", content: "Planejamento patrimonial e sucessório das famílias atendidas." },
      { property: "og:title", content: "Famílias | Butiá GG, Legal & Compliance" },
      { property: "og:description", content: "Planejamento patrimonial e sucessório das famílias atendidas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(wealthQuery),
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
  const { abrir } = Route.useSearch();
  const navigate = Route.useNavigate();
  return <ListaFamilias abrir={abrir} limparAbrir={() => void navigate({ to: ".", search: (p) => ({ ...p, abrir: undefined }), replace: true })} />;
}
