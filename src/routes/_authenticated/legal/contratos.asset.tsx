import { createFileRoute, redirect } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { buscaContratos } from "@/lib/contratos/busca";
import { ROTAS_LEGAL } from "@/config/rotas";

export const Route = createFileRoute("/_authenticated/legal/contratos/asset")({
  validateSearch: zodValidator(buscaContratos),
  beforeLoad: ({ search }) => { throw redirect({ to: ROTAS_LEGAL.asset, search, replace: true }); },
  head: () => ({
    meta: [
      { title: "Redirecionando para Asset | Butiá GG, Legal & Compliance" },
      { name: "description", content: "Acesso à lista de contratos Asset." },
      { property: "og:title", content: "Redirecionando para Asset | Butiá GG, Legal & Compliance" },
      { property: "og:description", content: "Acesso à lista de contratos Asset." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
