import { describe, expect, it } from "vitest";
import { analisar, type EntradaFamilia } from "@/lib/wealth/calculos";
import { aplicarTextosAlertas, chavesSucessao, preencher, resolver, seloRevisao, textosCenario, type MapaTextos } from "@/lib/wealth/textos";

const mapa = (xs: (readonly [string, string, (string | null)?, (string | null)?])[]): MapaTextos => new Map(xs.map(([k, texto, nivel, tema]) => [k, { texto, nivel: nivel ?? null, tema_codigo: tema ?? null }]));
const familia = (o: Partial<EntradaFamilia["familia"]> = {}): EntradaFamilia["familia"] => ({ titular_regime: "parcial", titular_uf: "SP", titular_nascimento: "1960-01-01", testamento: false, pacto: false, premissas: { honorarios: 6, custas: 1.5 }, aliquotas: { SP: 4 }, premissas2: {}, ...o });
const bem = (o: Partial<EntradaFamilia["bens"][number]>): EntradaFamilia["bens"][number] => ({ descricao: null, classe: "fin_on", titularidade: "titular", comunicacao: "particular", valor: 0, uf: null, pendencia: null, acordo_socios: null, beneficiarios: null, ...o });

describe("textos do wealth", () => {
  it("substitui marcadores e mantém os desconhecidos", () => {
    expect(preencher("Custo {custo}, {n} item(ns), {x}", { custo: "R$ 10,00", n: 2 })).toBe("Custo R$ 10,00, 2 item(ns), {x}");
  });
  it("usa a reserva e marca 'Texto padrão' quando a chave não existe", () => {
    expect(resolver(new Map(), "aviso.lista_vazia", "Nenhuma {n}", { n: 1 })).toEqual({ texto: "Nenhuma 1", padrao: true, tema: null });
    expect(resolver(mapa([["aviso.lista_vazia", "Vazio", null, "t1"]]), "aviso.lista_vazia", "x")).toEqual({ texto: "Vazio", padrao: false, tema: "t1" });
  });
  it("aplica texto, nível e marcadores aos alertas sem mudar as contas", () => {
    const e: EntradaFamilia = { familia: familia(), membros: [{ nome: null, parentesco: "conjuge", nascimento: null }], bens: [bem({ classe: "imovel", uf: "SP", valor: 1000, pendencia: "x" }), bem({ classe: "imovel", uf: "RJ", valor: 500 })], dividas: [], estruturas: [] };
    const a = analisar(e, "2026-12-03");
    const m = mapa([["alerta.pendencia_registral", "{n} imóvel(is) com pendência", "critico", "registro"], ["alerta.aliquota_faltando", "Falta: {ufs}", "informacao"], ["alerta.liquidez_insuficiente", "Custo {custo} > {liquidez}"]]);
    const t = aplicarTextosAlertas(a.alertas, a, m);
    const p = t.find((x) => x.chave === "pendencia")!;
    expect(p).toMatchObject({ texto: "1 imóvel(is) com pendência", nivel: "critico", tema: "registro", padrao: false });
    expect(t.find((x) => x.chave === "aliquota")).toMatchObject({ texto: "Falta: RJ", nivel: "info" });
    expect(t.find((x) => x.chave === "liquidez")?.texto).toMatch(/^Custo R\$\s?\d/);
    expect(t.find((x) => x.chave === "testamento")).toMatchObject({ padrao: true, texto: "A parte disponível não tem destinação em testamento." });
    expect(t.map((x) => x.chave)).toEqual(a.alertas.map((x) => x.chave));
  });
  it("escolhe as frases de sucessão pelas regras", () => {
    const base = { bens: [], dividas: [], estruturas: [] };
    const conj = { nome: null, parentesco: "conjuge", nascimento: null };
    const filho = { nome: null, parentesco: "filho", nascimento: null };
    expect(chavesSucessao({ ...base, familia: familia(), membros: [conj, filho] })).toEqual(["parcial_sem_particulares"]);
    expect(chavesSucessao({ ...base, familia: familia(), membros: [conj, filho], bens: [bem({ valor: 1 })] })).toEqual(["parcial"]);
    expect(chavesSucessao({ ...base, familia: familia({ titular_regime: "obrigatoria" }), membros: [conj, filho] })).toEqual(["obrigatoria", "aquestos"]);
    expect(chavesSucessao({ ...base, familia: familia({ titular_regime: "universal" }), membros: [conj, { nome: null, parentesco: "mae", nascimento: null }] })).toEqual(["universal", "conjuge_ascendentes"]);
    expect(chavesSucessao({ ...base, familia: familia({ titular_regime: "solteiro" }), membros: [{ nome: null, parentesco: "pai", nascimento: null }] })).toEqual(["ascendentes_sem_conjuge"]);
    expect(chavesSucessao({ ...base, familia: familia({ titular_regime: "convencional" }), membros: [conj] })).toEqual(["convencional", "conjuge_sozinho"]);
    expect(chavesSucessao({ ...base, familia: familia({ titular_regime: "solteiro" }), membros: [{ nome: null, parentesco: "irmao", nascimento: null }] })).toEqual(["colaterais"]);
  });
  it("monta a nota da holding conforme a nua-propriedade e a liquidez do não planejar", () => {
    const e: EntradaFamilia = { familia: familia({ premissas2: { itcmdNua: 50, cartorio: 2 } }), membros: [], bens: [bem({ classe: "imovel", uf: "SP", valor: 1000 })], dividas: [], estruturas: [] };
    const a = analisar(e, "2026-12-03");
    const m = mapa([["cenario.holding.nota", "Base {base_doa}."], ["cenario.holding.nota_nua_parcial", "Nua {pct_nua}."], ["cenario.holding.nota_nua_total", "Total."], ["cenario.holding.nota_final", "Cartório {pct_cartorio}."],
      ["cenario.nao_planejar.liquidez_venda", "Venda de bens"], ["cenario.nao_planejar.liquidez_ok", "Liquidez ok"]]);
    const h = textosCenario(a.cenarios.find((c) => c.id === "holding")!, e, a, m);
    expect(h.nota.texto).toMatch(/^Base R\$\s?1\.000,00\. Nua 50%\. Cartório 2%\.$/);
    expect(h.protecao).toEqual({ texto: "Alta", padrao: true, tema: null });
    const total = textosCenario(a.cenarios.find((c) => c.id === "holding")!, { ...e, familia: familia({ premissas2: { itcmdNua: 100 } }) }, a, m);
    expect(total.nota.texto).toContain("Total.");
    expect(textosCenario(a.cenarios[0]!, e, a, m).liquidez.texto).toBe(a.diagnostico.liquidezInsuficiente ? "Venda de bens" : "Liquidez ok");
  });
  it("calcula o selo de revisão", () => {
    expect(seloRevisao(null, "2026-12-03")).toEqual({ tipo: "sem", texto: "Sem data de revisão" });
    expect(seloRevisao("2026-06-03", "2026-12-03")).toEqual({ tipo: "ok", texto: "Revisado em 03/06/2026" });
    expect(seloRevisao("2026-06-02", "2026-12-03").tipo).toBe("antiga");
  });
});
