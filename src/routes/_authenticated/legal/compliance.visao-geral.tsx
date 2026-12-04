import { createFileRoute, type ErrorComponentProps, useRouter } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { complianceQuery } from "@/lib/compliance/compliance";
import { VisaoCompliance } from "@/components/compliance/VisaoCompliance";

export const Route = createFileRoute("/_authenticated/legal/compliance/visao-geral")({

  head: () => ({
    meta: [
      { title: "Visão geral do Compliance | Butiá GG, Legal & Compliance" },
      { name: "description", content: "Ocorrências, obrigações e políticas que exigem atenção." },
      { property: "og:title", content: "Visão geral do Compliance | Butiá GG, Legal & Compliance" },
      { property: "og:description", content: "Ocorrências, obrigações e políticas que exigem atenção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(complianceQuery),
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

function Pagina() { return <VisaoCompliance />; }
