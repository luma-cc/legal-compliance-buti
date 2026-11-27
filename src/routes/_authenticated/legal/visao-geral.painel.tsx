import { createFileRoute } from "@tanstack/react-router";
import { EmConstrucao } from "@/components/EmConstrucao";

export const Route = createFileRoute("/_authenticated/legal/visao-geral/painel")({
  head: () => ({
    meta: [
      { title: "Painel | Butiá Legal & Compliance" },
      { name: "description", content: "Painel — Butiá Legal & Compliance. Em construção." },
      { property: "og:title", content: "Painel | Butiá Legal & Compliance" },
      { property: "og:description", content: "Painel — Butiá Legal & Compliance. Em construção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <EmConstrucao titulo="Painel" />;
}
