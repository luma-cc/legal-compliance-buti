import { createFileRoute, type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";
const busca = z.object({ abrir: z.string().optional(), frente: z.string().optional(), tipo: z.string().optional(), periodicidade: z.string().optional(), orgao: z.string().optional(), natureza: z.string().optional(), responsavel: z.string().optional(), de: z.string().optional(), ate: z.string().optional(), tipoOc: z.string().optional(), status: z.string().optional() });
import { Button } from "@/components/ui/button";
import { complianceQuery } from "@/lib/compliance/compliance";
import { AgendaRegulatoria } from "@/components/compliance/AgendaRegulatoria";

export const Route = createFileRoute("/_authenticated/legal/compliance/agenda-regulatoria")({
  validateSearch: zodValidator(busca),
  head: () => ({
    meta: [
      { title: "Agenda regulatória | Butiá Legal & Compliance" },
      { name: "description", content: "Obrigações regulatórias recorrentes e suas ocorrências." },
      { property: "og:title", content: "Agenda regulatória | Butiá Legal & Compliance" },
      { property: "og:description", content: "Obrigações regulatórias recorrentes e suas ocorrências." },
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

function Pagina() {
  const { abrir, ...filtros } = Route.useSearch();
  const navigate = Route.useNavigate();
  return <AgendaRegulatoria abrir={abrir} filtros={filtros} limparAbrir={() => void navigate({ to: ".", search: (p) => ({ ...p, abrir: undefined }), replace: true })} mudar={(f) => void navigate({ to: ".", search: f, replace: true })} />;
}
