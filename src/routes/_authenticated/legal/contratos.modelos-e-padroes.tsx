import { createFileRoute } from "@tanstack/react-router";
import { EmConstrucao } from "@/components/EmConstrucao";

export const Route = createFileRoute("/_authenticated/legal/contratos/modelos-e-padroes")({
  head: () => ({
    meta: [
      { title: "Modelos e padrões | Butiá GG, Legal & Compliance" },
      { name: "description", content: "Modelos e padrões — Butiá GG, Legal & Compliance. Em construção." },
      { property: "og:title", content: "Modelos e padrões | Butiá GG, Legal & Compliance" },
      { property: "og:description", content: "Modelos e padrões — Butiá GG, Legal & Compliance. Em construção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <EmConstrucao titulo="Modelos e padrões" />;
}
