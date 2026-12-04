import { createFileRoute, type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { ContratosSociais } from "@/components/societario/ContratosSociais";
import { contratosSociaisQuery } from "@/lib/societario/contratos-sociais";

const busca = z.object({ sociedade: fallback(z.string().optional(), undefined) });

export const Route = createFileRoute("/_authenticated/legal/societario/contratos-sociais")({
  validateSearch: zodValidator(busca),
  head: () => ({
    meta: [
      { title: "Contratos sociais | Butiá GG, Legal & Compliance" },
      { name: "description", content: "Contratos sociais, atos societários e quadro de sócios das sociedades do grupo Butiá." },
      { property: "og:title", content: "Contratos sociais | Butiá GG, Legal & Compliance" },
      { property: "og:description", content: "Contratos sociais, atos societários e quadro de sócios das sociedades do grupo Butiá." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(contratosSociaisQuery),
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
  const { sociedade } = Route.useSearch();
  const navigate = Route.useNavigate();
  return <ContratosSociais selecionada={sociedade} selecionar={(id) => void navigate({ to: ".", search: { sociedade: id }, replace: true })} />;
}
