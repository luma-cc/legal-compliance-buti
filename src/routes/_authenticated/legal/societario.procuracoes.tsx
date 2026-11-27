import { createFileRoute } from "@tanstack/react-router";
import { EmConstrucao } from "@/components/EmConstrucao";

export const Route = createFileRoute("/_authenticated/legal/societario/procuracoes")({
  head: () => ({
    meta: [
      { title: "Procurações | Butiá Legal & Compliance" },
      { name: "description", content: "Procurações — Butiá Legal & Compliance. Em construção." },
      { property: "og:title", content: "Procurações | Butiá Legal & Compliance" },
      { property: "og:description", content: "Procurações — Butiá Legal & Compliance. Em construção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <EmConstrucao titulo="Procurações" />;
}
