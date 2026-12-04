import { createFileRoute, type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { AgendaSocietaria } from "@/components/societario/AgendaSocietaria";
import { agendaQuery } from "@/lib/societario/agenda";
import { procuracoesQuery } from "@/lib/societario/procuracoes";

const busca = z.object({
  abrir: fallback(z.string().optional(), undefined),
  sociedade: fallback(z.string().optional(), undefined),
  status: fallback(z.string().optional(), undefined),
  recorrencia: fallback(z.string().optional(), undefined),
  texto: fallback(z.string().optional(), undefined),
});
const desc = "Compromissos da agenda societária das sociedades do grupo Butiá, por prazo.";

export const Route = createFileRoute("/_authenticated/legal/societario/agenda-societaria")({
  validateSearch: zodValidator(busca),
  head: () => ({
    meta: [
      { title: "Agenda societária | Butiá GG, Legal & Compliance" },
      { name: "description", content: desc },
      { property: "og:title", content: "Agenda societária | Butiá GG, Legal & Compliance" },
      { property: "og:description", content: desc },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(agendaQuery), context.queryClient.ensureQueryData(procuracoesQuery)]),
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
  return <AgendaSocietaria abrir={abrir} limparAbrir={() => void navigate({ to: ".", search: (p) => ({ ...p, abrir: undefined }), replace: true })} filtros={filtros} mudarFiltros={(f) => void navigate({ to: ".", search: f, replace: true })} />;
}
