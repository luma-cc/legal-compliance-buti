import { createFileRoute } from "@tanstack/react-router";
import { PainelVisaoGeral } from "@/components/visao-geral/PainelVisaoGeral";

export const Route = createFileRoute("/_authenticated/legal/visao-geral/painel")({
  head: () => ({
    meta: [
      { title: "Visão geral | Butiá GG, Legal & Compliance" },
      { name: "description", content: "Indicadores e pendências de Contratos, Procurações, Societário e Processos." },
      { property: "og:title", content: "Visão geral | Butiá GG, Legal & Compliance" },
      { property: "og:description", content: "Indicadores e pendências do módulo Legal." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <PainelVisaoGeral />;
}
