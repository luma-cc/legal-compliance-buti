import { createFileRoute } from "@tanstack/react-router";
import { EmConstrucao } from "@/components/EmConstrucao";

export const Route = createFileRoute("/_authenticated/legal/contratos/parcerias")({
  head: () => ({
    meta: [
      { title: "Parcerias | Butiá Legal & Compliance" },
      { name: "description", content: "Parcerias — Butiá Legal & Compliance. Em construção." },
      { property: "og:title", content: "Parcerias | Butiá Legal & Compliance" },
      { property: "og:description", content: "Parcerias — Butiá Legal & Compliance. Em construção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <EmConstrucao titulo="Parcerias" />;
}
