import { createFileRoute } from "@tanstack/react-router";
import { EmConstrucao } from "@/components/EmConstrucao";

export const Route = createFileRoute("/_authenticated/legal/societario/contratos-sociais")({
  head: () => ({
    meta: [
      { title: "Contratos sociais | Butiá Legal & Compliance" },
      { name: "description", content: "Contratos sociais — Butiá Legal & Compliance. Em construção." },
      { property: "og:title", content: "Contratos sociais | Butiá Legal & Compliance" },
      { property: "og:description", content: "Contratos sociais — Butiá Legal & Compliance. Em construção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <EmConstrucao titulo="Contratos sociais" />;
}
