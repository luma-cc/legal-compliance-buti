import { useAbrirFicha } from "@/lib/abrir";
import { Suspense, useState } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Download, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatarData } from "@/lib/societario/contratos-sociais";
import { hojeSP } from "@/lib/societario/datas-sp";
import {
  CATEGORIAS, CHAVE_CONTRATOS, STATUS, TIPOS, contratosQuery, filtrarContratos, gerarCsv, indexar, situacaoContrato,
  type Contrato, type DadosContratos, type FiltrosContratos, type Indices,
} from "@/lib/contratos/contratos";
import { Confirmar, classeSelect } from "@/components/societario/Comum";
import { ROTULO_COMPLIANCE, ROTULO_RENOVACAO, SeloDadoPessoal, SeloStatus } from "./Comum";
import { GavetaContrato } from "./Gaveta";
import { FormContrato } from "./FormContrato";
import { RedeContratos } from "./RedeContratos";

/** Gaveta + formulário compartilhados pelas listas, painel e vencimentos. */
export function useDetalheContrato(dados: DadosContratos, ix: Indices, categoria?: string) {
  const qc = useQueryClient();
  const hoje = hojeSP();
  const [abertoId, setAbertoId] = useState<string | null>(null);
  const [form, setForm] = useState<{ contrato: Contrato | null; chave: number } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const atualizar = () => qc.invalidateQueries({ queryKey: CHAVE_CONTRATOS });
  const aberto = dados.contratos.find((c) => c.id === abertoId) ?? null;
  async function excluir(c: Contrato) {
    const r = await supabase.from("contratos").delete().eq("id", c.id);
    if (r.error) { setErro("Não foi possível excluir o contrato."); return; }
    setAbertoId(null); await atualizar();
  }
  const elemento = (
    <>
      {erro && <p role="alert" className="mt-4 text-sm text-destructive">{erro}</p>}
      <GavetaContrato contrato={aberto} dados={dados} ix={ix} hoje={hoje} aoFechar={() => setAbertoId(null)}
        editar={(c) => setForm({ contrato: c, chave: Date.now() })} excluir={(c) => void excluir(c)} />
      {form && (
        <FormContrato key={form.chave} aberto contrato={form.contrato} categoria={categoria} sociedades={dados.sociedades}
          empresasIniciais={form.contrato ? ix.empresasPor.get(form.contrato.id) ?? [] : []}
          aditivosIniciais={form.contrato ? ix.aditivosPor.get(form.contrato.id) ?? [] : []}
          aoFechar={() => setForm(null)} aoSalvar={() => { setForm(null); void atualizar(); }} />
      )}
    </>
  );
  return { abrir: setAbertoId, novo: () => setForm({ contrato: null, chave: Date.now() }), elemento };
}

function baixar(nome: string, conteudo: string) {
  const url = URL.createObjectURL(new Blob([`\uFEFF${conteudo}`], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = nome; a.click(); URL.revokeObjectURL(url);
}

export function ListaContratos({ titulo, descricao, categoria, filtros, mudar, abrir, limparAbrir }: {
  abrir?: string | undefined; limparAbrir?: () => void;
  titulo: string; descricao: string; categoria?: string; filtros: FiltrosContratos; mudar: (f: FiltrosContratos) => void;
}) {
  const { data } = useSuspenseQuery(contratosQuery);
  const hoje = hojeSP();
  const ix = indexar(data);
  const base = categoria ? data.contratos.filter((c) => c.categoria === categoria) : data.contratos;
  const lista = filtrarContratos(base, filtros, ix, hoje);
  const det = useDetalheContrato(data, ix, categoria);
  const ficha = useAbrirFicha(abrir, base.map((c) => c.id), det.abrir, limparAbrir);
  const [pessoais, setPessoais] = useState(false);
  const temPessoal = lista.some((c) => c.dado_pessoal);
  const set = (p: Partial<FiltrosContratos>) => mudar({ ...filtros, ...p });
  const exportar = (incluir: boolean) => baixar(`contratos_${categoria ?? "todos"}_${hoje}.csv`, gerarCsv(lista, ix, hoje, incluir));
  const internas = data.sociedades.filter((s) => !s.externa);

  return (
    <main className="mx-auto max-w-7xl px-5 py-12">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-semibold text-primary">{titulo}</h1>
          <p className="mt-2 text-muted-foreground">{descricao}</p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {pessoais && temPessoal ? (
            <Confirmar titulo="Exportar com dados pessoais?" descricao="O arquivo incluirá nomes e documentos de clientes pessoa física. Guarde-o com cuidado (LGPD)." acao="Exportar"
              aoConfirmar={() => exportar(true)} gatilho={<Button variant="outline"><Download className="h-4 w-4" />Exportar CSV</Button>} />
          ) : <Button variant="outline" onClick={() => exportar(false)}><Download className="h-4 w-4" />Exportar CSV</Button>}
          <Button onClick={det.novo}><Plus className="h-4 w-4" />Novo contrato</Button>
        </div>
      </div>
      <label className="mt-2 flex items-center justify-end gap-2 text-xs text-muted-foreground">
        <input type="checkbox" checked={pessoais} onChange={(e) => setPessoais(e.target.checked)} />Incluir dados pessoais no CSV
      </label>

      {ficha.aviso && <p role="status" className="mt-4 rounded-md border border-amber-400/60 bg-amber-50 px-3 py-2 text-sm dark:bg-amber-950/30">{ficha.aviso}</p>}
      <Suspense fallback={<p className="mt-4 text-sm text-muted-foreground" role="status">Carregando controles da rede…</p>}><RedeContratos categoria={categoria} dados={data} /></Suspense>

      <div className="mt-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
        <Input className="lg:col-span-2" placeholder="Buscar contraparte, objeto, resumo…" aria-label="Buscar" value={filtros.busca ?? ""} onChange={(e) => set({ busca: e.target.value || undefined })} />
        <select aria-label="Empresa" className={classeSelect} value={filtros.empresa ?? ""} onChange={(e) => set({ empresa: e.target.value || undefined })}>
          <option value="">Todas as empresas</option>{internas.map((s) => <option key={s.id} value={s.id}>{s.sigla}</option>)}
        </select>
        <select aria-label="Status" className={classeSelect} value={filtros.status ?? ""} onChange={(e) => set({ status: e.target.value || undefined })}>
          <option value="">Todos os status</option>{STATUS.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select aria-label="Tipo" className={classeSelect} value={filtros.tipo ?? ""} onChange={(e) => set({ tipo: e.target.value || undefined })}>
          <option value="">Todos os tipos</option>{TIPOS.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select aria-label="Compliance" className={classeSelect} value={filtros.compliance ?? ""} onChange={(e) => set({ compliance: e.target.value || undefined })}>
          <option value="">Compliance: todos</option><option value="sim">Aprovado</option><option value="pendente">Pendente</option><option value="nao">Não aprovado</option><option value="pendente_calc">Pendência (sem aprovação)</option>
        </select>
      </div>
      <div className="mt-2 flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" checked={!!filtros.revisar} onChange={(e) => set({ revisar: e.target.checked || undefined })} />A revisar</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={!!filtros.semdoc} onChange={(e) => set({ semdoc: e.target.checked || undefined })} />Sem documento</label>
        <span className="text-muted-foreground">{lista.length} de {base.length} contrato(s)</span>
      </div>

      {base.length === 0 ? <p className="mt-10 text-muted-foreground">Nenhum contrato cadastrado ainda.</p> : (
        <div className="mt-4 overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader><TableRow>
              <TableHead>Contraparte e objeto</TableHead>{!categoria && <TableHead>Categoria</TableHead>}<TableHead>Tipo</TableHead><TableHead>Empresas</TableHead>
              <TableHead>Vencimento</TableHead><TableHead>Renovação</TableHead><TableHead>Status</TableHead><TableHead>Compliance</TableHead><TableHead className="text-right">Aditivos</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {lista.map((c) => {
                const s = situacaoContrato(c, hoje);
                return (
                  <TableRow key={c.id} className="cursor-pointer" onClick={() => det.abrir(c.id)}>
                    <TableCell className="max-w-xs">
                      <button type="button" className="text-left font-medium text-primary hover:underline">{c.contraparte}</button>
                      {c.dado_pessoal && <span className="ml-2"><SeloDadoPessoal /></span>}
                      {c.novo_rede && <span className="ml-2 text-xs font-medium text-primary">Novo da rede</span>}
                      {c.objeto && <p className="truncate text-xs text-muted-foreground">{c.objeto}</p>}
                    </TableCell>
                    {!categoria && <TableCell>{CATEGORIAS.find((x) => x.id === c.categoria)?.titulo ?? c.categoria}</TableCell>}
                    <TableCell>{c.tipo}</TableCell>
                    <TableCell>{(ix.empresasPor.get(c.id) ?? []).map((id) => ix.sociedadePor.get(id)?.sigla).join(", ") || "—"}</TableCell>
                    <TableCell className="whitespace-nowrap">{c.vencimento_tipo === "indeterminado" ? "Indeterminado" : formatarData(s.fimPeriodo)}</TableCell>
                    <TableCell>{c.renovacao ? ROTULO_RENOVACAO[c.renovacao] ?? c.renovacao : "—"}</TableCell>
                    <TableCell><SeloStatus status={s.status} /></TableCell>
                    <TableCell>{c.compliance_aprovado ? ROTULO_COMPLIANCE[c.compliance_aprovado] : "—"}</TableCell>
                    <TableCell className="text-right">{ix.aditivosPor.get(c.id)?.length ?? 0}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
      {det.elemento}
    </main>
  );
}
