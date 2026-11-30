import { useState, type FormEvent, type ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { vazioParaNull } from "@/lib/societario/contratos-sociais";
import { CATEGORIAS, TIPOS, type Aditivo, type Contrato, type EmpresaGrupo } from "@/lib/contratos/contratos";
import { classeSelect } from "@/components/societario/Comum";

// Mensagem genérica: o erro do banco pode citar nomes de clientes (LGPD).
const ERRO = "Não foi possível salvar o contrato. Confira os campos e tente novamente.";
const checar = (r: { error: unknown }) => { if (r.error) throw new Error(ERRO); };

export interface LinhaAditivo { id?: string; data_texto: string; quatro_palavras: string; titulo: string }

const TEXTO = ["codigo", "contraparte", "razao_social", "cnpj_contraparte", "categoria", "subcategoria", "tipo", "objeto", "resumo", "inicio", "fim",
  "vencimento_tipo", "vencimento", "renovacao", "renovacao_meses", "aviso", "aviso_dias", "reajuste", "multa", "exclusividade", "status_manual",
  "compliance_aprovado", "compliance_risco", "compliance_data", "compliance_fonte", "obs", "origem", "fonte_dados", "pasta_uri", "pasta_web", "revisar_motivo"] as const;
type Campo = (typeof TEXTO)[number];
type Valores = Record<Campo, string> & { empresas_confirmadas: boolean; dado_pessoal: boolean };

function inicial(c: Contrato | null, categoria?: string): Valores {
  const v = Object.fromEntries(TEXTO.map((k) => [k, c?.[k] == null ? "" : String(c[k])])) as Record<Campo, string>;
  if (!c) { v.categoria = categoria ?? "fornecedor"; v.tipo = categoria === "mfo" ? "Cliente" : "Fornecedor"; }
  return { ...v, empresas_confirmadas: c?.empresas_confirmadas ?? true, dado_pessoal: c?.dado_pessoal ?? categoria === "mfo" };
}

const inteiro = (s: string) => { const t = s.trim(); return t === "" ? null : Number.parseInt(t, 10); };

export function montarRegistro(v: Valores): TablesInsert<"contratos"> {
  const n = (k: Campo) => vazioParaNull(v[k]);
  return {
    codigo: v.codigo.trim(), contraparte: v.contraparte.trim(), categoria: v.categoria, tipo: v.tipo,
    razao_social: n("razao_social"), cnpj_contraparte: n("cnpj_contraparte"), subcategoria: n("subcategoria"), objeto: n("objeto"), resumo: n("resumo"),
    inicio: n("inicio"), fim: n("fim"), vencimento_tipo: n("vencimento_tipo"), vencimento: n("vencimento"), renovacao: n("renovacao"),
    renovacao_meses: inteiro(v.renovacao_meses), aviso: n("aviso"), aviso_dias: inteiro(v.aviso_dias), reajuste: n("reajuste"), multa: n("multa"),
    exclusividade: n("exclusividade"), status_manual: n("status_manual"), compliance_aprovado: n("compliance_aprovado"), compliance_risco: n("compliance_risco"),
    compliance_data: n("compliance_data"), compliance_fonte: n("compliance_fonte"), obs: n("obs"), origem: n("origem"), fonte_dados: n("fonte_dados"),
    pasta_uri: n("pasta_uri"), pasta_web: n("pasta_web"), revisar_motivo: n("revisar_motivo"),
    empresas_confirmadas: v.empresas_confirmadas, dado_pessoal: v.dado_pessoal, atualizado_em: new Date().toISOString(),
  };
}

/** Grava contrato, empresas e aditivos; aditivos existentes mantêm arquivo e fonte. */
export async function salvarContrato(id: string | null, reg: TablesInsert<"contratos">, empresas: string[], aditivos: LinhaAditivo[], originais: Aditivo[]) {
  let cid = id;
  if (cid) checar(await supabase.from("contratos").update(reg).eq("id", cid));
  else {
    const r = await supabase.from("contratos").insert(reg).select("id").single();
    checar(r); cid = r.data!.id;
  }
  checar(await supabase.from("contratos_empresas").delete().eq("contrato_id", cid));
  if (empresas.length) checar(await supabase.from("contratos_empresas").insert(empresas.map((s) => ({ contrato_id: cid, sociedade_id: s }))));
  const manter = new Set(aditivos.map((a) => a.id).filter(Boolean));
  for (const o of originais) if (!manter.has(o.id)) checar(await supabase.from("contratos_aditivos").delete().eq("id", o.id));
  for (const [i, a] of aditivos.entries()) {
    const campos = { ordem: i + 1, data_texto: vazioParaNull(a.data_texto), quatro_palavras: vazioParaNull(a.quatro_palavras), titulo: vazioParaNull(a.titulo) };
    if (a.id) checar(await supabase.from("contratos_aditivos").update(campos).eq("id", a.id));
    else checar(await supabase.from("contratos_aditivos").insert({ ...campos, contrato_id: cid }));
  }
}

function Campo({ rotulo, children, largo }: { rotulo: string; children: ReactNode; largo?: boolean }) {
  return <div className={`space-y-1 ${largo ? "sm:col-span-2" : ""}`}><Label className="text-xs">{rotulo}</Label>{children}</div>;
}

export function FormContrato({ aberto, contrato, categoria, sociedades, empresasIniciais, aditivosIniciais, aoFechar, aoSalvar }: {
  aberto: boolean; contrato: Contrato | null; categoria?: string | undefined; sociedades: EmpresaGrupo[]; empresasIniciais: string[]; aditivosIniciais: Aditivo[];
  aoFechar: () => void; aoSalvar: () => void;
}) {
  const [v, setV] = useState<Valores>(() => inicial(contrato, categoria));
  const [emp, setEmp] = useState<string[]>(empresasIniciais);
  const [adit, setAdit] = useState<LinhaAditivo[]>(() => aditivosIniciais.map((a) => ({ id: a.id, data_texto: a.data_texto ?? "", quatro_palavras: a.quatro_palavras ?? "", titulo: a.titulo ?? "" })));
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const t = (k: Campo) => ({ value: v[k], onChange: (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value }) });
  const sel = (k: Campo, opcoes: [string, string][]) => (
    <select className={classeSelect} {...t(k)}>{opcoes.map(([val, r]) => <option key={val} value={val}>{r}</option>)}</select>
  );

  async function enviar(e: FormEvent) {
    e.preventDefault(); setErro(null);
    if (adit.some((a) => a.data_texto.trim() && !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(a.data_texto.trim()))) { setErro("Datas de aditivo devem ser AAAA, AAAA-MM ou AAAA-MM-DD."); return; }
    setOcupado(true);
    try { await salvarContrato(contrato?.id ?? null, montarRegistro(v), emp, adit, aditivosIniciais); aoSalvar(); }
    catch { setErro(ERRO); }
    finally { setOcupado(false); }
  }

  return (
    <Dialog open={aberto} onOpenChange={(o) => { if (!o) aoFechar(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader><DialogTitle>{contrato ? "Editar contrato" : "Novo contrato"}</DialogTitle></DialogHeader>
        <form onSubmit={enviar} className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Código *"><Input required {...t("codigo")} placeholder="ct-fornecedor-exemplo" /></Campo>
            <Campo rotulo="Contraparte *"><Input required {...t("contraparte")} /></Campo>
            <Campo rotulo="Razão social"><Input {...t("razao_social")} /></Campo>
            <Campo rotulo="CNPJ da contraparte"><Input {...t("cnpj_contraparte")} /></Campo>
            <Campo rotulo="Categoria *">{sel("categoria", CATEGORIAS.map((c) => [c.id, c.titulo]))}</Campo>
            <Campo rotulo="Subcategoria"><Input {...t("subcategoria")} /></Campo>
            <Campo rotulo="Tipo *">{sel("tipo", TIPOS.map((x) => [x, x]))}</Campo>
            <Campo rotulo="Situação manual">{sel("status_manual", [["", "Nenhuma (calcular)"], ["em_negociacao", "Em negociação"], ["suspenso", "Suspenso"], ["encerrado", "Encerrado / inativo"]])}</Campo>
            <Campo rotulo="Objeto" largo><Input {...t("objeto")} /></Campo>
            <Campo rotulo="Resumo" largo><Textarea rows={3} {...t("resumo")} /></Campo>
          </div>
          <fieldset className="space-y-2">
            <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Empresas do grupo</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {sociedades.filter((s) => !s.externa).map((s) => (
                <label key={s.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={emp.includes(s.id)} onChange={(e) => setEmp(e.target.checked ? [...emp, s.id] : emp.filter((x) => x !== s.id))} />{s.sigla}
                </label>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.empresas_confirmadas} onChange={(e) => setV({ ...v, empresas_confirmadas: e.target.checked })} />Empresas confirmadas</label>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-3">
            <Campo rotulo="Início"><Input type="date" {...t("inicio")} /></Campo>
            <Campo rotulo="Fim"><Input type="date" {...t("fim")} /></Campo>
            <Campo rotulo="Tipo de vencimento">{sel("vencimento_tipo", [["", "A confirmar"], ["determinado", "Determinado"], ["indeterminado", "Indeterminado"]])}</Campo>
            <Campo rotulo="Vencimento"><Input type="date" {...t("vencimento")} /></Campo>
            <Campo rotulo="Renovação">{sel("renovacao", [["", "—"], ["automatica", "Automática"], ["nao", "Não renova"], ["prazo", "Por prazo"], ["nao_aplica", "Não se aplica"]])}</Campo>
            <Campo rotulo="Renovação (meses)"><Input type="number" min={1} step={1} {...t("renovacao_meses")} /></Campo>
            <Campo rotulo="Aviso"><Input {...t("aviso")} /></Campo>
            <Campo rotulo="Aviso (dias)"><Input type="number" min={0} step={1} {...t("aviso_dias")} /></Campo>
            <Campo rotulo="Reajuste"><Input {...t("reajuste")} /></Campo>
            <Campo rotulo="Multa"><Input {...t("multa")} /></Campo>
            <Campo rotulo="Exclusividade"><Input {...t("exclusividade")} /></Campo>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <Campo rotulo="Compliance aprovado">{sel("compliance_aprovado", [["", "—"], ["sim", "Sim"], ["pendente", "Pendente"], ["nao", "Não"]])}</Campo>
            <Campo rotulo="Risco">{sel("compliance_risco", [["", "—"], ["baixo", "Baixo"], ["medio", "Médio"], ["alto", "Alto"]])}</Campo>
            <Campo rotulo="Data do compliance"><Input type="date" {...t("compliance_data")} /></Campo>
            <Campo rotulo="Fonte do compliance"><Input {...t("compliance_fonte")} /></Campo>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Origem"><Input {...t("origem")} /></Campo>
            <Campo rotulo="Fonte dos dados"><Input {...t("fonte_dados")} /></Campo>
            <Campo rotulo="Pasta (URI)"><Input {...t("pasta_uri")} /></Campo>
            <Campo rotulo="Pasta (link web)"><Input {...t("pasta_web")} /></Campo>
            <Campo rotulo="Motivo para revisar" largo><Input {...t("revisar_motivo")} /></Campo>
            <Campo rotulo="Observações" largo><Textarea rows={2} {...t("obs")} /></Campo>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.dado_pessoal} onChange={(e) => setV({ ...v, dado_pessoal: e.target.checked })} />Contém dado pessoal (LGPD)</label>
          </div>
          <fieldset className="space-y-2">
            <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Aditivos</legend>
            {adit.map((a, i) => (
              <div key={a.id ?? `n${i}`} className="grid grid-cols-[8rem_minmax(0,1fr)_auto] gap-2 sm:grid-cols-[8rem_12rem_minmax(0,1fr)_auto]">
                <Input aria-label="Data do aditivo" placeholder="AAAA-MM-DD" value={a.data_texto} onChange={(e) => setAdit(adit.map((x, j) => (j === i ? { ...x, data_texto: e.target.value } : x)))} />
                <Input aria-label="4 palavras" placeholder="4 palavras" value={a.quatro_palavras} onChange={(e) => setAdit(adit.map((x, j) => (j === i ? { ...x, quatro_palavras: e.target.value } : x)))} />
                <Input aria-label="Descrição do aditivo" placeholder="Descrição" className="col-span-2 sm:col-span-1 row-start-2 sm:row-start-auto" value={a.titulo} onChange={(e) => setAdit(adit.map((x, j) => (j === i ? { ...x, titulo: e.target.value } : x)))} />
                <Button type="button" size="icon" variant="ghost" aria-label="Remover aditivo" onClick={() => setAdit(adit.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
              </div>
            ))}
            <Button type="button" size="sm" variant="outline" onClick={() => setAdit([...adit, { data_texto: "", quatro_palavras: "", titulo: "" }])}><Plus className="h-4 w-4" />Adicionar aditivo</Button>
          </fieldset>
          {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
          <DialogFooter><Button type="button" variant="outline" onClick={aoFechar}>Cancelar</Button><Button type="submit" disabled={ocupado}>Salvar</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
