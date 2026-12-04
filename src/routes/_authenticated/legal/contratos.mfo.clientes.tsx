import { createFileRoute } from "@tanstack/react-router";
import { EmConstrucao } from "@/components/EmConstrucao";

export const Route = createFileRoute("/_authenticated/legal/contratos/mfo/clientes")({
  head: () => ({
    meta: [
      { title: "Clientes (Compliance) | Butiá GG, Legal & Compliance" },
      { name: "description", content: "Clientes (Compliance) — Butiá GG, Legal & Compliance. Em construção." },
      { property: "og:title", content: "Clientes (Compliance) | Butiá GG, Legal & Compliance" },
      { property: "og:description", content: "Clientes (Compliance) — Butiá GG, Legal & Compliance. Em construção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <EmConstrucao titulo="Clientes (Compliance)" />;
}
