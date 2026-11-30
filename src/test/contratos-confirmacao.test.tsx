import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ListaContratos } from "@/components/contratos/ListaContratos";
import { CHAVE_CONTRATOS, type DadosContratos } from "@/lib/contratos/contratos";
import { CHAVE_FASE2 } from "@/lib/contratos/fase2-query";

const { escritas, from } = vi.hoisted(() => ({ escritas: [] as string[], from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from } }));
vi.mock("@tanstack/react-start", async (importOriginal) => {
  const original = await importOriginal<typeof import("@tanstack/react-start")>();
  return { ...original, useServerFn: (fn: unknown) => fn };
});

const dados: DadosContratos = {
  contratos: [{
    id: "c1", codigo: "ct-1", contraparte: "Algar", novo_rede: false, razao_social: null, cnpj_contraparte: null, categoria: "fornecedor", subcategoria: null, tipo: "Fornecedor",
    objeto: "Internet", resumo: null, inicio: null, fim: null, vencimento_tipo: "indeterminado", vencimento: null, renovacao: null, renovacao_meses: null, aviso: null,
    aviso_dias: null, reajuste: null, multa: null, exclusividade: null, status_manual: null, compliance_aprovado: "sim", compliance_risco: null, compliance_data: null,
    compliance_fonte: null, obs: null, origem: null, fonte_dados: null, empresas_confirmadas: true, analisado_ia_em: null, pasta_uri: null, pasta_web: null,
    revisar_motivo: null, dado_pessoal: false, criado_em: "", atualizado_em: "",
  }],
  empresas: [], aditivos: [], arquivos: [], sociedades: [],
};

describe("contratos: nada é gravado sem confirmação", () => {
  afterEach(() => { cleanup(); escritas.length = 0; });
  it("excluir só apaga após confirmar", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    qc.setQueryData(CHAVE_CONTRATOS, dados);
    qc.setQueryData(CHAVE_FASE2, { habilitada: false, leituras: [] });
    from.mockImplementation((t: string) => ({ delete: () => ({ eq: async () => { escritas.push(`delete:${t}`); return { error: null }; } }) }));
    render(<QueryClientProvider client={qc}><ListaContratos titulo="Todos" descricao="" filtros={{}} mudar={() => {}} /></QueryClientProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Algar" }));
    fireEvent.click(await screen.findByRole("button", { name: "Excluir" }));
    expect(escritas).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(escritas).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    const dialogo = await screen.findByRole("alertdialog");
    const confirmar = Array.from(dialogo.querySelectorAll("button")).find((b) => b.textContent === "Excluir");
    if (!confirmar) throw new Error("Confirmação não encontrada");
    fireEvent.click(confirmar);
    await waitFor(() => expect(escritas).toEqual(["delete:contratos"]));
  });
});
