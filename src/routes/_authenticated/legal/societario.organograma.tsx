import { createFileRoute } from "@tanstack/react-router";
import { EmConstrucao } from "@/components/EmConstrucao";

export const Route = createFileRoute("/_authenticated/legal/societario/organograma")({
  head: () => ({
    meta: [
      { title: "Organograma | Butiá Legal & Compliance" },
      { name: "description", content: "Organograma — Butiá Legal & Compliance. Em construção." },
      { property: "og:title", content: "Organograma | Butiá Legal & Compliance" },
      { property: "og:description", content: "Organograma — Butiá Legal & Compliance. Em construção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <EmConstrucao titulo="Organograma" />;
}
