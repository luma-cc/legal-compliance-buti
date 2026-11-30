import { beforeEach, describe, expect, it, vi } from "vitest";
import { resultadoTeste } from "./contratos-fase2-fixtures";
const { from, rpc, inferir } = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), inferir: vi.fn() }));
vi.mock("@/lib/auth/authorized-middleware", () => ({ requireAuthorizedUser: {} }));
vi.mock("@/lib/contratos/leitura.server", () => ({ inferirContrato: inferir }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validar: (d: unknown) => unknown = (d) => d;
  const cadeia = { middleware: () => cadeia, inputValidator: (fn: (d: unknown) => unknown) => { validar = fn; return cadeia; }, handler: (fn: (d: unknown) => Promise<unknown>) => (args: { data: unknown }) => fn({ data: validar(args.data), context: { supabase: { from, rpc }, userId: "00000000-0000-4000-8000-000000000001" } }) };
  return cadeia;
} }));
import { executarLeituraContrato, prepararLeiturasContratos, decidirLeituraContrato } from "@/lib/contratos/fase2.functions";
describe("bloqueio e aprovação no servidor", () => {
  beforeEach(() => { from.mockReset(); rpc.mockReset(); inferir.mockReset(); });
  it("chave false recusa leitura direta antes de qualquer IA ou escrita", async () => {
    const update = vi.fn();
    from.mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { valor: "false" }, error: null }) }) }), update });
    await expect(executarLeituraContrato({ data: { leituraId: "00000000-0000-4000-8000-000000000003" } })).rejects.toThrow("desativada");
    expect(inferir).not.toHaveBeenCalled(); expect(update).not.toHaveBeenCalled(); expect(from).toHaveBeenCalledTimes(1);
  });
  it("chave false recusa reservar lote antes de qualquer escrita", async () => {
    from.mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { valor: "false" }, error: null }) }) }) });
    await expect(prepararLeiturasContratos({ data: { modo: "lote", categoria: "fornecedor", contratoIds: ["00000000-0000-4000-8000-000000000001"], incluirPessoais: false, pessoaisConfirmados: false, confirmado: true } })).rejects.toThrow("desativada");
    expect(inferir).not.toHaveBeenCalled(); expect(from).toHaveBeenCalledTimes(1);
  });
  it("não permite enviar 11 contratos no lote", async () => {
    const ids = Array.from({ length: 11 }, (_, i) => `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`);
    await expect(async () => prepararLeiturasContratos({ data: { modo: "lote", categoria: "fornecedor", contratoIds: ids, incluirPessoais: false, pessoaisConfirmados: false, confirmado: true } })).rejects.toThrow();
    expect(from).not.toHaveBeenCalled(); expect(inferir).not.toHaveBeenCalled();
  });
  it("aprovação encaminha somente campos marcados à transação autorizada", async () => {
    from.mockReturnValue({ select: () => ({ eq: () => ({ single: async () => ({ data: { resultado: resultadoTeste }, error: null }) }) }) }); rpc.mockResolvedValue({ error: null });
    await decidirLeituraContrato({ data: { leituraId: "00000000-0000-4000-8000-000000000003", aprovar: true, campos: ["objeto", "empresas"], confirmado: true } });
    expect(rpc).toHaveBeenCalledWith("decidir_leitura_ia_contrato", { p_leitura_id: "00000000-0000-4000-8000-000000000003", p_aprovar: true, p_campos: ["objeto", "empresas"] });
    expect(inferir).not.toHaveBeenCalled();
  });
  it("sem confirmação não chama a decisão nem grava", async () => {
    await expect(async () => decidirLeituraContrato({ data: { leituraId: "00000000-0000-4000-8000-000000000003", aprovar: true, campos: ["objeto"], confirmado: false as true } })).rejects.toThrow();
    expect(rpc).not.toHaveBeenCalled(); expect(from).not.toHaveBeenCalled();
  });
});