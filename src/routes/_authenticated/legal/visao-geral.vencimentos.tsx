import { createFileRoute } from "@tanstack/react-router";
import { EmConstrucao } from "@/components/EmConstrucao";

export const Route = createFileRoute("/_authenticated/legal/visao-geral/vencimentos")({
  head: () => ({
    meta: [
      { title: "Vencimentos | Butiá GG, Legal & Compliance" },
      { name: "description", content: "Vencimentos — Butiá GG, Legal & Compliance. Em construção." },
      { property: "og:title", content: "Vencimentos | Butiá GG, Legal & Compliance" },
      { property: "og:description", content: "Vencimentos — Butiá GG, Legal & Compliance. Em construção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <EmConstrucao titulo="Vencimentos" />;
}
