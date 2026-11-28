import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  decidirLeituraIA,
  listarLeiturasArquivo,
  type ArquivoPainel,
  type LeituraIA,
} from "@/lib/societario/sharepoint-societario.functions";
import { camposRevisao } from "@/lib/societario/leitura-ia";
import { CHAVE_CONTRATOS_SOCIAIS } from "@/lib/societario/contratos-sociais";

export type DecisaoLeitura =
  | { acao: "cadastrar"; numero: number | null }
  | { acao: "copia"; numero: number }
  | { acao: "nao_e_ato"; motivo: string }
  | { acao: "descartar" };

const ROTULO_STATUS: Record<string, string> = {
  pendente_revisao: "pendente de revisão",
  aprovada: "aprovada",
  rejeitada: "rejeitada",
};

const ROTULO_MUDANCAS = [
  ["administracao", "Administração"],
  ["socios", "Sócios e quotas"],
  ["capital", "Capital"],
  ["objeto", "Objeto"],
  ["sede", "Sede"],
  ["prazo", "Prazo"],
] as const;

function dataHora(valor: string): string {
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? valor : new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(d);
}

export function RevisaoLeituraIA({
  arquivo,
  leitura,
  onFechar,
  onDecidido,
}: {
  arquivo: ArquivoPainel;
  leitura: LeituraIA;
  onFechar: () => void;
  onDecidido: (d: DecisaoLeitura) => void;
}) {
  const listar = useServerFn(listarLeiturasArquivo);
  const decidir = useServerFn(decidirLeituraIA);
  const queryClient = useQueryClient();
  const r = leitura.resultado;
  const [campos, setCampos] = useState(() => camposRevisao(r));
  const [numeroCopia, setNumeroCopia] = useState(r.possivel_duplicata_de !== null ? String(r.possivel_duplicata_de) : "");
  const [motivo, setMotivo] = useState(r.tipo_documento && !r.e_ato_societario ? r.tipo_documento : "");
  useEffect(() => setCampos(camposRevisao(leitura.resultado)), [leitura]);

  const historico = useQuery({
    queryKey: ["leituras-ia", arquivo.id],
    queryFn: () => listar({ data: { arquivoId: arquivo.id } }),
  });

  const decisao = useMutation({
    mutationFn: async (d: DecisaoLeitura) => {
      if (d.acao === "cadastrar") {
        const res = await decidir({ data: { leituraId: leitura.id, acao: "cadastrar", dados: campos } });
        return { acao: "cadastrar", numero: res.numero } as DecisaoLeitura;
      }
      if (d.acao === "copia") await decidir({ data: { leituraId: leitura.id, acao: "copia", dados: { numero: d.numero } } });
      else if (d.acao === "nao_e_ato") await decidir({ data: { leituraId: leitura.id, acao: "nao_e_ato", dados: { motivo: d.motivo } } });
      else await decidir({ data: { leituraId: leitura.id, acao: "descartar" } });
      return d;
    },
    onSuccess: (d) => {
      void queryClient.invalidateQueries({ queryKey: ["leituras-ia", arquivo.id] });
      if (d.acao === "cadastrar") void queryClient.invalidateQueries({ queryKey: CHAVE_CONTRATOS_SOCIAIS });
      onDecidido(d);
    },
  });

  const pendente = leitura.status === "pendente_revisao";
  const numeroCopiaValido = /^\d+$/u.test(numeroCopia.trim());
  const mudancas = ROTULO_MUDANCAS.filter(([k]) => r.mudancas[k].trim() && !/^n[aã]o consta$/iu.test(r.mudancas[k].trim()));

  return (
    <Dialog open onOpenChange={(aberto) => { if (!aberto && !decisao.isPending) onFechar(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Revisão da leitura por IA</DialogTitle>
          <DialogDescription className="break-words">{arquivo.nome}</DialogDescription>
        </DialogHeader>
        <p className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm font-medium text-primary">
          A IA pode errar nomes, quotas e datas. Confira no PDF antes de confirmar.
        </p>
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="ia-titulo">Título</Label>
              <Input id="ia-titulo" value={campos.titulo} onChange={(e) => setCampos((c) => ({ ...c, titulo: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="ia-registro">Data de registro</Label>
                <Input id="ia-registro" type="date" value={campos.data_registro} onChange={(e) => setCampos((c) => ({ ...c, data_registro: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ia-efeitos">Data de efeitos</Label>
                <Input id="ia-efeitos" type="date" value={campos.data_efeitos} onChange={(e) => setCampos((c) => ({ ...c, data_efeitos: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="ia-atos">Atos</Label>
              <Input id="ia-atos" value={campos.atos} onChange={(e) => setCampos((c) => ({ ...c, atos: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ia-resumo">Resumo</Label>
              <Textarea id="ia-resumo" rows={6} maxLength={600} value={campos.resumo} onChange={(e) => setCampos((c) => ({ ...c, resumo: e.target.value }))} />
            </div>
          </div>
          <div className="space-y-3 text-sm">
            <p><span className="font-medium">Tipo:</span> {r.tipo_documento || "não consta"} · {r.e_ato_societario ? "é ato societário" : "não parece ato societário"}</p>
            <p><span className="font-medium">Confiança:</span> {r.confianca}</p>
            {r.data_realizacao && <p><span className="font-medium">Realização:</span> {r.data_realizacao}</p>}
            <div><p className="font-medium">Resumo da IA</p><p className="whitespace-pre-wrap break-words text-muted-foreground">{r.resumo || "não consta"}</p></div>
            {r.observacoes && <div><p className="font-medium">Observações</p><p className="whitespace-pre-wrap break-words text-muted-foreground">{r.observacoes}</p></div>}
            {r.possivel_duplicata_de !== null && (
              <p className="rounded-md bg-muted/60 p-2 font-medium text-primary">
                Possível duplicata do ato {r.possivel_duplicata_de}{r.justificativa_duplicata ? `: ${r.justificativa_duplicata}` : ""}
              </p>
            )}
            <div>
              <p className="font-medium">Mudanças (somente consulta)</p>
              {mudancas.length === 0 ? <p className="text-muted-foreground">Nenhuma mudança indicada.</p> : (
                <ul className="mt-1 space-y-1 text-muted-foreground">
                  {mudancas.map(([k, rotulo]) => <li key={k} className="break-words"><span className="text-foreground">{rotulo}:</span> {r.mudancas[k]}</li>)}
                </ul>
              )}
              <p className="mt-1 text-xs text-muted-foreground">Aplicação ao cadastro da sociedade virá em etapa própria.</p>
            </div>
            {arquivo.webUrl && /^https?:\/\//iu.test(arquivo.webUrl) && (
              <a href={arquivo.webUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-accent underline-offset-2 hover:underline">Abrir no SharePoint</a>
            )}
          </div>
        </div>

        {decisao.error && <p role="alert" className="break-words text-sm text-destructive">{decisao.error.message}</p>}
        {pendente && (
          <div className="space-y-3 border-t pt-4">
            <div className="flex flex-wrap gap-2">
              <Button disabled={decisao.isPending || !campos.titulo.trim()} onClick={() => decisao.mutate({ acao: "cadastrar", numero: null })}>Cadastrar como ato</Button>
              <Button variant="outline" disabled={decisao.isPending} onClick={() => decisao.mutate({ acao: "descartar" })}>Descartar leitura</Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input aria-label="Número do ato copiado" className="h-9 w-24" inputMode="numeric" placeholder="Nº" value={numeroCopia} onChange={(e) => setNumeroCopia(e.target.value)} />
              <Button variant="outline" disabled={decisao.isPending || !numeroCopiaValido} onClick={() => decisao.mutate({ acao: "copia", numero: Number(numeroCopia.trim()) })}>
                É cópia do ato {numeroCopiaValido ? numeroCopia.trim() : "N"}
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input aria-label="Motivo de não ser ato" className="h-9 w-56" maxLength={200} placeholder="Motivo (ex.: documento de apoio)" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
              <Button variant="outline" disabled={decisao.isPending || !motivo.trim()} onClick={() => decisao.mutate({ acao: "nao_e_ato", motivo: motivo.trim() })}>Não é ato</Button>
            </div>
          </div>
        )}

        <div className="border-t pt-3">
          <p className="text-sm font-medium">Histórico de leituras</p>
          {historico.isPending ? <p className="text-xs text-muted-foreground">Carregando…</p> : (
            <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
              {(historico.data ?? []).map((h) => (
                <li key={h.id}>{dataHora(h.createdAt)} · {h.modelo} · {ROTULO_STATUS[h.status] ?? h.status}</li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
