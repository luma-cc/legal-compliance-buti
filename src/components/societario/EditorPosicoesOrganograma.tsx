import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Pencil, Redo2, RotateCcw, Save, Undo2, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { DadosOrganograma } from '@/lib/societario/organograma-query';
import { identidadeNoSocio } from '@/lib/societario/organograma';
import { posicoesModeloE01, resolverPosicoes, type PosicaoOrganograma } from '@/lib/societario/organograma-posicoes';
import { avisosLayout, classificarAvisosEditor, posicionarOrganogramaVisual, type LayoutOrganograma, type SocioComposicao } from '@/lib/societario/organograma-visual';
import { desfazer, iniciarHistorico, moverPorTeclado, posicaoArrastada, refazer, registrar, type Historico } from '@/lib/societario/organograma-arraste';
import { OrganogramaDiagrama } from './OrganogramaDiagrama';

type Modo = 'nome' | 'documento' | 'composicao';
const MODOS: { valor: Modo; rotulo: string }[] = [{ valor: 'nome', rotulo: 'Só nome' }, { valor: 'documento', rotulo: 'Com CPF/CNPJ' }, { valor: 'composicao', rotulo: 'Com composição' }];
type Arraste = { id: string; x: number; y: number; inicial: PosicaoOrganograma; layout: LayoutOrganograma; atual: PosicaoOrganograma };
const valida = (p: PosicaoOrganograma) => Number.isFinite(p.camada) && Number.isFinite(p.coluna);

export function EditorPosicoesOrganograma({ dados, composicao }: {
  dados: DadosOrganograma; composicao: Map<string, SocioComposicao[]>; documentos?: boolean; incluirComposicao?: boolean;
}) {
  const qc = useQueryClient();
  const [aberto,setAberto] = useState(false);
  const [hist,setHist] = useState<Historico<PosicaoOrganograma[]>>(iniciarHistorico([]));
  const [modo,setModo] = useState<Modo>('composicao');
  const [arraste,setArraste] = useState<Arraste | null>(null);
  const [selecionado,setSelecionado] = useState<string | null>(null);
  const [modeloAberto,setModeloAberto] = useState(false);
  const [selecionados,setSelecionados] = useState<Set<string>>(new Set());
  const [salvo,setSalvo] = useState(false);
  const arrasteRef = useRef<Arraste | null>(null);
  const salvas = useMemo(()=>resolverPosicoes(dados.grafo,dados.posicoes).map(({no_chave,camada,coluna})=>({no_chave,camada,coluna})),[dados]);
  const padroes = useMemo(()=>new Set(resolverPosicoes(dados.grafo,dados.posicoes).filter(p=>p.padrao).map(p=>p.no_chave)),[dados]);
  const rascunho = hist.presente;
  const visiveis = useMemo(()=>rascunho.map(p=>arraste && p.no_chave===arraste.id ? arraste.atual : p).filter(valida),[rascunho,arraste]);
  const layout = useMemo(()=>posicionarOrganogramaVisual(dados.grafo,false,{posicoes:visiveis,composicao,incluirDocumentos:modo!=='nome',incluirComposicao:modo==='composicao'}),[dados.grafo,visiveis,composicao,modo]);
  const avisos = useMemo(()=>classificarAvisosEditor(avisosLayout(layout,true)),[layout]);
  const aliases = new Map(dados.grafo.nos.map(n=>[n.id,[...dados.sociedades.filter(s=>s.id===n.id).flatMap(s=>[s.sigla,s.nome]),...dados.socios.filter(s=>!n.grupo && identidadeNoSocio(s)===n.id).map(s=>s.nome)]]));
  const modelo = posicoesModeloE01(dados.grafo,aliases);
  const alterado = JSON.stringify(rascunho)!==JSON.stringify(salvas);
  const salvar = useMutation({
    mutationFn: async (posicoes: PosicaoOrganograma[]) => {
      if (posicoes.some(p=>!valida(p))) throw new Error('Informe camada e coluna válidas em todos os nós.');
      const {error} = await supabase.from('organograma_posicoes').upsert(posicoes,{onConflict:'no_chave'});
      if(error) throw new Error('Não foi possível salvar as posições.');
    },
    onSuccess: async ()=> { await qc.invalidateQueries({queryKey:['organograma']}); setSalvo(true); },
  });
  function aplicar(novas: PosicaoOrganograma[]) { setSalvo(false); setHist(h=>registrar(h,novas)); }
  function substituir(p: PosicaoOrganograma) { aplicar(rascunho.map(r=>r.no_chave===p.no_chave?p:r)); }
  function mudar(id:string,campo:'camada'|'coluna',valor:string) { const atual=rascunho.find(p=>p.no_chave===id); if(atual) substituir({...atual,[campo]:valor===''?NaN:Number(valor)}); }
  function pressionar(id: string, e: PointerEvent<HTMLDivElement>) {
    const inicial = rascunho.find(p=>p.no_chave===id); if (!inicial || !valida(inicial) || e.button>0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId); e.currentTarget.focus();
    const novo = { id, x: e.clientX, y: e.clientY, inicial, layout, atual: inicial };
    arrasteRef.current = novo; setArraste(novo); setSelecionado(id);
  }
  useEffect(()=>{
    if (!arraste) return;
    let quadro = 0;
    const mover = (e: globalThis.PointerEvent) => { const a = arrasteRef.current; if (!a) return; cancelAnimationFrame(quadro); quadro = requestAnimationFrame(()=>{ const atual = posicaoArrastada(a.layout,a.inicial,e.clientX-a.x,e.clientY-a.y,false); arrasteRef.current={...a,atual}; setArraste(arrasteRef.current); }); };
    const soltar = (e: globalThis.PointerEvent) => { cancelAnimationFrame(quadro); const a = arrasteRef.current; arrasteRef.current=null; setArraste(null); if (!a) return; const final = posicaoArrastada(a.layout,a.inicial,e.clientX-a.x,e.clientY-a.y); if (final.camada!==a.inicial.camada||final.coluna!==a.inicial.coluna) substituir(final); };
    window.addEventListener('pointermove',mover); window.addEventListener('pointerup',soltar); window.addEventListener('pointercancel',soltar);
    return ()=>{ cancelAnimationFrame(quadro); window.removeEventListener('pointermove',mover); window.removeEventListener('pointerup',soltar); window.removeEventListener('pointercancel',soltar); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[arraste?.id]);
  function teclar(id: string, e: KeyboardEvent<HTMLDivElement>) {
    const atual = rascunho.find(p=>p.no_chave===id); if (!atual || !valida(atual)) return;
    const novo = moverPorTeclado(atual,e.key,e.shiftKey); if (!novo) return;
    e.preventDefault(); substituir(novo);
  }
  function teclasGlobais(e: KeyboardEvent<HTMLDivElement>) {
    if (!(e.ctrlKey||e.metaKey) || e.key.toLowerCase()!=='z') return;
    e.preventDefault(); setHist(h=>e.shiftKey?refazer(h):desfazer(h));
  }
  function abrir() { setHist(iniciarHistorico(salvas)); setSalvo(false); salvar.reset(); setSelecionado(null); setModo('composicao'); setAberto(true); }
  function confirmarModelo() { const escolhidas = modelo.filter(p=>selecionados.has(p.no_chave)); aplicar(rascunho.map(p=>escolhidas.find(e=>e.no_chave===p.no_chave)??p)); setModeloAberto(false); }
  return <>
    <Button variant="outline" onClick={abrir} disabled={!dados.grafo.nos.length}><Pencil />Editar posições</Button>
    <Dialog open={aberto} onOpenChange={setAberto}><DialogContent className="max-h-[94vh] overflow-y-auto sm:max-w-[95vw]" onKeyDown={teclasGlobais}>
      <DialogHeader><DialogTitle>Posições do Organograma</DialogTitle><DialogDescription>Arraste os cartões ou use as setas (Shift = 0,5). Posições em camada/coluna, com grade de 0,1. Nada é gravado até clicar em Salvar.</DialogDescription></DialogHeader>
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={()=>salvar.mutate(rascunho)} disabled={salvar.isPending || rascunho.some(p=>!valida(p))}><Save />{salvar.isPending?'Salvando…':'Salvar'}</Button>
        <Button variant="outline" onClick={()=>setAberto(false)}><X />Cancelar</Button>
        <Button variant="outline" onClick={()=>setHist(desfazer)} disabled={!hist.passado.length}><Undo2 />Desfazer</Button>
        <Button variant="outline" onClick={()=>setHist(refazer)} disabled={!hist.futuro.length}><Redo2 />Refazer</Button>
        <Button variant="outline" onClick={()=>aplicar(salvas)} disabled={!alterado}><RotateCcw />Restaurar última versão salva</Button>
        <Button variant="outline" onClick={()=>{setSelecionados(new Set(modelo.map(p=>p.no_chave)));setModeloAberto(true);}}>Aplicar modelo E.01</Button>
        <div className="flex items-center gap-2"><Label htmlFor="modo-editor">Arrumar no modo</Label><select id="modo-editor" className="h-9 rounded-md border bg-background px-2 text-sm" value={modo} onChange={e=>setModo(e.target.value as Modo)}>{MODOS.map(m=><option key={m.valor} value={m.valor}>{m.rotulo}</option>)}</select></div>
        {salvo&&!alterado&&<span role="status" className="flex items-center gap-1 text-sm text-primary"><Check />Posições salvas</span>}
        {alterado&&!salvo&&<span className="text-sm text-muted-foreground">Alterações não salvas</span>}
      </div>
      {salvar.error&&<p role="alert" className="text-sm text-destructive">{salvar.error.message}</p>}
      {avisos.total>0&&<p role="status" className="text-sm text-muted-foreground">Avisos de arranjo restantes: {avisos.total}.</p>}
      {avisos.laterais.map((a,i)=><p key={i} className="text-sm text-muted-foreground">{a.replace('Ligação lateral sem alinhamento horizontal nas posições atuais: ','Ligação lateral com cotovelo: ').replace(/\.$/,'')}. Revise as posições para alinhar origem e destino na horizontal.</p>)}
      {avisos.criticos.length>0&&<ul role="alert" aria-label="Avisos de posição" className="text-sm text-destructive">{avisos.criticos.map((a,i)=><li key={i}>{a}</li>)}</ul>}
      <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="max-h-[64vh] overflow-auto"><table className="w-full text-sm"><thead><tr className="text-left"><th>Nó</th><th>Camada</th><th>Coluna</th></tr></thead><tbody>{rascunho.map(p=>{const no=dados.grafo.nos.find(n=>n.id===p.no_chave);return <tr key={p.no_chave} className={`border-b ${selecionado===p.no_chave?'bg-muted':''}`}><td className="py-3 pr-2">{no?.nome}{padroes.has(p.no_chave)&&<small className="block text-muted-foreground">posição padrão</small>}</td><td><Input className="w-20" aria-label={`Camada de ${no?.nome}`} type="number" step="0.1" value={Number.isFinite(p.camada)?p.camada:''} onChange={e=>mudar(p.no_chave,'camada',e.target.value)} /></td><td><Input className="w-20" aria-label={`Coluna de ${no?.nome}`} type="number" step="0.1" value={Number.isFinite(p.coluna)?p.coluna:''} onChange={e=>mudar(p.no_chave,'coluna',e.target.value)} /></td></tr>})}</tbody></table></div>
        <div className="min-w-0 overflow-auto" aria-label="Prévia das posições"><OrganogramaDiagrama layout={layout} incluirDocumentos={modo!=='nome'} editavel={{selecionado,aoPressionar:pressionar,aoTeclar:teclar,aoFocar:setSelecionado}}/></div>
      </div>
    </DialogContent></Dialog>
    <Dialog open={modeloAberto} onOpenChange={setModeloAberto}><DialogContent className="max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>Confirmar modelo E.01</DialogTitle><DialogDescription>Os nós marcados recebem a posição do modelo no rascunho. Nada é gravado até clicar em Salvar.</DialogDescription></DialogHeader>
      {modelo.map(p=><label key={p.no_chave} className="flex items-center gap-3 text-sm"><Checkbox checked={selecionados.has(p.no_chave)} onCheckedChange={v=>setSelecionados(s=>{const novo=new Set(s);if(v)novo.add(p.no_chave);else novo.delete(p.no_chave);return novo;})}/><span>{dados.grafo.nos.find(n=>n.id===p.no_chave)?.nome}<small className="block text-muted-foreground">Camada {p.camada} · coluna {p.coluna}</small></span></label>)}
      <Button disabled={!selecionados.size} onClick={confirmarModelo}><Check />Aplicar ao rascunho</Button>
    </DialogContent></Dialog>
  </>;
}
