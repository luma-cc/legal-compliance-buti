import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { diasEntre } from "@/lib/societario/datas-sp";

export type Obrigacao = Tables<"compliance_obrigacoes">;
export type Ocorrencia = Tables<"compliance_ocorrencias">;
export type Politica = Tables<"compliance_politicas">;
export type VersaoPolitica = Tables<"compliance_politicas_versoes">;
export interface SociedadeMin { id: string; sigla: string; nome: string }
export interface Vinculo { pai: string; sociedade_id: string }
export interface DadosCompliance {
  obrigacoes: Obrigacao[]; ocorrencias: Ocorrencia[]; politicas: Politica[]; versoes: VersaoPolitica[];
  sociedades: SociedadeMin[]; empObrig: Vinculo[]; empOcorr: Vinculo[]; empPol: Vinculo[];
}

export const CHAVE_COMPLIANCE = ["compliance"] as const;
async function carregar(): Promise<DadosCompliance> {
  const [ob, oc, po, ve, so, eo, ec, ep] = await Promise.all([
    supabase.from("compliance_obrigacoes").select("*").order("ordem").order("titulo").range(0, 4999),
    supabase.from("compliance_ocorrencias").select("*").order("prazo", { ascending: true, nullsFirst: false }).range(0, 9999),
    supabase.from("compliance_politicas").select("*").order("titulo").range(0, 4999),
    supabase.from("compliance_politicas_versoes").select("*").order("data", { ascending: false }).range(0, 9999),
    supabase.from("sociedades").select("id,sigla,nome").eq("externa", false).order("ordem"),
    supabase.from("compliance_obrigacoes_empresas").select("obrigacao_id,sociedade_id").range(0, 9999),
    supabase.from("compliance_ocorrencias_empresas").select("ocorrencia_id,sociedade_id").range(0, 19999),
    supabase.from("compliance_politicas_empresas").select("politica_id,sociedade_id").range(0, 9999),
  ]);
  if ([ob, oc, po, ve, so, eo, ec, ep].some((r) => r.error)) throw new Error("Não foi possível carregar o Compliance.");
  return {
    obrigacoes: ob.data!, ocorrencias: oc.data!, politicas: po.data!, versoes: ve.data!, sociedades: so.data!,
    empObrig: eo.data!.map((x) => ({ pai: x.obrigacao_id, sociedade_id: x.sociedade_id })),
    empOcorr: ec.data!.map((x) => ({ pai: x.ocorrencia_id, sociedade_id: x.sociedade_id })),
    empPol: ep.data!.map((x) => ({ pai: x.politica_id, sociedade_id: x.sociedade_id })),
  };
}
export const complianceQuery = queryOptions({ queryKey: CHAVE_COMPLIANCE, queryFn: carregar });

// Allowed values (mirror DB CHECK constraints).
export const ORGAOS = ["CVM", "CMN/BCB", "ANBIMA", "Lei federal", "Norma interna"] as const;
export const NATUREZAS = { regulatoria: "Regulatória", controle_interno: "Controle interno" } as const;
export const TIPOS = { periodica: "Periódica", estrutural: "Estrutural" } as const;
export const PERIODICIDADES = { mensal: "Mensal", trimestral: "Trimestral", semestral: "Semestral", anual: "Anual", bienal: "Bienal", eventual: "Eventual", a_definir: "A definir" } as const;
export const ORIGENS_OCORRENCIA = { manual: "Manual", gerada: "Gerada", importacao: "Importação" } as const;
export const CATEGORIAS = ["Compliance", "PLD/FT", "Comercial", "Pessoas", "Gestão de risco", "Investimentos", "Segurança da informação", "Operacional", "Governança"] as const;

/** Business lines (column `frente`): Asset and MFO are both lines of BGI. `sigla` suggests the company. */
export const FRENTES = [
  { id: "gestora", rotulo: "Asset", sigla: "BGI" },
  { id: "mfo", rotulo: "MFO", sigla: "BGI" },
  { id: "assessoria", rotulo: "BTAI", sigla: "BTAI" },
  { id: "correspondente", rotulo: "BTA", sigla: "BTA" },
] as const;
export type Frente = (typeof FRENTES)[number]["id"];
export const rotuloFrente = (f: string | null | undefined) => FRENTES.find((x) => x.id === f)?.rotulo ?? "—";
/** Society id suggested for a frente (null when its sigla is not registered). */
export function sociedadeSugerida(frente: string | null | undefined, sociedades: SociedadeMin[]): string | null {
  const f = FRENTES.find((x) => x.id === frente);
  return sociedades.find((s) => s.sigla === f?.sigla)?.id ?? null;
}
export const AVISO_SEM_PERIODICIDADE = "Defina a periodicidade desta obrigação para gerar a próxima ocorrência";
export const semPeriodicidade = (o: Pick<Obrigacao, "ativa" | "periodicidade">) => o.ativa && o.periodicidade === "a_definir";

/** dias(d) = round((d 12:00 − hoje 12:00) / 86.400.000). */
export const dias = (hoje: string, d: string) => diasEntre(hoje, d);

export type StatusOcorrencia = { rotulo: string; grupo: "nao_cumprida" | "cumprida" | "a_finalizar" | "atrasada" | "vence" | "no_prazo" | "sem_prazo" };
export function statusOcorrencia(o: Pick<Ocorrencia, "finalizada" | "cumprido" | "prazo">, hoje: string): StatusOcorrencia {
  if (o.finalizada && o.cumprido === false) return { rotulo: "Não cumprida", grupo: "nao_cumprida" };
  if (o.finalizada) return { rotulo: "Cumprida", grupo: "cumprida" };
  if (o.cumprido === true) return { rotulo: "Cumprida, a finalizar", grupo: "a_finalizar" };
  if (o.cumprido === false) return { rotulo: "Não cumprida, a finalizar", grupo: "a_finalizar" };
  if (!o.prazo) return { rotulo: "Sem prazo", grupo: "sem_prazo" };
  const n = dias(hoje, o.prazo);
  if (n < 0) return { rotulo: `Atrasada ${-n}d`, grupo: "atrasada" };
  if (n <= 7) return { rotulo: `Vence em ${n}d`, grupo: "vence" };
  return { rotulo: "No prazo", grupo: "no_prazo" };
}

/** null = can finalize; otherwise the reason it cannot. */
export function impedimentoFinalizar(o: Pick<Ocorrencia, "cumprido" | "motivo_evidencia">): string | null {
  if (o.cumprido == null) return "Informe se a obrigação foi cumprida antes de finalizar.";
  if (o.cumprido === false && !o.motivo_evidencia?.trim()) return "Informe o motivo para finalizar como não cumprida.";
  return null;
}

export type StatusPolitica = "sugerida" | "vencida" | "revisao90" | "vigente";
export const ROTULO_POLITICA: Record<StatusPolitica, string> = { sugerida: "Sugerida", vencida: "Revisão vencida", revisao90: "Revisão em 90 dias", vigente: "Vigente" };
/** vigente includes revisao90 (both "não vencida"); this returns the most specific one. */
export function statusPolitica(p: Pick<Politica, "sugestao" | "proxima_revisao">, hoje: string): StatusPolitica {
  if (p.sugestao) return "sugerida";
  if (p.proxima_revisao && p.proxima_revisao < hoje) return "vencida";
  if (p.proxima_revisao) { const n = dias(hoje, p.proxima_revisao); if (n >= 0 && n <= 90) return "revisao90"; }
  return "vigente";
}
export function contadoresPoliticas(ps: Politica[], hoje: string) {
  const s = ps.map((p) => statusPolitica(p, hoje));
  return {
    todas: ps.length, sugeridas: s.filter((x) => x === "sugerida").length, vencidas: s.filter((x) => x === "vencida").length,
    revisao90: s.filter((x) => x === "revisao90").length, vigentes: s.filter((x) => x === "vigente" || x === "revisao90").length,
  };
}
export type FiltroPolitica = "todas" | "vigentes" | "vencidas" | "revisao90" | "sugeridas";
export function filtrarPoliticas(ps: Politica[], f: FiltroPolitica, hoje: string) {
  return ps.filter((p) => {
    const s = statusPolitica(p, hoje);
    if (f === "vigentes") return s === "vigente" || s === "revisao90";
    if (f === "vencidas") return s === "vencida";
    if (f === "revisao90") return s === "revisao90";
    if (f === "sugeridas") return s === "sugerida";
    return true;
  });
}

export function somarDias(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
}
/** Adds months; day clamps to the month's last day (31/01 + 1 → 28 or 29/02). */
export function somarMeses(iso: string, meses: number): string {
  const [a, m, d] = iso.split("-").map(Number) as [number, number, number];
  const t = a * 12 + (m - 1) + meses;
  const ano = Math.floor(t / 12), mes = (t % 12) + 1;
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  return `${ano}-${String(mes).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
}
export const MESES_PERIODO: Record<string, number> = { mensal: 1, trimestral: 3, semestral: 6, anual: 12, bienal: 24 };
/** Suggested deadline of the next occurrence; null when the obligation is not periodic. */
export function sugerirProximoPrazo(prazoAnterior: string | null, periodicidade: string | null, hoje: string): string | null {
  const m = periodicidade ? MESES_PERIODO[periodicidade] : undefined;
  if (!m) return null;
  return somarMeses(prazoAnterior ?? hoje, m);
}
/** Default deadline when generating from an obligation. */
export const prazoPadraoGeracao = (ob: Pick<Obrigacao, "proximo_prazo">, hoje: string) => ob.proximo_prazo ?? somarDias(hoje, 15);

export const normalizar = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** Obligations ranked by title similarity (Dice on words, ignoring case and accents). */
export function sugerirObrigacoes(titulo: string, obrigacoes: Obrigacao[], limite = 5): { obrigacao: Obrigacao; nota: number }[] {
  const a = new Set(normalizar(titulo).split(" ").filter((w) => w.length > 2));
  return obrigacoes.map((ob) => {
    const b = new Set(normalizar(ob.titulo).split(" ").filter((w) => w.length > 2));
    const comum = [...a].filter((w) => b.has(w)).length;
    return { obrigacao: ob, nota: a.size + b.size ? (2 * comum) / (a.size + b.size) : 0 };
  }).filter((x) => x.nota > 0).sort((x, y) => y.nota - x.nota).slice(0, limite);
}

export interface FiltrosOcorrencias { de?: string | undefined; ate?: string | undefined; tipo?: string | undefined; status?: string | undefined }
export const GRUPOS_STATUS: { id: StatusOcorrencia["grupo"]; rotulo: string }[] = [
  { id: "atrasada", rotulo: "Atrasadas" }, { id: "vence", rotulo: "Vencem em 7 dias" }, { id: "no_prazo", rotulo: "No prazo" },
  { id: "a_finalizar", rotulo: "A finalizar" }, { id: "cumprida", rotulo: "Cumpridas" }, { id: "nao_cumprida", rotulo: "Não cumpridas" }, { id: "sem_prazo", rotulo: "Sem prazo" },
];

export function indexar(d: DadosCompliance) {
  const mapa = (vs: Vinculo[]) => { const m = new Map<string, string[]>(); for (const v of vs) m.set(v.pai, [...(m.get(v.pai) ?? []), v.sociedade_id]); return m; };
  return {
    obrigPor: new Map(d.obrigacoes.map((o) => [o.id, o])), sigla: new Map(d.sociedades.map((s) => [s.id, s.sigla])),
    empObrig: mapa(d.empObrig), empOcorr: mapa(d.empOcorr), empPol: mapa(d.empPol),
  };
}
export const periodicaSemPrazo = (o: Obrigacao) => o.ativa && o.tipo === "periodica" && o.periodicidade !== "eventual" && o.periodicidade !== "a_definir" && !o.proximo_prazo;

export function indicadoresCompliance(d: DadosCompliance, hoje: string) {
  const abertas = d.ocorrencias.filter((o) => !o.finalizada);
  const g = abertas.map((o) => statusOcorrencia(o, hoje).grupo);
  const cp = contadoresPoliticas(d.politicas, hoje);
  return {
    atrasadas: g.filter((x) => x === "atrasada").length, vence7: g.filter((x) => x === "vence").length,
    semPrazo: d.obrigacoes.filter(periodicaSemPrazo).length, politicasVencidas: cp.vencidas, revisao90: cp.revisao90,
    semVinculo: d.ocorrencias.filter((o) => !o.obrigacao_id && !o.finalizada).length,
  };
}

/** Automatic pendências (Visão geral, Tarefas, Compliance overview). Keys are stable per record. */
export interface PendenciaCompliance {
  chave: string; tipo: "obrigacao" | "politica"; alvo: "ocorrencia" | "obrigacao" | "politica";
  origemId: string; descricao: string; empresas: string[]; data: string;
  /** 1 atrasada · 2 vence ≤7d · 3 revisão vencida · 4 sem periodicidade/sem próximo prazo · 5 revisão em 90d · 6 sem vínculo */
  gravidade: number; rotulo: string;
}
/** No owner per item: attention lists sort by severity, then oldest date first. */
export const ordenarPorGravidade = <T extends { gravidade: number; data: string }>(xs: T[]) =>
  [...xs].sort((a, b) => a.gravidade - b.gravidade || a.data.localeCompare(b.data));
const rotuloDias = (hoje: string, d: string, venc: string) => { const n = dias(hoje, d); return n < 0 ? `${venc} ${-n}d` : n === 0 ? "Vence hoje" : `Vence em ${n}d`; }
export function pendenciasCompliance(d: DadosCompliance, hoje: string): PendenciaCompliance[] {
  const ix = indexar(d);
  const sig = (ids: string[] | undefined) => (ids ?? []).map((i) => ix.sigla.get(i) ?? "").filter(Boolean);
  const r: PendenciaCompliance[] = [];
  for (const o of d.ocorrencias) {
    if (o.finalizada || !o.prazo) continue;
    const g = statusOcorrencia(o, hoje).grupo;
    if (g === "atrasada") r.push({ chave: `ocorrencia:${o.id}:atrasada`, tipo: "obrigacao", alvo: "ocorrencia", origemId: o.id, descricao: `${o.titulo} — atrasada`, empresas: sig(ix.empOcorr.get(o.id)), data: o.prazo, gravidade: 1, rotulo: rotuloDias(hoje, o.prazo, "Atrasada") });
    else if (g === "vence") r.push({ chave: `ocorrencia:${o.id}:prazo`, tipo: "obrigacao", alvo: "ocorrencia", origemId: o.id, descricao: `${o.titulo} — vence em breve`, empresas: sig(ix.empOcorr.get(o.id)), data: o.prazo, gravidade: 2, rotulo: rotuloDias(hoje, o.prazo, "Atrasada") });
  }
  for (const p of d.politicas) {
    if (statusPolitica(p, hoje) === "vencida" && p.proxima_revisao) r.push({ chave: `politica:${p.id}:revisao`, tipo: "politica", alvo: "politica", origemId: p.id, descricao: `${p.titulo} — revisão vencida`, empresas: sig(ix.empPol.get(p.id)), data: p.proxima_revisao, gravidade: 3, rotulo: rotuloDias(hoje, p.proxima_revisao, "Revisão vencida há") });
  }
  for (const o of d.obrigacoes.filter(semPeriodicidade)) {
    r.push({ chave: `obrigacao:${o.id}:sem-periodicidade`, tipo: "obrigacao", alvo: "obrigacao", origemId: o.id, descricao: `Obrigação sem periodicidade definida — ${o.titulo}`, empresas: sig(ix.empObrig.get(o.id)), data: hoje, gravidade: 4, rotulo: "Sem periodicidade" });
  }
  for (const o of d.obrigacoes.filter(periodicaSemPrazo)) {
    r.push({ chave: `obrigacao:${o.id}:sem-prazo`, tipo: "obrigacao", alvo: "obrigacao", origemId: o.id, descricao: `${o.titulo} — sem próximo prazo`, empresas: sig(ix.empObrig.get(o.id)), data: hoje, gravidade: 4, rotulo: "Sem próximo prazo" });
  }
  return ordenarPorGravidade(r);
}
/** Compliance overview list: pendências + revisão em 90 dias + ocorrências sem vínculo, by severity. */
export function atencaoCompliance(d: DadosCompliance, hoje: string): PendenciaCompliance[] {
  const ix = indexar(d);
  const sig = (ids: string[] | undefined) => (ids ?? []).map((i) => ix.sigla.get(i) ?? "").filter(Boolean);
  const r = pendenciasCompliance(d, hoje);
  for (const p of d.politicas) if (statusPolitica(p, hoje) === "revisao90" && p.proxima_revisao)
    r.push({ chave: `politica:${p.id}:90`, tipo: "politica", alvo: "politica", origemId: p.id, descricao: `${p.titulo} — revisão em breve`, empresas: sig(ix.empPol.get(p.id)), data: p.proxima_revisao, gravidade: 5, rotulo: `Revisão em ${dias(hoje, p.proxima_revisao)}d` });
  for (const o of d.ocorrencias) if (!o.obrigacao_id && !o.finalizada)
    r.push({ chave: `ocorrencia:${o.id}:sem-vinculo`, tipo: "obrigacao", alvo: "ocorrencia", origemId: o.id, descricao: `${o.titulo} — sem vínculo com obrigação`, empresas: sig(ix.empOcorr.get(o.id)), data: o.prazo ?? hoje, gravidade: 6, rotulo: "Sem vínculo" });
  return ordenarPorGravidade(r);
}

const icsData = (iso: string) => iso.replaceAll("-", "");
const icsTexto = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/[,;]/g, (c) => `\\${c}`);
/** All-day .ics invite with a reminder 1 day before. */
export function gerarIcs(o: Pick<Ocorrencia, "id" | "titulo" | "norma" | "prazo">, agora: Date = new Date()): string | null {
  if (!o.prazo) return null;
  const stamp = agora.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Butia//Legal Compliance//PT", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT", `UID:${o.id}@butia-compliance`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${icsData(o.prazo)}`, `DTEND;VALUE=DATE:${icsData(somarDias(o.prazo, 1))}`,
    `SUMMARY:${icsTexto(`Compliance: ${o.titulo}`)}`, ...(o.norma ? [`DESCRIPTION:${icsTexto(o.norma)}`] : []),
    "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", `DESCRIPTION:${icsTexto(o.titulo)}`, "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
}

