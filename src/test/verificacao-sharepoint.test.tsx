import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VerificacaoSharePoint } from "@/components/societario/VerificacaoSharePoint";

const { executar } = vi.hoisted(() => ({ executar: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => executar }));
vi.mock("@/lib/societario/sharepoint-societario.functions", () => ({
  verificarSharePointSocietario: {},
  alterarStatusArquivo: {},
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
});
