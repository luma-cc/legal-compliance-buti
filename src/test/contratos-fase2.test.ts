import { describe, expect, it, vi } from "vitest";
import { PDFDocument } from "pdf-lib";
import { compararArquivosRede, deduzirTipoArquivo, executarComChave, ignorarPasta, nomeContraparte, previaLote, resultadoSchema, selecionarCampos } from "@/lib/contratos/fase2";
import { limitarPdf } from "@/lib/contratos/leitura.server";
import { arquivoTeste, contratoTeste, resultadoTeste } from "./contratos-fase2-fixtures";
vi.mock("@lovable.dev/ai-gateway", () => ({ streamResponse: vi.fn(() => { throw new Error("Chamada real à IA proibida nos testes"); }), GatewayError: class GatewayError extends Error {} }));
describe("Contratos Fase 2 sem IA real", () => {
  it("chave false impede executar o modelo", async () => {
    const modelo = vi.fn(async () => resultadoTeste);
    await expect(executarComChave("false", modelo)).rejects.toThrow("desativada"); expect(modelo).not.toHaveBeenCalled();
  });
  it("chave ausente também bloqueia o modelo", async () => {
    const modelo = vi.fn(async () => resultadoTeste);
    await expect(executarComChave(null, modelo)).rejects.toThrow("desativada"); expect(modelo).not.toHaveBeenCalled();
  });
  it("chave true permite apenas a resposta simulada", async () => {
    const modelo = vi.fn(async () => resultadoTeste);
    expect(await executarComChave("true", modelo)).toEqual(resultadoTeste); expect(modelo).toHaveBeenCalledTimes(1);
  });
  it.each([["TA 01.pdf", "aditivo"], ["TerMo Aditivo.pdf", "aditivo"], ["reajuste.pdf", "reajuste"], ["Repactuação.pdf", "reajuste"], ["rescisão.pdf", "distrato"], ["Distrato.pdf", "distrato"], ["Contrato.pdf", "contrato"]])("deduz tipo de %s", (nome, tipo) => expect(deduzirTipoArquivo(nome)).toBe(tipo));
  it.each(["em análise", "x - ex fornecedor", "contrato padrão", "z. antigo"])("ignora pasta %s", (nome) => expect(ignorarPasta(nome)).toBe(true));
  it("não ignora contrapartes comuns", () => expect(ignorarPasta("Fornecedor atual")).toBe(false));
  it("Gente remove prefixo e data final", () => expect(nomeContraparte("A - Pessoa teste - 30.11.2026", "gente")).toBe("Pessoa teste"));
  it("mantém identidade e atualiza link por item ID depois de mover ou renomear", () => {
    const c = compararArquivosRede([{ itemId: "arquivo", nome: "renomeado.pdf", uri: arquivoTeste.uri ?? "", web: "https://example.org/novo", modificadoEm: null }], [arquivoTeste]);
    expect(c.presentes[0]?.existente?.id).toBe(arquivoTeste.id); expect(c.contadores).toEqual({ encontrados: 1, novos: 0, sumidos: 0, semAlteracao: 0, atualizados: 1 });
  });
  it("sumidos não se repetem e contadores são separados", () => {
    const c = compararArquivosRede([{ itemId: "novo", nome: "novo.pdf", uri: "file:///b!teste/novo", web: null, modificadoEm: null }], [arquivoTeste, { ...arquivoTeste, id: "ja-removido", uri: "file:///b!teste/antigo", status_rede: "removido" }]);
    expect(c.contadores).toEqual({ encontrados: 1, novos: 1, sumidos: 1, semAlteracao: 0, atualizados: 0 });
  });
  it("horários Graph e banco equivalentes contam como sem alteração", () => {
    const c = compararArquivosRede([{ itemId: "arquivo", nome: arquivoTeste.nome ?? "", uri: arquivoTeste.uri ?? "", web: null, modificadoEm: "2025-01-15T19:16:53Z" }], [{ ...arquivoTeste, modificado_rede_em: "2025-01-15T19:16:53+00:00" }]);
    expect(c.contadores.semAlteracao).toBe(1); expect(c.contadores.atualizados).toBe(0);
  });
  it("dados pessoais ficam fora do lote por padrão", () => {
    const pessoal = { ...contratoTeste, id: "pessoal", dado_pessoal: true };
    expect(previaLote([contratoTeste, pessoal], [arquivoTeste, { ...arquivoTeste, id: "p", contrato_id: "pessoal" }]).contratos.map((c) => c.id)).toEqual([contratoTeste.id]);
  });
  it("inclusão explícita permite pessoais", () => expect(previaLote([{ ...contratoTeste, dado_pessoal: true }], [arquivoTeste], true).contratos).toHaveLength(1));
  it("lote tem no máximo 10 contratos, sem análise primeiro", () => {
    const cs = Array.from({ length: 14 }, (_, i) => ({ ...contratoTeste, id: `c${i}`, codigo: `ct-${i.toString().padStart(2, "0")}`, analisado_ia_em: i < 4 ? "2026-11-30" : null }));
    const as = cs.map((c) => ({ ...arquivoTeste, id: `f${c.id}`, contrato_id: c.id }));
    const p = previaLote(cs, as); expect(p.contratos).toHaveLength(10); expect(p.documentos).toBe(10); expect(p.contratos.every((c) => c.analisado_ia_em === null)).toBe(true);
  });
  it("documentos removidos e não PDF ficam fora da prévia", () => {
    expect(previaLote([contratoTeste], [{ ...arquivoTeste, status_rede: "removido" }, { ...arquivoTeste, nome: "minuta.docx" }]).documentos).toBe(0);
  });
  it("somente os campos marcados entram na seleção", () => {
    expect(selecionarCampos(resultadoTeste, ["objeto"])).toEqual({ objeto: "Prestação de serviços" });
    expect(selecionarCampos(resultadoTeste, [])).toEqual({});
  });
  it("objeto maior que 15 palavras é recusado", () => expect(resultadoSchema.safeParse({ ...resultadoTeste, campos: { ...resultadoTeste.campos, objeto: Array.from({ length: 16 }, () => "palavra").join(" ") } }).success).toBe(false));
  it("resumo aceita 3 a 5 frases e recusa 2 ou 6", () => {
    const validar = (n: number) => resultadoSchema.safeParse({ ...resultadoTeste, campos: { ...resultadoTeste.campos, resumo: Array.from({ length: n }, () => "Uma frase factual.").join(" ") } }).success;
    expect(validar(3)).toBe(true); expect(validar(5)).toBe(true); expect(validar(2)).toBe(false); expect(validar(6)).toBe(false);
  });
  it("recorta fisicamente o PDF às primeiras 20 páginas, sem IA", async () => {
    const pdf = await PDFDocument.create(); for (let i = 0; i < 23; i++) pdf.addPage();
    const cortado = await limitarPdf(await pdf.save());
    expect(cortado.total).toBe(23); expect(cortado.paginas).toBe(20); expect((await PDFDocument.load(cortado.bytes)).getPageCount()).toBe(20);
  });
});