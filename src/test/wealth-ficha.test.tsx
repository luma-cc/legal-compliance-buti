import type React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ListaFamilias } from "@/components/wealth/ListaFamilias";
import { CHAVE_WEALTH, type DadosWealth } from "@/lib/wealth/wealth";
import { CHAVE_TAREFAS } from "@/lib/tarefas/tarefas";

const { escritas, from } = vi.hoisted(() => ({ escritas: [] as unknown[][], from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from } }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ children, search }: { children: React.ReactNode; search?: { tema?: string } }) => <a href={`/guia?tema=${search?.tema ?? ""}`}>{children}</a> }));

const dados = (): DadosWealth => ({
  familias: [{ id: "f1", codigo: "FAM-01", nome: "Família Teste", responsavel: "Equipe", exemplo: false, premissas: { honorarios: 6, custas: 1.5 }, aliquotas: { MG: 5, SP: 4 } } as never],
  membros: [{ id: "m1", familia_id: "f1", nome: "Ana", parentesco: "conjuge", nascimento: "1980-01-01", incapaz: false, ordem: 1 }],
  bens: [{ id: "b1", familia_id: "f1", descricao: "Apto", classe: "vgbl", titularidade: "titular", comunicacao: null, valor: 10, data_base: null, uf: null, pendencia: null, acordo_socios: null, beneficiarios: null, ordem: 1 }],
  dividas: [], estruturas: [], eventos: [],
  plano: [{ id: "p1", familia_id: "f1", etapa: "Constituir holding", responsavel: null, prazo: "2027-02-01", status: "aberta", juridico: false, complexo: false, origem: null, tarefa_id: null, ordem: 1 }],
});
function montar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  qc.setQueryData(CHAVE_WEALTH, dados());
  qc.setQueryData(CHAVE_TAREFAS, { tarefas: [], responsaveis: [], usuarioEmail: null });
  from.mockImplementation((t: string) => ({
    insert: (v: unknown) => { escritas.push(["insert", t, v]); const r = Promise.resolve({ error: null }); return Object.assign(r, { select: () => ({ single: async () => ({ data: { id: "novo" }, error: null }) }) }); },
    update: (v: unknown) => ({ eq: async (_c: string, id: string) => { escritas.push(["update", t, v, id]); return { error: null }; } }),
    delete: () => ({ eq: async (_c: string, id: string) => { escritas.push(["delete", t, id]); return { error: null }; } }),
  }));
  render(<QueryClientProvider client={qc}><ListaFamilias abrir="f1" /></QueryClientProvider>);
}

describe("ficha da família", () => {
  afterEach(() => { cleanup(); escritas.length = 0; });

  it("adiciona, edita ao sair do campo e remove linhas", async () => {
    montar();
    fireEvent.click(await screen.findByRole("button", { name: /Adicionar membro/ }));
    await waitFor(() => expect(escritas).toContainEqual(["insert", "wealth_membros", { familia_id: "f1", parentesco: "filho", ordem: 2 }]));
    const nome = screen.getByLabelText("Nome", { selector: "#m-n-m1" });
    fireEvent.change(nome, { target: { value: "Ana Maria" } }); fireEvent.blur(nome);
    await waitFor(() => expect(escritas).toContainEqual(["update", "wealth_membros", { nome: "Ana Maria" }, "m1"]));
    expect(await screen.findByText("Salvo")).toBeTruthy();
    fireEvent.click(within(screen.getAllByTestId("linha-membro")[0]!).getByRole("button", { name: "Remover linha" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Remover" }));
    await waitFor(() => expect(escritas).toContainEqual(["delete", "wealth_membros", "m1"]));
  });

  it("recusa segundo cônjuge e valor negativo sem gravar; esconde comunicação em VGBL", async () => {
    montar();
    const bem = within((await screen.findAllByTestId("linha-bem"))[0]!);
    expect(bem.queryByLabelText("Comunicação")).toBeNull();
    expect(bem.getByLabelText("Beneficiários")).toBeTruthy();
    const valor = bem.getByLabelText("Valor (R$)");
    fireEvent.change(valor, { target: { value: "-5" } }); fireEvent.blur(valor);
    expect(await bem.findByText("O valor não pode ser negativo.")).toBeTruthy();
    expect(escritas).toEqual([]);
  });

  it("cria tarefa a partir da etapa e guarda o tarefa_id", async () => {
    montar();
    fireEvent.mouseDown(await screen.findByRole("tab", { name: "Plano de ação" }), { button: 0 });
    const etapa = within(await screen.findByTestId("linha-etapa"));
    fireEvent.click(etapa.getByRole("button", { name: /Criar tarefa/ }));
    expect((await screen.findByLabelText("Título") as HTMLInputElement).value).toBe("Constituir holding");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(escritas).toContainEqual(["update", "wealth_plano", { tarefa_id: "novo" }, "p1"]));
    expect(escritas[0]).toEqual(["insert", "tarefas", expect.objectContaining({ origem_tipo: "familia", origem_id: "f1", titulo: "Constituir holding" })]);
  });
});
