import { describe, expect, it, vi } from "vitest";
import {
  camposRevisao,
  executarLeitura,
  itensRemovidos,
  LIMITE_LEITURA_BYTES,
  novoAtoVigente,
  ordenarAtos,
  proximoNumeroAto,
  validarArquivoParaLeitura,
  type ResultadoLeitura,
} from "@/lib/societario/leitura-ia";
import { contarArquivos } from "@/lib/societario/sharepoint";

const resultado: ResultadoLeitura = {
  e_ato_societario: true,
  tipo_documento: "alteração contratual",
  titulo_sugerido: "7ª Alteração Contratual",
  data_realizacao: "2024-03-01",
  data_registro: "2024-03-20",
  data_efeitos: "não consta",
  atos: ["eleição de administrador", "não consta"],
  resumo: "Elege novo administrador.",
  mudancas: { administracao: "Fulano", socios: "", capital: "", objeto: "", sede: "", prazo: "" },
  possivel_duplicata_de: null,
  justificativa_duplicata: "",
  confianca: "alta",
  observacoes: "",
};

const modeloSimulado = (r: ResultadoLeitura = resultado) => vi.fn(async () => JSON.stringify(r));

describe("numeração do próximo ato", () => {
  it("usa o número detectado no nome, em sociedade por número ou por data", () => {
    expect(proximoNumeroAto([0, 1, 2], 5)).toBe(5);
  });
  it("sem número detectado, usa o maior número da sociedade + 1", () => {
    expect(proximoNumeroAto([0, 3, 1], null)).toBe(4);
    expect(proximoNumeroAto([], null)).toBe(0);
  });
  it("em 'numero' o vigente vira o maior número com registro; em 'data' não muda", () => {
    const atos = [{ numero: 1, data_registro: "2020-01-01" }, { numero: 2, data_registro: null }];
    expect(novoAtoVigente("numero", 0, atos)).toBe(1);
    expect(novoAtoVigente("data", 0, atos)).toBe(0);
  });
});

describe("ordenação por data", () => {
  const atos = [
    { numero: 1, data_registro: "2020-05-01", data_efeitos: null },
    { numero: 2, data_registro: null, data_efeitos: "2022-01-01" },
    { numero: 3, data_registro: null, data_efeitos: null },
    { numero: 4, data_registro: "2019-01-01", data_efeitos: null },
    { numero: 5, data_registro: null, data_efeitos: null },
  ];
  it("ordena por registro ou efeitos, sem data por último, número desempata", () => {
    expect(ordenarAtos(atos, "data").map((a) => a.numero)).toEqual([2, 1, 4, 5, 3]);
  });
  it("por número continua do maior para o menor", () => {
    expect(ordenarAtos(atos, "numero").map((a) => a.numero)).toEqual([5, 4, 3, 2, 1]);
  });
});

describe("leitura com modelo simulado", () => {
  it("cadastro de ato a partir do resultado pré-preenche título, datas, atos e resumo", async () => {
    const chamar = modeloSimulado();
    const r = await executarLeitura({ nome: "7ª ACS.pdf", tamanho: 1000, baixar: async () => new Uint8Array([1, 2]), chamarModelo: chamar, sigla: "BGI", atos: [] });
    expect(chamar).toHaveBeenCalledTimes(1);
    expect(camposRevisao(r)).toEqual({
      titulo: "7ª Alteração Contratual", data_registro: "2024-03-20", data_efeitos: "",
      atos: "eleição de administrador", resumo: "Elege novo administrador.",
    });
  });
  it("envia os atos cadastrados como contexto e devolve a duplicata indicada", async () => {
    const chamar = modeloSimulado({ ...resultado, possivel_duplicata_de: 6 });
    const r = await executarLeitura({ nome: "x.pdf", tamanho: 10, baixar: async () => new Uint8Array([1]), chamarModelo: chamar, sigla: "BGI",
      atos: [{ numero: 6, titulo: "6ª Alteração", data_registro: "2023-01-01", resumo: null }] });
    expect(r.possivel_duplicata_de).toBe(6);
    expect(String((chamar.mock.calls[0] as unknown[])[1])).toContain("Ato 6: 6ª Alteração");
  });
  it("recusa arquivo acima de 20 MB sem baixar nem chamar o modelo", async () => {
    const baixar = vi.fn(async () => new Uint8Array());
    const chamar = modeloSimulado();
    await expect(executarLeitura({ nome: "a.pdf", tamanho: LIMITE_LEITURA_BYTES + 1, baixar, chamarModelo: chamar, sigla: "BGI", atos: [] }))
      .rejects.toThrow("mais de 20 MB");
    expect(baixar).not.toHaveBeenCalled();
    expect(chamar).not.toHaveBeenCalled();
  });
  it("recusa .docx avisando que só PDF é lido", () => {
    expect(validarArquivoParaLeitura("Constituição.docx", 100)).toEqual({ ok: false, erro: "Nesta etapa só PDF é lido." });
  });
});

describe("arquivo removido do SharePoint", () => {
  it("vira removido só se não for cadastrado nem complementar", () => {
    const existentes = [
      { item_id: "A", status: "novo" }, { item_id: "B", status: "ignorado" },
      { item_id: "C", status: "cadastrado" }, { item_id: "D", status: "complementar" }, { item_id: "E", status: "novo" },
    ];
    expect(itensRemovidos(existentes, new Set(["E"]))).toEqual(["A", "B"]);
  });
  it("removidos têm contador próprio e saem dos novos", () => {
    const c = contarArquivos([{ status: "removido", naoEncontrado: true }, { status: "novo", naoEncontrado: false }]);
    expect(c).toMatchObject({ novos: 1, removidos: 1 });
  });
});
