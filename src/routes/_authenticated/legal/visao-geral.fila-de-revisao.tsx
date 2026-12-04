import { createFileRoute } from "@tanstack/react-router";
import { EmConstrucao } from "@/components/EmConstrucao";

export const Route = createFileRoute("/_authenticated/legal/visao-geral/fila-de-revisao")({
  head: () => ({
    meta: [
      { title: "Fila de revisão | Butiá GG, Legal & Compliance" },
      { name: "description", content: "Fila de revisão — Butiá GG, Legal & Compliance. Em construção." },
      { property: "og:title", content: "Fila de revisão | Butiá GG, Legal & Compliance" },
      { property: "og:description", content: "Fila de revisão — Butiá GG, Legal & Compliance. Em construção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <EmConstrucao titulo="Fila de revisão" />;
}
