import { createFileRoute } from "@tanstack/react-router";
import { EmConstrucao } from "@/components/EmConstrucao";

export const Route = createFileRoute("/_authenticated/legal/contratos/asset")({
  head: () => ({
    meta: [
      { title: "Asset | Butiá Legal & Compliance" },
      { name: "description", content: "Asset — Butiá Legal & Compliance. Em construção." },
      { property: "og:title", content: "Asset | Butiá Legal & Compliance" },
      { property: "og:description", content: "Asset — Butiá Legal & Compliance. Em construção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <EmConstrucao titulo="Asset" />;
}
