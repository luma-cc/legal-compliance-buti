import { createFileRoute, type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";
import type { FiltroPolitica } from "@/lib/compliance/compliance";
const busca = z.object({ abrir: z.string().optional(), filtro: z.string().optional() });
const FILTROS: FiltroPolitica[] = ["todas", "vigentes", "vencidas", "revisao90", "sugeridas"];
import { Button } from "@/components/ui/button";
import { complianceQuery } from "@/lib/compliance/compliance";
import { Politicas } from "@/components/compliance/Politicas";

export const Route = createFileRoute("/_authenticated/legal/compliance/politicas-e-normativos")({
  validateSearch: zodValidator(busca),
  head: () => ({
    meta: [
      { title: "Políticas e normativos | Butiá GG, Legal & Compliance" },
      { name: "description", content: "Políticas internas, versões e revisões." },
      { property: "og:title", content: "Políticas e normativos | Butiá GG, Legal & Compliance" },
      { property: "og:description", content: "Políticas internas, versões e revisões." },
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
  const { abrir, filtro } = Route.useSearch();
  const navigate = Route.useNavigate();
  const f = FILTROS.includes(filtro as FiltroPolitica) ? (filtro as FiltroPolitica) : "todas";
  return <Politicas abrir={abrir} filtro={f} limparAbrir={() => void navigate({ to: ".", search: (p) => ({ ...p, abrir: undefined }), replace: true })} mudar={(x) => void navigate({ to: ".", search: { filtro: x === "todas" ? undefined : x }, replace: true })} />;
}
