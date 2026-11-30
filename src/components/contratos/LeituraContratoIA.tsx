import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { ScanText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { classeSelect, Confirmar } from "@/components/societario/Comum";
import { documentosElegiveis, IA_DESATIVADA } from "@/lib/contratos/fase2";
import { CHAVE_FASE2, fase2Query } from "@/lib/contratos/fase2-query";
import { executarLeituraContrato, prepararLeiturasContratos } from "@/lib/contratos/fase2.functions";
import type { Contrato, DadosContratos } from "@/lib/contratos/contratos";
import { RevisaoContratoIA } from "./RevisaoContratoIA";

export function LeituraContratoIA({ contrato, dados }: { contrato: Contrato; dados: DadosContratos }) {
  const { data } = useSuspenseQuery(fase2Query);
  const arquivos = documentosElegiveis(dados.arquivos.filter((a) => a.contrato_id === contrato.id));
  const [aberto, setAberto] = useState(false), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState("");
  const [principal, setPrincipal] = useState(arquivos.find((a) => a.tipo === "contrato")?.id ?? arquivos[0]?.id ?? "");
  const [selecionados, setSelecionados] = useState(arquivos.map((a) => a.id));
  const [revisao, setRevisao] = useState<string | null>(null);
  const preparar = useServerFn(prepararLeiturasContratos), executar = useServerFn(executarLeituraContrato), qc = useQueryClient();
  async function ler() {
    setOcupado(true); setErro("");
    try {
      const reservas = await preparar({ data: { modo: "individual", contratoId: contrato.id, principalId: principal, arquivoIds: selecionados, confirmado: true } });
      const reserva = reservas[0]; if (!reserva) throw new Error();
      await executar({ data: { leituraId: reserva.id } });
      await qc.invalidateQueries({ queryKey: CHAVE_FASE2 }); setAberto(false); setRevisao(reserva.id);
    } catch { setErro("Não foi possível concluir a leitura. Nenhum campo do contrato foi alterado; não haverá repetição automática."); await qc.invalidateQueries({ queryKey: CHAVE_FASE2 }); }
    finally { setOcupado(false); }
  }
  const leitura = data.leituras.find((l) => l.id === revisao);
  return <>
    <div className="space-y-1">
      <Button size="sm" variant="outline" disabled={!data.habilitada || !arquivos.length || ocupado} onClick={() => setAberto(true)}><ScanText className="h-4 w-4" />Ler com IA</Button>
      {!data.habilitada && <p className="text-xs text-muted-foreground">{IA_DESATIVADA}</p>}
      {data.habilitada && !arquivos.length && <p className="text-xs text-muted-foreground">Nenhum PDF disponível para leitura.</p>}
    </div>
    <Dialog open={aberto} onOpenChange={(v) => { if (!ocupado) setAberto(v); }}><DialogContent className="max-h-[85vh] overflow-y-auto">
      <DialogHeader><DialogTitle>Ler contrato · {contrato.codigo}</DialogTitle></DialogHeader>
      <label className="space-y-1 text-sm">Contrato principal<select className={classeSelect} aria-label="Contrato principal" value={principal} disabled={ocupado} onChange={(e) => { setPrincipal(e.target.value); setSelecionados((s) => [...new Set([...s, e.target.value])]); }}>{arquivos.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}</select></label>
      <fieldset className="space-y-2"><legend className="text-sm font-medium">Documentos para leitura</legend>{arquivos.map((a) => <label key={a.id} className="flex items-start gap-2 text-sm"><input type="checkbox" checked={selecionados.includes(a.id)} disabled={ocupado || a.id === principal} onChange={(e) => setSelecionados(e.target.checked ? [...selecionados, a.id] : selecionados.filter((id) => id !== a.id))} /><span className="break-words">{a.nome}</span></label>)}</fieldset>
      <p className="text-xs text-muted-foreground">Até 20 páginas por PDF, incluindo páginas escaneadas. A leitura consome créditos e só propõe alterações.</p>
      {contrato.dado_pessoal && <p className="text-sm text-muted-foreground">Este contrato contém dado pessoal; a leitura enviará os documentos selecionados à IA.</p>}
      {ocupado && <p role="status">Lendo documentos…</p>}{erro && <p role="alert" className="text-destructive">{erro}</p>}
      <Confirmar titulo="Confirmar leitura com IA?" descricao="A leitura dos PDFs selecionados consome créditos. Nenhum campo muda sem sua aprovação posterior." acao="Ler documentos" aoConfirmar={() => void ler()} gatilho={<Button disabled={ocupado || !selecionados.length || !principal || !data.habilitada}>Confirmar leitura</Button>} />
    </DialogContent></Dialog>
    {leitura && <RevisaoContratoIA leitura={leitura} contrato={contrato} dados={dados} fechar={() => setRevisao(null)} />}
  </>;
}