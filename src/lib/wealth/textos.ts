/**
 * Didactic texts and study guide of Wealth planning. Texts come from wealth_textos with the
 * current in-code text as fallback; nothing here is ever logged. Pure helpers + queries. No AI.
 */
import { queryOptions } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { hojeSP } from "@/lib/societario/datas-sp";
import type { Alerta, Analise, Cenario, EntradaFamilia, NivelAlerta } from "./calculos";
import { premissas2De } from "./calculos";
import { PREMISSAS_PADRAO, formatarReais, numero } from "./wealth";

export type TextoWealth = Tables<"wealth_textos">;
export type TemaGuia = Tables<"wealth_guia_temas">;
export type MapaTextos = ReadonlyMap<string, Pick<TextoWealth, "texto" | "nivel" | "tema_codigo">>;
export const SEM_TEXTOS: MapaTextos = new Map();

export const CHAVE_TEXTOS = ["wealth-textos"] as const;
export const CHAVE_GUIA = ["wealth-guia"] as const;
export const textosQuery = queryOptions({
  queryKey: CHAVE_TEXTOS,
  queryFn: async (): Promise<MapaTextos> => {
    const r = await supabase.from("wealth_textos").select("chave, texto, nivel, tema_codigo").range(0, 4999);
    if (r.error) throw new Error("Não foi possível carregar os textos.");
    return new Map((r.data ?? []).map((x) => [x.chave, x]));
  },
});
export const guiaQuery = queryOptions({
  queryKey: CHAVE_GUIA,
  queryFn: async (): Promise<TemaGuia[]> => {
    const r = await supabase.from("wealth_guia_temas").select("*").order("ordem").order("codigo").range(0, 999);
    if (r.error) throw new Error("Não foi possível carregar o guia.");
    return r.data ?? [];
  },
});

export type Vars = Record<string, string | number>;
/** Replaces {name} markers; unknown markers stay visible so a typo is noticed. */
export function preencher(texto: string, vars: Vars = {}): string {
  return texto.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
export interface Resolvido { texto: string; padrao: boolean; tema: string | null }
export function resolver(mapa: MapaTextos, chave: string, reserva: string, vars?: Vars): Resolvido {
  const x = mapa.get(chave);
  return x ? { texto: preencher(x.texto, vars), padrao: false, tema: x.tema_codigo } : { texto: preencher(reserva, vars), padrao: true, tema: null };
}

// ---- Alerts -------------------------------------------------------------
export const SLUG_ALERTA: Record<string, string> = {
  menor: "herdeiro_menor", conflito: "conflito_potencial", beneficiario: "beneficiario_ausente", acordo: "sem_acordo_socios",
  pendencia: "pendencia_registral", exterior: "bens_exterior", liquidez: "liquidez_insuficiente", obrigatoria: "separacao_obrigatoria",
  testamento: "sem_testamento", aliquota: "aliquota_faltando", lc227: "transicao_itcmd", estrutura: "estrutura_sem_participacao",
};
const NIVEL_DB: Record<string, NivelAlerta> = { critico: "critico", atencao: "atencao", informacao: "info" };
export interface AlertaTexto extends Alerta { padrao: boolean; tema: string | null }
const R = (v: number) => formatarReais(Math.round(v * 100) / 100);
export function aplicarTextosAlertas(alertas: Alerta[], a: Pick<Analise, "diagnostico">, mapa: MapaTextos): AlertaTexto[] {
  const d = a.diagnostico;
  return alertas.map((x) => {
    const slug = SLUG_ALERTA[x.chave];
    if (!slug) return { ...x, padrao: false, tema: null };
    const vars: Vars = { n: x.n ?? 0, custo: R(d.custo), liquidez: R(d.liquidez), disponivel: R(d.disponivel), ufs: d.ufsSemAliquota.join(", ") };
    const chave = `alerta.${slug}`;
    const r = resolver(mapa, chave, x.texto, vars);
    const nivel = NIVEL_DB[mapa.get(chave)?.nivel ?? ""] ?? x.nivel;
    return { ...x, texto: r.texto, nivel, padrao: r.padrao, tema: r.tema };
  });
}

// ---- Succession phrases -------------------------------------------------
export const SUCESSAO_PADRAO: Record<string, string> = {
  universal: "Comunhão universal: o cônjuge tem meação de todo o patrimônio comum e não concorre com os filhos na herança.",
  obrigatoria: "Separação obrigatória: o cônjuge não concorre com os filhos na herança.",
  parcial: "Comunhão parcial: o cônjuge tem meação dos bens comuns e concorre com os filhos apenas nos bens particulares.",
  parcial_sem_particulares: "Comunhão parcial sem bens particulares: o cônjuge fica com a meação e não concorre com os filhos.",
  convencional: "Separação convencional: não há meação, e o cônjuge concorre com os filhos em toda a herança.",
  aquestos: "Na separação obrigatória pode haver comunicação dos bens adquiridos durante a união (Súmula 377 do STF).",
  conjuge_ascendentes: "Sem filhos: o cônjuge concorre com os ascendentes (1/3 com pai e mãe; 1/2 nos demais casos).",
  ascendentes_sem_conjuge: "Sem filhos e sem cônjuge: a herança vai aos ascendentes do grau mais próximo.",
  conjuge_sozinho: "Sem filhos nem ascendentes: o cônjuge recebe toda a herança.",
  colaterais: "Não considera irmãos unilaterais, sobrinhos nem tios: conferir",
};
/** Keys of the succession phrases that apply, following the rules in calculos.partilhar. */
export function chavesSucessao(e: EntradaFamilia): string[] {
  const reg = e.familia.titular_regime ?? "";
  const tem = (ps: string[]) => e.membros.some((m) => ps.includes(m.parentesco));
  const conj = tem(["conjuge", "companheiro"]), filhos = tem(["filho", "filho_outra"]);
  const asc = tem(["pai", "mae", "avo_paterno", "avo_materno"]), irmaos = tem(["irmao"]);
  const k: string[] = [];
  if (conj) {
    if (reg === "universal") k.push("universal");
    else if (reg === "obrigatoria") k.push("obrigatoria");
    else if (reg === "parcial") {
      const partic = e.bens.some((b) => b.comunicacao === "particular" && b.titularidade === "titular" && !["vgbl", "pgbl", "seguro"].includes(b.classe));
      k.push(partic ? "parcial" : "parcial_sem_particulares");
    } else if (reg === "convencional") k.push("convencional");
    if (reg === "obrigatoria" && filhos) k.push("aquestos");
  }
  if (!filhos) {
    if (asc) k.push(conj ? "conjuge_ascendentes" : "ascendentes_sem_conjuge");
    else if (conj) k.push("conjuge_sozinho");
    else if (irmaos) k.push("colaterais");
  }
  return k;
}

// ---- Notices and tips ---------------------------------------------------
export const AVISOS_PADRAO: Record<string, string> = {
  "aviso.lista_cabecalho": "Planejamento patrimonial e sucessório das famílias atendidas.",
  "aviso.lista_vazia": "Nenhuma família cadastrada ainda.",
  "aviso.premissas_calculo": "Honorários e custas incidem sobre a herança; a alíquota de ITCMD é a da UF de cada bem.",
  "aviso.indicadores": "Valores estimados, recalculados a cada abertura da ficha.",
  "aviso.legendas_diagnostico": "Cálculo simplificado: não considera netos por representação, renúncia, colação de doações, bens excluídos da comunhão nem a tributação da holding.",
  "aviso.quem_recebe": "Partilha legal estimada, sem testamento nem doações anteriores.",
  "aviso.prazo_inventario": "O inventário deve ser aberto em até 2 meses do falecimento; atrasos podem gerar multa de ITCMD.",
  "aviso.eventos_vida": "Registre fatos que podem mudar o plano: nascimentos, casamentos, mudanças de residência.",
  "aviso.premissas_comparacao": "Campo vazio usa o padrão. Valores nominais, sem correção. Alíquota efetiva hoje: {aliquota_hoje}; honorários do inventário: {honorarios}.",
  "dica.aliquota_obito": "Vale a alíquota de ITCMD vigente na data do falecimento.",
  "dica.manutencao_holding": "Inclua contabilidade, tributos e taxas anuais da holding.",
};
const pct = (v: number) => `${(Math.round(v * 100) / 100).toLocaleString("pt-BR")}%`;
export function varsComparacao(e: EntradaFamilia, a: Pick<Analise, "diagnostico">): Vars {
  const d = a.diagnostico;
  return { aliquota_hoje: pct(d.heranca > 0 ? d.itcmd / d.heranca * 100 : 0), honorarios: pct(numero(e.familia.premissas, "honorarios", PREMISSAS_PADRAO.honorarios)) };
}

// ---- Scenarios ----------------------------------------------------------
export interface TextosCenario { protecao: Resolvido; liquidez: Resolvido; nota: Resolvido }
export function textosCenario(c: Cenario, e: EntradaFamilia, a: Pick<Analise, "diagnostico">, mapa: MapaTextos): TextosCenario {
  const P = premissas2De(e.familia.premissas2), d = a.diagnostico;
  const vars: Vars = { aliq_futura: pct(P.aliqFutura), base_doa: R(d.imoveisTitular + d.participacoesTitular), pct_cartorio: pct(P.cartorio), pct_nua: pct(P.itcmdNua), aporte: R(c.aporte ?? 0) };
  const k = (campo: string) => `cenario.${c.id}.${campo}`;
  const protecao = resolver(mapa, k("protecao"), c.protecao, vars);
  const liquidez = c.id === "nao_planejar"
    ? resolver(mapa, k(d.liquidezInsuficiente ? "liquidez_venda" : "liquidez_ok"), c.maisLiquidez, vars)
    : resolver(mapa, k("liquidez"), c.maisLiquidez, vars);
  let nota = resolver(mapa, k("nota"), c.nota, vars);
  if (c.id === "holding") {
    const nua = resolver(mapa, k(P.itcmdNua < 100 ? "nota_nua_parcial" : "nota_nua_total"), "", vars);
    const fim = resolver(mapa, k("nota_final"), "", vars);
    nota = { texto: [nota.texto, nua.texto, fim.texto].filter(Boolean).join(" "), padrao: nota.padrao || nua.padrao || fim.padrao, tema: nota.tema };
  }
  return { protecao, liquidez, nota };
}

// ---- Study guide --------------------------------------------------------
export type Selo = { tipo: "ok" | "sem" | "antiga"; texto: string };
const fmt = (iso: string) => iso.split("-").reverse().join("/");
/** Older than 6 calendar months before today (São Paulo) is "Revisão antiga". */
export function seloRevisao(revisado: string | null, hoje: string = hojeSP()): Selo {
  if (!revisado) return { tipo: "sem", texto: "Sem data de revisão" };
  const [y, m, d] = hoje.split("-").map(Number) as [number, number, number];
  const lim = new Date(Date.UTC(y, m - 1 - 6, d)).toISOString().slice(0, 10);
  return revisado < lim ? { tipo: "antiga", texto: `Revisão antiga · ${fmt(revisado)}` } : { tipo: "ok", texto: `Revisado em ${fmt(revisado)}` };
}

// ---- Study mode (browser session only; never stored) --------------------
let modoEstudo = true;
const ouvintes = new Set<() => void>();
export function definirModoEstudo(v: boolean) { modoEstudo = v; ouvintes.forEach((f) => f()); }
export function useModoEstudo(): boolean {
  return useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => modoEstudo, () => true);
}
