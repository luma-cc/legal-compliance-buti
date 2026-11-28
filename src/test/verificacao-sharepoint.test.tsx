import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VerificacaoSharePoint } from "@/components/societario/VerificacaoSharePoint";

const { executar } = vi.hoisted(() => ({ executar: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => executar }));
vi.mock("@/lib/societario/sharepoint-societario.functions", () => ({
  verificarSharePointSocietario: {},
  alterarStatusArquivo: {},
  vincularArquivoAto: {},
  alterarVersaoAssinada: {},
  lerArquivoSocietario: {},
  listarLeiturasArquivo: {},
  decidirLeituraIA: {},
}));

function desenhar() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <VerificacaoSharePoint />
    </QueryClientProvider>,
  );
}

describe("acionamento da verificação do SharePoint", () => {
  beforeEach(() => {
    executar.mockReset();
    executar.mockResolvedValue({ verificadoEm: "2026-11-28T12:00:00.000Z", sociedades: [],
      pastasNovas: [],
      totalLinksAtualizados: 0,
    });
  });

  it("não executa ao abrir e executa exatamente uma vez por clique", async () => {
    desenhar();
    expect(executar).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Verificar SharePoint" }));
    await screen.findByText("Nenhuma sociedade interna com pasta do SharePoint configurada.");
    expect(executar).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Verificar SharePoint" }));
    await waitFor(() => expect(executar).toHaveBeenCalledTimes(2));
  });

  it("vincula somente após confirmação e remove o ato da lista de ausentes", async () => {
    executar.mockResolvedValueOnce({ verificadoEm: "2026-11-28T12:00:00Z", pastasNovas: [], totalLinksAtualizados: 0,
      sociedades: [{ sociedadeId: "s1", sigla: "BPSA", nome: "Butiá Participações", linksAtualizados: [],
        contadores: { novos: 1, ignorados: 0, cadastrados: 0, complementares: 0 },
        atosSemArquivo: [{ id: "ato4", numero: 4, titulo: "Ato quatro", arquivoNome: null, arquivoUrl: null }],
        arquivos: [{ id: "arquivo4", itemId: "F4", nome: "4ª ACS.pdf", subpasta: null, webUrl: "https://example.com/4",
          modificadoEm: null, status: "novo", motivo: null, numeroDetectado: 4, etiquetas: null,
          possivelVersaoDe: 4, statusManual: false, naoEncontrado: false, sociedadeSugerida: null }] }] });
    executar.mockResolvedValueOnce({ atoId: "ato4", arquivoId: "arquivo4" });
    desenhar();
    fireEvent.click(screen.getByRole("button", { name: "Verificar SharePoint" }));
    fireEvent.click(await screen.findByRole("button", { name: "Vincular a um arquivo novo" }));
    fireEvent.click(screen.getByRole("button", { name: "Escolher" }));
    expect(executar).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Confirmar vinculação" }));
    await screen.findByText("Nenhum ato sem arquivo na pasta.");
    expect(executar).toHaveBeenLastCalledWith({ data: { atoId: "ato4", arquivoId: "arquivo4" } });
    expect(screen.queryByText("4ª ACS.pdf")).not.toBeInTheDocument();
  });

  it("confirma versão assinada e desvincula de volta para novo", async () => {
    executar.mockResolvedValueOnce({ verificadoEm: "2026-11-28T12:00:00Z", pastasNovas: [], totalLinksAtualizados: 0,
      sociedades: [{ sociedadeId: "s1", sigla: "BGI", nome: "Butiá Gestão", linksAtualizados: [],
        contadores: { novos: 1, ignorados: 0, cadastrados: 1, complementares: 0 }, atosSemArquivo: [],
        atos: [{ id: "ato15", numero: 15, titulo: "Ato quinze" }],
        arquivos: [{ id: "arquivo15", itemId: "C15", nome: "15ª ACS Clicksign.pdf", subpasta: null, webUrl: "https://example.com/15",
          modificadoEm: null, status: "novo", motivo: null, numeroDetectado: 15, etiquetas: "clicksign",
          possivelVersaoDe: null, statusManual: false, naoEncontrado: false, sociedadeSugerida: null, atoId: null, papel: null }] }] });
    executar.mockResolvedValueOnce({ atoId: "ato15", arquivoId: "arquivo15" });
    executar.mockResolvedValueOnce({ atoId: null, arquivoId: "arquivo15" });
    desenhar();
    fireEvent.click(screen.getByRole("button", { name: "Verificar SharePoint" }));
    fireEvent.click(await screen.findByRole("button", { name: "Marcar como versão assinada do ato…" }));
    fireEvent.click(screen.getByRole("button", { name: "Escolher ato" }));
    expect(executar).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Confirmar versão assinada" }));
    const desvincular = await screen.findByRole("button", { name: "Desvincular" });
    expect(executar).toHaveBeenLastCalledWith({ data: { atoId: "ato15", arquivoId: "arquivo15" } });
    fireEvent.click(desvincular);
    await screen.findByRole("button", { name: "Marcar como versão assinada do ato…" });
    expect(executar).toHaveBeenLastCalledWith({ data: { atoId: null, arquivoId: "arquivo15" } });
  });

  it("falha de gravação é exibida e não produz resultado silencioso", async () => {
    executar.mockRejectedValue(new Error("Não foi possível gravar os arquivos: acesso negado"));
    desenhar();
    fireEvent.click(screen.getByRole("button", { name: "Verificar SharePoint" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("acesso negado");
    expect(screen.queryByText("Resultado da verificação")).not.toBeInTheDocument();
  });
});
