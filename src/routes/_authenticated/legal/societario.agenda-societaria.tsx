import { createFileRoute } from "@tanstack/react-router";
import { EmConstrucao } from "@/components/EmConstrucao";

export const Route = createFileRoute("/_authenticated/legal/societario/agenda-societaria")({
  head: () => ({
    meta: [
      { title: "Agenda societária | Butiá Legal & Compliance" },
      { name: "description", content: "Agenda societária — Butiá Legal & Compliance. Em construção." },
      { property: "og:title", content: "Agenda societária | Butiá Legal & Compliance" },
      { property: "og:description", content: "Agenda societária — Butiá Legal & Compliance. Em construção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <EmConstrucao titulo="Agenda societária" />;
}
