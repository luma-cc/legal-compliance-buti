import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Confirmar } from "@/components/societario/Comum";
import { CAMPOS_REVISAO, resultadoSchema, ROTULOS_REVISAO, type CampoRevisao } from "@/lib/contratos/fase2";
import { decidirLeituraContrato } from "@/lib/contratos/fase2.functions";
import { CHAVE_FASE2, type LeituraContrato } from "@/lib/contratos/fase2-query";
import { CHAVE_CONTRATOS, type Contrato, type DadosContratos } from "@/lib/contratos/contratos";

export function RevisaoContratoIA({ leitura, contrato, dados, fechar }: { leitura: LeituraContrato; contrato: Contrato; dados: DadosContratos; fechar: () => void }) {
  const [campos, setCampos] = useState<CampoRevisao[]>([]);
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState("");
  const decidir = useServerFn(decidirLeituraContrato), qc = useQueryClient();
  const parsed = resultadoSchema.safeParse(leitura.resultado);
  if (!parsed.success) return <Dialog open onOpenChange={fechar}><DialogContent><DialogHeader><DialogTitle>Revisão indisponível</DialogTitle></DialogHeader><p>O resultado não está disponível para revisão.</p></DialogContent></Dialog>;
  const resultado = parsed.data;
  const arquivos = dados.arquivos.filter((a) => a.contrato_id === contrato.id);
  const nomeArquivo = (id: string) => arquivos.find((a) => a.id === id)?.nome ?? "Documento";
  const atuais = (campo: CampoRevisao): string => {
    if (campo === "empresas") return dados.empresas.filter((e) => e.contrato_id === contrato.id).map((e) => dados.sociedades.find((s) => s.id === e.sociedade_id)?.sigla).filter(Boolean).join(", ");
    if (campo === "aditivos") return dados.aditivos.filter((a) => a.contrato_id === contrato.id).map((a) => `${a.data_texto ?? "—"} · ${a.quatro_palavras ?? "—"} · ${a.titulo ?? "—"} (${a.fonte ?? "—"})`).join("\n");
    if (campo === "arquivos") return arquivos.map((a) => `${a.nome ?? "Documento"} · ${a.tipo ?? "—"}`).join("\n");
    return String(contrato[campo] ?? "—");
  };
  const propostos = (campo: CampoRevisao): string => {
    if (campo === "empresas") return resultado.empresas.join(", ") || "não encontrado";
    if (campo === "aditivos") return resultado.aditivos.map((a) => `${a.data ?? "não encontrado"} · ${a.quatro_palavras ?? "não encontrado"} · ${a.titulo ?? "não encontrado"}`).join("\n") || "não encontrado";
    if (campo === "arquivos") return `${resultado.arquivo_principal ? `Principal: ${nomeArquivo(resultado.arquivo_principal)}\n` : "Principal: não encontrado\n"}${resultado.arquivos.map((a) => `${nomeArquivo(a.id)} · ${a.tipo}`).join("\n")}`;
    return String(resultado.campos[campo] ?? "não encontrado");
  };
  async function salvar(aprovar: boolean) {
    setOcupado(true); setErro("");
    try {
      await decidir({ data: { leituraId: leitura.id, aprovar, campos, confirmado: true } });
      await Promise.all([qc.invalidateQueries({ queryKey: CHAVE_FASE2 }), qc.invalidateQueries({ queryKey: CHAVE_CONTRATOS })]); fechar();
    } catch { setErro("Não foi possível aplicar a revisão. Atualize os dados e confira se o contrato mudou após a leitura."); }
    finally { setOcupado(false); }
  }
  const editavel = leitura.status === "pendente_revisao";
  return <Dialog open onOpenChange={(v) => { if (!v && !ocupado) fechar(); }}>
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
      <DialogHeader><DialogTitle>Revisão · {contrato.contraparte}</DialogTitle></DialogHeader>
      <p className="text-sm text-muted-foreground">{leitura.modelo} · {leitura.status.replaceAll("_", " ")}</p>
      <div className="overflow-x-auto"><Table>
        <TableHeader><TableRow><TableHead>Aplicar</TableHead><TableHead>Campo</TableHead><TableHead>Valor atual</TableHead><TableHead>Valor proposto</TableHead></TableRow></TableHeader>
        <TableBody>{CAMPOS_REVISAO.map((campo) => <TableRow key={campo}>
          <TableCell><input type="checkbox" aria-label={`Aplicar ${ROTULOS_REVISAO[campo]}`} disabled={!editavel || ocupado || (campo === "empresas" && !resultado.empresas.length) || (campo === "aditivos" && !resultado.aditivos.length)} checked={campos.includes(campo)} onChange={(e) => setCampos(e.target.checked ? [...campos, campo] : campos.filter((c) => c !== campo))} /></TableCell>
          <TableCell className="align-top">{ROTULOS_REVISAO[campo]}</TableCell>
          <TableCell className="max-w-sm whitespace-pre-wrap break-words align-top">{atuais(campo)}</TableCell>
          <TableCell className="max-w-sm whitespace-pre-wrap break-words align-top">{propostos(campo)}</TableCell>
        </TableRow>)}</TableBody>
      </Table></div>
      {resultado.nao_encontrados.length > 0 && <p className="text-sm text-muted-foreground">Não encontrado: {resultado.nao_encontrados.join("; ")}</p>}
      {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" disabled={ocupado} onClick={fechar}>Fechar</Button>
        {editavel && <>
          <Confirmar titulo="Rejeitar leitura?" descricao="O contrato permanece inalterado e a leitura fica no histórico." acao="Rejeitar" aoConfirmar={() => void salvar(false)} gatilho={<Button variant="outline" disabled={ocupado}>Rejeitar</Button>} />
          <Confirmar titulo="Aplicar campos selecionados?" descricao={`${campos.length} campo(s) marcado(s) serão aplicados. Empresas e aditivos só mudam se marcados. Nada será alterado no SharePoint.`} acao="Aprovar" aoConfirmar={() => void salvar(true)} gatilho={<Button disabled={ocupado || !campos.length}>Aprovar selecionados</Button>} />
        </>}
      </div>
    </DialogContent>
  </Dialog>;
}