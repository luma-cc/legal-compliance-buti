import { createFileRoute } from "@tanstack/react-router";
import { EmConstrucao } from "@/components/EmConstrucao";

export const Route = createFileRoute("/_authenticated/legal/contratos/fornecedores")({
  head: () => ({
    meta: [
      { title: "Fornecedores | Butiá Legal & Compliance" },
      { name: "description", content: "Fornecedores — Butiá Legal & Compliance. Em construção." },
      { property: "og:title", content: "Fornecedores | Butiá Legal & Compliance" },
      { property: "og:description", content: "Fornecedores — Butiá Legal & Compliance. Em construção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <EmConstrucao titulo="Fornecedores" />;
}
