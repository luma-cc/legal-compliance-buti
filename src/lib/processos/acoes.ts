import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from "@/integrations/supabase/types";
import { vazioParaNull } from "@/lib/societario/contratos-sociais";
import { normalizarNumero } from "./processos";

const ERRO = "Não foi possível salvar. Confira os campos e tente novamente.";
const checar = (r: { error: unknown }) => { if (r.error) throw new Error(ERRO); };

export const CAMPOS_TEXTO = ["codigo_legado", "titulo", "tipo", "area", "numero", "tribunal", "orgao", "classe", "polo", "parte_processo", "contraria", "objeto",
  "valor_causa", "valor_risco", "risco", "status", "abertura", "escritorio", "responsavel", "pasta", "origem", "revisar_motivo"] as const;
export type CampoProcesso = (typeof CAMPOS_TEXTO)[number];
export type ValoresProcesso = Record<CampoProcesso, string>;

/** Aceita "1.234,56" ou "1234.56". */
export function lerValor(s: string): number | null {
  const t = s.trim().replace(/[R$\s]/g, "");
  if (!t) return null;
  const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
  if (!Number.isFinite(n)) throw new Error("Valor inválido: use números, como 1.234,56.");
  return n;
}

export function montarProcesso(v: ValoresProcesso): TablesInsert<"processos"> {
  if (!v.titulo.trim()) throw new Error("Informe o título do processo.");
  const n = (k: CampoProcesso) => vazioParaNull(v[k]);
  return {
    titulo: v.titulo.trim(), tipo: v.tipo || "judicial", status: v.status || "andamento",
    codigo_legado: n("codigo_legado"), area: n("area"), numero: normalizarNumero(v.numero), tribunal: n("tribunal"), orgao: n("orgao"), classe: n("classe"),
    polo: n("polo"), parte_processo: n("parte_processo"), contraria: n("contraria"), objeto: n("objeto"),
    valor_causa: lerValor(v.valor_causa), valor_risco: lerValor(v.valor_risco), risco: n("risco"), abertura: n("abertura"),
    escritorio: n("escritorio"), responsavel: n("responsavel"), pasta: n("pasta"), origem: n("origem"), revisar_motivo: n("revisar_motivo"),
  };
}

export async function salvarProcesso(id: string | null, reg: TablesInsert<"processos">, empresas: string[]): Promise<string> {
  let pid = id;
  if (pid) checar(await supabase.from("processos").update(reg).eq("id", pid));
  else { const r = await supabase.from("processos").insert(reg).select("id").single(); checar(r); pid = r.data!.id; }
  checar(await supabase.from("processos_empresas").delete().eq("processo_id", pid));
  if (empresas.length) checar(await supabase.from("processos_empresas").insert(empresas.map((s) => ({ processo_id: pid, sociedade_id: s }))));
  return pid;
}
/** Encerrar só muda o status; nada é apagado. */
export async function encerrarProcesso(id: string) { checar(await supabase.from("processos").update({ status: "encerrado" }).eq("id", id)); }
/** O banco apaga em cascata empresas, prazos, andamentos e comentários. */
export async function excluirProcesso(id: string) { checar(await supabase.from("processos").delete().eq("id", id)); }

export async function salvarPrazo(processoId: string, id: string | null, data: string, descricao: string) {
  if (!data) throw new Error("Informe a data do prazo.");
  const reg = { data, descricao: vazioParaNull(descricao) };
  checar(id ? await supabase.from("processos_prazos").update(reg).eq("id", id) : await supabase.from("processos_prazos").insert({ ...reg, processo_id: processoId }));
}
export async function cumprirPrazo(id: string, cumpridoEm: string | null) { checar(await supabase.from("processos_prazos").update({ cumprido_em: cumpridoEm }).eq("id", id)); }
export async function removerPrazo(id: string) { checar(await supabase.from("processos_prazos").delete().eq("id", id)); }

export async function registrarAndamento(processoId: string, data: string, tipo: string, texto: string) {
  if (!texto.trim()) throw new Error("Escreva o texto do andamento.");
  checar(await supabase.from("processos_andamentos").insert({ processo_id: processoId, data: vazioParaNull(data), tipo: vazioParaNull(tipo), texto: texto.trim(), fonte: "manual", novo: false }));
}
export async function marcarLido(id: string) { checar(await supabase.from("processos_andamentos").update({ novo: false }).eq("id", id)); }
export async function removerAndamento(id: string) { checar(await supabase.from("processos_andamentos").delete().eq("id", id)); }
export async function comentar(andamentoId: string, texto: string) {
  if (!texto.trim()) throw new Error("Escreva o comentário.");
  checar(await supabase.from("processos_andamentos_comentarios").insert({ andamento_id: andamentoId, texto: texto.trim() }));
}
