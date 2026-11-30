import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Confirmar } from "@/components/societario/Comum";
import { alterarControleIA } from "@/lib/contratos/fase2.functions";
import { CHAVE_FASE2, fase2Query } from "@/lib/contratos/fase2-query";
import { IA_DESATIVADA } from "@/lib/contratos/fase2";

export function ConfiguracoesContratos() {
  const { data } = useSuspenseQuery(fase2Query);
  const [desejado, setDesejado] = useState<boolean | null>(null), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState("");
  const alterar = useServerFn(alterarControleIA), qc = useQueryClient();
  async function salvar() {
    if (desejado === null) return;
    setOcupado(true); setErro("");
    try { await alterar({ data: { habilitar: desejado, confirmado: true } }); await qc.invalidateQueries({ queryKey: CHAVE_FASE2 }); setDesejado(null); }
    catch { setErro("Não foi possível alterar a configuração de leitura."); }
    finally { setOcupado(false); }
  }
  return <main className="mx-auto max-w-4xl px-5 py-12">
    <h1 className="font-display text-3xl font-semibold text-primary">Configurações de contratos</h1>
    <section className="mt-8 space-y-4 border-y py-6">
      <label className="flex items-center justify-between gap-4 text-sm font-medium">Habilitar leitura por IA<Switch aria-label="Habilitar leitura por IA" checked={desejado ?? data.habilitada} disabled={ocupado} onCheckedChange={setDesejado} /></label>
      <p className="text-sm text-muted-foreground">{data.habilitada ? "Leitura por IA habilitada. Cada leitura consome créditos." : IA_DESATIVADA}</p>
      {desejado !== null && desejado !== data.habilitada && <div className="flex gap-2">
        <Button variant="outline" disabled={ocupado} onClick={() => setDesejado(null)}>Cancelar</Button>
        <Confirmar titulo={desejado ? "Habilitar leitura por IA?" : "Desabilitar leitura por IA?"} descricao={desejado ? "Ao habilitar, leituras individuais e em lote podem consumir créditos do workspace e enviar documentos à IA. Os contratos só mudam após aprovação humana." : "Novas leituras serão bloqueadas. Os resultados existentes continuam disponíveis para revisão."} acao="Confirmar" aoConfirmar={() => void salvar()} gatilho={<Button disabled={ocupado}>Salvar configuração</Button>} />
      </div>}
      {erro && <p role="alert" className="text-destructive">{erro}</p>}
    </section>
  </main>;
}