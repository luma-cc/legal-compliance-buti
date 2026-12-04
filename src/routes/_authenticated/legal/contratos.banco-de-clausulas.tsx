import { createFileRoute } from "@tanstack/react-router";
import { EmConstrucao } from "@/components/EmConstrucao";

export const Route = createFileRoute("/_authenticated/legal/contratos/banco-de-clausulas")({
  head: () => ({
    meta: [
      { title: "Banco de cláusulas | Butiá GG, Legal & Compliance" },
      { name: "description", content: "Banco de cláusulas — Butiá GG, Legal & Compliance. Em construção." },
      { property: "og:title", content: "Banco de cláusulas | Butiá GG, Legal & Compliance" },
      { property: "og:description", content: "Banco de cláusulas — Butiá GG, Legal & Compliance. Em construção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <EmConstrucao titulo="Banco de cláusulas" />;
}
