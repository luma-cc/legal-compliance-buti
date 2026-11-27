import { createFileRoute } from "@tanstack/react-router";
import { EmConstrucao } from "@/components/EmConstrucao";

export const Route = createFileRoute("/_authenticated/legal/contratos/gente")({
  head: () => ({
    meta: [
      { title: "Gente (MoU) | Butiá Legal & Compliance" },
      { name: "description", content: "Gente (MoU) — Butiá Legal & Compliance. Em construção." },
      { property: "og:title", content: "Gente (MoU) | Butiá Legal & Compliance" },
      { property: "og:description", content: "Gente (MoU) — Butiá Legal & Compliance. Em construção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <EmConstrucao titulo="Gente (MoU)" />;
}
