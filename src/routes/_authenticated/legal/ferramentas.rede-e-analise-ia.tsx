import { createFileRoute } from "@tanstack/react-router";
import { EmConstrucao } from "@/components/EmConstrucao";

export const Route = createFileRoute("/_authenticated/legal/ferramentas/rede-e-analise-ia")({
  head: () => ({
    meta: [
      { title: "Rede e análise IA | Butiá GG, Legal & Compliance" },
      { name: "description", content: "Rede e análise IA — Butiá GG, Legal & Compliance. Em construção." },
      { property: "og:title", content: "Rede e análise IA | Butiá GG, Legal & Compliance" },
      { property: "og:description", content: "Rede e análise IA — Butiá GG, Legal & Compliance. Em construção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <EmConstrucao titulo="Rede e análise IA" />;
}
