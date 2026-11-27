import { createFileRoute } from "@tanstack/react-router";
import { EmConstrucao } from "@/components/EmConstrucao";

export const Route = createFileRoute("/_authenticated/legal/wealth-planning/guia-de-estudo")({
  head: () => ({
    meta: [
      { title: "Guia de estudo | Butiá Legal & Compliance" },
      { name: "description", content: "Guia de estudo — Butiá Legal & Compliance. Em construção." },
      { property: "og:title", content: "Guia de estudo | Butiá Legal & Compliance" },
      { property: "og:description", content: "Guia de estudo — Butiá Legal & Compliance. Em construção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <EmConstrucao titulo="Guia de estudo" />;
}
