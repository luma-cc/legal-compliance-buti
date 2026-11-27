import { createFileRoute } from "@tanstack/react-router";
import { EmConstrucao } from "@/components/EmConstrucao";

export const Route = createFileRoute("/_authenticated/legal/wealth-planning/familias")({
  head: () => ({
    meta: [
      { title: "Famílias | Butiá Legal & Compliance" },
      { name: "description", content: "Famílias — Butiá Legal & Compliance. Em construção." },
      { property: "og:title", content: "Famílias | Butiá Legal & Compliance" },
      { property: "og:description", content: "Famílias — Butiá Legal & Compliance. Em construção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <EmConstrucao titulo="Famílias" />;
}
