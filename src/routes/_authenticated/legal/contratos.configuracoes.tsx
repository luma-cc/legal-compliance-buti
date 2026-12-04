import { createFileRoute } from "@tanstack/react-router";
import { ConfiguracoesContratos } from "@/components/contratos/ConfiguracoesContratos";
import { fase2Query } from "@/lib/contratos/fase2-query";

export const Route = createFileRoute("/_authenticated/legal/contratos/configuracoes")({
  head: () => ({ meta: [
    { title: "Configurações de contratos | Butiá GG, Legal & Compliance" },
    { name: "description", content: "Controle autorizado da leitura de contratos por IA e do consumo de créditos." },
    { property: "og:title", content: "Configurações de contratos | Butiá GG, Legal & Compliance" },
    { property: "og:description", content: "Controle autorizado da leitura de contratos por IA e do consumo de créditos." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(fase2Query),
  pendingComponent: () => <p className="p-5" role="status">Carregando configurações…</p>,
  errorComponent: () => <p className="p-5 text-destructive" role="alert">Não foi possível carregar as configurações.</p>,
  component: ConfiguracoesContratos,
});