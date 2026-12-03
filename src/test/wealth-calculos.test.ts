import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { alertas, analisar, baseConcorrencia, cenarios, diagnosticar, partilhar, sugerirPlano, type EntradaFamilia } from "@/lib/wealth/calculos";

const HOJE = "2026-12-03";
type B = EntradaFamilia["bens"][number];
const bem = (o: Partial<B>): B => ({ descricao: null, classe: "imovel", titularidade: "titular", comunicacao: null, valor: 0, uf: null, pendencia: null, acordo_socios: null, beneficiarios: null, ...o });
const caso = (o: Partial<EntradaFamilia> = {}, f: Partial<EntradaFamilia["familia"]> = {}): EntradaFamilia => ({
  familia: { titular_regime: "parcial", titular_uf: "MG", titular_nascimento: "1965-01-01", testamento: false, pacto: false, premissas: { honorarios: 6, custas: 1.5 }, aliquotas: { MG: 5, SP: 4 }, premissas2: {}, ...f },
  membros: [{ nome: "Cônjuge", parentesco: "conjuge", nascimento: "1967-01-01" }, { nome: "F1", parentesco: "filho", nascimento: "1995-01-01" }, { nome: "F2", parentesco: "filho", nascimento: "1997-01-01" }],
  bens: [
    bem({ classe: "imovel", uf: "MG", comunicacao: "comum", valor: 2_000_000 }),
    bem({ classe: "imovel", uf: "MG", comunicacao: "particular", valor: 1_000_000 }),
    bem({ classe: "fin_on", comunicacao: "comum", valor: 600_000 }),
    bem({ classe: "vgbl", valor: 500_000, beneficiarios: "Filhos" }),
  ],
  dividas: [{ valor: 200_000 }], estruturas: [], ...o,
});
const c2 = (n: number) => Math.round(n * 100) / 100;

describe("caso de conferência (regime parcial, MG)", () => {
  const e = caso();
  const d = diagnosticar(e);
  it("diagnóstico", () => {
    expect(d.comum).toBe(2_600_000); expect(d.partic).toBe(1_000_000); expect(d.meacao).toBe(1_300_000);
    expect(d.heranca).toBe(2_100_000); expect(d.fora).toBe(500_000); expect(c2(d.itcmdPorUF["MG"]!)).toBe(105_000);
    expect(c2(d.honorarios)).toBe(126_000); expect(c2(d.custas)).toBe(31_500); expect(c2(d.custo)).toBe(262_500); expect(d.liquidez).toBe(300_000);
    expect(d.legitima).toBe(1_050_000);
  });
  it("concorrência", () => {
    const p = partilhar(e, d);
    expect(c2(p.base)).toBe(913_043.48); expect(c2(p.conjuge)).toBe(304_347.83); expect(c2(p.porFilho)).toBe(897_826.09);
    expect(c2(p.totais.heranca)).toBe(2_100_000); expect(p.totais.meacao).toBe(1_300_000); expect(p.totais.fora).toBe(500_000);
  });
  it("cenários com padrões", () => {
    const [nao, , prev, test] = cenarios(e, d);
    expect(c2(nao!.total)).toBe(325_500);
    expect(prev!.aporte).toBe(90_000); expect(c2(prev!.recorrente)).toBe(900); expect(c2(prev!.inventario)).toBe(311_550); expect(c2(prev!.total)).toBe(325_050); expect(c2(prev!.economia)).toBe(450);
    expect(c2(test!.total)).toBe(328_500); expect(c2(test!.economia)).toBe(-3_000);
  });
  it("holding usa imóveis do titular (×0,5 se comuns)", () => {
    const h = cenarios(e, d)[1]!;
    const aliqHoje = 105_000 / 2_100_000 * 100;
    expect(c2(h.implantacao)).toBe(c2(21_000 + 2_000_000 * 0.015));
    expect(c2(h.itcmdAgora)).toBe(c2(2_000_000 * aliqHoje / 100));
    expect(h.recorrente).toBe(24_000);
  });
});

describe("classificação", () => {
  it("universal torna tudo comum; convencional tudo particular; bem do cônjuge particular é ignorado", () => {
    expect(diagnosticar(caso({}, { titular_regime: "universal" })).comum).toBe(3_600_000);
    expect(diagnosticar(caso({}, { titular_regime: "convencional" })).partic).toBe(3_600_000);
    const d = diagnosticar(caso({ bens: [bem({ titularidade: "conjuge", comunicacao: "particular", valor: 9 }), bem({ uf: "MG", valor: 10 })] }));
    expect(d.partic).toBe(10);
  });
  it("UF sem alíquota não calcula e gera alerta", () => {
    const e = caso({ bens: [bem({ uf: "RJ", valor: 100 })] });
    const d = diagnosticar(e);
    expect(d.itcmdPorUF["RJ"]).toBeUndefined(); expect(d.ufsSemAliquota).toEqual(["RJ"]);
    expect(alertas(e, d, partilhar(e, d), HOJE).map((a) => a.chave)).toContain("aliquota");
  });
});

describe("concorrência por regime", () => {
  const d = { partic: 1_000_000, comum: 2_600_000, dividas: 200_000, heranca: 2_100_000 };
  it("universal e obrigatória não concorrem; convencional e participação, toda a herança; parcial sem particulares não concorre", () => {
    expect(baseConcorrencia("universal", d)).toBe(0);
    expect(baseConcorrencia("obrigatoria", d)).toBe(0);
    expect(baseConcorrencia("convencional", d)).toBe(2_100_000);
    expect(baseConcorrencia("participacao", d)).toBe(2_100_000);
    expect(baseConcorrencia("parcial", { ...d, partic: 0 })).toBe(0);
  });
  it("mais de 3 filhos do casal: cônjuge recebe ao menos 1/4", () => {
    const filhos = [1, 2, 3, 4].map((i) => ({ nome: `F${i}`, parentesco: "filho", nascimento: "1990-01-01" }));
    const e = caso({ membros: [{ nome: "C", parentesco: "conjuge", nascimento: null }, ...filhos] }, { titular_regime: "convencional" });
    const p = partilhar(e, diagnosticar(e));
    expect(c2(p.conjuge)).toBe(c2(p.base / 4));
  });
  it("sem filhos: 1/3 com dois pais, 1/2 com um, tudo sem pais; sem cônjuge, irmãos", () => {
    const m = (xs: string[]) => xs.map((parentesco) => ({ nome: null, parentesco, nascimento: null }));
    const h = (xs: string[]) => { const e = caso({ membros: m(xs) }); const d = diagnosticar(e); return { p: partilhar(e, d), h: d.heranca }; };
    let r = h(["conjuge", "pai", "mae"]); expect(c2(r.p.conjuge)).toBe(c2(r.h / 3));
    r = h(["conjuge", "mae"]); expect(r.p.conjuge).toBe(r.h / 2);
    r = h(["conjuge"]); expect(r.p.conjuge).toBe(r.h);
    r = h(["irmao", "irmao"]); expect(r.p.quinhoes.filter((q) => q.papel === "Irmão(ã)").map((q) => q.heranca)).toEqual([r.h / 2, r.h / 2]);
  });
});

describe("alertas", () => {
  const chaves = (e: EntradaFamilia) => { const d = diagnosticar(e); return alertas(e, d, partilhar(e, d), HOJE).map((a) => `${a.chave}:${a.nivel}`); };
  it("cada alerta com seu nível", () => {
    expect(chaves(caso({ membros: [{ nome: null, parentesco: "conjuge", nascimento: null }, { nome: null, parentesco: "filho", nascimento: "2015-01-01" }] }))).toContain("menor:atencao");
    expect(chaves(caso({ membros: [{ nome: null, parentesco: "conjuge", nascimento: null }, { nome: null, parentesco: "filho_outra", nascimento: "1990-01-01" }] }))).toContain("conflito:critico");
    expect(chaves(caso({ bens: [bem({ classe: "seguro", valor: 1 })] }))).toContain("beneficiario:atencao");
    expect(chaves(caso({ bens: [bem({ classe: "participacao", valor: 1 })] }))).toContain("acordo:atencao");
    expect(chaves(caso({ bens: [bem({ uf: "MG", pendencia: "averbação", valor: 1 })] }))).toContain("pendencia:atencao");
    expect(chaves(caso({ estruturas: [{ tipo: "trust" }] }))).toContain("exterior:info");
    expect(chaves(caso())).not.toContain("liquidez:critico");
    expect(chaves(caso({ bens: [bem({ uf: "MG", valor: 1_000_000 }), bem({ classe: "fin_on", valor: 10_000 })] }))).toContain("liquidez:critico");
    expect(chaves(caso({}, { titular_regime: "obrigatoria", titular_nascimento: "1950-01-01" }))).toContain("obrigatoria:info");
    expect(chaves(caso())).toContain("testamento:info");
    expect(chaves(caso({}, { testamento: true }))).not.toContain("testamento:info");
    expect(chaves(caso())).toContain("lc227:info");
  });
});

describe("sugestões e não gravação", () => {
  it("sugere etapas sem repetir as existentes", () => {
    const e = caso();
    const s = sugerirPlano(e, diagnosticar(e), [{ etapa: "Indicar beneficiários" }]).map((x) => x.etapa);
    expect(s).toEqual(["Avaliar pacto"]);
    const pobre = caso({ bens: [bem({ uf: "MG", valor: 1_000_000 })] });
    expect(sugerirPlano(pobre, diagnosticar(pobre), []).map((x) => x.etapa)).toEqual(["Reserva de liquidez", "Avaliar pacto"]);
  });
  it("cálculos não acessam o banco", () => {
    const src = readFileSync("src/lib/wealth/calculos.ts", "utf8");
    expect(src).not.toMatch(/supabase|insert|update\(|ai-gateway/);
    expect(analisar(caso(), HOJE).patrimonio).toBe(2_100_000 + 1_300_000 + 500_000);
  });
});

describe("sucessão sem filhos (CC 1.836–1.839) e estruturas", () => {
  const m = (xs: string[]) => xs.map((parentesco) => ({ nome: null, parentesco, nascimento: null }));
  const h = (xs: string[]) => { const e = caso({ membros: m(xs) }); const d = diagnosticar(e); expect(d.heranca).toBe(2_100_000); return partilhar(e, d); };
  const val = (p: ReturnType<typeof partilhar>) => p.quinhoes.filter((q) => q.fora === 0).map((q) => c2(q.heranca));
  it("cônjuge e 2 pais", () => expect(val(h(["conjuge", "pai", "mae"]))).toEqual([700_000, 700_000, 700_000]));
  it("cônjuge e 1 pai", () => expect(val(h(["conjuge", "mae"]))).toEqual([1_050_000, 1_050_000]));
  it("cônjuge e só avós (um por linha)", () => expect(val(h(["conjuge", "avo_paterno", "avo_materno"]))).toEqual([1_050_000, 525_000, 525_000]));
  it("pais excluem avós", () => expect(val(h(["pai", "mae", "avo_paterno"]))).toEqual([1_050_000, 1_050_000]));
  it("sem cônjuge e 2 pais", () => expect(val(h(["pai", "mae"]))).toEqual([1_050_000, 1_050_000]));
  it("sem cônjuge, avô paterno e avó materna", () => expect(val(h(["avo_paterno", "avo_materno"]))).toEqual([1_050_000, 1_050_000]));
  it("avós divididos por linha", () => expect(val(h(["avo_paterno", "avo_paterno", "avo_materno"]))).toEqual([525_000, 525_000, 1_050_000]));
  it("cônjuge sem ascendentes", () => { const p = h(["conjuge"]); expect(val(p)).toEqual([2_100_000]); expect(p.colaterais).toBe(false); });
  it("2 irmãos com aviso de colaterais", () => { const p = h(["irmao", "irmao"]); expect(val(p)).toEqual([1_050_000, 1_050_000]); expect(p.colaterais).toBe(true); });
  it("concorrência com ascendentes independe do regime", () => {
    const e = caso({ membros: m(["conjuge", "pai", "mae"]) }, { titular_regime: "universal" });
    const d = diagnosticar(e); expect(c2(partilhar(e, d).conjuge)).toBe(c2(d.heranca / 3));
  });
  it("bem em holding fica fora da herança e do ITCMD, com alerta", () => {
    const base = caso();
    const e = caso({ bens: [...base.bens, bem({ titularidade: "holding", classe: "imovel", uf: "SP", valor: 800_000 })] });
    const d = diagnosticar(e);
    expect(d.heranca).toBe(2_100_000); expect(d.estruturas).toBe(800_000); expect(d.itcmdPorUF["SP"]).toBeUndefined(); expect(c2(d.custo)).toBe(262_500);
    const ch = alertas(e, d, partilhar(e, d), HOJE).map((a) => `${a.chave}:${a.nivel}`);
    expect(ch).toContain("estrutura:atencao");
    const com = caso({ bens: [...e.bens, bem({ classe: "participacao", valor: 0, acordo_socios: true })] });
    const dc = diagnosticar(com);
    expect(alertas(com, dc, partilhar(com, dc), HOJE).map((a) => a.chave)).not.toContain("estrutura");
  });
  it("cenário Holding: cartório sobre os imóveis do titular (comuns ×0,5)", () => {
    const e = caso(); const d = diagnosticar(e);
    expect(d.imoveisTitular).toBe(2_000_000);
    const hol = cenarios(e, d).find((c) => c.id === "holding")!;
    expect(c2(hol.implantacao)).toBe(c2(d.heranca * 0.01 + 2_000_000 * 0.015));
    expect(c2(cenarios(e, d).find((c) => c.id === "nao_planejar")!.total)).toBe(325_500);
  });
});
