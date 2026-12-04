import { createFileRoute, type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { Button } from "@/components/ui/button";
import { GuiaEstudo } from "@/components/wealth/GuiaEstudo";
import { buscaGuia } from "@/lib/wealth/busca";
import { guiaQuery, textosQuery } from "@/lib/wealth/textos";

export const Route = createFileRoute("/_authenticated/legal/wealth-planning/guia-de-estudo")({
  validateSearch: zodValidator(buscaGuia),
  head: () => ({
    meta: [
      { title: "Guia de estudo | Butiá GG, Legal & Compliance" },
      { name: "description", content: "Temas de planejamento patrimonial e sucessório para estudo e revisão." },
      { property: "og:title", content: "Guia de estudo | Butiá GG, Legal & Compliance" },
      { property: "og:description", content: "Temas de planejamento patrimonial e sucessório para estudo e revisão." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(guiaQuery), context.queryClient.prefetchQuery(textosQuery)]),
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
  const { tema } = Route.useSearch();
  return <GuiaEstudo tema={tema} />;
}
