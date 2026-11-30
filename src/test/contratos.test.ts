import { describe, expect, it } from "vitest";
import { filtrarContratos, gerarCsv, indexar, RESERVADO, situacaoContrato, somarMeses, type Contrato, type DadosContratos } from "@/lib/contratos/contratos";

const HOJE = "2026-11-30";
const base: Contrato = {
  id: "c1", codigo: "ct-1", contraparte: "Algar", novo_rede: false, razao_social: "Algar SA", cnpj_contraparte: "00.000.000/0001-00", categoria: "fornecedor", subcategoria: "telefonia",
  tipo: "Fornecedor", objeto: "Links de internet", resumo: "Fibra dedicada", inicio: null, fim: null, vencimento_tipo: "determinado", vencimento: "2027-06-30",
  renovacao: "nao", renovacao_meses: null, aviso: null, aviso_dias: null, reajuste: null, multa: null, exclusividade: null, status_manual: null,
  compliance_aprovado: "sim", compliance_risco: null, compliance_data: null, compliance_fonte: null, obs: null, origem: null, fonte_dados: null,
  empresas_confirmadas: true, analisado_ia_em: null, pasta_uri: null, pasta_web: null, revisar_motivo: null, dado_pessoal: false, criado_em: "", atualizado_em: "",
};
const c = (p: Partial<Contrato>): Contrato => ({ ...base, ...p });

describe("status calculado", () => {
  it("1. situação manual prevalece", () => {
    expect(situacaoContrato(c({ status_manual: "encerrado", vencimento: "2020-01-01" }), HOJE).status).toBe("Encerrado");
    expect(situacaoContrato(c({ status_manual: "em_negociacao" }), HOJE).status).toBe("Em negociação");
    expect(situacaoContrato(c({ status_manual: "suspenso" }), HOJE).status).toBe("Suspenso");
  });
  it("2. indeterminado é Ativo", () => expect(situacaoContrato(c({ vencimento_tipo: "indeterminado", vencimento: "2020-01-01" }), HOJE).status).toBe("Ativo"));
  it("3. sem vencimento é A confirmar", () => expect(situacaoContrato(c({ vencimento: null, vencimento_tipo: null }), HOJE).status).toBe("A confirmar"));
  it("4. renovação automática avança em ciclos até passar de hoje", () => {
    const s = situacaoContrato(c({ vencimento: "2024-03-15", renovacao: "automatica", renovacao_meses: 6 }), HOJE);
    expect(s.status).toBe("Renovado (automático)");
    expect(s.fimPeriodo).toBe("2027-03-15");
    expect(situacaoContrato(c({ vencimento: "2025-01-31", renovacao: "automatica" }), HOJE).fimPeriodo).toBe("2027-01-31");
  });
  it("5. vencido sem renovação automática", () => expect(situacaoContrato(c({ vencimento: "2026-11-29", renovacao: "prazo" }), HOJE).status).toBe("Vencido"));
  it("6. A vencer com 90 dias ou menos", () => {
    expect(situacaoContrato(c({ vencimento: "2027-02-28" }), HOJE).status).toBe("A vencer");
    expect(situacaoContrato(c({ vencimento: HOJE }), HOJE).status).toBe("A vencer");
  });
  it("7. demais são Ativo", () => expect(situacaoContrato(c({ vencimento: "2027-03-01" }), HOJE).status).toBe("Ativo"));
  it("somarMeses ajusta fim de mês", () => expect(somarMeses("2026-01-31", 1)).toBe("2026-02-28"));
});

describe("denunciar até", () => {
  it("vencimento menos aviso_dias", () => expect(situacaoContrato(c({ vencimento: "2027-06-30", aviso_dias: 30 }), HOJE).denunciarAte).toBe("2027-05-31"));
  it("usa o fim do período atual quando renovado", () =>
    expect(situacaoContrato(c({ vencimento: "2025-12-31", renovacao: "automatica", renovacao_meses: 12, aviso_dias: 60 }), HOJE).denunciarAte).toBe("2026-11-01"));
  it("sem aviso_dias não há data", () => expect(situacaoContrato(c({}), HOJE).denunciarAte).toBeNull());
});

const mfo = c({ id: "c2", codigo: "ct-2", contraparte: "Fulano de Tal", razao_social: "Fulano de Tal", cnpj_contraparte: "123.456.789-00", categoria: "mfo", tipo: "Cliente", objeto: "Gestão", resumo: null, subcategoria: null, dado_pessoal: true, compliance_aprovado: null, revisar_motivo: "Conferir data" });
const dados: DadosContratos = {
  contratos: [base, mfo, c({ id: "c3", codigo: "ct-3", contraparte: "Parceiro X", categoria: "parceria", tipo: "Parceiro", compliance_aprovado: "pendente", objeto: "Indicação", resumo: null, subcategoria: null })],
  empresas: [{ contrato_id: "c1", sociedade_id: "s1" }, { contrato_id: "c2", sociedade_id: "s2" }],
  aditivos: [], arquivos: [{ id: "f1", contrato_id: "c1", ordem: 1, nome: "contrato.pdf", tipo: "contrato", data_texto: null, uri: null, web: null, status_rede: "presente", modificado_rede_em: null, tipo_anterior: null, reclassificado_em: null }],
  sociedades: [{ id: "s1", sigla: "BGI", nome: "BGI", cnpj: null, externa: false }, { id: "s2", sigla: "BTA", nome: "BTA", cnpj: null, externa: false }],
};
const ix = indexar(dados);
const ids = (f: Parameters<typeof filtrarContratos>[1]) => filtrarContratos(dados.contratos, f, ix, HOJE).map((x) => x.id);

describe("filtros", () => {
  it("busca em contraparte, objeto, resumo e subcategoria", () => {
    expect(ids({ busca: "fibra" })).toEqual(["c1"]);
    expect(ids({ busca: "TELEFONIA" })).toEqual(["c1"]);
    expect(ids({ busca: "indica" })).toEqual(["c3"]);
  });
  it("empresa, tipo, status e compliance", () => {
    expect(ids({ empresa: "s2" })).toEqual(["c2"]);
    expect(ids({ tipo: "Parceiro" })).toEqual(["c3"]);
    expect(ids({ status: "Ativo" })).toEqual(["c1", "c2", "c3"]);
    expect(ids({ compliance: "pendente" })).toEqual(["c3"]);
    expect(ids({ compliance: "pendente_calc" })).toEqual(["c3"]);
  });
  it("A revisar e Sem documento", () => {
    expect(ids({ revisar: true })).toEqual(["c2"]);
    expect(ids({ semdoc: true })).toEqual(["c2", "c3"]);
  });
});

describe("CSV e dados pessoais", () => {
  it("exporta distribuicao como Asset sem alterar o contrato nem o status", () => {
    const contrato = c({ categoria: "distribuicao" });
    const antes = { ...contrato };
    const csv = gerarCsv([contrato], ix, HOJE, false);
    expect(csv.split("\n")[1]?.split(";")[4]).toBe("Asset");
    expect(contrato).toEqual(antes);
    expect(contrato.categoria).toBe("distribuicao");
    expect(situacaoContrato(contrato, HOJE).status).toBe("Ativo");
  });
  it("por padrão oculta contraparte, razão social e CNPJ de contratos com dado pessoal", () => {
    const csv = gerarCsv(dados.contratos, ix, HOJE, false);
    expect(csv).toContain(RESERVADO);
    expect(csv).not.toContain("Fulano");
    expect(csv).not.toContain("123.456.789-00");
    expect(csv).toContain("Algar SA");
  });
  it("inclui os dados quando pedido", () => {
    const csv = gerarCsv(dados.contratos, ix, HOJE, true);
    expect(csv).toContain("Fulano de Tal");
    expect(csv).not.toContain(RESERVADO);
  });
});
