import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RevisaoContratoIA } from "@/components/contratos/RevisaoContratoIA";
import { contratoTeste, dadosTeste, leituraTeste, LID } from "./contratos-fase2-fixtures";
const { decidir } = vi.hoisted(() => ({ decidir: vi.fn(async () => ({ decidido: true })) }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/contratos/fase2.functions", () => ({ decidirLeituraContrato: decidir }));
describe("revisão seletiva confirmada", () => {
  afterEach(() => { cleanup(); decidir.mockClear(); });
  it("não grava ao abrir, marcar campo nem cancelar; aplica apenas o marcado após confirmar", async () => {
    const qc = new QueryClient();
    render(<QueryClientProvider client={qc}><RevisaoContratoIA leitura={leituraTeste} contrato={contratoTeste} dados={dadosTeste} fechar={() => {}} /></QueryClientProvider>);
    expect(decidir).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox", { name: "Aplicar Objeto" }));
    fireEvent.click(screen.getByRole("button", { name: "Aprovar selecionados" }));
    expect(decidir).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Cancelar" })); expect(decidir).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Aprovar selecionados" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Aprovar" }));
    await waitFor(() => expect(decidir).toHaveBeenCalledWith({ data: { leituraId: LID, aprovar: true, campos: ["objeto"], confirmado: true } }));
  });
});