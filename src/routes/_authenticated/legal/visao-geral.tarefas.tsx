import { createFileRoute } from "@tanstack/react-router";
import { EmConstrucao } from "@/components/EmConstrucao";

export const Route = createFileRoute("/_authenticated/legal/visao-geral/tarefas")({
  head: () => ({
    meta: [
      { title: "Tarefas | Butiá Legal & Compliance" },
      { name: "description", content: "Tarefas — Butiá Legal & Compliance. Em construção." },
      { property: "og:title", content: "Tarefas | Butiá Legal & Compliance" },
      { property: "og:description", content: "Tarefas — Butiá Legal & Compliance. Em construção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <EmConstrucao titulo="Tarefas" />;
}
