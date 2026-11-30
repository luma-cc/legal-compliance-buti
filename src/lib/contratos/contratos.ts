import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { diasEntre } from "@/lib/societario/datas-sp";

export type Contrato = Tables<"contratos">;
export type Aditivo = Tables<"contratos_aditivos">;
export type ArquivoContrato = Tables<"contratos_arquivos">;
export interface EmpresaGrupo { id: string; sigla: string; nome: string; cnpj: string | null; externa: boolean }
export interface DadosContratos {
  contratos: Contrato[];
  empresas: { contrato_id: string; sociedade_id: string }[];
  aditivos: Aditivo[];
  arquivos: ArquivoContrato[];
  sociedades: EmpresaGrupo[];
}

export const CHAVE_CONTRATOS = ["contratos"] as const;

export const CATEGORIAS = [
  { id: "fornecedor", titulo: "Fornecedores" },
  { id: "parceria", titulo: "Parcerias" },
  { id: "mfo", titulo: "Gestão MFO" },
  { id: "distribuicao", titulo: "Asset" },
  { id: "gente", titulo: "Gente" },
] as const;
export type Categoria = (typeof CATEGORIAS)[number]["id"];
export const TIPOS = ["Cliente", "Parceiro", "Fornecedor", "Distribuidor", "Colaborador", "Outro"] as const;

// Erro genérico: nunca repassar texto do banco, que pode conter dados pessoais.
const ERRO_CARGA = "Não foi possível carregar os contratos.";
async function carregar(): Promise<DadosContratos> {
  const [c, e, a, f, s] = await Promise.all([
    supabase.from("contratos").select("*").order("contraparte").limit(5000),
    supabase.from("contratos_empresas").select("contrato_id, sociedade_id").limit(20000),
    supabase.from("contratos_aditivos").select("*").order("ordem", { nullsFirst: false }).limit(20000),
    supabase.from("contratos_arquivos").select("*").order("ordem", { nullsFirst: false }).limit(20000),
    supabase.from("sociedades").select("id, sigla, nome, cnpj, externa").order("ordem"),
  ]);
  if (c.error ?? e.error ?? a.error ?? f.error ?? s.error) throw new Error(ERRO_CARGA);
  return { contratos: c.data ?? [], empresas: e.data ?? [], aditivos: a.data ?? [], arquivos: f.data ?? [], sociedades: s.data ?? [] };
}
export const contratosQuery = queryOptions({ queryKey: CHAVE_CONTRATOS, queryFn: carregar });

// ---------- Status calculado (nunca gravado) ----------
export type StatusContrato = "Encerrado" | "Em negociação" | "Suspenso" | "Ativo" | "A confirmar" | "Renovado (automático)" | "Vencido" | "A vencer";
export const STATUS: StatusContrato[] = ["Ativo", "A vencer", "Vencido", "Renovado (automático)", "A confirmar", "Em negociação", "Suspenso", "Encerrado"];
export const DIAS_A_VENCER = 90;

/** Soma meses a uma data ISO, ajustando ao último dia do mês quando preciso. */
export function somarMeses(iso: string, meses: number): string {
  const [a, m, d] = iso.split("-").map(Number) as [number, number, number];
  const total = a * 12 + (m - 1) + meses;
  const ano = Math.floor(total / 12), mes = (total % 12) + 1;
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  return `${ano}-${String(mes).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
}

type CamposStatus = Pick<Contrato, "status_manual" | "vencimento_tipo" | "vencimento" | "renovacao" | "renovacao_meses" | "aviso_dias">;
export interface Situacao { status: StatusContrato; fimPeriodo: string | null; denunciarAte: string | null }

export function situacaoContrato(c: CamposStatus, hoje: string): Situacao {
  const manual: Record<string, StatusContrato> = { encerrado: "Encerrado", em_negociacao: "Em negociação", suspenso: "Suspenso" };
  const denunciar = (fim: string | null) => (fim && c.aviso_dias != null ? somarDias(fim, -c.aviso_dias) : null);
  const m = c.status_manual ? manual[c.status_manual] : undefined;
  if (m) return { status: m, fimPeriodo: c.vencimento, denunciarAte: null };
  if (c.vencimento_tipo === "indeterminado") return { status: "Ativo", fimPeriodo: null, denunciarAte: null };
  if (!c.vencimento) return { status: "A confirmar", fimPeriodo: null, denunciarAte: null };
  if (c.vencimento < hoje) {
    if (c.renovacao === "automatica") {
      const passo = c.renovacao_meses && c.renovacao_meses > 0 ? c.renovacao_meses : 12;
      let fim = c.vencimento, n = 1;
      while (fim <= hoje) { fim = somarMeses(c.vencimento, passo * n); n++; }
      return { status: "Renovado (automático)", fimPeriodo: fim, denunciarAte: denunciar(fim) };
    }
    return { status: "Vencido", fimPeriodo: c.vencimento, denunciarAte: null };
  }
  const st: StatusContrato = diasEntre(hoje, c.vencimento) <= DIAS_A_VENCER ? "A vencer" : "Ativo";
  return { status: st, fimPeriodo: c.vencimento, denunciarAte: denunciar(c.vencimento) };
}

export function somarDias(iso: string, dias: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);
}

// ---------- Auxiliares ----------
export const precisaCompliance = (c: Pick<Contrato, "categoria">) => ["fornecedor", "parceria", "distribuicao"].includes(c.categoria);
export const compliancePendente = (c: Pick<Contrato, "categoria" | "compliance_aprovado">) => precisaCompliance(c) && c.compliance_aprovado !== "sim";

export interface Indices { empresasPor: Map<string, string[]>; aditivosPor: Map<string, Aditivo[]>; arquivosPor: Map<string, ArquivoContrato[]>; sociedadePor: Map<string, EmpresaGrupo> }
export function indexar(d: DadosContratos): Indices {
  const agrupar = <T,>(xs: T[], k: (x: T) => string) => xs.reduce((m, x) => m.set(k(x), [...(m.get(k(x)) ?? []), x]), new Map<string, T[]>());
  return {
    empresasPor: new Map([...agrupar(d.empresas, (e) => e.contrato_id)].map(([k, v]) => [k, v.map((e) => e.sociedade_id)])),
    aditivosPor: agrupar(d.aditivos, (a) => a.contrato_id),
    arquivosPor: agrupar(d.arquivos, (a) => a.contrato_id),
    sociedadePor: new Map(d.sociedades.map((s) => [s.id, s])),
  };
}

// ---------- Filtros ----------
export interface FiltrosContratos {
  busca?: string | undefined; empresa?: string | undefined; status?: string | undefined; tipo?: string | undefined;
  compliance?: string | undefined; revisar?: boolean | undefined; semdoc?: boolean | undefined;
}

export function filtrarContratos(lista: Contrato[], f: FiltrosContratos, ix: Indices, hoje: string): Contrato[] {
  const t = f.busca?.trim().toLowerCase();
  return lista.filter((c) => {
    if (t && ![c.contraparte, c.objeto, c.resumo, c.subcategoria].some((v) => (v ?? "").toLowerCase().includes(t))) return false;
    if (f.empresa && !(ix.empresasPor.get(c.id) ?? []).includes(f.empresa)) return false;
    if (f.status && situacaoContrato(c, hoje).status !== f.status) return false;
    if (f.tipo && c.tipo !== f.tipo) return false;
    if (f.compliance) {
      if (f.compliance === "pendente_calc" ? !compliancePendente(c) : (c.compliance_aprovado ?? "") !== f.compliance) return false;
    }
    if (f.revisar && !c.revisar_motivo?.trim()) return false;
    if (f.semdoc && documentosContados(ix, c.id) > 0) return false;
    return true;
  });
}

// ---------- Painel e vencimentos ----------
export function indicadores(lista: Contrato[], ix: Indices, hoje: string) {
  const s = lista.map((c) => situacaoContrato(c, hoje).status);
  const n = (x: StatusContrato) => s.filter((y) => y === x).length;
  return {
    ativos: n("Ativo"), aVencer: n("A vencer"), vencidos: n("Vencido"), renovados: n("Renovado (automático)"), aConfirmar: n("A confirmar"),
    compliancePendente: lista.filter(compliancePendente).length,
    revisar: lista.filter((c) => !!c.revisar_motivo?.trim()).length,
    semDocumento: lista.filter((c) => documentosContados(ix, c.id) === 0).length,
  };
}

export function secoesVencimento(lista: Contrato[], hoje: string) {
  const comSit = lista.map((c) => ({ c, s: situacaoContrato(c, hoje) }));
  const porFim = (a: { s: Situacao }, b: { s: Situacao }) => (a.s.fimPeriodo ?? "").localeCompare(b.s.fimPeriodo ?? "");
  const de = (st: StatusContrato) => comSit.filter((x) => x.s.status === st).sort(porFim);
  return {
    vencidos: de("Vencido"), aVencer: de("A vencer"), renovados: de("Renovado (automático)"),
    proximos12: comSit.filter((x) => x.s.status === "Ativo" && x.s.fimPeriodo && diasEntre(hoje, x.s.fimPeriodo) <= 365).sort(porFim),
    aConfirmar: de("A confirmar"),
  };
}

// ---------- Linha do tempo ----------
export interface EventoLinha { chave: string; data: string | null; titulo: string; detalhe?: string | null; tipo: "contrato" | "aditivo" | "distrato" | "encerramento"; provisorio?: boolean }
export function linhaDoTempo(c: Contrato, aditivos: Aditivo[], arquivos: ArquivoContrato[]): EventoLinha[] {
  const meio: EventoLinha[] = [
    ...aditivos.map((a): EventoLinha => ({ chave: a.id, data: a.data_texto, titulo: a.quatro_palavras || "Aditivo", detalhe: a.titulo, tipo: "aditivo", provisorio: (a.fonte ?? "").trim().toLowerCase() === "nome do arquivo" })),
    ...arquivos.filter((f) => f.tipo === "distrato").map((f): EventoLinha => ({ chave: f.id, data: f.data_texto, titulo: "Distrato", detalhe: f.nome, tipo: "distrato" })),
  ].sort((a, b) => (a.data ?? "9999").localeCompare(b.data ?? "9999"));
  const fim: EventoLinha[] = c.status_manual === "encerrado" ? [{ chave: "fim", data: c.fim, titulo: "Encerramento", tipo: "encerramento" }] : [];
  return [{ chave: "inicio", data: c.inicio, titulo: "Contrato", detalhe: c.objeto, tipo: "contrato" }, ...meio, ...fim];
}

/** Formata AAAA, AAAA-MM ou AAAA-MM-DD em pt-BR. */
export function formatarDataTexto(v: string | null | undefined): string {
  if (!v) return "—";
  const [a, m, d] = v.split("-");
  if (d) return `${d.slice(0, 2)}/${m}/${a}`;
  if (m) return `${m}/${a}`;
  return a ?? v;
}

// ---------- CSV ----------
export const RESERVADO = "Cliente MFO (reservado)";
export function gerarCsv(lista: Contrato[], ix: Indices, hoje: string, incluirPessoais: boolean): string {
  const cab = ["codigo", "contraparte", "razao_social", "cnpj_contraparte", "categoria", "tipo", "objeto", "empresas", "vencimento", "renovacao", "status", "compliance", "aditivos"];
  const esc = (v: unknown) => { const s = v == null ? "" : String(v); return /[";\n,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const linhas = lista.map((c) => {
    const oculto = c.dado_pessoal && !incluirPessoais;
    const emp = (ix.empresasPor.get(c.id) ?? []).map((id) => ix.sociedadePor.get(id)?.sigla ?? "").join(" / ");
    return [c.codigo, oculto ? RESERVADO : c.contraparte, oculto ? "" : c.razao_social, oculto ? "" : c.cnpj_contraparte, c.categoria === "distribuicao" ? CATEGORIAS.find((cat) => cat.id === "distribuicao")?.titulo : c.categoria, c.tipo, c.objeto, emp,
      situacaoContrato(c, hoje).fimPeriodo ?? "", c.renovacao, situacaoContrato(c, hoje).status, c.compliance_aprovado, ix.aditivosPor.get(c.id)?.length ?? 0].map(esc).join(";");
  });
  return [cab.join(";"), ...linhas].join("\n");
}

/** Arquivos de tipo "outro" (cadastro, extratos etc.) não contam como documento do contrato. */
export function documentosContados(ix: Pick<Indices, "arquivosPor">, contratoId: string): number {
  return (ix.arquivosPor.get(contratoId) ?? []).filter((a) => a.tipo !== "outro").length;
}
