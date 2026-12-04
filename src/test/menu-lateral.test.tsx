import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { afterEach, describe, expect, it } from "vitest";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { MENU_LEGAL } from "@/config/menuLegal";

function desenhar(caminho: string, opts: { aberto?: boolean } = {}) {
  const root = createRootRoute({ component: () => <SidebarProvider defaultOpen={opts.aberto ?? true}><SidebarTrigger /><AppSidebar /><Outlet /></SidebarProvider> });
  const qualquer = createRoute({ getParentRoute: () => root, path: "$", component: () => null });
  const router = createRouter({ routeTree: root.addChildren([qualquer]), history: createMemoryHistory({ initialEntries: [caminho] }) });
  render(<RouterProvider router={router} />);
  return router;
}
const legal = () => screen.getByText("Legal").closest("[data-sidebar=group]") as HTMLElement;
afterEach(() => { cleanup(); window.innerWidth = 1280; });

describe("menu lateral do Legal", () => {
  it("ordem dos grupos", () => {
    expect(MENU_LEGAL.map((m) => m.titulo)).toEqual(["Visão geral", "Societário", "Contratos", "Wealth planning", "Compliance", "Contencioso", "Ferramentas"]);
  });
  it("Visão geral sem Painel no submenu; Contencioso sem submenu", () => {
    expect(MENU_LEGAL[0]!.subitens?.map((s) => s.titulo)).toEqual(["Tarefas", "Vencimentos", "Fila de revisão"]);
    const c = MENU_LEGAL.find((m) => m.id === "contencioso")!;
    expect(c.subitens).toBeUndefined(); expect(c.to).toBe("/legal/contencioso/processos");
  });
  it("Compliance: três telas, Configurações e itens Em breve desabilitados", async () => {
    const c = MENU_LEGAL.find((m) => m.id === "compliance")!;
    expect(c.subitens?.filter((s) => !s.emBreve).map((s) => s.titulo)).toEqual(["Visão geral", "Agenda regulatória", "Políticas e normativos", "Configurações"]);
    expect(c.subitens?.filter((s) => s.emBreve).map((s) => s.titulo)).toEqual(["Atualizações cadastrais", "QDD", "Atas de comitês", "Canal de Denúncias", "KYC/KYE/KYP"]);
    desenhar("/legal/compliance/agenda-regulatoria");
    await screen.findByText("Legal");
    expect(await within(legal()).findByRole("link", { name: "Agenda regulatória" })).toHaveAttribute("data-active", "true");
    expect(within(legal()).queryByRole("link", { name: /QDD/ })).toBeNull();
    expect(within(legal()).getByText("QDD").closest("[aria-disabled]")).not.toBeNull();
  });
  it("clicar em Visão geral navega para o Painel e expande o submenu", async () => {
    const router = desenhar("/legal/societario/organograma");
    const link = await screen.findByRole("link", { name: "Visão geral" });
    expect(within(legal()).queryByRole("link", { name: "Tarefas" })).toBeNull();
    fireEvent.click(link);
    await waitFor(() => expect(router.state.location.pathname).toBe("/legal/visao-geral/painel"));
    expect(await within(legal()).findByRole("link", { name: "Tarefas" })).toBeInTheDocument();
    expect(within(legal()).queryByRole("link", { name: "Painel" })).toBeNull();
    expect(link).toHaveAttribute("data-active", "true");
  });
  it("Contencioso abre Processos, sem seta, e fica ativo", async () => {
    desenhar("/legal/contencioso/processos");
    const link = await screen.findByRole("link", { name: "Contencioso" });
    expect(link).toHaveAttribute("href", "/legal/contencioso/processos");
    expect(link).toHaveAttribute("data-active", "true");
    expect(link.getAttribute("aria-expanded")).toBeNull();
    expect(screen.queryByRole("link", { name: "Processos" })).toBeNull();
  });
  it("menu recolhido não mostra submenus", async () => {
    desenhar("/legal/visao-geral/painel", { aberto: false });
    await screen.findByRole("link", { name: "Visão geral" });
    expect(screen.queryByRole("link", { name: "Tarefas" })).toBeNull();
  });
  it("tela pequena: menu abre em painel, navega e fecha", async () => {
    window.innerWidth = 500;
    const router = desenhar("/legal/visao-geral/painel");
    fireEvent.click(await screen.findByRole("button", { name: "Toggle Sidebar" }));
    const painel = await screen.findByRole("dialog");
    fireEvent.click(within(painel).getByRole("link", { name: "Contencioso" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/legal/contencioso/processos"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
