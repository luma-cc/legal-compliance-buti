import { createFileRoute } from "@tanstack/react-router";
import { EmConstrucao } from "@/components/EmConstrucao";

export const Route = createFileRoute("/_authenticated/legal/contencioso/processos")({
  head: () => ({
    meta: [
      { title: "Processos | Butiá Legal & Compliance" },
      { name: "description", content: "Processos — Butiá Legal & Compliance. Em construção." },
      { property: "og:title", content: "Processos | Butiá Legal & Compliance" },
      { property: "og:description", content: "Processos — Butiá Legal & Compliance. Em construção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <EmConstrucao titulo="Processos" />;
}
