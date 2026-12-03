import { useState, type FormEvent, type ReactNode } from "react";
import { AlertTriangle, Check, ExternalLink, Info, Lock, MessageSquare, Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Txt, useTextos } from "@/components/wealth/Estudo";
import { resolver, useModoEstudo } from "@/lib/wealth/textos";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Confirmar, classeSelect } from "@/components/societario/Comum";
import { formatarData } from "@/lib/societario/contratos-sociais";
import { hojeSP } from "@/lib/societario/datas-sp";
import {
  AREAS, POLOS, RISCOS, STATUS, TIPOS, alertasProcesso, dvCnjValido, formatarCnj, tribunalPorCnj,
  type Alerta, type DadosProcessos, type Indices, type Processo,
} from "@/lib/processos/processos";
import {
  CAMPOS_TEXTO, comentar, cumprirPrazo, encerrarProcesso, excluirProcesso, marcarLido, montarProcesso, registrarAndamento,
  removerAndamento, removerPrazo, salvarPrazo, salvarProcesso, type CampoProcesso, type ValoresProcesso,
} from "@/lib/processos/acoes";

/** Study mode note (Wealth planning texts); hidden when study mode is off. */
export function NotaCpc25() {
  const ligado = useModoEstudo();
  const mapa = useTextos();
  if (!ligado) return null;
  const r = resolver(mapa, "estudar.cpc25", "CPC 25: risco provável é provisionado; possível é apenas divulgado em nota; remoto não exige registro.");
  return <p data-testid="estudar-cpc25" className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-xs text-primary sm:col-span-2"><span className="font-semibold">Para estudar:</span> <Txt r={r} /></p>;
}

function Campo({ rotulo, children, largo }: { rotulo: string; children: ReactNode; largo?: boolean }) {
  return <div className={`space-y-1 ${largo ? "sm:col-span-2" : ""}`}><Label className="text-xs">{rotulo}</Label>{children}</div>;
}
function Bloco({ titulo, acao, children }: { titulo: string; acao?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2"><h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{titulo}</h3>{acao}</div>
      {children}
    </section>
  );
}
export function SeloAlerta({ a }: { a: Alerta }) {
  const cls = a.gravidade === "grave" ? "border-destructive/40 bg-destructive/10 text-destructive" : a.gravidade === "atencao" ? "border-amber-400 bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100" : "border-primary/30 bg-primary/5 text-primary";
  const Icone = a.gravidade === "info" ? Info : AlertTriangle;
  return <div className={`flex gap-2 rounded-md border p-2 text-sm ${cls}`}><Icone className="mt-0.5 h-4 w-4 shrink-0" />{a.texto}</div>;
}

function inicial(p: Processo | null): ValoresProcesso {
  const v = Object.fromEntries(CAMPOS_TEXTO.map((k) => [k, p?.[k] == null ? "" : String(p[k])])) as ValoresProcesso;
  if (p?.numero) v.numero = formatarCnj(p.numero);
  if (!p) { v.tipo = "judicial"; v.status = "andamento"; }
  return v;
}

export function GavetaProcesso({ processo, novo, dados, ix, aoFechar, aoMudar, aoCriar }: {
  processo: Processo | null; novo: boolean; dados: DadosProcessos; ix: Indices; aoFechar: () => void; aoMudar: () => Promise<unknown>; aoCriar: (id: string) => void;
}) {
  const aberto = novo || !!processo;
  return (
    <Sheet open={aberto} onOpenChange={(v) => { if (!v) aoFechar(); }}>
      {aberto && (
        <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
          <Conteudo key={processo?.id ?? "novo"} p={processo} dados={dados} ix={ix} aoFechar={aoFechar} aoMudar={aoMudar} aoCriar={aoCriar} />
        </SheetContent>
      )}
    </Sheet>
  );
}

function Conteudo({ p, dados, ix, aoFechar, aoMudar, aoCriar }: {
  p: Processo | null; dados: DadosProcessos; ix: Indices; aoFechar: () => void; aoMudar: () => Promise<unknown>; aoCriar: (id: string) => void;
}) {
  const hoje = hojeSP();
  const [v, setV] = useState<ValoresProcesso>(() => inicial(p));
  const [emp, setEmp] = useState<string[]>(p ? ix.empresasPor.get(p.id) ?? [] : []);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [tribunalTocado, setTribunalTocado] = useState(!!p?.tribunal);
  const t = (k: CampoProcesso) => ({ value: v[k], onChange: (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value }) });
  const sel = (k: CampoProcesso, opcoes: Record<string, string>, vazio?: string) => (
    <select className={classeSelect} aria-label={k} {...t(k)}>{vazio !== undefined && <option value="">{vazio}</option>}{Object.entries(opcoes).map(([id, r]) => <option key={id} value={id}>{r}</option>)}</select>
  );
  const prazos = p ? [...(ix.prazosPor.get(p.id) ?? [])].sort((a, b) => a.data.localeCompare(b.data)) : [];
  const andamentos = p ? ix.andamentosPor.get(p.id) ?? [] : [];
  const alertas = p ? alertasProcesso(p, prazos, andamentos, hoje) : [];
  const dv = dvCnjValido(v.numero);
  const sugestao = tribunalPorCnj(v.numero);
  const internas = dados.sociedades.filter((s) => !s.externa);

  async function rodar(f: () => Promise<unknown>) {
    setErro(null); setOcupado(true);
    try { await f(); await aoMudar(); } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível salvar."); } finally { setOcupado(false); }
  }
  function mudarNumero(numero: string) {
    const sug = tribunalPorCnj(numero);
    setV({ ...v, numero, tribunal: !tribunalTocado && sug ? sug : v.tribunal });
  }
  function salvar(e: FormEvent) {
    e.preventDefault();
    void rodar(async () => { const id = await salvarProcesso(p?.id ?? null, montarProcesso(v), emp); if (!p) aoCriar(id); });
  }

  return (
    <>
      <SheetHeader>
        <SheetTitle className="font-display text-2xl text-primary">{p ? p.titulo : "Novo processo"}</SheetTitle>
        <SheetDescription asChild>
          <div className="flex flex-wrap items-center gap-2">
            {p ? <><span>{TIPOS[p.tipo] ?? p.tipo}</span>{p.numero && <span>· {formatarCnj(p.numero)}</span>}<span>· {STATUS[p.status] ?? p.status}</span></> : <span>Preencha os dados e salve para registrar prazos e andamentos.</span>}
          </div>
        </SheetDescription>
      </SheetHeader>
      {p && (
        <div className="mt-4 flex flex-wrap gap-2">
          {p.status !== "encerrado" && (
            <Confirmar titulo="Encerrar processo?" descricao="O status muda para Encerrado. Nenhum prazo, andamento ou dado é apagado." acao="Encerrar"
              aoConfirmar={() => void rodar(() => encerrarProcesso(p.id))} gatilho={<Button size="sm" variant="outline"><Lock className="h-4 w-4" />Encerrar processo</Button>} />
          )}
          <Confirmar titulo="Excluir processo?" descricao="O processo, suas empresas, prazos, andamentos e comentários serão apagados definitivamente do app." acao="Excluir definitivamente"
            aoConfirmar={() => void rodar(async () => { await excluirProcesso(p.id); aoFechar(); })}
            gatilho={<Button size="sm" variant="ghost" className="text-destructive"><Trash2 className="h-4 w-4" />Excluir</Button>} />
        </div>
      )}
      {erro && <p role="alert" className="mt-3 text-sm text-destructive">{erro}</p>}
      <div className="mt-6 space-y-8">
        {alertas.length > 0 && <div className="space-y-2" aria-label="Alertas">{alertas.map((a) => <SeloAlerta key={a.texto} a={a} />)}</div>}

        <form onSubmit={salvar}>
          <Bloco titulo="Dados do processo" acao={<Button type="submit" size="sm" disabled={ocupado}>{p ? "Salvar dados" : "Criar processo"}</Button>}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo rotulo="Título *" largo><Input required {...t("titulo")} /></Campo>
              <Campo rotulo="Tipo">{sel("tipo", TIPOS)}</Campo>
              <Campo rotulo="Área">{sel("area", AREAS, "—")}</Campo>
              <Campo rotulo="Número">
                <Input value={v.numero} onChange={(e) => mudarNumero(e.target.value)} placeholder="NNNNNNN-DD.AAAA.J.TR.OOOO" />
                {dv === false && <p className="text-xs text-amber-700 dark:text-amber-300">Dígito verificador não confere (módulo 97). Confira o número.</p>}
              </Campo>
              <Campo rotulo="Tribunal">
                <Input value={v.tribunal} onChange={(e) => { setTribunalTocado(true); setV({ ...v, tribunal: e.target.value }); }} />
                {sugestao && sugestao !== v.tribunal && <button type="button" className="text-xs text-primary hover:underline" onClick={() => setV({ ...v, tribunal: sugestao })}>Usar sugestão: {sugestao}</button>}
              </Campo>
              <Campo rotulo="Órgão (vara, câmara…)"><Input {...t("orgao")} /></Campo>
              <Campo rotulo="Classe"><Input {...t("classe")} /></Campo>
              <Campo rotulo="Polo">{sel("polo", POLOS, "—")}</Campo>
              <Campo rotulo="Parte no processo"><Input {...t("parte_processo")} /></Campo>
              <Campo rotulo="Parte contrária" largo><Input {...t("contraria")} /></Campo>
              <Campo rotulo="Objeto" largo><Textarea rows={3} {...t("objeto")} /></Campo>
              <Campo rotulo="Valor da causa (R$)"><Input inputMode="decimal" {...t("valor_causa")} /></Campo>
              <Campo rotulo="Valor de risco (R$)"><Input inputMode="decimal" {...t("valor_risco")} /></Campo>
              <Campo rotulo="Risco">{sel("risco", RISCOS, "—")}</Campo>
              <NotaCpc25 />
              <Campo rotulo="Status">{sel("status", STATUS)}</Campo>
              <Campo rotulo="Abertura"><Input type="date" {...t("abertura")} /></Campo>
              <Campo rotulo="Escritório"><Input {...t("escritorio")} /></Campo>
              <Campo rotulo="Responsável"><Input {...t("responsavel")} /></Campo>
              <Campo rotulo="Origem"><Input {...t("origem")} /></Campo>
              <Campo rotulo="Pasta na rede (link)" largo>
                <div className="flex gap-2"><Input type="url" {...t("pasta")} />
                  {v.pasta.trim() && <Button asChild size="icon" variant="outline"><a href={v.pasta} target="_blank" rel="noreferrer" aria-label="Abrir pasta"><ExternalLink className="h-4 w-4" /></a></Button>}</div>
              </Campo>
              <Campo rotulo="Código legado"><Input {...t("codigo_legado")} /></Campo>
              <Campo rotulo="Motivo de revisão"><Input {...t("revisar_motivo")} /></Campo>
              <fieldset className="sm:col-span-2"><legend className="text-xs font-medium">Empresas</legend>
                <div className="mt-1 flex flex-wrap gap-4 text-sm">
                  {internas.map((s) => (
                    <label key={s.id} className="flex items-center gap-2"><input type="checkbox" checked={emp.includes(s.id)} onChange={(e) => setEmp(e.target.checked ? [...emp, s.id] : emp.filter((x) => x !== s.id))} />{s.sigla}</label>
                  ))}
                </div>
              </fieldset>
            </div>
          </Bloco>
        </form>

        {p && <Prazos processoId={p.id} prazos={prazos} hoje={hoje} rodar={rodar} ocupado={ocupado} />}
        {p && <Andamentos processoId={p.id} andamentos={andamentos} ix={ix} rodar={rodar} ocupado={ocupado} />}
      </div>
    </>
  );
}

type Rodar = (f: () => Promise<unknown>) => Promise<void>;

function Prazos({ processoId, prazos, hoje, rodar, ocupado }: { processoId: string; prazos: DadosProcessos["prazos"]; hoje: string; rodar: Rodar; ocupado: boolean }) {
  const [edit, setEdit] = useState<{ id: string | null; data: string; descricao: string } | null>(null);
  return (
    <Bloco titulo="Prazos" acao={<Button size="sm" variant="outline" onClick={() => setEdit({ id: null, data: "", descricao: "" })}><Plus className="h-4 w-4" />Novo prazo</Button>}>
      {edit && (
        <form className="grid gap-2 rounded-md border p-3 sm:grid-cols-[10rem_minmax(0,1fr)_auto]" onSubmit={(e) => { e.preventDefault(); void rodar(async () => { await salvarPrazo(processoId, edit.id, edit.data, edit.descricao); setEdit(null); }); }}>
          <Input type="date" aria-label="Data do prazo" required value={edit.data} onChange={(e) => setEdit({ ...edit, data: e.target.value })} />
          <Input aria-label="Descrição do prazo" placeholder="Descrição" value={edit.descricao} onChange={(e) => setEdit({ ...edit, descricao: e.target.value })} />
          <div className="flex gap-1"><Button type="submit" size="sm" disabled={ocupado}>Salvar</Button><Button type="button" size="sm" variant="ghost" onClick={() => setEdit(null)}>Cancelar</Button></div>
        </form>
      )}
      {prazos.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum prazo cadastrado.</p> : (
        <ul className="divide-y rounded-md border">
          {prazos.map((z) => {
            const vencido = !z.cumprido_em && z.data < hoje;
            return (
              <li key={z.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-2 text-sm">
                <div className="min-w-0">
                  <span className={`font-medium ${vencido ? "text-destructive" : ""} ${z.cumprido_em ? "line-through text-muted-foreground" : ""}`}>{formatarData(z.data)}</span>
                  <span className="ml-2">{z.descricao}</span>
                  {z.cumprido_em && <span className="ml-2 text-xs text-muted-foreground">cumprido em {formatarData(z.cumprido_em)}</span>}
                </div>
                <div className="flex shrink-0 gap-1">
                  {z.cumprido_em
                    ? <Button size="sm" variant="ghost" onClick={() => void rodar(() => cumprirPrazo(z.id, null))}><Undo2 className="h-4 w-4" />Reabrir</Button>
                    : <Button size="sm" variant="ghost" onClick={() => void rodar(() => cumprirPrazo(z.id, hojeSP()))}><Check className="h-4 w-4" />Cumprido</Button>}
                  <Button size="icon" variant="ghost" aria-label="Editar prazo" onClick={() => setEdit({ id: z.id, data: z.data, descricao: z.descricao ?? "" })}><Pencil className="h-4 w-4" /></Button>
                  <Confirmar titulo="Remover prazo?" descricao="O prazo será apagado." acao="Remover" aoConfirmar={() => void rodar(() => removerPrazo(z.id))}
                    gatilho={<Button size="icon" variant="ghost" aria-label="Remover prazo" className="text-destructive"><Trash2 className="h-4 w-4" /></Button>} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Bloco>
  );
}

function Andamentos({ processoId, andamentos, ix, rodar, ocupado }: { processoId: string; andamentos: DadosProcessos["andamentos"]; ix: Indices; rodar: Rodar; ocupado: boolean }) {
  const [novo, setNovo] = useState<{ data: string; tipo: string; texto: string } | null>(null);
  const [comentando, setComentando] = useState<{ id: string; texto: string } | null>(null);
  return (
    <Bloco titulo="Andamentos" acao={<Button size="sm" variant="outline" onClick={() => setNovo({ data: hojeSP(), tipo: "", texto: "" })}><Plus className="h-4 w-4" />Registrar andamento</Button>}>
      {novo && (
        <form className="space-y-2 rounded-md border p-3" onSubmit={(e) => { e.preventDefault(); void rodar(async () => { await registrarAndamento(processoId, novo.data, novo.tipo, novo.texto); setNovo(null); }); }}>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input type="date" aria-label="Data do andamento" value={novo.data} onChange={(e) => setNovo({ ...novo, data: e.target.value })} />
            <Input aria-label="Tipo do andamento" placeholder="Tipo (ex.: despacho)" value={novo.tipo} onChange={(e) => setNovo({ ...novo, tipo: e.target.value })} />
          </div>
          <Textarea aria-label="Texto do andamento" rows={3} required value={novo.texto} onChange={(e) => setNovo({ ...novo, texto: e.target.value })} />
          <div className="flex gap-1"><Button type="submit" size="sm" disabled={ocupado}>Registrar</Button><Button type="button" size="sm" variant="ghost" onClick={() => setNovo(null)}>Cancelar</Button></div>
        </form>
      )}
      {andamentos.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum andamento registrado.</p> : (
        <ol className="space-y-3 border-l pl-4">
          {andamentos.map((a) => (
            <li key={a.id} className={`relative rounded-md p-2 text-sm ${a.novo ? "bg-primary/5" : ""}`}>
              <span className={`absolute -left-[21px] top-3 h-2.5 w-2.5 rounded-full ${a.novo ? "bg-primary" : "bg-muted-foreground/40"}`} />
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{formatarData(a.data)}</span>
                {a.tipo && <span className="text-xs uppercase tracking-wide text-muted-foreground">{a.tipo}</span>}
                {a.novo && <span className="text-xs font-semibold text-primary">Novo</span>}
                {a.fonte && <span className="text-xs text-muted-foreground">· {a.fonte}</span>}
              </div>
              {a.resumo && <p className="mt-1 font-medium">{a.resumo}</p>}
              {a.texto && <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{a.texto}</p>}
              {a.link && <a href={a.link} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline"><ExternalLink className="h-3 w-3" />Abrir</a>}
              <ul className="mt-2 space-y-1">
                {(ix.comentariosPor.get(a.id) ?? []).map((c) => (
                  <li key={c.id} className="rounded bg-muted/60 px-2 py-1 text-xs"><span className="text-muted-foreground">{new Date(c.data).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} · {c.autor ?? "—"}:</span> {c.texto}</li>
                ))}
              </ul>
              {comentando?.id === a.id ? (
                <form className="mt-2 flex gap-1" onSubmit={(e) => { e.preventDefault(); void rodar(async () => { await comentar(a.id, comentando.texto); setComentando(null); }); }}>
                  <Input aria-label="Comentário" value={comentando.texto} onChange={(e) => setComentando({ ...comentando, texto: e.target.value })} />
                  <Button type="submit" size="sm" disabled={ocupado}>Comentar</Button>
                </form>
              ) : null}
              <div className="mt-1 flex flex-wrap gap-1">
                {a.novo && <Button size="sm" variant="ghost" onClick={() => void rodar(() => marcarLido(a.id))}><Check className="h-4 w-4" />Marcar como lido</Button>}
                <Button size="sm" variant="ghost" onClick={() => setComentando({ id: a.id, texto: "" })}><MessageSquare className="h-4 w-4" />Comentar</Button>
                <Confirmar titulo="Remover andamento?" descricao="O andamento e seus comentários serão apagados." acao="Remover" aoConfirmar={() => void rodar(() => removerAndamento(a.id))}
                  gatilho={<Button size="sm" variant="ghost" className="text-destructive"><Trash2 className="h-4 w-4" />Remover</Button>} />
              </div>
            </li>
          ))}
        </ol>
      )}
    </Bloco>
  );
}
