import { describe, expect, it } from "vitest";
import { classificarArquivo, deduzirTipoArquivo, documentosElegiveis, previaReclassificacao, subpastaContratual } from "@/lib/contratos/fase2";
import { documentosContados, filtrarContratos, indexar, type ArquivoContrato, type Contrato, type DadosContratos } from "@/lib/contratos/contratos";

describe("classificação pelo nome", () => {
  it.each([
    ["Distrato XP.pdf", "distrato"], ["RESCISÃO contrato.pdf", "distrato"],
    ["Aditivo 2.pdf", "aditivo"], ["Termo Aditivo.pdf", "aditivo"], ["Contrato TA 01.pdf", "aditivo"],
    ["Reajuste 2025.pdf", "reajuste"], ["Repactuação.pdf", "reajuste"],
    ["Renovação 2026.pdf", "renovacao"], ["renovacao.docx", "renovacao"],
    ["Minuta contrato.docx", "minuta"], ["DRAFT v2.docx", "minuta"],
    ["Contrato.pdf", "contrato"], ["Acordo de sigilo.pdf", "contrato"], ["Termo de Adesão.pdf", "contrato"], ["MoU João.pdf", "contrato"],
    ["Memorando.pdf", "contrato"], ["Apólice seguro.pdf", "contrato"], ["Gestão de patrimônio.pdf", "contrato"],
    ["Anexo I.pdf", "anexo"], ["Adendo.pdf", "anexo"],
    ["RG.pdf", "outro"], ["Extrato outubro.pdf", "outro"], ["Boleta 123.pdf", "outro"], ["Tabela.xlsx", "outro"],
  ])("%s → %s", (nome, tipo) => expect(deduzirTipoArquivo(nome)).toBe(tipo));
  it("'ta' dentro de palavra e 'mou' dentro de palavra não contam", () => {
    expect(deduzirTipoArquivo("Proposta comercial.pdf")).toBe("outro");
    expect(deduzirTipoArquivo("Mourão.pdf")).toBe("outro");
  });
});

describe("profundidade", () => {
  it("raiz e subpastas contratuais seguem o nome; outras subpastas viram outro", () => {
    expect(classificarArquivo("Contrato.pdf", [])).toBe("contrato");
    expect(classificarArquivo("Contrato.pdf", ["Contratos assinados"])).toBe("contrato");
    expect(classificarArquivo("Aditivo.pdf", ["2024", "Aditivos"])).toBe("aditivo");
    expect(classificarArquivo("Contrato social.pdf", ["Cadastro"])).toBe("outro");
    expect(classificarArquivo("Contrato.pdf", ["KYC", "Documentos pessoais"])).toBe("outro");
    expect(subpastaContratual("Distratos")).toBe(true);
    expect(subpastaContratual("Extratos")).toBe(false);
  });
});

const contrato = (id: string) => ({ id, categoria: "mfo" }) as Contrato;
const arquivo = (p: Partial<ArquivoContrato>): ArquivoContrato => ({ id: "a", contrato_id: "c1", nome: "x.pdf", tipo: "contrato", uri: null, web: null, ordem: null, data_texto: null, status_rede: "presente", modificado_rede_em: null, tipo_anterior: null, reclassificado_em: null, ...p }) as ArquivoContrato;

describe("Sem documento", () => {
  const dados = { contratos: [contrato("c1"), contrato("c2")], empresas: [], aditivos: [], sociedades: [],
    arquivos: [arquivo({ id: "a1", contrato_id: "c1", tipo: "outro" }), arquivo({ id: "a2", contrato_id: "c2", tipo: "contrato" })] } as unknown as DadosContratos;
  const ix = indexar(dados);
  it("arquivos 'outro' não contam", () => {
    expect(documentosContados(ix, "c1")).toBe(0);
    expect(documentosContados(ix, "c2")).toBe(1);
    expect(filtrarContratos(dados.contratos, { semdoc: true }, ix, "2026-11-30").map((c) => c.id)).toEqual(["c1"]);
  });
});

describe("leitura por IA", () => {
  it("só contrato, aditivo, reajuste, distrato e renovação são candidatos", () => {
    const tipos = ["contrato", "aditivo", "reajuste", "distrato", "renovacao", "anexo", "minuta", "outro"] as const;
    const as = tipos.map((t) => arquivo({ id: t, tipo: t, uri: "file:///d/i", nome: `${t}.pdf` }));
    expect(documentosElegiveis(as).map((a) => a.id)).toEqual(["contrato", "aditivo", "reajuste", "distrato", "renovacao"]);
  });
});

describe("reclassificação", () => {
  const arquivos = [
    arquivo({ id: "a1", nome: "Contrato.pdf", tipo: "contrato", uri: "u1" }),
    arquivo({ id: "a2", nome: "RG.pdf", tipo: "contrato", uri: "u2" }),
    arquivo({ id: "a3", nome: "Contrato social.pdf", tipo: "contrato", uri: "u3" }),
    arquivo({ id: "a4", nome: "Aditivo.pdf", tipo: "contrato", uri: "u4", contrato_id: "c2" }),
  ];
  const cats = new Map([["c1", "mfo"], ["c2", "fornecedor"]]);
  const subs = new Map([["u3", ["Cadastro"]]]);
  it("prévia conta mudanças e 'outro' por categoria, sem remover arquivos", () => {
    const antes = structuredClone(arquivos);
    const p = previaReclassificacao(arquivos, cats, subs);
    expect(p.mudancas.map((m) => [m.id, m.para])).toEqual([["a2", "outro"], ["a3", "outro"], ["a4", "aditivo"]]);
    expect(p).toMatchObject({ total: 3, viramOutro: 2, porCategoria: { mfo: { mudam: 2, viramOutro: 2 }, fornecedor: { mudam: 1, viramOutro: 0 } } });
    expect(arquivos).toEqual(antes);
  });
  it("aplicar e desfazer restauram o tipo anterior sem excluir nada", () => {
    // Espelha as funções do banco reclassificar_arquivos_contratos / desfazer_reclassificacao_contratos.
    const linhas = structuredClone(arquivos);
    for (const m of previaReclassificacao(linhas, cats, subs).mudancas) {
      const l = linhas.find((x) => x.id === m.id)!;
      if (!l.reclassificado_em) l.tipo_anterior = l.tipo;
      l.reclassificado_em = "agora"; l.tipo = m.para;
    }
    expect(linhas).toHaveLength(4);
    expect(previaReclassificacao(linhas, cats, subs).total).toBe(0);
    for (const l of linhas) if (l.reclassificado_em) { l.tipo = l.tipo_anterior; l.tipo_anterior = null; l.reclassificado_em = null; }
    expect(linhas).toEqual(arquivos);
  });
});
