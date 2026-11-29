import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Pencil, Save } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { DadosOrganograma } from '@/lib/societario/organograma-query';
import { identidadeNoSocio } from '@/lib/societario/organograma';
import { posicoesModeloE01, resolverPosicoes, type PosicaoOrganograma } from '@/lib/societario/organograma-posicoes';
import { avisosLayout, posicionarOrganogramaVisual, type SocioComposicao } from '@/lib/societario/organograma-visual';
import { OrganogramaDiagrama } from './OrganogramaDiagrama';

export function EditorPosicoesOrganograma({ dados, composicao, documentos, incluirComposicao }: {
  dados: DadosOrganograma; composicao: Map<string, SocioComposicao[]>; documentos: boolean; incluirComposicao: boolean;
}) {
  const qc = useQueryClient();
  const [aberto,setAberto] = useState(false);
  const [rascunho,setRascunho] = useState<PosicaoOrganograma[]>([]);
  const [modeloAberto,setModeloAberto] = useState(false);
  const [selecionados,setSelecionados] = useState<Set<string>>(new Set());
  const [salvo,setSalvo] = useState(false);
  const padroes = useMemo(()=>resolverPosicoes(dados.grafo,dados.posicoes),[dados]);
  const layout = useMemo(()=>posicionarOrganogramaVisual(dados.grafo,false,{posicoes:rascunho.filter(p=>Number.isFinite(p.camada)&&Number.isFinite(p.coluna)),composicao,incluirDocumentos:documentos,incluirComposicao}),[dados.grafo,rascunho,composicao,documentos,incluirComposicao]);
  const avisos = useMemo(()=>avisosLayout(layout,true),[layout]);
  const aliases = new Map(dados.grafo.nos.map(n=>[n.id,[...dados.sociedades.filter(s=>s.id===n.id).flatMap(s=>[s.sigla,s.nome]),...dados.socios.filter(s=>!n.grupo && identidadeNoSocio(s)===n.id).map(s=>s.nome)]]));
  const modelo = posicoesModeloE01(dados.grafo,aliases);
  const salvar = useMutation({
    mutationFn: async (posicoes: PosicaoOrganograma[]) => {
      if (posicoes.some(p=>!Number.isFinite(p.camada) || !Number.isFinite(p.coluna))) throw new Error('Informe camada e coluna válidas em todos os nós.');
      const {error} = await supabase.from('organograma_posicoes').upsert(posicoes,{onConflict:'no_chave'});
      if(error) throw new Error('Não foi possível salvar as posições.');
    },
    onSuccess: async ()=> { await qc.invalidateQueries({queryKey:['organograma']}); setSalvo(true); },
  });
  function mudar(id:string,campo:'camada'|'coluna',valor:string) { setSalvo(false); setRascunho(ps=>ps.map(p=>p.no_chave===id?{...p,[campo]:valor===''?NaN:Number(valor)}:p)); }
  async function aplicarModelo() {
    const escolhidas = modelo.filter(p=>selecionados.has(p.no_chave));
    try { await salvar.mutateAsync(escolhidas); setRascunho(ps=>ps.map(p=>escolhidas.find(e=>e.no_chave===p.no_chave)??p)); setModeloAberto(false); } catch { /* visible mutation error */ }
  }
  return <>
    <Button variant="outline" onClick={()=>{setRascunho(padroes.map(({no_chave,camada,coluna})=>({no_chave,camada,coluna})));setSalvo(false);salvar.reset();setAberto(true);}} disabled={!dados.grafo.nos.length}><Pencil />Editar posições</Button>
    <Dialog open={aberto} onOpenChange={setAberto}><DialogContent className="max-h-[94vh] overflow-y-auto sm:max-w-[95vw]">
      <DialogHeader><DialogTitle>Posições do Organograma</DialogTitle><DialogDescription>Camada 0 corresponde ao topo. O modelo só substitui os nós confirmados.</DialogDescription></DialogHeader>
      <div className="flex flex-wrap gap-3"><Button variant="outline" onClick={()=>{setSelecionados(new Set(modelo.map(p=>p.no_chave)));setModeloAberto(true);}}>Aplicar posições do modelo E.01</Button><Button onClick={()=>salvar.mutate(rascunho)} disabled={salvar.isPending || rascunho.some(p=>!Number.isFinite(p.camada)||!Number.isFinite(p.coluna))}><Save />{salvar.isPending?'Salvando…':'Salvar'}</Button>{salvo&&<span role="status" className="flex items-center gap-1 text-sm text-primary"><Check />Posições salvas</span>}</div>
      {salvar.error&&<p role="alert" className="text-sm text-destructive">{salvar.error.message}</p>}
      {avisos.length>0&&<ul role="alert" className="text-sm text-destructive">{avisos.map((a,i)=><li key={i}>{a}</li>)}</ul>}
      <div className="grid gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className="max-h-[64vh] overflow-auto"><table className="w-full text-sm"><thead><tr className="text-left"><th>Nó</th><th>Camada</th><th>Coluna</th></tr></thead><tbody>{rascunho.map(p=>{const no=dados.grafo.nos.find(n=>n.id===p.no_chave);return <tr key={p.no_chave} className="border-b"><td className="py-3 pr-2">{no?.nome}{padroes.find(v=>v.no_chave===p.no_chave)?.padrao&&<small className="block text-muted-foreground">posição padrão</small>}</td><td><Input className="w-20" aria-label={`Camada de ${no?.nome}`} type="number" step="any" value={Number.isFinite(p.camada)?p.camada:''} onChange={e=>mudar(p.no_chave,'camada',e.target.value)} /></td><td><Input className="w-20" aria-label={`Coluna de ${no?.nome}`} type="number" step="any" value={Number.isFinite(p.coluna)?p.coluna:''} onChange={e=>mudar(p.no_chave,'coluna',e.target.value)} /></td></tr>})}</tbody></table></div>
        <div className="min-w-0 overflow-auto" aria-label="Prévia das posições"><OrganogramaDiagrama layout={layout} incluirDocumentos={documentos}/></div>
      </div>
    </DialogContent></Dialog>
    <Dialog open={modeloAberto} onOpenChange={setModeloAberto}><DialogContent className="max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>Confirmar modelo E.01</DialogTitle><DialogDescription>Somente os nós marcados terão suas posições gravadas ou substituídas.</DialogDescription></DialogHeader>
      {modelo.map(p=><label key={p.no_chave} className="flex items-center gap-3 text-sm"><Checkbox checked={selecionados.has(p.no_chave)} onCheckedChange={v=>setSelecionados(s=>{const novo=new Set(s);if(v)novo.add(p.no_chave);else novo.delete(p.no_chave);return novo;})}/><span>{dados.grafo.nos.find(n=>n.id===p.no_chave)?.nome}<small className="block text-muted-foreground">Camada {p.camada} · coluna {p.coluna}</small></span></label>)}
      {salvar.error&&<p role="alert" className="text-destructive">{salvar.error.message}</p>}
      <Button disabled={salvar.isPending||!selecionados.size} onClick={()=>void aplicarModelo()}><Check />Confirmar e gravar posições</Button>
    </DialogContent></Dialog>
  </>;
}
