import { Suspense, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, ListPlus, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { TablesUpdate } from "@/integrations/supabase/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Confirmar } from "@/components/societario/Comum";
import { FormTarefa } from "@/components/tarefas/Tarefas";
import { CHAVE_TAREFAS, rascunhoDeFamilia, type RascunhoTarefa } from "@/lib/tarefas/tarefas";
import {
  ALIQUOTAS_PADRAO, CHAVE_WEALTH, CLASSES, COMUNICACOES, PARENTESCOS, PREMISSAS_PADRAO, REGIMES, STATUS_ETAPA, TIPOS_ESTRUTURA, TITULARIDADES,
  ajustarClasse, camposDaClasse, checar, formatarReais, idade, lerValor, menor, numero, validarConjuge, validarNascimento, validarUF, validarValor,
  type DadosWealth, type Familia,
} from "@/lib/wealth/wealth";
import { CaixaAuto, CampoAuto, Secao, SelectAuto } from "./Campos";
import { AbaCenarios, AbaDiagnostico, IndicadoresFicha } from "./Analise";
import { analisar, entradaDe, sugerirPlano } from "@/lib/wealth/calculos";
import { AVISOS_PADRAO, resolver } from "@/lib/wealth/textos";
import { CaixaModoEstudo, ParaEstudar, Txt, useTextos } from "./Estudo";

type Tabela = "wealth_familias" | "wealth_membros" | "wealth_bens" | "wealth_dividas" | "wealth_estruturas" | "wealth_plano" | "wealth_eventos";
const fmtData = (iso: string | null) => (iso ? iso.split("-").reverse().join("/") : "—");
const uf = (s: string) => s.toUpperCase();
const valorTexto = (v: number | null) => (v === null ? null : String(v).replace(".", ","));

export function FichaFamilia({ familia, dados, aoFechar }: { familia: Familia | null; dados: DadosWealth; aoFechar: () => void }) {
  return (
    <Sheet open={!!familia} onOpenChange={(v) => { if (!v) aoFechar(); }}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-4xl">
        {familia && <Conteudo key={familia.id} f={familia} d={dados} aoFechar={aoFechar} />}
      </SheetContent>
    </Sheet>
  );
}

function Conteudo({ f, d, aoFechar }: { f: Familia; d: DadosWealth; aoFechar: () => void }) {
  const qc = useQueryClient();
  const mapa = useTextos();
  const aviso = (k: string) => resolver(mapa, k, AVISOS_PADRAO[k] ?? "");
  const [salvo, setSalvo] = useState(false);
  const [tarefa, setTarefa] = useState<{ rascunho: RascunhoTarefa; etapaId: string | null } | null>(null);
  const escrita = useMutation({
    mutationFn: async (fn: () => Promise<void>) => fn(),
    onMutate: () => setSalvo(false),
    onSuccess: () => setSalvo(true),
    onSettled: () => qc.invalidateQueries({ queryKey: CHAVE_WEALTH }),
  });
  const atualizar = (t: Tabela, id: string, patch: Record<string, unknown>) =>
    escrita.mutate(async () => { checar(await supabase.from(t).update(patch as never).eq("id", id)); });
  const inserir = (t: Tabela, linha: Record<string, unknown>) =>
    escrita.mutate(async () => { checar(await supabase.from(t).insert({ familia_id: f.id, ...linha } as never)); });
  const remover = (t: Tabela, id: string) => escrita.mutate(async () => { checar(await supabase.from(t).delete().eq("id", id)); });
  const fam = (patch: TablesUpdate<"wealth_familias">) => atualizar("wealth_familias", f.id, patch);

  const membros = d.membros.filter((m) => m.familia_id === f.id);
  const bens = d.bens.filter((b) => b.familia_id === f.id);
  const dividas = d.dividas.filter((x) => x.familia_id === f.id);
  const estruturas = d.estruturas.filter((x) => x.familia_id === f.id);
  const plano = d.plano.filter((x) => x.familia_id === f.id);
  const eventos = d.eventos.filter((x) => x.familia_id === f.id);
  const aliq = (f.aliquotas && typeof f.aliquotas === "object" && !Array.isArray(f.aliquotas) ? f.aliquotas : ALIQUOTAS_PADRAO) as Record<string, number>;
  const prox = (xs: { ordem: number }[]) => xs.reduce((m, x) => Math.max(m, x.ordem), 0) + 1;
  // Recomputed on every render; never stored.
  const entrada = entradaDe(d, f);
  const analise = analisar(entrada);
  const sugestoes = sugerirPlano(entrada, analise.diagnostico, plano);
  const p2 = (f.premissas2 && typeof f.premissas2 === "object" && !Array.isArray(f.premissas2) ? f.premissas2 : {}) as Record<string, unknown>;

  return (
    <>
      <SheetHeader>
        <SheetTitle className="font-display text-2xl text-primary">{f.nome}</SheetTitle>
        <SheetDescription asChild>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span>{f.codigo}</span>{f.exemplo && <Badge variant="secondary">exemplo</Badge>}
            <span aria-live="polite" className="ml-auto text-xs">{escrita.isPending ? "Salvando…" : salvo ? <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400"><Check className="h-3.5 w-3.5" />Salvo</span> : null}</span>
          </div>
        </SheetDescription>
      </SheetHeader>
      <IndicadoresFicha a={analise} mapa={mapa} />
      {escrita.error && <p role="alert" className="mt-3 text-sm text-destructive">{escrita.error.message}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => setTarefa({ rascunho: rascunhoDeFamilia(f.id), etapaId: null })}><ListPlus className="h-4 w-4" />Criar tarefa</Button>
        <CaixaModoEstudo />
        <Confirmar gatilho={<Button size="sm" variant="outline" className="text-destructive"><Trash2 className="h-4 w-4" />Excluir família</Button>}
          titulo="Excluir família?" descricao="Membros, bens, dívidas, estruturas, plano de ação e eventos desta família também serão apagados. Esta ação não pode ser desfeita." acao="Excluir"
          aoConfirmar={() => escrita.mutate(async () => { checar(await supabase.from("wealth_familias").delete().eq("id", f.id)); aoFechar(); })} />
      </div>

      <Tabs defaultValue="familia" className="mt-4">
        <TabsList className="flex h-auto flex-wrap">
          <TabsTrigger value="familia">Família e patrimônio</TabsTrigger>
          <TabsTrigger value="diagnostico">Diagnóstico sucessório</TabsTrigger>
          <TabsTrigger value="cenarios">Cenários e honorários</TabsTrigger>
          <TabsTrigger value="plano">Plano de ação</TabsTrigger>
        </TabsList>

        <TabsContent value="familia">
          <Secao titulo="Família">
            <ParaEstudar chave="estudar.familia" mapa={mapa} />
            <div className="grid gap-3 sm:grid-cols-3">
              <CampoAuto id="f-nome" rotulo="Nome da família" valor={f.nome} aoSalvar={(v) => v && fam({ nome: v })} validar={(v) => (v ? null : "Informe o nome.")} />
              <CampoAuto id="f-resp" rotulo="Quem conduz" valor={f.responsavel} aoSalvar={(v) => fam({ responsavel: v })} />
              <CampoAuto id="f-ref" rotulo="Ficha KYC" valor={f.cliente_ref} aoSalvar={(v) => fam({ cliente_ref: v })} />
            </div>
            <div className="mt-2"><CaixaAuto id="f-ex" rotulo="Caso de exemplo" valor={f.exemplo} aoSalvar={(v) => fam({ exemplo: v })} /></div>
          </Secao>
          <Secao titulo="Titular">
            <ParaEstudar chave="estudar.titular" mapa={mapa} />
            <div className="grid gap-3 sm:grid-cols-3">
              <CampoAuto id="t-nome" rotulo="Nome" valor={f.titular_nome} aoSalvar={(v) => fam({ titular_nome: v })} />
              <CampoAuto id="t-nasc" rotulo="Nascimento" tipo="date" valor={f.titular_nascimento} validar={(v) => validarNascimento(v)} aoSalvar={(v) => fam({ titular_nascimento: v })} />
              <SelectAuto id="t-reg" rotulo="Regime de bens" valor={f.titular_regime} opcoes={REGIMES} vazio="—" aoSalvar={(v) => fam({ titular_regime: v })} />
              <CampoAuto id="t-uf" rotulo="UF" valor={f.titular_uf} transformar={uf} validar={validarUF} aoSalvar={(v) => fam({ titular_uf: v })} />
              <CampoAuto id="t-fisc" rotulo="Residência fiscal" valor={f.titular_residencia_fiscal} aoSalvar={(v) => fam({ titular_residencia_fiscal: v })} />
              <CampoAuto id="t-ec" rotulo="Estado civil" valor={f.titular_estado_civil} aoSalvar={(v) => fam({ titular_estado_civil: v })} />
              <CampoAuto id="t-prof" rotulo="Profissão" valor={f.titular_profissao} aoSalvar={(v) => fam({ titular_profissao: v })} />
            </div>
            <div className="mt-3 flex flex-wrap gap-6">
              <CaixaAuto id="t-test" rotulo="Tem testamento" valor={f.testamento} aoSalvar={(v) => fam({ testamento: v })} />
              <CaixaAuto id="t-pacto" rotulo="Tem pacto antenupcial" valor={f.pacto} aoSalvar={(v) => fam({ pacto: v })} />
            </div>
          </Secao>

          <Secao titulo="Membros" acao={<Button size="sm" variant="outline" onClick={() => inserir("wealth_membros", { parentesco: "filho", ordem: prox(membros) })}><Plus className="h-4 w-4" />Adicionar membro</Button>}>
            {membros.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum membro.</p> : membros.map((m) => {
              const i = idade(m.nascimento);
              return (
                <div key={m.id} data-testid="linha-membro" className="mb-2 grid items-end gap-2 rounded-md border p-2 sm:grid-cols-[2fr_1.5fr_1.2fr_auto_auto_auto]">
                  <CampoAuto id={`m-n-${m.id}`} rotulo="Nome" valor={m.nome} aoSalvar={(v) => atualizar("wealth_membros", m.id, { nome: v })} />
                  <SelectAuto id={`m-p-${m.id}`} rotulo="Parentesco" valor={m.parentesco} opcoes={PARENTESCOS} validar={(v) => validarConjuge(membros, m.id, v ?? "")} aoSalvar={(v) => v && atualizar("wealth_membros", m.id, { parentesco: v })} />
                  <CampoAuto id={`m-d-${m.id}`} rotulo="Nascimento" tipo="date" valor={m.nascimento} validar={(v) => validarNascimento(v)} aoSalvar={(v) => atualizar("wealth_membros", m.id, { nascimento: v })} />
                  <p className="pb-2 text-sm whitespace-nowrap">{i === null ? "—" : `${i} anos`}{menor(m.nascimento) && <Badge variant="outline" className="ml-1">menor</Badge>}</p>
                  <div className="pb-2"><CaixaAuto id={`m-i-${m.id}`} rotulo="Incapaz" valor={m.incapaz} aoSalvar={(v) => atualizar("wealth_membros", m.id, { incapaz: v })} /></div>
                  <Remover aoConfirmar={() => remover("wealth_membros", m.id)} />
                </div>
              );
            })}
          </Secao>

          <Secao titulo="Bens" acao={<Button size="sm" variant="outline" onClick={() => inserir("wealth_bens", { classe: "imovel", titularidade: "titular", ordem: prox(bens) })}><Plus className="h-4 w-4" />Adicionar bem</Button>}>
            <ParaEstudar chave="estudar.patrimonio" mapa={mapa} />
            {bens.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum bem.</p> : bens.map((b) => {
              const c = camposDaClasse(b.classe);
              const up = (p: TablesUpdate<"wealth_bens">) => atualizar("wealth_bens", b.id, p);
              return (
                <div key={b.id} data-testid="linha-bem" className="mb-2 rounded-md border p-2">
                  <div className="grid items-end gap-2 sm:grid-cols-[2fr_1.4fr_1fr_1fr_auto]">
                    <CampoAuto id={`b-d-${b.id}`} rotulo="Descrição" valor={b.descricao} aoSalvar={(v) => up({ descricao: v })} />
                    <SelectAuto id={`b-c-${b.id}`} rotulo="Classe" valor={b.classe} opcoes={CLASSES} aoSalvar={(v) => v && up(ajustarClasse(v))} />
                    <SelectAuto id={`b-t-${b.id}`} rotulo="Titularidade" valor={b.titularidade} opcoes={TITULARIDADES} aoSalvar={(v) => v && up({ titularidade: v })} />
                    {c.comunicacao ? <SelectAuto id={`b-co-${b.id}`} rotulo="Comunicação" valor={b.comunicacao} opcoes={COMUNICACOES} vazio="—" aoSalvar={(v) => up({ comunicacao: v })} /> : <span />}
                    <Remover aoConfirmar={() => remover("wealth_bens", b.id)} />
                  </div>
                  <div className="mt-2 grid items-end gap-2 sm:grid-cols-4">
                    <CampoAuto id={`b-v-${b.id}`} rotulo="Valor (R$)" valor={valorTexto(b.valor)} placeholder="0,00" validar={(v) => { const n = v === null ? null : lerValor(v); return n !== null && Number.isNaN(n) ? "Valor inválido." : validarValor(n); }} aoSalvar={(v) => up({ valor: v === null ? null : lerValor(v) })} />
                    <CampoAuto id={`b-db-${b.id}`} rotulo="Data-base" tipo="date" valor={b.data_base} aoSalvar={(v) => up({ data_base: v })} />
                    {c.uf && <CampoAuto id={`b-uf-${b.id}`} rotulo="UF" valor={b.uf} transformar={uf} validar={validarUF} aoSalvar={(v) => up({ uf: v })} />}
                    {c.pendencia && <CampoAuto id={`b-pe-${b.id}`} rotulo="Pendência" valor={b.pendencia} aoSalvar={(v) => up({ pendencia: v })} />}
                    {c.acordo && <div className="pb-2"><CaixaAuto id={`b-ac-${b.id}`} rotulo="Acordo de sócios" valor={b.acordo_socios} aoSalvar={(v) => up({ acordo_socios: v })} /></div>}
                    {c.beneficiarios && <CampoAuto id={`b-be-${b.id}`} className="sm:col-span-2" rotulo="Beneficiários" valor={b.beneficiarios} aoSalvar={(v) => up({ beneficiarios: v })} />}
                  </div>
                  {b.valor !== null && <p className="mt-1 text-xs text-muted-foreground">{formatarReais(b.valor)}</p>}
                </div>
              );
            })}
          </Secao>

          <Secao titulo="Dívidas" acao={<Button size="sm" variant="outline" onClick={() => inserir("wealth_dividas", {})}><Plus className="h-4 w-4" />Adicionar dívida</Button>}>
            {dividas.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma dívida.</p> : dividas.map((x) => (
              <div key={x.id} data-testid="linha-divida" className="mb-2 grid items-end gap-2 rounded-md border p-2 sm:grid-cols-[2fr_1.5fr_1fr_auto]">
                <CampoAuto id={`dv-d-${x.id}`} rotulo="Descrição" valor={x.descricao} aoSalvar={(v) => atualizar("wealth_dividas", x.id, { descricao: v })} />
                <CampoAuto id={`dv-c-${x.id}`} rotulo="Credor" valor={x.credor} aoSalvar={(v) => atualizar("wealth_dividas", x.id, { credor: v })} />
                <CampoAuto id={`dv-v-${x.id}`} rotulo="Valor (R$)" valor={valorTexto(x.valor)} validar={(v) => { const n = v === null ? null : lerValor(v); return n !== null && Number.isNaN(n) ? "Valor inválido." : validarValor(n); }} aoSalvar={(v) => atualizar("wealth_dividas", x.id, { valor: v === null ? null : lerValor(v) })} />
                <Remover aoConfirmar={() => remover("wealth_dividas", x.id)} />
              </div>
            ))}
          </Secao>

          <Secao titulo="Estruturas" acao={<Button size="sm" variant="outline" onClick={() => inserir("wealth_estruturas", { tipo: "holding" })}><Plus className="h-4 w-4" />Adicionar estrutura</Button>}>
            {estruturas.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma estrutura.</p> : estruturas.map((x) => (
              <div key={x.id} data-testid="linha-estrutura" className="mb-2 grid items-end gap-2 rounded-md border p-2 sm:grid-cols-[1fr_1.5fr_1fr_2fr_auto]">
                <SelectAuto id={`es-t-${x.id}`} rotulo="Tipo" valor={x.tipo} opcoes={TIPOS_ESTRUTURA} aoSalvar={(v) => v && atualizar("wealth_estruturas", x.id, { tipo: v })} />
                <CampoAuto id={`es-n-${x.id}`} rotulo="Nome" valor={x.nome} aoSalvar={(v) => atualizar("wealth_estruturas", x.id, { nome: v })} />
                <CampoAuto id={`es-j-${x.id}`} rotulo="Jurisdição" valor={x.jurisdicao} aoSalvar={(v) => atualizar("wealth_estruturas", x.id, { jurisdicao: v })} />
                <CampoAuto id={`es-d-${x.id}`} rotulo="Descrição" valor={x.descricao} aoSalvar={(v) => atualizar("wealth_estruturas", x.id, { descricao: v })} />
                <Remover aoConfirmar={() => remover("wealth_estruturas", x.id)} />
              </div>
            ))}
          </Secao>

          <Secao titulo="Premissas">
            <p className="mb-2 text-xs text-muted-foreground"><Txt r={aviso("aviso.premissas_calculo")} /></p>
            <div className="grid gap-3 sm:grid-cols-4">
              {(["honorarios", "custas"] as const).map((k) => (
                <CampoAuto key={k} id={`pr-${k}`} rotulo={k === "honorarios" ? "Honorários (%)" : "Custas (%)"} valor={String(numero(f.premissas, k, PREMISSAS_PADRAO[k])).replace(".", ",")}
                  validar={(v) => { const n = v === null ? null : lerValor(v); return n === null || Number.isNaN(n) ? "Informe um número." : validarValor(n); }}
                  aoSalvar={(v) => fam({ premissas: { ...PREMISSAS_PADRAO, ...(f.premissas as object), [k]: lerValor(v ?? "0") } })} />
              ))}
            </div>
            <p className="mt-4 text-sm font-medium">Alíquota de ITCMD por UF (%)</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-4">
              {Object.entries(aliq).map(([estado, pct]) => (
                <div key={estado} className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-1">
                  <CampoAuto id={`al-${estado}`} rotulo={estado} valor={String(pct).replace(".", ",")}
                    validar={(v) => { const n = v === null ? null : lerValor(v); return n === null || Number.isNaN(n) ? "Informe um número." : validarValor(n); }}
                    aoSalvar={(v) => fam({ aliquotas: { ...aliq, [estado]: lerValor(v ?? "0") } })} />
                  <Button size="icon" variant="ghost" aria-label={`Remover alíquota ${estado}`} onClick={() => { const { [estado]: _, ...resto } = aliq; fam({ aliquotas: resto }); }}><Trash2 className="h-4 w-4" /></Button>
                </div>
              ))}
              <NovaAliquota existentes={Object.keys(aliq)} adicionar={(e, p) => fam({ aliquotas: { ...aliq, [e]: p } })} />
            </div>
          </Secao>
        </TabsContent>

        <TabsContent value="diagnostico">
          <AbaDiagnostico a={analise} e={entrada} mapa={mapa} sugestoes={sugestoes} sugerir={() => escrita.mutate(async () => {
            const base = prox(plano);
            checar(await supabase.from("wealth_plano").insert(sugestoes.map((x, i) => ({ familia_id: f.id, etapa: x.etapa, juridico: x.juridico, complexo: x.complexo, origem: x.origem, status: "aberta", ordem: base + i }))));
          })} />
        </TabsContent>
        <TabsContent value="cenarios">
          <AbaCenarios a={analise} e={entrada} mapa={mapa} p2={p2}
            salvarP2={(k, v) => { const { [k]: _, ...resto } = p2; fam({ premissas2: (v === null ? resto : { ...resto, [k]: v }) as never }); }}
            jaNoPlano={(id) => plano.some((x) => x.origem === `cenario:${id}`)}
            levar={(id, nome) => inserir("wealth_plano", { etapa: nome, origem: `cenario:${id}`, status: "aberta", ordem: prox(plano) })} />
        </TabsContent>

        <TabsContent value="plano">
          <Secao titulo="Etapas" acao={<Button size="sm" variant="outline" onClick={() => inserir("wealth_plano", { etapa: "Nova etapa", status: "aberta", ordem: prox(plano) })}><Plus className="h-4 w-4" />Nova etapa</Button>}>
            <ParaEstudar chave="estudar.plano" mapa={mapa} />
            {plano.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma etapa.</p> : plano.map((p) => {
              const up = (x: TablesUpdate<"wealth_plano">) => atualizar("wealth_plano", p.id, x);
              return (
                <div key={p.id} data-testid="linha-etapa" className={`mb-2 rounded-md border p-2 ${p.status === "descartada" ? "opacity-60" : ""}`}>
                  <div className="grid items-end gap-2 sm:grid-cols-[2fr_1.2fr_1fr_1.1fr_auto]">
                    <CampoAuto id={`p-e-${p.id}`} rotulo="Etapa" valor={p.etapa} validar={(v) => (v ? null : "Informe a etapa.")} aoSalvar={(v) => v && up({ etapa: v })} />
                    <CampoAuto id={`p-r-${p.id}`} rotulo="Responsável" valor={p.responsavel} aoSalvar={(v) => up({ responsavel: v })} />
                    <CampoAuto id={`p-p-${p.id}`} rotulo="Prazo" tipo="date" valor={p.prazo} aoSalvar={(v) => up({ prazo: v })} />
                    <SelectAuto id={`p-s-${p.id}`} rotulo="Status" valor={p.status} opcoes={STATUS_ETAPA} aoSalvar={(v) => v && up({ status: v })} />
                    <Remover aoConfirmar={() => remover("wealth_plano", p.id)} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-4">
                    <CaixaAuto id={`p-j-${p.id}`} rotulo="Jurídico" valor={p.juridico} aoSalvar={(v) => up({ juridico: v })} />
                    <CaixaAuto id={`p-c-${p.id}`} rotulo="Complexo" valor={p.complexo} aoSalvar={(v) => up({ complexo: v })} />
                    {p.origem && <span className="text-xs text-muted-foreground">Origem: {p.origem}</span>}
                    {p.tarefa_id ? <Badge variant="secondary">com tarefa</Badge>
                      : <Button size="sm" variant="outline" onClick={() => setTarefa({ rascunho: rascunhoDeFamilia(f.id, p), etapaId: p.id })}><ListPlus className="h-4 w-4" />Criar tarefa</Button>}
                  </div>
                </div>
              );
            })}
          </Secao>
          <Secao titulo="Eventos de vida">
            <p className="mb-2 text-xs text-muted-foreground"><Txt r={aviso("aviso.eventos_vida")} /></p>
            <NovoEvento adicionar={(data, texto) => inserir("wealth_eventos", { data, texto })} />
            {eventos.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Nenhum evento.</p> : (
              <ul className="mt-3 divide-y rounded-md border">{eventos.map((e) => (
                <li key={e.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2 text-sm">
                  <span className="whitespace-nowrap text-muted-foreground">{fmtData(e.data)}</span><span className="min-w-0">{e.texto}</span>
                  <Remover aoConfirmar={() => remover("wealth_eventos", e.id)} />
                </li>))}</ul>
            )}
          </Secao>
        </TabsContent>
      </Tabs>

      {tarefa && (
        <Suspense fallback={null}>
          <FormTarefa tarefa={null} rascunho={tarefa.rascunho} aoFechar={() => setTarefa(null)}
            aoCriar={async (id) => {
              if (tarefa.etapaId) checar(await supabase.from("wealth_plano").update({ tarefa_id: id }).eq("id", tarefa.etapaId));
              await Promise.all([qc.invalidateQueries({ queryKey: CHAVE_WEALTH }), qc.invalidateQueries({ queryKey: CHAVE_TAREFAS })]);
            }} />
        </Suspense>
      )}
    </>
  );
}

function Remover({ aoConfirmar }: { aoConfirmar: () => void }) {
  return <Confirmar gatilho={<Button size="icon" variant="ghost" aria-label="Remover linha"><Trash2 className="h-4 w-4" /></Button>}
    titulo="Remover linha?" descricao="Esta linha será apagada." acao="Remover" aoConfirmar={aoConfirmar} />;
}

function NovaAliquota({ existentes, adicionar }: { existentes: string[]; adicionar: (uf: string, pct: number) => void }) {
  const [erro, setErro] = useState<string | null>(null);
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const estado = String(fd.get("uf") ?? "").trim().toUpperCase();
    const pct = lerValor(String(fd.get("pct") ?? ""));
    const msg = validarUF(estado || "x") ?? (existentes.includes(estado) ? "UF já cadastrada." : null) ?? (pct === null || Number.isNaN(pct) ? "Informe a alíquota." : validarValor(pct));
    setErro(msg); if (msg || pct === null) return;
    adicionar(estado, pct); e.currentTarget.reset();
  }
  return (
    <form onSubmit={enviar} className="space-y-1">
      <div className="grid grid-cols-[4rem_minmax(0,1fr)_auto] items-end gap-1">
        <Input name="uf" aria-label="Nova UF" placeholder="UF" maxLength={2} />
        <Input name="pct" aria-label="Nova alíquota (%)" placeholder="%" />
        <Button type="submit" size="icon" variant="outline" aria-label="Adicionar alíquota"><Plus className="h-4 w-4" /></Button>
      </div>
      {erro && <p role="alert" className="text-xs text-destructive">{erro}</p>}
    </form>
  );
}

function NovoEvento({ adicionar }: { adicionar: (data: string | null, texto: string) => void }) {
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const texto = String(fd.get("texto") ?? "").trim(); if (!texto) return;
    adicionar(String(fd.get("data") ?? "") || null, texto); e.currentTarget.reset();
  }
  return (
    <form onSubmit={enviar} className="grid gap-2 sm:grid-cols-[10rem_minmax(0,1fr)_auto]">
      <Input name="data" type="date" aria-label="Data do evento" />
      <Input name="texto" aria-label="Evento" placeholder="Ex.: nascimento de neto, mudança de residência" />
      <Button type="submit" variant="outline"><Plus className="h-4 w-4" />Adicionar evento</Button>
    </form>
  );
}
