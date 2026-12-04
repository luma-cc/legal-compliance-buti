import { createFileRoute, type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Procuracoes } from "@/components/societario/Procuracoes";
import { DIRECOES, procuracoesQuery, type Direcao } from "@/lib/societario/procuracoes";

const busca = z.object({
  abrir: fallback(z.string().optional(), undefined),
  aba: fallback(z.string().optional(), undefined),
  situacao: fallback(z.string().optional(), undefined),
  texto: fallback(z.string().optional(), undefined),
  sigla: fallback(z.string().optional(), undefined),
});
const desc = "Procurações outorgadas, recebidas de clientes e de associados, com situação pela validade.";

export const Route = createFileRoute("/_authenticated/legal/societario/procuracoes")({
  validateSearch: zodValidator(busca),
  head: () => ({
    meta: [
      { title: "Procurações | Butiá GG, Legal & Compliance" },
      { name: "description", content: desc },
      { property: "og:title", content: "Procurações | Butiá GG, Legal & Compliance" },
      { property: "og:description", content: desc },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(procuracoesQuery),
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
  const { aba, abrir, ...filtros } = Route.useSearch();
  const navigate = Route.useNavigate();
  const atual: Direcao = DIRECOES.find((d) => d.id === aba)?.id ?? "outorgada";
  return <Procuracoes abrir={abrir} limparAbrir={() => void navigate({ to: ".", search: (p) => ({ ...p, abrir: undefined }), replace: true })} aba={atual} filtros={filtros} mudar={(a, f) => void navigate({ to: ".", search: { aba: a, ...f }, replace: true })} />;
}
