import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  alertasProcesso, dvCnjValido, filtrarProcessos, formatarCnj, indexar, indicadores, normalizarNumero, ordenarProcessos, proximoPrazo,
  somaRiscoProvavel, tribunalPorCnj, gerarCsv, type Andamento, type DadosProcessos, type Prazo, type Processo,
} from "@/lib/processos/processos";

const chamadas: { tabela: string; op: string; valor?: unknown }[] = [];
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (tabela: string) => ({
    update: (valor: unknown) => ({ eq: async () => { chamadas.push({ tabela, op: "update", valor }); return { error: null }; } }),
    delete: () => ({ eq: async () => { chamadas.push({ tabela, op: "delete" }); return { error: null }; } }),
  }) },
}));
import { encerrarProcesso, excluirProcesso } from "@/lib/processos/acoes";

const HOJE = "2026-12-02";
const proc = (o: Partial<Processo> = {}): Processo => ({
  id: "p1", codigo_legado: null, titulo: "Ação X", tipo: "judicial", area: null, numero: null, tribunal: null, orgao: null, classe: null, polo: null,
  parte_processo: null, contraria: null, objeto: null, valor_causa: null, valor_risco: null, risco: null, status: "andamento", abertura: null,
  escritorio: null, responsavel: null, pasta: null, origem: null, revisar_motivo: null, criado_em: "", atualizado_em: "", atualizado_por: null, ...o,
});
const prazo = (data: string, o: Partial<Prazo> = {}): Prazo => ({ id: data, processo_id: "p1", data, descricao: null, cumprido_em: null, criado_em: "", ...o });
const and = (data: string, o: Partial<Andamento> = {}): Andamento => ({ id: data, processo_id: "p1", data, tipo: null, texto: null, resumo: null, fonte: null, novo: false, djen_id: null, link: null, destinatarios: null, criado_em: "2026-01-01", ...o });

// Número real válido (exemplo da própria Resolução CNJ 65 com DV conferido): TJSP
const CNJ_SP = "1000123-55.2024.8.26.0100";
function comDv(base18: string): string { // NNNNNNN AAAA J TR OOOO -> insere DV
  const dv = 98 - Number(BigInt(base18 + "00") % 97n);
  const d = base18.slice(0, 7) + String(dv).padStart(2, "0") + base18.slice(7);
  return d;
}

describe("número CNJ", () => {
  it("classifica o tribunal pelo J e TR", () => {
    expect(tribunalPorCnj(comDv("0000001202482600100".slice(0, 18)))).toBe("TJSP");
    expect(tribunalPorCnj(comDv("000000120248190001"))).toBe("TJRJ");
    expect(tribunalPorCnj(comDv("000000120248070001"))).toBe("TJDFT");
    expect(tribunalPorCnj(comDv("000000120244030001"))).toBe("TRF3");
    expect(tribunalPorCnj(comDv("000000120245020001"))).toBe("TRT2");
    expect(tribunalPorCnj(comDv("000000120243000000"))).toBe("STJ");
    expect(tribunalPorCnj(comDv("000000120241000000"))).toBe("STF");
    expect(tribunalPorCnj("Auto de infração 123")).toBeNull();
  });
  it("confere o dígito verificador módulo 97", () => {
    const ok = comDv("100012320248260100");
    expect(dvCnjValido(ok)).toBe(true);
    const ruim = ok.slice(0, 7) + (ok.slice(7, 9) === "00" ? "01" : "00") + ok.slice(9);
    expect(dvCnjValido(ruim)).toBe(false);
    expect(dvCnjValido("PA 123/2024")).toBeNull();
  });
  it("grava só os dígitos do CNJ e formata na exibição", () => {
    expect(normalizarNumero(CNJ_SP)).toBe("10001235520248260100");
    expect(formatarCnj("10001235520248260100")).toBe(CNJ_SP);
    expect(normalizarNumero(" INPI 912345678 ")).toBe("INPI 912345678");
  });
});

describe("prazos e alertas", () => {
  it("próximo prazo é o mais próximo entre os não cumpridos", () => {
    expect(proximoPrazo([prazo("2026-12-10"), prazo("2026-11-01", { cumprido_em: "2026-11-01" }), prazo("2026-12-05")])?.data).toBe("2026-12-05");
    expect(proximoPrazo([prazo("2026-11-01", { cumprido_em: "2026-11-01" })])).toBeNull();
  });
  const g = (p: Processo, z: Prazo[], a: Andamento[]) => alertasProcesso(p, z, a, HOJE).map((x) => `${x.gravidade}:${x.texto}`);
  const recente = [and("2026-11-30")];
  it("a) prazo vencido em aberto é grave; encerrado não", () => {
    expect(g(proc(), [prazo("2026-12-01")], recente).some((t) => t.startsWith("grave:") && t.includes("vencido"))).toBe(true);
    expect(g(proc({ status: "encerrado" }), [prazo("2026-12-01")], recente)).toEqual([]);
  });
  it("b) prazo em até 5 dias é atenção", () => {
    expect(g(proc(), [prazo("2026-12-07")], recente)).toEqual(["atencao:1 prazo(s) em até 5 dias"]);
    expect(g(proc(), [prazo("2026-12-08")], recente)).toEqual([]);
  });
  it("c) último andamento com decisão e status não atualizado é grave", () => {
    expect(g(proc(), [], [and("2026-11-30", { texto: "Julgo procedente o pedido" })]).some((t) => t.startsWith("grave:") && t.includes("decisão"))).toBe(true);
    expect(g(proc({ status: "sentenciado" }), [], [and("2026-11-30", { texto: "Sentença publicada" })])).toEqual([]);
    expect(g(proc(), [], [and("2026-11-30", { texto: "Juntada" }), and("2026-10-01", { texto: "Acórdão" })])).toEqual([]);
  });
  it("d) andamentos novos não lidos são informação", () => {
    expect(g(proc(), [], [and("2026-11-30", { novo: true })])).toEqual(["info:1 andamento(s) novo(s) não lido(s)"]);
  });
  it("e) sem andamento há mais de 90 dias é atenção", () => {
    expect(g(proc(), [], [and("2026-09-01")])).toEqual(["atencao:Nenhum andamento há mais de 90 dias"]);
    expect(g(proc(), [], [and("2026-09-03")])).toEqual([]);
    expect(g(proc({ status: "encerrado" }), [], [and("2025-01-01")])).toEqual([]);
  });
});

const dados = (processos: Processo[], extra: Partial<DadosProcessos> = {}): DadosProcessos => ({ processos, empresas: [], prazos: [], andamentos: [], comentarios: [], sociedades: [{ id: "s1", sigla: "BGI", externa: false }], ...extra });

describe("lista", () => {
  it("soma o valor de risco só dos prováveis", () => {
    expect(somaRiscoProvavel([{ risco: "provavel", valor_risco: 1000.1 }, { risco: "provavel", valor_risco: 200.2 }, { risco: "possivel", valor_risco: 9999 }, { risco: "provavel", valor_risco: null }])).toBe(1200.3);
  });
  it("filtra por texto, empresa, campos e só abertos", () => {
    const ps = [proc({ id: "a", titulo: "Execução fiscal", tipo: "judicial", area: "tributario", risco: "provavel", polo: "passivo", numero: "10001235520248260100" }),
      proc({ id: "b", titulo: "Marca", tipo: "inpi", contraria: "Fulano Ltda", status: "encerrado", polo: "ativo" })];
    const ix = indexar(dados(ps, { empresas: [{ processo_id: "b", sociedade_id: "s1" }] }));
    const ids = (f: object) => filtrarProcessos(ps, f, ix).map((p) => p.id);
    expect(ids({ busca: "fulano" })).toEqual(["b"]);
    expect(ids({ busca: "1000123-55" })).toEqual(["a"]);
    expect(ids({ empresa: "s1" })).toEqual(["b"]);
    expect(ids({ tipo: "inpi" })).toEqual(["b"]);
    expect(ids({ area: "tributario" })).toEqual(["a"]);
    expect(ids({ risco: "provavel" })).toEqual(["a"]);
    expect(ids({ polo: "ativo" })).toEqual(["b"]);
    expect(ids({ status: "encerrado" })).toEqual(["b"]);
    expect(ids({ abertos: true })).toEqual(["a"]);
  });
  it("ordena abertos pelo próximo prazo e encerrados por último", () => {
    const ps = [proc({ id: "enc", titulo: "A", status: "encerrado" }), proc({ id: "sem", titulo: "B" }), proc({ id: "tarde", titulo: "C" }), proc({ id: "cedo", titulo: "D" })];
    const ix = indexar(dados(ps, { prazos: [prazo("2027-01-10", { processo_id: "tarde" }), prazo("2026-12-03", { processo_id: "cedo" }), prazo("2026-12-01", { processo_id: "enc" })] }));
    expect(ordenarProcessos(ps, ix).map((p) => p.id)).toEqual(["cedo", "tarde", "sem", "enc"]);
  });
  it("indicadores contam abertos, graves, vencidos e novos", () => {
    const ps = [proc({ id: "a", risco: "provavel", valor_risco: 500 }), proc({ id: "b", status: "encerrado" })];
    const ix = indexar(dados(ps, { prazos: [prazo("2026-11-01", { processo_id: "a" })], andamentos: [and("2026-11-30", { processo_id: "a", novo: true })] }));
    expect(indicadores(ps, ix, HOJE)).toEqual({ emAndamento: 1, comGrave: 1, prazoVencido: 1, andamentosNovos: 1, riscoProvavel: 500 });
  });
  it("CSV não leva o texto dos andamentos", () => {
    const ps = [proc({ id: "a" })];
    const csv = gerarCsv(ps, indexar(dados(ps, { andamentos: [and("2026-11-30", { processo_id: "a", texto: "SEGREDO DO ANDAMENTO", resumo: "RESUMO" })] })));
    expect(csv).not.toContain("SEGREDO");
    expect(csv).not.toContain("RESUMO");
    expect(csv).toContain("2026-11-30");
  });
});

describe("encerrar e excluir", () => {
  beforeEach(() => { chamadas.length = 0; });
  it("encerrar só muda o status, sem apagar nada", async () => {
    await encerrarProcesso("p1");
    expect(chamadas).toEqual([{ tabela: "processos", op: "update", valor: { status: "encerrado" } }]);
  });
  it("excluir apaga só o processo; o banco apaga o resto em cascata", async () => {
    await excluirProcesso("p1");
    expect(chamadas).toEqual([{ tabela: "processos", op: "delete" }]);
  });
});
