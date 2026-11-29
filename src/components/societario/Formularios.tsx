import { useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CHAVE_CONTRATOS_SOCIAIS, validarNumeroAto, vazioParaNull, type Ato, type Sociedade, type Socio } from "@/lib/societario/contratos-sociais";

function useSalvar<T>(fn: (v: T) => Promise<void>, aoConcluir: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => { await Promise.all([qc.invalidateQueries({ queryKey: CHAVE_CONTRATOS_SOCIAIS }), qc.invalidateQueries({ queryKey: ['organograma'] })]); aoConcluir(); },
  });
}

function falhar(error: { message: string; code?: string } | null) {
  if (!error) return;
  if (error.code === "23505") throw new Error("Já existe um registro com esse identificador (sigla ou número do ato).");
  throw new Error("Não foi possível salvar. Tente novamente.");
}

function Campo({ id, rotulo, children }: { id: string; rotulo: string; children: ReactNode }) {
  return <div className="space-y-1.5"><Label htmlFor={id}>{rotulo}</Label>{children}</div>;
}

function Janela({ titulo, gatilho, aberto, setAberto, onSubmit, erro, salvando, children }: {
  titulo: string; gatilho: ReactNode; aberto: boolean; setAberto: (v: boolean) => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void; erro?: string | undefined; salvando: boolean; children: ReactNode;
}) {
  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger asChild>{gatilho}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle className="font-display text-primary">{titulo}</DialogTitle></DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          {children}
          {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setAberto(false)}>Cancelar</Button>
            <Button type="submit" disabled={salvando}>{salvando ? "Salvando…" : "Salvar"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const CAMPOS_SOCIEDADE: { k: keyof Sociedade; r: string; longo?: boolean; tipo?: string }[] = [
  { k: "nome_fantasia", r: "Nome fantasia" }, { k: "tipo_societario", r: "Tipo societário" },
  { k: "cnpj", r: "CNPJ" }, { k: "nire", r: "NIRE" }, { k: "capital_social", r: "Capital social" },
  { k: "sede", r: "Sede" }, { k: "data_inicio", r: "Início das atividades", tipo: "date" }, { k: "prazo", r: "Prazo" },
  { k: "administracao", r: "Administração", longo: true }, { k: "objeto_social", r: "Objeto social", longo: true },
];

export function FormSociedade({ sociedade, gatilho, aoSalvar }: { sociedade?: Sociedade; gatilho: ReactNode; aoSalvar?: (id: string) => void }) {
  const [aberto, setAberto] = useState(false);
  const m = useSalvar(async (fd: FormData) => {
    const t = (k: string) => vazioParaNull(String(fd.get(k) ?? ""));
    const sigla = t("sigla"); const nome = t("nome");
    if (!sigla || !nome) throw new Error("Informe a sigla e o nome.");
    const ordem = Number(fd.get("ordem") || 0);
    const linha = { sigla, nome, externa: fd.get("externa") === "on", ordem: Number.isFinite(ordem) ? ordem : 0, ...Object.fromEntries(CAMPOS_SOCIEDADE.map((c) => [c.k, t(c.k)])) };
    if (sociedade) { const { error } = await supabase.from("sociedades").update(linha).eq("id", sociedade.id); falhar(error); aoSalvar?.(sociedade.id); }
    else { const { data, error } = await supabase.from("sociedades").insert(linha).select("id").single(); falhar(error); if (data) aoSalvar?.(data.id); }
  }, () => setAberto(false));
  return (
    <Janela titulo={sociedade ? "Editar sociedade" : "Nova sociedade"} gatilho={gatilho} aberto={aberto} setAberto={(v) => { setAberto(v); m.reset(); }}
      onSubmit={(e) => { e.preventDefault(); m.mutate(new FormData(e.currentTarget)); }} erro={m.error?.message} salvando={m.isPending}>
      <div className="grid gap-4 sm:grid-cols-[8rem_minmax(0,1fr)_6rem]">
        <Campo id="sigla" rotulo="Sigla *"><Input id="sigla" name="sigla" required defaultValue={sociedade?.sigla} /></Campo>
        <Campo id="nome" rotulo="Razão social *"><Input id="nome" name="nome" required defaultValue={sociedade?.nome} /></Campo>
        <Campo id="ordem" rotulo="Ordem"><Input id="ordem" name="ordem" type="number" defaultValue={sociedade?.ordem ?? 0} /></Campo>
      </div>
      <label className="flex items-center gap-2 text-sm"><Checkbox name="externa" defaultChecked={sociedade?.externa ?? false} />Externa ao grupo (só organograma)</label>
      <div className="grid gap-4 sm:grid-cols-2">
        {CAMPOS_SOCIEDADE.map((c) => <div key={c.k} className={c.longo ? "sm:col-span-2" : ""}>
          <Campo id={c.k} rotulo={c.r}>{c.longo
            ? <Textarea id={c.k} name={c.k} rows={3} defaultValue={(sociedade?.[c.k] as string | null) ?? ""} />
            : <Input id={c.k} name={c.k} type={c.tipo ?? "text"} defaultValue={(sociedade?.[c.k] as string | null) ?? ""} />}</Campo>
        </div>)}
      </div>
    </Janela>
  );
}

export function FormAto({ sociedade, atos, ato }: { sociedade: Sociedade; atos: Ato[]; ato?: Ato }) {
  const [aberto, setAberto] = useState(false);
  const [vigente, setVigente] = useState(true);
  const proximo = atos.length ? Math.max(...atos.map((a) => a.numero)) + 1 : 0;
  const m = useSalvar(async (fd: FormData) => {
    const t = (k: string) => vazioParaNull(String(fd.get(k) ?? ""));
    const numero = validarNumeroAto(String(fd.get("numero") ?? ""), atos, sociedade.id, ato?.id); const titulo = t("titulo");
    if (!titulo) throw new Error("Informe o título do ato.");
    const campos = { numero, titulo, data_registro: t("data_registro"), data_efeitos: t("data_efeitos"), atos: t("atos"), resumo: t("resumo"), altera_participacao: fd.get("altera_participacao") === "on" };
    const resultado = ato
      ? await supabase.from("atos_societarios").update(campos).eq("id", ato.id).eq("sociedade_id", sociedade.id).select("id").single()
      : await supabase.from("atos_societarios").insert({ sociedade_id: sociedade.id, ...campos, arquivo_nome: t("arquivo_nome"), arquivo_url: t("arquivo_url") }).select("id").single();
    if (resultado.error?.code === "23505") throw new Error("Já existe um ato com esse número nesta sociedade.");
    falhar(resultado.error);
    if (!ato && vigente) { const r = await supabase.from("sociedades").update({ ato_vigente: numero }).eq("id", sociedade.id); falhar(r.error); }
    if (ato && sociedade.ato_vigente === ato.numero && numero !== ato.numero) {
      const r = await supabase.from("sociedades").update({ ato_vigente: numero }).eq("id", sociedade.id).eq("ato_vigente", ato.numero);
      falhar(r.error);
    }
  }, () => setAberto(false));
  return (
    <Janela titulo={ato ? "Editar ato" : "Adicionar ato"} gatilho={ato
      ? <Button size="sm" variant="outline" aria-label={`Editar ato ${ato.numero}`}><Pencil className="h-4 w-4" />Editar</Button>
      : <Button size="sm" variant="outline"><Plus className="h-4 w-4" />Adicionar ato</Button>}
      aberto={aberto} setAberto={(v) => { setAberto(v); setVigente(true); m.reset(); }}
      onSubmit={(e) => { e.preventDefault(); m.mutate(new FormData(e.currentTarget)); }} erro={m.error?.message} salvando={m.isPending}>
      <div className="grid gap-4 sm:grid-cols-[8rem_minmax(0,1fr)]">
        <Campo id="numero" rotulo="Número *"><Input id="numero" name="numero" type="number" min={0} step={1} required defaultValue={ato?.numero ?? proximo} /></Campo>
        <Campo id="titulo" rotulo="Título *"><Input id="titulo" name="titulo" required defaultValue={ato?.titulo ?? ""} placeholder="0 = contrato social original" /></Campo>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="data_registro" rotulo="Data de registro"><Input id="data_registro" name="data_registro" type="date" defaultValue={ato?.data_registro ?? ""} /></Campo>
        <Campo id="data_efeitos" rotulo="Data de efeitos"><Input id="data_efeitos" name="data_efeitos" type="date" defaultValue={ato?.data_efeitos ?? ""} /></Campo>
      </div>
      <Campo id="atos" rotulo="Atos (etiquetas)"><Textarea id="atos" name="atos" rows={3} defaultValue={ato?.atos ?? ""} /></Campo>
      <Campo id="resumo" rotulo="Resumo"><Textarea id="resumo" name="resumo" rows={3} defaultValue={ato?.resumo ?? ""} /></Campo>
      <label className="flex items-center gap-2 text-sm"><Checkbox name="altera_participacao" defaultChecked={ato?.altera_participacao ?? false} />Altera participações societárias (define o mês/ano do organograma)</label>
      {ato ? <div className="space-y-1.5 text-sm">
        <p className="font-medium">Arquivo vinculado</p>
        {ato.arquivo_url && /^https?:\/\//i.test(ato.arquivo_url)
          ? <a href={ato.arquivo_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all text-accent hover:underline"><ExternalLink className="h-4 w-4 shrink-0" />{ato.arquivo_nome || "Abrir documento"}</a>
          : <p className="break-all text-muted-foreground">{ato.arquivo_nome || "Nenhum arquivo vinculado."}</p>}
      </div> : <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="arquivo_nome" rotulo="Nome do documento"><Input id="arquivo_nome" name="arquivo_nome" /></Campo>
        <Campo id="arquivo_url" rotulo="Link do documento"><Input id="arquivo_url" name="arquivo_url" type="url" placeholder="https://…" /></Campo>
      </div>}
      {!ato && <label className="flex items-center gap-2 text-sm"><Checkbox checked={vigente} onCheckedChange={(v) => setVigente(v === true)} />Tornar este o ato vigente</label>}
    </Janela>
  );
}

interface LinhaSocio { chave: string; nome: string; documento: string; quotas: string; percentual: string; sociedade_socia_id: string; mostrar: boolean; cor: string; rotulo: string; grupo: string; exibicao: string }

export function FormSocios({ sociedade, socios, sociedades }: { sociedade: Sociedade; socios: Socio[]; sociedades: Sociedade[] }) {
  const [aberto, setAberto] = useState(false);
  const inicial = () => socios.map((s) => ({ chave: s.id, nome: s.nome, quotas: s.quotas ?? "", documento: s.documento ?? "", percentual: s.percentual?.toString() ?? "", sociedade_socia_id: s.sociedade_socia_id ?? "", mostrar: s.mostrar_no_organograma, cor: s.cor_organograma ?? "", rotulo: s.rotulo_organograma ?? "", grupo: s.grupo_consolidado ?? "", exibicao: s.nome_exibicao ?? "" }));
  const [linhas, setLinhas] = useState<LinhaSocio[]>(inicial);
  const alterar = (i: number, k: keyof LinhaSocio, v: string | boolean) => setLinhas((ls) => ls.map((l, j) => j === i ? { ...l, [k]: v } : l));
  const m = useSalvar(async (ls: LinhaSocio[]) => {
    const validas = ls.filter((l) => l.nome.trim());
    const novas = validas.map((l) => {
      const p = l.percentual.trim() === "" ? null : Number(l.percentual.replace(",", "."));
      if (p !== null && !Number.isFinite(p)) throw new Error(`Percentual inválido para ${l.nome}.`);
      return { sociedade_id: sociedade.id, nome: l.nome.trim(), quotas: vazioParaNull(l.quotas), percentual: p, sociedade_socia_id: l.sociedade_socia_id || null,
        documento: vazioParaNull(l.documento), mostrar_no_organograma: l.mostrar, cor_organograma: l.cor || null, rotulo_organograma: vazioParaNull(l.rotulo), grupo_consolidado: vazioParaNull(l.grupo), nome_exibicao: vazioParaNull(l.exibicao) };
    });
    const del = await supabase.from("socios").delete().eq("sociedade_id", sociedade.id); falhar(del.error);
    if (novas.length) { const ins = await supabase.from("socios").insert(novas); falhar(ins.error); }
  }, () => setAberto(false));
  const outras = sociedades.filter((s) => s.id !== sociedade.id);
  return (
    <Janela titulo="Editar quadro societário" gatilho={<Button size="sm" variant="outline">Editar sócios</Button>}
      aberto={aberto} setAberto={(v) => { setAberto(v); if (v) setLinhas(inicial()); m.reset(); }}
      onSubmit={(e) => { e.preventDefault(); m.mutate(linhas); }} erro={m.error?.message} salvando={m.isPending}>
      {linhas.length === 0 && <p className="text-sm text-muted-foreground">Nenhum sócio. Adicione abaixo.</p>}
      {linhas.map((l, i) => (
        <div key={l.chave} className="grid gap-2 rounded-md border p-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_6rem_auto]">
          <Input aria-label="Nome do sócio" placeholder="Nome" value={l.nome} onChange={(e) => alterar(i, "nome", e.target.value)} />
          <Input aria-label="Quotas" placeholder="Quotas" value={l.quotas} onChange={(e) => alterar(i, "quotas", e.target.value)} />
          <Input aria-label="Percentual (%) — sobrepõe o cálculo por quotas" title="Percentual (%) — sobrepõe o cálculo por quotas" placeholder="%" inputMode="decimal" value={l.percentual} onChange={(e) => alterar(i, "percentual", e.target.value)} />
          <Button type="button" variant="ghost" size="icon" aria-label="Remover sócio" onClick={() => setLinhas((ls) => ls.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
          <Input aria-label="CPF/CNPJ" placeholder="CPF/CNPJ" className="sm:col-span-2" value={l.documento} onChange={(e) => alterar(i, "documento", e.target.value)} />
          <Input aria-label="Rótulo no organograma" placeholder="Rótulo no organograma" className="sm:col-span-2" value={l.rotulo} onChange={(e) => alterar(i, "rotulo", e.target.value)} />
          <Campo id={`nome-exibicao-${i}`} rotulo="Nome abreviado no organograma"><Input id={`nome-exibicao-${i}`} value={l.exibicao} onChange={(e) => alterar(i, "exibicao", e.target.value)} /></Campo>
          <Campo id={`grupo-consolidado-${i}`} rotulo="Grupo consolidado (ex.: Associados Butiá)"><Input id={`grupo-consolidado-${i}`} value={l.grupo} onChange={(e) => alterar(i, "grupo", e.target.value)} /></Campo>
          <select aria-label="Cor" className="h-9 rounded-md border bg-background px-2 text-sm" value={l.cor} onChange={(e) => alterar(i, "cor", e.target.value)}>
            <option value="">Cor</option><option value="azul">Azul</option><option value="cinza">Cinza</option><option value="verde">Verde</option>
          </select>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={l.mostrar} onCheckedChange={(v) => alterar(i, "mostrar", v === true)} />Mostrar no organograma</label>
          <select aria-label="Sócia é sociedade do grupo" className="h-9 rounded-md border bg-background px-2 text-sm sm:col-span-4" value={l.sociedade_socia_id} onChange={(e) => alterar(i, "sociedade_socia_id", e.target.value)}>
            <option value="">Sócia é sociedade do grupo? Não</option>
            {outras.map((s) => <option key={s.id} value={s.id}>{s.sigla} — {s.nome}</option>)}
          </select>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => setLinhas((ls) => [...ls, { chave: crypto.randomUUID(), nome: "", documento: "", quotas: "", percentual: "", sociedade_socia_id: "", mostrar: false, cor: "", rotulo: "", grupo: "", exibicao: "" }])}><Plus className="h-4 w-4" />Adicionar sócio</Button>
    </Janela>
  );
}

export function FormAlerta({ sociedade }: { sociedade: Sociedade }) {
  const [aberto, setAberto] = useState(false);
  const m = useSalvar(async (fd: FormData) => {
    const texto = vazioParaNull(String(fd.get("texto") ?? ""));
    if (!texto) throw new Error("Descreva o ponto de atenção.");
    const { error } = await supabase.from("alertas_societarios").insert({ sociedade_id: sociedade.id, texto }); falhar(error);
  }, () => setAberto(false));
  return (
    <Janela titulo="Registrar alerta" gatilho={<Button size="sm" variant="outline"><Plus className="h-4 w-4" />Registrar alerta</Button>}
      aberto={aberto} setAberto={(v) => { setAberto(v); m.reset(); }}
      onSubmit={(e) => { e.preventDefault(); m.mutate(new FormData(e.currentTarget)); }} erro={m.error?.message} salvando={m.isPending}>
      <Campo id="texto" rotulo="Ponto de atenção *"><Textarea id="texto" name="texto" rows={3} required /></Campo>
    </Janela>
  );
}

export function useResolverAlerta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("alertas_societarios").update({ resolvido: true }).eq("id", id); falhar(error); },
    onSuccess: () => qc.invalidateQueries({ queryKey: CHAVE_CONTRATOS_SOCIAIS }),
  });
}
