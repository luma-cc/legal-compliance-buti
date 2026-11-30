import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AgendaSocietaria } from "@/components/societario/AgendaSocietaria";
import { CHAVE_AGENDA, type DadosAgenda } from "@/lib/societario/agenda";
import { CHAVE_PROCURACOES } from "@/lib/societario/procuracoes";

const { escritas, from } = vi.hoisted(() => ({ escritas: [] as string[], from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from } }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a> }));

const dados: DadosAgenda = {
  sociedades: [{ id: "i", sigla: "BGI", nome: "Butiá", externa: false }, { id: "e", sigla: "EXT", nome: "Externa", externa: true }],
  compromissos: [
    { id: "1", titulo: "AGO anual", sociedade_id: "i", data: "2099-04-30", status: "aberto", recorrencia: "anual", base: "CC", responsavel: null, codigo: null, created_at: "" },
    { id: "2", titulo: "Compromisso externo", sociedade_id: "e", data: "2099-04-30", status: "aberto", recorrencia: null, base: null, responsavel: null, codigo: null, created_at: "" },
  ],
  observacoes: [],
};

function desenhar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  qc.setQueryData(CHAVE_AGENDA, dados);
  qc.setQueryData(CHAVE_PROCURACOES, { procuracoes: [], observacoes: [] });
  from.mockImplementation((t: string) => {
    const reg = (op: string) => () => { escritas.push(`${op}:${t}`); const q = { eq: async () => ({ error: null }) }; return q; };
    return { update: reg("update"), delete: reg("delete"), insert: async () => { escritas.push(`insert:${t}`); return { error: null }; } };
  });
  render(<QueryClientProvider client={qc}><AgendaSocietaria filtros={{}} mudarFiltros={() => {}} /></QueryClientProvider>);
}

describe("agenda: confirmação antes de gravar", () => {
  afterEach(() => { cleanup(); escritas.length = 0; });
  it("oculta sociedade externa da lista e dos filtros", () => {
    desenhar();
    expect(screen.queryByText("Compromisso externo")).toBeNull();
    expect(screen.queryByRole("option", { name: "EXT" })).toBeNull();
  });
  it("excluir e concluir só gravam após confirmar", async () => {
    desenhar();
    fireEvent.click(screen.getByRole("button", { name: "Excluir AGO anual" }));
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
    fireEvent.click(screen.getByRole("button", { name: /Concluir/ }));
    expect(escritas).toEqual([]);
    fireEvent.click(await screen.findByRole("button", { name: "Concluir" , hidden: false }).then(() => screen.getAllByRole("button", { name: "Concluir" }).at(-1)!));
    await waitFor(() => expect(escritas).toEqual(["update:agenda_societaria"]));
    expect(await screen.findByText("Criar a próxima ocorrência?")).toBeTruthy();
    expect(escritas).not.toContain("insert:agenda_societaria");
  });
});
