/**
 * Wealth planning part 2: diagnosis, alerts and scenarios. Pure functions only —
 * results are recomputed on every opening and never written to the database. No AI.
 */
import { hojeSP } from "@/lib/societario/datas-sp";
import { ALIQUOTAS_PADRAO, PREMISSAS_PADRAO, PREVIDENCIA, idade, numero, type Bem, type Divida, type Estrutura, type Etapa, type Familia, type Membro } from "./wealth";

export interface EntradaFamilia {
  familia: Pick<Familia, "titular_regime" | "titular_uf" | "titular_nascimento" | "testamento" | "pacto" | "premissas" | "aliquotas" | "premissas2">;
  membros: Pick<Membro, "nome" | "parentesco" | "nascimento">[];
  bens: Pick<Bem, "descricao" | "classe" | "titularidade" | "comunicacao" | "valor" | "uf" | "pendencia" | "acordo_socios" | "beneficiarios">[];
  dividas: Pick<Divida, "valor">[];
  estruturas: Pick<Estrutura, "tipo">[];
}

const CONJUGES = ["conjuge", "companheiro"];
const FILHOS = ["filho", "filho_outra"];

export interface Diagnostico {
  comum: number; partic: number; fora: number; liquidez: number; dividas: number;
  meacao: number; heranca: number; fatorLiq: number;
  partePorUF: Record<string, number>; itcmdPorUF: Record<string, number>; ufsSemAliquota: string[]; itcmd: number;
  legitima: number; disponivel: number; honorarios: number; custas: number; custo: number;
  temConjuge: boolean; liquidezInsuficiente: boolean;
  /** Owner's share of real estate and holdings (×0,5 when common), used by the holding scenario. */
  imoveisTitular: number; participacoesTitular: number;
  /** validar (Marília): holding/offshore-owned assets stay out of the inheritance and ITCMD. */
  estruturas: number;
}

/** Item 1: classification; titularidade "conjuge" counts only when common. */
function classificar(e: EntradaFamilia) {
  const reg = e.familia.titular_regime ?? "";
  let comum = 0, partic = 0, fora = 0, estruturas = 0, liquidez = 0, imoveis = 0, particip = 0;
  const partePorUF: Record<string, number> = {};
  for (const b of e.bens) {
    const v = Number(b.valor ?? 0);
    if (PREVIDENCIA.includes(b.classe)) { if (b.titularidade !== "conjuge") fora += v; continue; }
    const ehComum = reg === "universal" || (b.comunicacao === "comum" && !["convencional", "obrigatoria", "solteiro"].includes(reg));
    if (b.titularidade === "conjuge" && !ehComum) continue;
    if (b.titularidade === "holding" || b.titularidade === "offshore") { estruturas += v; continue; }
    let parte: number;
    if (ehComum) { comum += v; parte = v / 2; } else { partic += v; parte = v; }
    if (b.classe === "fin_on") liquidez += parte;
    if (b.classe === "imovel") imoveis += parte;
    if (b.classe === "participacao") particip += parte;
    const uf = (b.classe === "imovel" ? b.uf : e.familia.titular_uf) ?? "—";
    partePorUF[uf] = (partePorUF[uf] ?? 0) + parte;
  }
  return { comum, partic, fora, estruturas, liquidez, partePorUF, imoveis, particip };
}

export function aliquotasDe(f: EntradaFamilia["familia"]): Record<string, number> {
  const a = f.aliquotas;
  return a && typeof a === "object" && !Array.isArray(a) ? (a as Record<string, number>) : ALIQUOTAS_PADRAO;
}

/** Item 2. */
export function diagnosticar(e: EntradaFamilia): Diagnostico {
  const c = classificar(e);
  const reg = e.familia.titular_regime ?? "";
  const dividas = e.dividas.reduce((s, d) => s + Number(d.valor ?? 0), 0);
  const temConjuge = e.membros.some((m) => CONJUGES.includes(m.parentesco));
  const meacao = temConjuge && reg !== "solteiro" ? c.comum / 2 : 0;
  const bruto = c.partic + c.comum / 2;
  const heranca = Math.max(0, bruto - dividas);
  const fatorLiq = bruto > 0 ? heranca / bruto : 0;
  const aliq = aliquotasDe(e.familia);
  const itcmdPorUF: Record<string, number> = {};
  const ufsSemAliquota: string[] = [];
  for (const [uf, parte] of Object.entries(c.partePorUF)) {
    const a = aliq[uf];
    if (typeof a !== "number") { if (parte > 0) ufsSemAliquota.push(uf); continue; }
    itcmdPorUF[uf] = parte * fatorLiq * a / 100;
  }
  const itcmd = Object.values(itcmdPorUF).reduce((s, x) => s + x, 0);
  const honorarios = heranca * numero(e.familia.premissas, "honorarios", PREMISSAS_PADRAO.honorarios) / 100;
  const custas = heranca * numero(e.familia.premissas, "custas", PREMISSAS_PADRAO.custas) / 100;
  const custo = itcmd + honorarios + custas;
  return {
    comum: c.comum, partic: c.partic, fora: c.fora, liquidez: c.liquidez, dividas, meacao, heranca, fatorLiq,
    partePorUF: c.partePorUF, itcmdPorUF, ufsSemAliquota, itcmd, legitima: heranca / 2, disponivel: heranca / 2,
    honorarios, custas, custo, temConjuge, liquidezInsuficiente: custo > 0 && c.liquidez < custo,
    imoveisTitular: c.imoveis, participacoesTitular: c.particip, estruturas: c.estruturas,
  };
}

export interface Quinhao { quem: string; papel: string; meacao: number; heranca: number; fora: number }
export interface Concorrencia { colaterais: boolean; concorre: boolean; base: number; conjuge: number; porFilho: number; quinhoes: Quinhao[]; totais: { meacao: number; heranca: number; fora: number } }

/** Base on which the spouse competes with children (CC 1.829). */
export function baseConcorrencia(reg: string, d: Pick<Diagnostico, "partic" | "comum" | "dividas" | "heranca">): number {
  switch (reg) {
    case "parcial": {
      if (d.partic <= 0) return 0;
      const bruto = d.partic + d.comum / 2;
      return Math.max(0, d.partic - d.dividas * d.partic / bruto);
    }
    case "convencional": case "participacao": return d.heranca;
    default: return 0; // universal, obrigatoria (Súmula 377), solteiro
  }
}

/** Item 3 (CC 1.829 e 1.832). */
export function partilhar(e: EntradaFamilia, d: Diagnostico): Concorrencia {
  const reg = e.familia.titular_regime ?? "";
  const nome = (m: { nome: string | null }, padrao: string) => m.nome || padrao;
  const conj = e.membros.find((m) => CONJUGES.includes(m.parentesco));
  const filhos = e.membros.filter((m) => FILHOS.includes(m.parentesco));
  const pais = e.membros.filter((m) => m.parentesco === "pai" || m.parentesco === "mae");
  const irmaos = e.membros.filter((m) => m.parentesco === "irmao");
  const q: Quinhao[] = [];
  let base = 0, conjuge = 0, porFilho = 0, colaterais = false;
  if (filhos.length > 0) {
    if (conj) {
      base = baseConcorrencia(reg, d);
      conjuge = base / (filhos.length + 1);
      if (filhos.every((f) => f.parentesco === "filho") && filhos.length > 3) conjuge = Math.max(conjuge, base / 4);
    }
    porFilho = (d.heranca - conjuge) / filhos.length;
    if (conj) q.push({ quem: nome(conj, "Cônjuge"), papel: "Cônjuge/companheiro(a)", meacao: d.meacao, heranca: conjuge, fora: 0 });
    filhos.forEach((f, i) => q.push({ quem: nome(f, `Filho(a) ${i + 1}`), papel: f.parentesco === "filho_outra" ? "Filho(a) de outra união" : "Filho(a)", meacao: 0, heranca: porFilho, fora: 0 }));
  } else {
    // CC 1.836–1.839 (validar com a Marília): nearest degree excludes the remoter; parents before grandparents.
    const avos = e.membros.filter((m) => m.parentesco === "avo_paterno" || m.parentesco === "avo_materno");
    const asc = pais.length > 0 ? pais : avos;
    if (asc.length > 0) {
      if (conj) { conjuge = d.heranca * (pais.length >= 2 ? 1 / 3 : 1 / 2); base = d.heranca; }
      const resto = d.heranca - conjuge;
      if (conj) q.push({ quem: nome(conj, "Cônjuge"), papel: "Cônjuge/companheiro(a)", meacao: d.meacao, heranca: conjuge, fora: 0 });
      if (pais.length > 0) {
        pais.forEach((p) => q.push({ quem: nome(p, p.parentesco === "pai" ? "Pai" : "Mãe"), papel: "Ascendente", meacao: 0, heranca: resto / pais.length, fora: 0 }));
      } else {
        const pat = avos.filter((a) => a.parentesco === "avo_paterno"), mat = avos.filter((a) => a.parentesco === "avo_materno");
        const linhas = [pat, mat].filter((l) => l.length > 0);
        for (const l of linhas) l.forEach((a) => q.push({ quem: nome(a, a.parentesco === "avo_paterno" ? "Avô/avó paterno(a)" : "Avô/avó materno(a)"), papel: "Ascendente", meacao: 0, heranca: resto / linhas.length / l.length, fora: 0 }));
      }
    } else if (conj) {
      conjuge = d.heranca; base = d.heranca;
      q.push({ quem: nome(conj, "Cônjuge"), papel: "Cônjuge/companheiro(a)", meacao: d.meacao, heranca: conjuge, fora: 0 });
    } else if (irmaos.length > 0) {
      colaterais = true;
      irmaos.forEach((x, i) => q.push({ quem: nome(x, `Irmão(ã) ${i + 1}`), papel: "Irmão(ã)", meacao: 0, heranca: d.heranca / irmaos.length, fora: 0 }));
    }
  }
  for (const b of e.bens) {
    if (!PREVIDENCIA.includes(b.classe) || b.titularidade === "conjuge") continue;
    q.push({ quem: b.beneficiarios || "Beneficiário não indicado", papel: `Fora do inventário (${b.descricao || b.classe.toUpperCase()})`, meacao: 0, heranca: 0, fora: Number(b.valor ?? 0) });
  }
  const totais = q.reduce((t, x) => ({ meacao: t.meacao + x.meacao, heranca: t.heranca + x.heranca, fora: t.fora + x.fora }), { meacao: 0, heranca: 0, fora: 0 });
  return { colaterais, concorre: !!conj && filhos.length > 0 && base > 0, base, conjuge, porFilho, quinhoes: q, totais };
}

export type NivelAlerta = "critico" | "atencao" | "info";
export interface Alerta { chave: string; nivel: NivelAlerta; titulo: string; texto: string; /** count for the {n} marker */ n?: number }
export const AVISO_ESTRUTURAS = "Cadastre a participação do titular na estrutura como bem de classe 'participação'.";

/** Item 4. */
export function alertas(e: EntradaFamilia, d: Diagnostico, p: Concorrencia, hoje: string = hojeSP()): Alerta[] {
  const a: Alerta[] = [];
  const reg = e.familia.titular_regime ?? "";
  const filhos = e.membros.filter((m) => FILHOS.includes(m.parentesco));
  const menores = filhos.filter((m) => { const i = idade(m.nascimento, hoje); return i !== null && i < 18; }).length;
  if (menores > 0)
    a.push({ chave: "menor", nivel: "atencao", titulo: "Herdeiro menor", texto: "Há filho com menos de 18 anos.", n: menores });
  if (p.concorre && filhos.some((m) => m.parentesco === "filho_outra"))
    a.push({ chave: "conflito", nivel: "critico", titulo: "Conflito potencial", texto: "Filho de outra união concorre com o cônjuge." });
  const conta = (f: (b: EntradaFamilia["bens"][number]) => boolean) => e.bens.filter(f).length;
  const semBenef = conta((b) => PREVIDENCIA.includes(b.classe) && !b.beneficiarios?.trim());
  if (semBenef > 0)
    a.push({ chave: "beneficiario", nivel: "atencao", titulo: "Beneficiário ausente", texto: "Previdência ou seguro sem beneficiários indicados.", n: semBenef });
  const semAcordo = conta((b) => b.classe === "participacao" && !b.acordo_socios);
  if (semAcordo > 0)
    a.push({ chave: "acordo", nivel: "atencao", titulo: "Sem acordo de sócios", texto: "Participação societária sem acordo de sócios.", n: semAcordo });
  const pend = conta((b) => b.classe === "imovel" && !!b.pendencia?.trim());
  if (pend > 0)
    a.push({ chave: "pendencia", nivel: "atencao", titulo: "Pendência registral", texto: "Imóvel com pendência registral.", n: pend });
  if (e.bens.some((b) => b.classe === "fin_off" || b.titularidade === "offshore") || e.estruturas.some((s) => s.tipo === "offshore" || s.tipo === "trust"))
    a.push({ chave: "exterior", nivel: "info", titulo: "Bens no exterior", texto: "Há bens ou estruturas no exterior." });
  if (e.bens.some((b) => b.titularidade === "holding" || b.titularidade === "offshore") && !e.bens.some((b) => b.classe === "participacao" && b.titularidade === "titular"))
    a.push({ chave: "estrutura", nivel: "atencao", titulo: "Estrutura sem participação registrada", texto: "Há bem em holding ou offshore e nenhuma participação do titular cadastrada." });
  if (d.liquidezInsuficiente)
    a.push({ chave: "liquidez", nivel: "critico", titulo: "Liquidez insuficiente", texto: "A liquidez não cobre o custo estimado do inventário." });
  const it = idade(e.familia.titular_nascimento, hoje);
  if (reg === "obrigatoria" && it !== null && it >= 70)
    a.push({ chave: "obrigatoria", nivel: "info", titulo: "Separação obrigatória", texto: "Titular com 70 anos ou mais (Tema 1.236 do STF)." });
  if (reg === "obrigatoria" && p.base === 0 && filhos.length > 0 && d.temConjuge)
    a.push({ chave: "sumula377", nivel: "info", titulo: "Súmula 377", texto: "Na separação obrigatória o cônjuge não concorre, mas pode haver comunicação dos aquestos (Súmula 377 do STF)." });
  if (!e.familia.testamento && d.disponivel > 0)
    a.push({ chave: "testamento", nivel: "info", titulo: "Sem testamento", texto: "A parte disponível não tem destinação em testamento." });
  if (d.ufsSemAliquota.length > 0)
    a.push({ chave: "aliquota", nivel: "atencao", titulo: "Alíquota faltando", texto: `Sem alíquota de ITCMD para: ${d.ufsSemAliquota.join(", ")}.`, n: d.ufsSemAliquota.length });
  a.push({ chave: "lc227", nivel: "info", titulo: "Transição do ITCMD (LC 227/2026)", texto: "Acompanhar a transição das regras do ITCMD." });
  return a;
}
export const contarAlertas = (a: Alerta[]) => ({ critico: a.filter((x) => x.nivel === "critico").length, atencao: a.filter((x) => x.nivel === "atencao").length });

export interface SugestaoEtapa { etapa: string; juridico: boolean; complexo: boolean; origem: string }
/** Item 5: steps suggested from alerts, skipping titles already in the plan. */
export function sugerirPlano(e: EntradaFamilia, d: Diagnostico, existentes: Pick<Etapa, "etapa">[]): SugestaoEtapa[] {
  const reg = e.familia.titular_regime ?? "";
  const s: SugestaoEtapa[] = [];
  const add = (etapa: string, origem: string, juridico = false, complexo = false) => s.push({ etapa, juridico, complexo, origem: `alerta:${origem}` });
  if (e.bens.some((b) => PREVIDENCIA.includes(b.classe))) add("Indicar beneficiários", "beneficiario");
  if (e.bens.some((b) => b.classe === "participacao" && !b.acordo_socios)) add("Acordo de sócios", "acordo", true, true);
  if (e.bens.some((b) => b.classe === "imovel" && b.pendencia?.trim())) add("Regularizar matrícula", "pendencia");
  if (d.liquidezInsuficiente) add("Reserva de liquidez", "liquidez");
  if (e.bens.some((b) => b.titularidade === "offshore") || e.estruturas.some((x) => x.tipo === "offshore" || x.tipo === "trust")) add("Revisar estrutura", "exterior", true, true);
  if (reg === "obrigatoria") add("Escritura para afastar a separação obrigatória", "obrigatoria");
  if (e.membros.some((m) => FILHOS.includes(m.parentesco) && (idade(m.nascimento) ?? 99) < 18)) add("Tutela dos menores", "menor");
  if (reg === "parcial" && d.temConjuge && !e.familia.pacto) add("Avaliar pacto", "pacto");
  const ja = new Set(existentes.map((x) => x.etapa.trim().toLowerCase()));
  return s.filter((x) => !ja.has(x.etapa.toLowerCase()));
}

export const PREMISSAS2_PADRAO = { aliqFutura: 8, honorPlan: 0, honorPlanPct: 1, cartorio: 1.5, manutHolding: 24000, previPct: 30, taxaPrevi: 1, testamentoCusto: 3000, horizonte: 15, itcmdNua: 100 };
export type Premissas2 = typeof PREMISSAS2_PADRAO;
export function premissas2De(j: unknown): Premissas2 {
  const p = { ...PREMISSAS2_PADRAO };
  for (const k of Object.keys(p) as (keyof Premissas2)[]) p[k] = numero(j, k, PREMISSAS2_PADRAO[k]);
  return p;
}

export interface Cenario { id: "nao_planejar" | "holding" | "previdencia" | "testamento"; nome: string; implantacao: number; recorrente: number; itcmdAgora: number; itcmdDepois: number; inventario: number; total: number; economia: number; maisLiquidez: string; protecao: string; nota: string; aporte?: number }

/** Item 6. */
export function cenarios(e: EntradaFamilia, d: Diagnostico): Cenario[] {
  const P = premissas2De(e.familia.premissas2);
  const hon = numero(e.familia.premissas, "honorarios", PREMISSAS_PADRAO.honorarios);
  const cus = numero(e.familia.premissas, "custas", PREMISSAS_PADRAO.custas);
  const inventario = (base: number, aliq: number) => base * aliq / 100 + base * hon / 100 + base * cus / 100;
  const aliqHoje = d.heranca > 0 ? d.itcmd / d.heranca * 100 : 0;
  const honorPlan = P.honorPlan + d.heranca * P.honorPlanPct / 100;
  const total = (c: Omit<Cenario, "total" | "economia">) => c.implantacao + c.recorrente * P.horizonte + c.itcmdAgora + c.itcmdDepois + c.inventario;
  const base: Omit<Cenario, "total" | "economia">[] = [];
  base.push({ id: "nao_planejar", nome: "Não planejar", implantacao: 0, recorrente: 0, itcmdAgora: 0, itcmdDepois: 0, inventario: inventario(d.heranca, P.aliqFutura),
    maisLiquidez: "Não", protecao: "Baixa", nota: "Inventário com a alíquota futura; ITCMD incluído no inventário." });
  const baseDoa = d.imoveisTitular + d.participacoesTitular;
  // validar (Marília): notary base = only the titular's real estate, ×0,5 for common assets (or universal regime).
  base.push({ id: "holding", nome: "Holding", implantacao: honorPlan + d.imoveisTitular * P.cartorio / 100, recorrente: P.manutHolding,
    itcmdAgora: baseDoa * aliqHoje / 100 * P.itcmdNua / 100,
    itcmdDepois: inventario(Math.max(0, d.heranca - baseDoa), P.aliqFutura) + baseDoa * aliqHoje / 100 * (100 - P.itcmdNua) / 100,
    inventario: 0, maisLiquidez: "Não", protecao: "Alta", nota: "Doação de quotas dos imóveis e participações; inventário do restante incluído em ITCMD depois." });
  const aporte = d.liquidez * P.previPct / 100;
  base.push({ id: "previdencia", nome: "Previdência", implantacao: 0, recorrente: aporte * P.taxaPrevi / 100, itcmdAgora: 0, itcmdDepois: 0,
    inventario: inventario(Math.max(0, d.heranca - aporte), P.aliqFutura), aporte, maisLiquidez: "Sim", protecao: "Média", nota: `Aporte de ${P.previPct}% da liquidez fora do inventário.` });
  base.push({ id: "testamento", nome: "Testamento", implantacao: P.testamentoCusto + P.honorPlan, recorrente: 0, itcmdAgora: 0, itcmdDepois: 0,
    inventario: inventario(d.heranca, P.aliqFutura), maisLiquidez: "Não", protecao: "Média", nota: "Organiza a parte disponível; não reduz o inventário." });
  const comTotal = base.map((c) => ({ ...c, total: total(c), economia: 0 }));
  const ref = comTotal[0]!.total;
  return comTotal.map((c) => ({ ...c, economia: ref - c.total }));
}

export interface Analise { diagnostico: Diagnostico; partilha: Concorrencia; alertas: Alerta[]; cenarios: Cenario[]; patrimonio: number }
export function analisar(e: EntradaFamilia, hoje?: string): Analise {
  const d = diagnosticar(e);
  const p = partilhar(e, d);
  return { diagnostico: d, partilha: p, alertas: alertas(e, d, p, hoje), cenarios: cenarios(e, d), patrimonio: d.heranca + d.meacao + d.fora };
}

export function entradaDe(d: import("./wealth").DadosWealth, f: Familia): EntradaFamilia {
  return { familia: f, membros: d.membros.filter((m) => m.familia_id === f.id), bens: d.bens.filter((b) => b.familia_id === f.id), dividas: d.dividas.filter((x) => x.familia_id === f.id), estruturas: d.estruturas.filter((x) => x.familia_id === f.id) };
}
