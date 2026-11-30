import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { FolderSync, Search, ScanText, Tags, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Confirmar } from "@/components/societario/Comum";
import { categoriaSchema, IA_DESATIVADA } from "@/lib/contratos/fase2";
import { CHAVE_FASE2, fase2Query } from "@/lib/contratos/fase2-query";
import { CHAVE_CONTRATOS, type DadosContratos } from "@/lib/contratos/contratos";
import { buscarContrapartesNovas, cadastrarContrapartesNovas, cancelarReservasContratos, executarLeituraContrato, prepararLeiturasContratos, previaLeituraLote, verificarPastasContratos, previaReclassificarArquivos, aplicarReclassificacaoArquivos, desfazerReclassificacaoArquivos } from "@/lib/contratos/fase2.functions";
import { RevisaoContratoIA } from "./RevisaoContratoIA";

type Novas = Awaited<ReturnType<typeof buscarContrapartesNovas>>;
type Verificacao = Awaited<ReturnType<typeof verificarPastasContratos>>;
type Reclass = Awaited<ReturnType<typeof previaReclassificarArquivos>>;
type Previa = Awaited<ReturnType<typeof previaLeituraLote>>;

export function RedeContratos({ categoria, dados }: { categoria?: string | undefined; dados: DadosContratos }) {
  const { data } = useSuspenseQuery(fase2Query), qc = useQueryClient();
  const cat = categoriaSchema.safeParse(categoria);
  const verificar = useServerFn(verificarPastasContratos), buscar = useServerFn(buscarContrapartesNovas), cadastrar = useServerFn(cadastrarContrapartesNovas);
  const previa = useServerFn(previaLeituraLote), preparar = useServerFn(prepararLeiturasContratos), executar = useServerFn(executarLeituraContrato), cancelar = useServerFn(cancelarReservasContratos);
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState(""), [mensagem, setMensagem] = useState("");
  const [novas, setNovas] = useState<Novas | null>(null), [selecionadas, setSelecionadas] = useState<string[]>([]), [resultado, setResultado] = useState<Verificacao | null>(null);
  const [loteAberto, setLoteAberto] = useState(false), [pessoais, setPessoais] = useState(false), [pessoaisConfirmados, setPessoaisConfirmados] = useState(false), [lote, setLote] = useState<Previa | null>(null);
  const [revisaoId, setRevisaoId] = useState<string | null>(null);
  const prevReclass = useServerFn(previaReclassificarArquivos), aplicarReclass = useServerFn(aplicarReclassificacaoArquivos), desfazerReclass = useServerFn(desfazerReclassificacaoArquivos);
  const [reclass, setReclass] = useState<Reclass | null>(null), [desfazerAberto, setDesfazerAberto] = useState(false);
  const podeDesfazer = dados.arquivos.some((a) => a.reclassificado_em);
  const filtro = cat.success ? { categoria: cat.data } : {};
  async function operar(acao: () => Promise<void>) {
    setOcupado(true); setErro(""); setMensagem("");
    try { await acao(); } catch { setErro("Não foi possível concluir a operação. Nenhuma leitura será repetida automaticamente."); }
    finally { setOcupado(false); }
  }
  async function conferirPastas() {
    await operar(async () => { setResultado(await verificar({ data: filtro })); await qc.invalidateQueries({ queryKey: CHAVE_CONTRATOS }); });
  }
  async function buscarNovas() { await operar(async () => { const r = await buscar({ data: filtro }); setNovas(r); setSelecionadas([]); }); }
  async function salvarNovas() {
    await operar(async () => { const r = await cadastrar({ data: { ...filtro, uris: selecionadas, confirmado: true } }); setMensagem(`${r.criadas} contraparte(s) cadastrada(s) para revisão.`); setNovas(null); await qc.invalidateQueries({ queryKey: CHAVE_CONTRATOS }); });
  }
  async function verReclassificacao() { await operar(async () => { setReclass(await prevReclass({ data: filtro })); }); }
  async function confirmarReclassificacao() {
    await operar(async () => { const r = await aplicarReclass({ data: { ...filtro, confirmado: true } }); setReclass(null); setMensagem(`${r.alterados} arquivo(s) reclassificado(s). Nada foi apagado.`); await qc.invalidateQueries({ queryKey: CHAVE_CONTRATOS }); });
  }
  async function confirmarDesfazer() {
    await operar(async () => { const r = await desfazerReclass({ data: { confirmado: true } }); setDesfazerAberto(false); setMensagem(`${r.restaurados} arquivo(s) voltaram ao tipo anterior.`); await qc.invalidateQueries({ queryKey: CHAVE_CONTRATOS }); });
  }
  async function atualizarPrevia(incluir: boolean) {
    if (!cat.success) return;
    await operar(async () => { setLote(await previa({ data: { categoria: cat.data, incluirPessoais: incluir } })); });
  }
  async function rodarLote() {
    if (!cat.success || !lote) return;
    await operar(async () => {
      const reservas = await preparar({ data: { modo: "lote", categoria: cat.data, contratoIds: lote.contratos.map((c) => c.id), incluirPessoais: pessoais, pessoaisConfirmados, confirmado: true } });
      let concluidas = 0;
      try {
        for (const r of reservas) {
          setMensagem(`Lendo ${concluidas + 1} de ${reservas.length} contrato(s)…`);
          await executar({ data: { leituraId: r.id } }); concluidas++;
          await qc.invalidateQueries({ queryKey: CHAVE_FASE2 });
        }
        setMensagem(`${concluidas} leitura(s) aguardando revisão.`); setLoteAberto(false); setLote(null);
      } catch {
        await cancelar({ data: { ids: reservas.map((r) => r.id) } });
        setMensagem(`${concluidas} leitura(s) concluída(s); o restante do lote foi interrompido.`);
        throw new Error();
      } finally { await qc.invalidateQueries({ queryKey: CHAVE_FASE2 }); }
    });
  }
  const leituras = data.leituras.filter((l) => l.processamento === "concluido" && dados.contratos.some((c) => c.id === l.contrato_id && (!categoria || c.categoria === categoria)));
  const reservaAtiva = data.leituras.some((l) => ["reservado", "lendo"].includes(l.processamento));
  const revisao = leituras.find((l) => l.id === revisaoId), contratoRevisao = dados.contratos.find((c) => c.id === revisao?.contrato_id);
  const totais = resultado?.resultados.reduce((t, r) => ({ encontrados: t.encontrados + (r.contadores?.encontrados ?? 0), novos: t.novos + (r.contadores?.novos ?? 0), sumidos: t.sumidos + (r.contadores?.sumidos ?? 0), semAlteracao: t.semAlteracao + (r.contadores?.semAlteracao ?? 0), atualizados: t.atualizados + (r.contadores?.atualizados ?? 0) }), { encontrados: 0, novos: 0, sumidos: 0, semAlteracao: 0, atualizados: 0 });
  return <section className="mt-6 space-y-3 border-y py-4">
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" disabled={ocupado} onClick={() => void conferirPastas()}><FolderSync className="h-4 w-4" />Verificar pastas</Button>
      <Button variant="outline" disabled={ocupado} onClick={() => void buscarNovas()}><Search className="h-4 w-4" />Buscar contrapartes novas</Button>
      <Button variant="outline" disabled={ocupado} onClick={() => void verReclassificacao()}><Tags className="h-4 w-4" />Reclassificar arquivos já ligados</Button>
      {podeDesfazer && <Button variant="ghost" disabled={ocupado} onClick={() => setDesfazerAberto(true)}><Undo2 className="h-4 w-4" />Desfazer reclassificação</Button>}
      {categoria && <Button variant="outline" disabled={!data.habilitada || ocupado || reservaAtiva} onClick={() => { setLoteAberto(true); setPessoais(false); setPessoaisConfirmados(false); void atualizarPrevia(false); }}><ScanText className="h-4 w-4" />Ler lote</Button>}
    </div>
    {!data.habilitada && <p className="text-xs text-muted-foreground">{IA_DESATIVADA}</p>}
    {ocupado && <p role="status" className="text-sm">{mensagem || "Consultando…"}</p>}
    {!ocupado && mensagem && <p role="status" className="text-sm">{mensagem}</p>}
    {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
    {resultado && totais && <details open className="space-y-2">
      <summary className="cursor-pointer text-sm font-medium">Resultado da verificação de pastas</summary>
      <p className="text-sm">Encontrados: {totais.encontrados} · Novos: {totais.novos} · Sumidos: {totais.sumidos} · Sem alteração: {totais.semAlteracao} · Links/arquivos atualizados: {totais.atualizados}</p>
      <p className="text-xs text-muted-foreground">{resultado.semPasta} contrato(s) sem pasta informada.</p>
      <ul className="divide-y text-xs">{resultado.resultados.map((r) => <li key={r.contratoId} className="py-2">{r.codigo} · {r.erro ? "Falha na consulta ou na gravação; confira novamente." : `Encontrados ${r.contadores?.encontrados} · Novos ${r.contadores?.novos} · Sumidos ${r.contadores?.sumidos} · Sem alteração ${r.contadores?.semAlteracao} · Atualizados ${r.contadores?.atualizados}`}</li>)}</ul>
    </details>}
    {leituras.length > 0 && <details open className="border-t pt-3"><summary className="cursor-pointer text-sm font-medium">Leituras de contratos · {leituras.filter((l) => l.status === "pendente_revisao").length} pendente(s) de revisão</summary>
      <ul className="mt-2 divide-y">{leituras.map((l) => <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><span>{dados.contratos.find((c) => c.id === l.contrato_id)?.codigo} · {l.status.replaceAll("_", " ")}</span><Button size="sm" variant="outline" onClick={() => setRevisaoId(l.id)}>{l.status === "pendente_revisao" ? "Revisar" : "Consultar"}</Button></li>)}</ul>
    </details>}
    {reservaAtiva && !ocupado && <p className="text-xs text-muted-foreground">Há uma leitura reservada ou em andamento. Leituras interrompidas não são repetidas automaticamente.</p>}
    <Dialog open={reclass !== null} onOpenChange={(v) => { if (!v && !ocupado) setReclass(null); }}><DialogContent className="sm:max-w-lg">
      <DialogHeader><DialogTitle>Prévia da reclassificação</DialogTitle></DialogHeader>
      {reclass && <div className="space-y-3 text-sm">
        <p>{reclass.total} arquivo(s) mudam de tipo; {reclass.viramOutro} passam a "outro". Nenhum arquivo é apagado e o tipo anterior fica guardado para desfazer.</p>
        {reclass.total > 0 && <table className="w-full text-xs"><thead><tr className="text-left text-muted-foreground"><th>Categoria</th><th>Mudam</th><th>Viram "outro"</th></tr></thead>
          <tbody>{Object.entries(reclass.porCategoria).map(([c, v]) => <tr key={c} className="border-t"><td className="py-1">{c === "distribuicao" ? "Asset" : c}</td><td>{v.mudam}</td><td>{v.viramOutro}</td></tr>)}</tbody></table>}
        {reclass.pastasFalharam > 0 && <p className="text-xs text-muted-foreground">{reclass.pastasFalharam} pasta(s) não puderam ser consultadas; seus arquivos foram avaliados só pelo nome.</p>}
        <div className="flex justify-end gap-2"><Button variant="outline" disabled={ocupado} onClick={() => setReclass(null)}>Cancelar</Button><Button disabled={ocupado || reclass.total === 0} onClick={() => void confirmarReclassificacao()}>Confirmar reclassificação</Button></div>
      </div>}
    </DialogContent></Dialog>
    <Dialog open={desfazerAberto} onOpenChange={(v) => { if (!ocupado) setDesfazerAberto(v); }}><DialogContent className="sm:max-w-md">
      <DialogHeader><DialogTitle>Desfazer reclassificação</DialogTitle></DialogHeader>
      <p className="text-sm">Todos os arquivos reclassificados voltam ao tipo anterior.</p>
      <div className="flex justify-end gap-2"><Button variant="outline" disabled={ocupado} onClick={() => setDesfazerAberto(false)}>Cancelar</Button><Button disabled={ocupado} onClick={() => void confirmarDesfazer()}>Desfazer</Button></div>
    </DialogContent></Dialog>
    <Dialog open={novas !== null} onOpenChange={(v) => { if (!v && !ocupado) setNovas(null); }}><DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader><DialogTitle>Revisar contrapartes novas</DialogTitle></DialogHeader>
      {novas?.falhas.map((f) => <p key={f} role="alert" className="text-sm text-destructive">{f}</p>)}
      {!novas?.novas.length && <p>Nenhuma contraparte nova encontrada nas pastas consultadas.</p>}
      {novas?.novas.map((p) => <label key={p.uri} className="flex items-start gap-2 text-sm"><input type="checkbox" checked={selecionadas.includes(p.uri)} disabled={ocupado} onChange={(e) => setSelecionadas(e.target.checked ? [...selecionadas, p.uri] : selecionadas.filter((u) => u !== p.uri))} /><span className="min-w-0 break-words">{p.nome}<span className="block text-xs text-muted-foreground">{p.caminho} · {p.tipo} · {p.empresa ? `Empresa sugerida: ${p.empresa}` : "Empresa a confirmar"}</span></span></label>)}
      <Confirmar titulo="Cadastrar contrapartes selecionadas?" descricao="Serão criados contratos marcados como novos para revisão, com empresas ainda não confirmadas. Nenhum arquivo do SharePoint será alterado." acao="Cadastrar" aoConfirmar={() => void salvarNovas()} gatilho={<Button disabled={ocupado || !selecionadas.length}>Cadastrar selecionadas ({selecionadas.length})</Button>} />
    </DialogContent></Dialog>
    <Dialog open={loteAberto} onOpenChange={(v) => { if (!ocupado) setLoteAberto(v); }}><DialogContent>
      <DialogHeader><DialogTitle>Prévia do lote de leitura</DialogTitle></DialogHeader>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={pessoais} disabled={ocupado} onChange={(e) => { setPessoais(e.target.checked); setPessoaisConfirmados(false); setLote(null); if (!e.target.checked) void atualizarPrevia(false); }} />Incluir contratos com dado pessoal</label>
      {pessoais && !pessoaisConfirmados && <Confirmar titulo="Incluir contratos com dado pessoal?" descricao="Os documentos podem conter nomes, CPFs e outros dados pessoais. Ao iniciar o lote, esses documentos serão enviados à IA para leitura, consumindo créditos." acao="Incluir" aoConfirmar={() => { setPessoaisConfirmados(true); void atualizarPrevia(true); }} gatilho={<Button variant="outline">Confirmar inclusão de dados pessoais</Button>} />}
      {lote && <><p>{lote.contratos.length} contrato(s) · {lote.documentos} documento(s) seriam lidos.</p><ul className="text-sm">{lote.contratos.map((c) => <li key={c.id}>{c.codigo}</li>)}</ul></>}
      <p className="text-xs text-muted-foreground">Máximo de 10 contratos por clique, sem análise anterior primeiro. Até 20 páginas de cada PDF. Esta prévia não usa IA.</p>
      {ocupado && <p role="status">{mensagem || "Consultando prévia…"}</p>}
      {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
      <Confirmar titulo="Iniciar leitura do lote?" descricao={`${lote?.contratos.length ?? 0} contrato(s) e ${lote?.documentos ?? 0} documento(s) serão lidos. A leitura consome créditos; nada muda sem aprovação posterior.`} acao="Ler lote" aoConfirmar={() => void rodarLote()} gatilho={<Button disabled={ocupado || !data.habilitada || !lote?.contratos.length || (pessoais && !pessoaisConfirmados)}>Confirmar lote</Button>} />
    </DialogContent></Dialog>
    {revisao && contratoRevisao && <RevisaoContratoIA key={revisao.id} leitura={revisao} contrato={contratoRevisao} dados={dados} fechar={() => setRevisaoId(null)} />}
  </section>;
}