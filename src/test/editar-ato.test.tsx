import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ContratosSociais } from "@/components/societario/ContratosSociais";
import { CHAVE_CONTRATOS_SOCIAIS, type Ato, type DadosContratosSociais, type Sociedade, type Socio } from "@/lib/societario/contratos-sociais";

const { atualizar, excluir, inserir, from } = vi.hoisted(() => ({ atualizar: vi.fn(), excluir: vi.fn(), inserir: vi.fn(), from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from } }));
vi.mock("@/components/societario/VerificacaoSharePoint", () => ({ VerificacaoSharePoint: () => null }));
vi.mock("@/lib/societario/contratos-sociais", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/societario/contratos-sociais")>();
  return { ...original, contratosSociaisQuery: { ...original.contratosSociaisQuery, queryFn: async () => dados } };
});

const sociedade = { id: "s1", sigla: "BPSA", nome: "Sociedade", externa: false, ato_vigente: 2, ordenacao_atos: "data" } as Sociedade;
const criarAto = (numero: number, data_registro: string): Ato => ({
  id: `a${numero}`, sociedade_id: "s1", numero, titulo: `Ato ${numero}`, data_registro, data_efeitos: null,
  atos: "Administração", resumo: "Resumo preservado", arquivo_nome: "Documento.pdf", arquivo_url: "https://example.com/documento", arquivo_uri: "file:///documento",
} as Ato);
let dados: DadosContratosSociais;

function desenhar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  qc.setQueryDefaults(CHAVE_CONTRATOS_SOCIAIS, { queryFn: async () => dados, staleTime: Infinity });
  qc.setQueryData(CHAVE_CONTRATOS_SOCIAIS, dados);
  render(<QueryClientProvider client={qc}><ContratosSociais selecionada="s1" selecionar={() => {}} /></QueryClientProvider>);
}

function numerosNaLinha() {
  return screen.getAllByRole("button", { name: /^Editar ato / }).map((b) => b.getAttribute("aria-label"));
}

describe("edição de qualquer ato", () => {
  afterEach(cleanup);
  beforeEach(() => {
    dados = { sociedades: [sociedade], atos: [criarAto(1, "2020-01-01"), criarAto(2, "2024-01-01")], socios: [], alertas: [] };
    atualizar.mockReset(); excluir.mockReset(); inserir.mockReset(); from.mockReset();
    from.mockImplementation((tabela: string) => ({
      update: (campos: Partial<Ato>) => {
        atualizar(tabela, campos);
        const filtros: Record<string, unknown> = {};
        const consulta = {
          eq: (campo: string, valor: unknown) => { filtros[campo] = valor; return consulta; },
          select: () => consulta,
          single: async () => {
            dados = { ...dados, atos: dados.atos.map((a) => a.id === filtros["id"] && a.sociedade_id === filtros["sociedade_id"] ? { ...a, ...campos } : a) };
            return { data: { id: filtros["id"] }, error: null };
          },
        };
        return consulta;
      },
      delete: () => ({
        eq: async (campo: string, valor: unknown) => { excluir(tabela, campo, valor); return { error: null }; },
      }),
      insert: async (linhas: unknown[]) => { inserir(tabela, linhas); return { error: null }; },
    }));
  });

  it("edita apenas as datas de ato não vigente e reordena por data sem tocar no documento ou no vigente", async () => {
    desenhar();
    expect(numerosNaLinha()).toEqual(["Editar ato 2", "Editar ato 1"]);
    fireEvent.click(screen.getByRole("button", { name: "Editar ato 1" }));
    const janela = screen.getByRole("dialog");
    fireEvent.change(within(janela).getByLabelText("Data de registro"), { target: { value: "2025-02-03" } });
    fireEvent.change(within(janela).getByLabelText("Data de efeitos"), { target: { value: "2025-02-01" } });
    fireEvent.click(within(janela).getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(numerosNaLinha()).toEqual(["Editar ato 1", "Editar ato 2"]));
    expect(atualizar).toHaveBeenCalledExactlyOnceWith("atos_societarios", {
      numero: 1, titulo: "Ato 1", data_registro: "2025-02-03", data_efeitos: "2025-02-01", atos: "Administração", resumo: "Resumo preservado", altera_participacao: false,
    });
    expect(dados.atos.find((a) => a.numero === 1)?.arquivo_uri).toBe("file:///documento");
    expect(dados.sociedades[0]?.ato_vigente).toBe(2);
  });

  it("recusa número duplicado da mesma sociedade antes de gravar", async () => {
    desenhar();
    fireEvent.click(screen.getByRole("button", { name: "Editar ato 1" }));
    fireEvent.change(screen.getByLabelText("Número *"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Já existe um ato com esse número nesta sociedade."));
    expect(atualizar).not.toHaveBeenCalled();
    expect(dados.atos.find((a) => a.id === "a1")?.numero).toBe(1);
  });

  it("grava a marcação de alteração de participações", async () => {
    desenhar();
    fireEvent.click(screen.getByRole("button", { name: "Editar ato 1" }));
    const janela = screen.getByRole("dialog");
    fireEvent.click(within(janela).getByRole("checkbox", { name: "Altera participações societárias (define o mês/ano do organograma)" }));
    fireEvent.click(within(janela).getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(atualizar).toHaveBeenCalledWith("atos_societarios", expect.objectContaining({ altera_participacao: true })));
  });

  it("grava o rótulo curto do sócio para o organograma", async () => {
    dados = { ...dados, socios: [{ id: "p1", sociedade_id: "s1", nome: "Sócio", quotas: "10", rotulo_organograma: null } as Socio] };
    desenhar();
    fireEvent.click(screen.getByRole("button", { name: "Editar sócios" }));
    const janela = screen.getByRole("dialog");
    fireEvent.change(within(janela).getByLabelText("Rótulo no organograma"), { target: { value: "Associados Butiá" } });
    fireEvent.click(within(janela).getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(inserir).toHaveBeenCalledWith("socios", [expect.objectContaining({ nome: "Sócio", rotulo_organograma: "Associados Butiá" })]));
  });

  it("aceita datas vazias e coloca ato sem data no fim", async () => {
    desenhar();
    fireEvent.click(screen.getByRole("button", { name: "Editar ato 2" }));
    fireEvent.change(screen.getByLabelText("Data de registro"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(dados.atos.find((a) => a.numero === 2)?.data_registro).toBeNull();
    expect(dados.atos.find((a) => a.numero === 2)?.data_efeitos).toBeNull();
    await waitFor(() => expect(numerosNaLinha()).toEqual(["Editar ato 1", "Editar ato 2"]));
  });

  it('grava o grupo consolidado opcional sem perder o nome ou as quotas', async () => {
    dados = { ...dados, socios: [{ id: 'p1', sociedade_id: 's1', nome: 'Luana', quotas: '10', grupo_consolidado: null } as Socio] };
    desenhar();
    fireEvent.click(screen.getByRole('button', { name: 'Editar sócios' }));
    fireEvent.change(screen.getByLabelText('Grupo consolidado (ex.: Associados Butiá)'), { target: { value: 'Associados Butiá' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(inserir).toHaveBeenCalledWith('socios', [expect.objectContaining({ nome: 'Luana', quotas: '10', grupo_consolidado: 'Associados Butiá' })]));
  });
});