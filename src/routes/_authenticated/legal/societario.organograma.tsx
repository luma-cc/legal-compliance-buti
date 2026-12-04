import { createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Organograma } from "@/components/societario/Organograma";
import { organogramaQuery } from "@/lib/societario/organograma-query";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/legal/societario/organograma")({
  head: () => ({
    meta: [
      { title: "Organograma | Butiá GG, Legal & Compliance" },
      { name: "description", content: "Organograma societário da Butiá, com sócios, sociedades e percentuais de participação e exportação em PDF." },
      { property: "og:title", content: "Organograma | Butiá GG, Legal & Compliance" },
      { property: "og:description", content: "Sociedades, sócios e participações no organograma societário da Butiá." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(organogramaQuery),
  pendingComponent: () => <p className="p-5 text-sm text-muted-foreground" role="status">Carregando organograma…</p>,
  errorComponent: Erro,
  component: Organograma,
});

function Erro({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return <main className="px-5 py-8"><p role="alert" className="text-destructive">{error instanceof Error ? error.message : "Não foi possível carregar o organograma."}</p><Button className="mt-4" onClick={() => { void router.invalidate(); reset(); }}>Tentar novamente</Button></main>;
}
