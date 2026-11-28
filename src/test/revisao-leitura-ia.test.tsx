import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RevisaoLeituraIA } from "@/components/societario/RevisaoLeituraIA";

const { executar } = vi.hoisted(() => ({ executar: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => executar }));
vi.mock("@/lib/societario/sharepoint-societario.functions", () => ({ listarLeiturasArquivo: {}, decidirLeituraIA: {} }));

const arquivo = { id: "arq1", itemId: "F1", nome: "7ª ACS.pdf", subpasta: null, webUrl: "https://example.com/7", modificadoEm: null,
  status: "novo", motivo: null, numeroDetectado: 7, etiquetas: null, possivelVersaoDe: null, statusManual: false,
  naoEncontrado: false, sociedadeSugerida: null, atoId: null, papel: null };
const leitura = { id: "l1", arquivoId: "arq1", modelo: "openai/gpt-6-astra", status: "pendente_revisao", createdAt: "2026-11-28T12:00:00Z", revisadoEm: null,
  resultado: { e_ato_societario: true, tipo_documento: "alteração contratual", titulo_sugerido: "7ª Alteração", data_realizacao: "",
    data_registro: "2024-03-20", data_efeitos: "", atos: ["eleição"], resumo: "Resumo.", possivel_duplicata_de: 6, justificativa_duplicata: "mesmo conteúdo",
    mudancas: { administracao: "", socios: "", capital: "", objeto: "", sede: "", prazo: "" }, confianca: "média", observacoes: "" } } as const;

function desenhar(onDecidido = vi.fn()) {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } });
  render(<QueryClientProvider client={qc}><RevisaoLeituraIA arquivo={arquivo} leitura={{ ...leitura, resultado: { ...leitura.resultado, atos: [...leitura.resultado.atos], mudancas: { ...leitura.resultado.mudancas } } }} onFechar={() => {}} onDecidido={onDecidido} /></QueryClientProvider>);
  return onDecidido;
}

describe("revisão da leitura por IA", () => {
  beforeEach(() => { executar.mockReset(); executar.mockImplementation(async (a: { data: { acao?: string } }) => (a.data.acao ? { numero: 7 } : [])); });

  it("cadastra como ato com os campos revisados", async () => {
    const onDecidido = desenhar();
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "7ª Alteração Contratual" } });
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar como ato" }));
    await waitFor(() => expect(onDecidido).toHaveBeenCalledWith({ acao: "cadastrar", numero: 7 }));
    expect(executar).toHaveBeenCalledWith({ data: { leituraId: "l1", acao: "cadastrar",
      dados: { titulo: "7ª Alteração Contratual", data_registro: "2024-03-20", data_efeitos: "", atos: "eleição", resumo: "Resumo." } } });
  });

  it("marca como cópia do ato indicado pela IA", async () => {
    const onDecidido = desenhar();
    fireEvent.click(screen.getByRole("button", { name: "É cópia do ato 6" }));
    await waitFor(() => expect(onDecidido).toHaveBeenCalledWith({ acao: "copia", numero: 6 }));
  });

  it("descarta a leitura sem outra mudança", async () => {
    const onDecidido = desenhar();
    fireEvent.click(screen.getByRole("button", { name: "Descartar leitura" }));
    await waitFor(() => expect(onDecidido).toHaveBeenCalledWith({ acao: "descartar" }));
    expect(executar).toHaveBeenCalledWith({ data: { leituraId: "l1", acao: "descartar" } });
  });
});
