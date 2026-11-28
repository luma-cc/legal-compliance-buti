import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });
});

const legalPaths = [
  "/legal/visao-geral/painel", "/legal/visao-geral/tarefas", "/legal/visao-geral/vencimentos", "/legal/visao-geral/fila-de-revisao",
  "/legal/contratos/todos", "/legal/contratos/fornecedores", "/legal/contratos/parcerias", "/legal/contratos/mfo",
  "/legal/contratos/mfo/clientes", "/legal/contratos/asset", "/legal/contratos/gente", "/legal/contratos/modelos-e-padroes", "/legal/contratos/banco-de-clausulas",
  "/legal/wealth-planning/familias", "/legal/wealth-planning/guia-de-estudo",
  "/legal/societario/contratos-sociais", "/legal/societario/agenda-societaria", "/legal/societario/procuracoes", "/legal/societario/organograma",
  "/legal/contencioso/processos", "/legal/ferramentas/rede-e-analise-ia",
];

describe("Legal destinations", () => {
  it.each(legalPaths)("matches its own leaf page for %s", (pathname) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const leaf = router.matchRoutes(pathname).at(-1);
    expect(leaf?.pathname).toBe(pathname);
    expect(leaf?.routeId).toBe(`/_authenticated${pathname === "/legal/contratos/mfo" ? `${pathname}_` : pathname}`);
  });

  it.each(["/ops/atribuicao-performance", "/ops/laminas", "/ops/laminas/butia", "/laminas/butia", "/fundo/top-cp-cic"])("removes the old destination %s", (pathname) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes(pathname).at(-1)?.routeId).toBe(rootRouteId);
  });
});

describe("Restricted app routes", () => {
  it.each(["/", ...legalPaths])("requires the authenticated parent for %s", (pathname) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes(pathname).map(match => match.routeId)).toContain("/_authenticated");
  });
  it.each(["/auth", "/reset-password"])("keeps %s outside the protected subtree", (pathname) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const matches = router.matchRoutes(pathname);
    expect(matches.at(-1)?.routeId).toBe(pathname);
    expect(matches.map(match => match.routeId)).not.toContain("/_authenticated");
  });
});


describe("Standalone Organograma print route", () => {
  it("retains the login/allowlist guard while bypassing the app frame and content parent", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const matches = router.matchRoutes("/legal/societario/organograma/imprimir");
    expect(matches.map(m => m.routeId)).toContain("/_authenticated");
    expect(matches.map(m => m.routeId)).not.toContain("/_authenticated/legal/societario/organograma");
    expect(matches.at(-1)?.routeId).toBe("/_authenticated/legal/societario/organograma_/imprimir");
    expect(matches.at(-1)?.staticData.standalonePrint).toBe(true);
  });
});
