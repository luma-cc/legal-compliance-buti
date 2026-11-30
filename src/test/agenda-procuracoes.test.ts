import { describe, expect, it } from "vitest";
import { filtrarAgenda, grupoDoCompromisso, proximaOcorrenciaAnual, diasDeAtraso, type Compromisso, type SociedadeResumo } from "@/lib/societario/agenda";
import { alertaProcuracoes, divergeDoStatus, situacaoProcuracao, type Procuracao } from "@/lib/societario/procuracoes";
import { hojeSP, somarAnos } from "@/lib/societario/datas-sp";

const hoje = "2026-11-30";
const c = (p: Partial<Compromisso>) => ({ id: "x", titulo: "AGO", status: "aberto", data: null, sociedade_id: null, recorrencia: null, base: null, responsavel: null, codigo: null, ...p }) as Compromisso;

describe("agenda: agrupamento por prazo", () => {
  it("hoje entra em próximos 30 dias", () => expect(grupoDoCompromisso(c({ data: hoje }), hoje)).toBe("30"));
  it("ontem é vencido, com 1 dia de atraso", () => {
    expect(grupoDoCompromisso(c({ data: "2026-11-29" }), hoje)).toBe("vencidos");
    expect(diasDeAtraso("2026-11-29", hoje)).toBe(1);
  });
  it("limites de 30 e 90 dias", () => {
    expect(grupoDoCompromisso(c({ data: "2026-12-30" }), hoje)).toBe("30");
    expect(grupoDoCompromisso(c({ data: "2026-12-31" }), hoje)).toBe("90");
    expect(grupoDoCompromisso(c({ data: "2027-02-28" }), hoje)).toBe("90");
    expect(grupoDoCompromisso(c({ data: "2027-03-01" }), hoje)).toBe("depois");
  });
  it("concluído vencido fica em concluídos", () => expect(grupoDoCompromisso(c({ data: "2020-01-01", status: "concluido" }), hoje)).toBe("concluidos"));
  it("hoje usa o fuso de São Paulo", () => expect(hojeSP(new Date("2026-12-01T02:30:00Z"))).toBe("2026-11-30"));
});

describe("agenda: próxima ocorrência anual", () => {
  it("+1 ano com mesma base, aberta", () => {
    const n = proximaOcorrenciaAnual(c({ data: "2026-04-30", recorrencia: "anual", base: "Art. 1.078 CC", sociedade_id: "s1" }));
    expect(n).toMatchObject({ data: "2027-04-30", base: "Art. 1.078 CC", sociedade_id: "s1", status: "aberto", recorrencia: "anual" });
  });
  it("29/02 vira 28/02", () => expect(somarAnos("2028-02-29", 1)).toBe("2029-02-28"));
  it("não anual não gera", () => expect(proximaOcorrenciaAnual(c({ data: "2026-04-30", recorrencia: "mensal" }))).toBeNull());
});

describe("agenda: sociedades externas", () => {
  const socs = [{ id: "i", sigla: "BGI", externa: false }, { id: "e", sigla: "EXT", externa: true }] as SociedadeResumo[];
  it("exclui compromissos de sociedade externa", () => {
    const r = filtrarAgenda([c({ id: "1", sociedade_id: "i" }), c({ id: "2", sociedade_id: "e" }), c({ id: "3" })], socs, {});
    expect(r.map((x) => x.id)).toEqual(["1", "3"]);
  });
  it("filtro de texto alcança a sigla", () => expect(filtrarAgenda([c({ id: "1", sociedade_id: "i" })], socs, { texto: "bgi" })).toHaveLength(1));
});

const p = (x: Partial<Procuracao>) => ({ status: "vigente", validade: null, validade_texto: null, ...x }) as Procuracao;
describe("procurações: situação calculada", () => {
  it("vencida mesmo com status vigente, e sinaliza divergência", () => {
    const pr = p({ validade: "2026-11-29" });
    expect(situacaoProcuracao(pr, hoje)).toBe("Vencida");
    expect(divergeDoStatus(pr, "Vencida")).toBe(true);
  });
  it("a vencer até 60 dias", () => {
    expect(situacaoProcuracao(p({ validade: "2027-01-29" }), hoje)).toBe("A vencer");
    expect(situacaoProcuracao(p({ validade: "2027-01-30" }), hoje)).toBe("Vigente");
  });
  it("minuta", () => expect(situacaoProcuracao(p({ status: "minuta", validade: "2036-01-01" }), hoje)).toBe("Minuta"));
  it("sem prazo e a confirmar pelo texto", () => {
    expect(situacaoProcuracao(p({ validade_texto: "Sem prazo; poder específico" }), hoje)).toBe("Sem prazo");
    expect(situacaoProcuracao(p({ validade_texto: "A confirmar" }), hoje)).toBe("A confirmar");
  });
  it("alerta da agenda conta vencidas e a vencer e aponta a aba", () => {
    const a = alertaProcuracoes([p({ validade: "2026-01-01", direcao: "recebida_cliente" }), p({ validade: "2026-12-10", direcao: "outorgada" }), p({ validade: "2030-01-01" })], hoje);
    expect(a).toEqual({ vencidas: 1, aVencer: 1, aba: "recebida_cliente" });
  });
});
