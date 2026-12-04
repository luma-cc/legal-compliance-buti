import { describe, expect, it } from "vitest";
import { FRENTES, PERIODICIDADES, rotuloFrente, sociedadeSugerida, gerarIcs, impedimentoFinalizar, pendenciasCompliance, prazoPadraoGeracao, statusOcorrencia, statusPolitica, sugerirObrigacoes, sugerirProximoPrazo, type DadosCompliance, type Obrigacao } from "@/lib/compliance/compliance";

const H = "2026-12-04";
const oc = (p: { finalizada?: boolean; cumprido?: boolean | null; prazo?: string | null }) => ({ finalizada: false, cumprido: null, prazo: null, ...p });

describe("status da ocorrência (ordem exata)", () => {
  it("finalizada e cumprido=false → Não cumprida", () => expect(statusOcorrencia(oc({ finalizada: true, cumprido: false, prazo: "2026-01-01" }), H).rotulo).toBe("Não cumprida"));
  it("finalizada → Cumprida", () => expect(statusOcorrencia(oc({ finalizada: true, cumprido: true }), H).rotulo).toBe("Cumprida"));
  it("cumprido=true → Cumprida, a finalizar (mesmo atrasada)", () => expect(statusOcorrencia(oc({ cumprido: true, prazo: "2026-01-01" }), H).rotulo).toBe("Cumprida, a finalizar"));
  it("cumprido=false → Não cumprida, a finalizar", () => expect(statusOcorrencia(oc({ cumprido: false, prazo: "2027-01-01" }), H).rotulo).toBe("Não cumprida, a finalizar"));
  it("atrasada", () => expect(statusOcorrencia(oc({ prazo: "2026-12-01" }), H).rotulo).toBe("Atrasada 3d"));
  it("vence hoje e em 7 dias", () => {
    expect(statusOcorrencia(oc({ prazo: H }), H).rotulo).toBe("Vence em 0d");
    expect(statusOcorrencia(oc({ prazo: "2026-12-11" }), H).rotulo).toBe("Vence em 7d");
  });
  it("8 dias → No prazo", () => expect(statusOcorrencia(oc({ prazo: "2026-12-12" }), H).rotulo).toBe("No prazo"));
});

describe("finalizar", () => {
  it("exige cumprido informado", () => expect(impedimentoFinalizar({ cumprido: null, motivo_evidencia: null })).not.toBeNull());
  it("não cumprida exige motivo", () => {
    expect(impedimentoFinalizar({ cumprido: false, motivo_evidencia: "  " })).not.toBeNull();
    expect(impedimentoFinalizar({ cumprido: false, motivo_evidencia: "sem movimento" })).toBeNull();
  });
  it("cumprida sem motivo pode", () => expect(impedimentoFinalizar({ cumprido: true, motivo_evidencia: null })).toBeNull());
});

describe("próxima ocorrência", () => {
  it("mensal, trimestral, semestral, anual, bienal", () => {
    expect(sugerirProximoPrazo("2026-03-15", "mensal", H)).toBe("2026-04-15");
    expect(sugerirProximoPrazo("2026-11-30", "trimestral", H)).toBe("2027-02-28");
    expect(sugerirProximoPrazo("2026-03-31", "semestral", H)).toBe("2026-09-30");
    expect(sugerirProximoPrazo("2026-03-31", "anual", H)).toBe("2027-03-31");
    expect(sugerirProximoPrazo("2026-03-31", "bienal", H)).toBe("2028-03-31");
  });
  it("fim de mês ajusta ao último dia", () => {
    expect(sugerirProximoPrazo("2026-01-31", "mensal", H)).toBe("2026-02-28");
    expect(sugerirProximoPrazo("2027-01-31", "mensal", H)).toBe("2027-02-28");
    expect(sugerirProximoPrazo("2028-01-31", "mensal", H)).toBe("2028-02-29");
    expect(sugerirProximoPrazo("2026-12-31", "mensal", H)).toBe("2027-01-31");
  });
  it("eventual ou sem periodicidade não sugere", () => {
    expect(sugerirProximoPrazo("2026-01-31", "eventual", H)).toBeNull();
    expect(sugerirProximoPrazo("2026-01-31", null, H)).toBeNull();
  });
  it("gerar: prazo padrão = próximo prazo ou hoje + 15", () => {
    expect(prazoPadraoGeracao({ proximo_prazo: "2027-03-31" }, H)).toBe("2027-03-31");
    expect(prazoPadraoGeracao({ proximo_prazo: null }, H)).toBe("2026-12-19");
  });
});

describe("status da política", () => {
  it("sugerida prevalece", () => expect(statusPolitica({ sugestao: true, proxima_revisao: "2020-01-01" }, H)).toBe("sugerida"));
  it("vencida quando revisão < hoje", () => expect(statusPolitica({ sugestao: false, proxima_revisao: "2026-12-03" }, H)).toBe("vencida"));
  it("revisão em 90 dias (0 a 90)", () => {
    expect(statusPolitica({ sugestao: false, proxima_revisao: H }, H)).toBe("revisao90");
    expect(statusPolitica({ sugestao: false, proxima_revisao: "2027-03-04" }, H)).toBe("revisao90");
    expect(statusPolitica({ sugestao: false, proxima_revisao: "2027-03-05" }, H)).toBe("vigente");
  });
  it("sem data de revisão é vigente", () => expect(statusPolitica({ sugestao: false, proxima_revisao: null }, H)).toBe("vigente"));
});

describe("vincular e integrações", () => {
  const ob = (id: string, titulo: string, extra: Partial<Obrigacao> = {}) => ({ id, titulo, ativa: true, tipo: "periodica", periodicidade: "anual", proximo_prazo: "2027-01-01", ...extra }) as Obrigacao;
  it("sugestão por semelhança ignora maiúsculas e acentos", () => {
    const r = sugerirObrigacoes("FORMULARIO DE REFERENCIA 2026", [ob("a", "Formulário de Referência"), ob("b", "Informe de PLD")]);
    expect(r[0]?.obrigacao.id).toBe("a"); expect(r.some((x) => x.obrigacao.id === "b")).toBe(false);
  });
  it("pendências com chaves estáveis", () => {
    const d = {
      obrigacoes: [ob("o1", "Sem prazo", { proximo_prazo: null }), ob("o2", "Eventual", { proximo_prazo: null, periodicidade: "eventual" })],
      ocorrencias: [
        { id: "c1", titulo: "Atrasada", prazo: "2026-12-01", finalizada: false, cumprido: null },
        { id: "c2", titulo: "Breve", prazo: "2026-12-06", finalizada: false, cumprido: null },
        { id: "c3", titulo: "Feita", prazo: "2026-12-01", finalizada: true, cumprido: true },
      ],
      politicas: [{ id: "p1", titulo: "PLD", sugestao: false, proxima_revisao: "2026-11-01" }],
      versoes: [], sociedades: [], empObrig: [], empOcorr: [], empPol: [],
    } as unknown as DadosCompliance;
    expect(pendenciasCompliance(d, H).map((p) => `${p.tipo}|${p.chave}`).sort()).toEqual([
      "obrigacao|obrigacao:o1:sem-prazo", "obrigacao|ocorrencia:c1:atrasada", "obrigacao|ocorrencia:c2:prazo", "politica|politica:p1:revisao",
    ]);
  });
  it("a_definir: sem sugestão de próximo prazo e pendência própria, sem duplicar 'sem prazo'", () => {
    expect(PERIODICIDADES.a_definir).toBe("A definir");
    expect(sugerirProximoPrazo("2026-03-31", "a_definir", H)).toBeNull();
    const d = { obrigacoes: [ob("o3", "Informe X", { proximo_prazo: null, periodicidade: "a_definir" })], ocorrencias: [], politicas: [], versoes: [], sociedades: [], empObrig: [], empOcorr: [], empPol: [] } as unknown as DadosCompliance;
    const p = pendenciasCompliance(d, H);
    expect(p.map((x) => x.chave)).toEqual(["obrigacao:o3:sem-periodicidade"]);
    expect(p[0]).toMatchObject({ alvo: "obrigacao", origemId: "o3" });
    expect(p[0]!.descricao).toContain("Obrigação sem periodicidade definida");
  });
  it("frentes: rótulos e empresa sugerida (Asset e MFO → BGI)", () => {
    expect(FRENTES.map((f) => [f.id, f.rotulo])).toEqual([["gestora", "Asset"], ["mfo", "MFO"], ["assessoria", "BTAI"], ["correspondente", "BTA"]]);
    expect(rotuloFrente("correspondente")).toBe("BTA");
    const soc = [{ id: "1", sigla: "BGI", nome: "" }, { id: "2", sigla: "BTAI", nome: "" }];
    expect(sociedadeSugerida("gestora", soc)).toBe("1"); expect(sociedadeSugerida("mfo", soc)).toBe("1");
    expect(sociedadeSugerida("assessoria", soc)).toBe("2"); expect(sociedadeSugerida("correspondente", soc)).toBeNull();
  });
  it(".ics com lembrete 1 dia antes", () => {
    const t = gerarIcs({ id: "x", titulo: "Informe", norma: null, prazo: "2026-12-10" })!;
    expect(t).toContain("DTSTART;VALUE=DATE:20261210"); expect(t).toContain("TRIGGER:-P1D");
  });
});

describe("atenção por gravidade (sem responsável)", () => {
  it("ordena atrasadas (mais antiga primeiro), vence em 7d, revisão vencida, sem periodicidade, revisão 90d", async () => {
    const { atencaoCompliance } = await import("@/lib/compliance/compliance");
    const hoje = "2026-12-04";
    const oc = (id: string, prazo: string) => ({ id, titulo: id, prazo, finalizada: false, cumprido: null, obrigacao_id: "o1" });
    const d = {
      obrigacoes: [{ id: "o1", titulo: "SP", ativa: true, tipo: "periodica", periodicidade: "a_definir", proximo_prazo: null }],
      ocorrencias: [oc("vence", "2026-12-08"), oc("atr2", "2026-12-01"), oc("atr10", "2026-11-24")],
      politicas: [{ id: "p90", titulo: "p90", sugestao: false, proxima_revisao: "2027-01-10" }, { id: "pv", titulo: "pv", sugestao: false, proxima_revisao: "2026-10-01" }],
      versoes: [], sociedades: [], empObrig: [], empOcorr: [], empPol: [],
    } as unknown as DadosCompliance;
    const r = atencaoCompliance(d, hoje);
    expect(r.map((x) => x.origemId)).toEqual(["atr10", "atr2", "vence", "pv", "o1", "p90"]);
    expect(r.map((x) => x.rotulo).slice(0, 3)).toEqual(["Atrasada 10d", "Atrasada 3d", "Vence em 4d"]);
  });
});
