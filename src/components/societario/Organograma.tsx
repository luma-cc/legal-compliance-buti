import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { organogramaQuery } from '@/lib/societario/organograma-query';
import { posicionarOrganograma, type NoPosicionado } from '@/lib/societario/organograma';
import { ROTAS_LEGAL } from '@/config/rotas';

function Cartao({ no, incluirDocumentos }: { no: NoPosicionado; incluirDocumentos: boolean }) {
  const fimNome = 25 + (no.linhas.length - 1) * 17;
  const conteudo = <g className={`organograma-no organograma-${no.cor}`}>
    <title>{no.nome}{incluirDocumentos && no.documento ? ` — ${no.documento}` : ''}</title>
    <rect className="organograma-cartao" x={no.x} y={no.y} width={no.largura} height={no.altura} rx={3} />
    <path className="organograma-barra" d={`M ${no.x + 3} ${no.y + 3} V ${no.y + no.altura - 3}`} strokeWidth={6} />
    <text className="organograma-nome" x={no.x + 16} y={no.y + 25}>
      {no.linhas.map((linha, i) => <tspan key={i} x={no.x + 16} dy={i ? 17 : 0}>{linha}</tspan>)}
    </text>
    {no.documento && <text className="organograma-documento" x={no.x + 16} y={no.y + fimNome + 21} visibility={incluirDocumentos ? 'visible' : 'hidden'}>{no.documento}</text>}
    {no.linhasSocios.length > 0 && <>
      <path className="organograma-separador" d={`M ${no.x + 16} ${no.y + fimNome + (no.documento ? 32 : 12)} H ${no.x + no.largura - 12}`} />
      <text className="organograma-socio" x={no.x + 16} y={no.y + fimNome + (no.documento ? 48 : 28)}>
        {no.linhasSocios.map((linha, i) => <tspan key={i} x={no.x + 16} dy={i ? 14 : 0}>{linha}</tspan>)}
      </text>
    </>}
  </g>;
  return no.sociedadeId ? <Link to={ROTAS_LEGAL.contratosSociais} search={{ sociedade: no.sociedadeId }} aria-label={`Contratos sociais de ${no.nome}`} className="organograma-link">{conteudo}</Link> : conteudo;
}

export function Organograma() {
  const { data: grafo } = useSuspenseQuery(organogramaQuery);
  const desenho = useMemo(() => posicionarOrganograma(grafo), [grafo]);
  const [incluirDocumentos, setIncluirDocumentos] = useState(true);
  const [agora, setAgora] = useState(() => new Date());
  const tituloOriginal = useRef<string | null>(null);
  const mapa = useMemo(() => new Map(desenho.nos.map(n => [n.id, n])), [desenho]);
  useEffect(() => {
    function restaurar() { if (tituloOriginal.current != null) { document.title = tituloOriginal.current; tituloOriginal.current = null; } }
    function preparar() {
      const data = new Date();
      if (tituloOriginal.current == null) tituloOriginal.current = document.title;
      document.title = `E.01 Organograma Societário - ${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`;
      flushSync(() => setAgora(data));
    }
    window.addEventListener('beforeprint', preparar); window.addEventListener('afterprint', restaurar);
    return () => { window.removeEventListener('beforeprint', preparar); window.removeEventListener('afterprint', restaurar); restaurar(); };
  }, []);
  function imprimir() {
    const data = new Date(); tituloOriginal.current = document.title;
    document.title = `E.01 Organograma Societário - ${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`;
    flushSync(() => setAgora(data));
    try { window.print(); } catch { if (tituloOriginal.current != null) document.title = tituloOriginal.current; tituloOriginal.current = null; }
  }
  const mes = agora.toLocaleDateString('pt-BR', { month: 'long' });
  const periodo = `${mes.charAt(0).toUpperCase()}${mes.slice(1)} ${agora.getFullYear()}`;
  return <main className="organograma-page px-5 py-8">
    <div className="organograma-controles mb-6 flex flex-wrap items-center gap-x-5 gap-y-3">
      <h1 className="mr-auto font-display text-2xl font-semibold text-primary">Organograma</h1>
      <label className="flex cursor-pointer items-center gap-2 text-sm"><Checkbox checked={incluirDocumentos} onCheckedChange={v => setIncluirDocumentos(v === true)} />Incluir CPF/CNPJ</label>
      <Button onClick={imprimir} disabled={!grafo.nos.length}><Printer />Gerar PDF</Button>
      <p className="w-full text-xs text-muted-foreground">No diálogo de impressão, escolha “Salvar como PDF” e marque “Gráficos de segundo plano”.</p>
    </div>
    <div className="organograma-scroll">
      <section className="organograma-folha" aria-label="E.01 Organograma Societário">
        <div className="organograma-cabecalho">
          <p className="organograma-executivo">E - EXECUTIVO</p>
          <img src="/assets/butia_investimentos_positivo.svg" alt="Butiá Investimentos" className="organograma-logo" />
          <h2>E.01 Organograma Societário | {periodo}</h2>
        </div>
        {grafo.nos.length ? <svg className="organograma-desenho" viewBox={`0 0 ${desenho.largura} ${desenho.altura}`} role="img" aria-label="Sociedades, sócios e percentuais de participação" preserveAspectRatio="xMidYMid meet">
          <g aria-hidden="true">
            {grafo.ligacoes.map((l, indice) => {
              const origem = mapa.get(l.origem); const destino = mapa.get(l.destino);
              if (!origem || !destino) return null;
              const entradas = grafo.ligacoes.filter(e => e.destino === l.destino); const entrada = entradas.findIndex(e => e.id === l.id);
              const saidas = grafo.ligacoes.filter(e => e.origem === l.origem); const saida = saidas.findIndex(e => e.id === l.id);
              const x1 = origem.x + origem.largura * (saida + 1) / (saidas.length + 1);
              const x2 = destino.x + destino.largura * (entrada + 1) / (entradas.length + 1);
              const y1 = origem.y + origem.altura;
              const normal = destino.y > y1;
              const y2 = normal ? destino.y : destino.y + destino.altura;
              const bus = normal ? destino.y - 22 - entrada * 18 : y2 + 22 + entrada * 18;
              const intermediarias = desenho.nos.some(n => n.y > origem.y && n.y < destino.y);
              const fora = 16 + indice * 5;
              const caminho = normal && !intermediarias ? `M ${x1} ${y1} V ${bus} H ${x2} V ${y2}` : `M ${x1} ${y1} V ${y1 + 12 + saida * 7} H ${fora} V ${bus} H ${x2} V ${y2}`;
              return <g key={l.id}>
                <path d={caminho} className="organograma-ligacao" />
                <rect x={x2 + 5} y={bus - 8} width={Math.max(24, l.percentual.length * 7 + 8)} height={16} className="organograma-percentual-fundo" />
                <text x={x2 + 9} y={bus + 4} className="organograma-percentual">{l.percentual}</text>
              </g>;
            })}
          </g>
          {desenho.nos.map(no => <Cartao key={no.id} no={no} incluirDocumentos={incluirDocumentos} />)}
        </svg> : <div className="organograma-vazio text-sm text-muted-foreground">Nenhuma participação societária cadastrada para o organograma.</div>}
        <footer className="organograma-rodape">Gerado em {agora.toLocaleDateString('pt-BR')} {agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</footer>
      </section>
    </div>
  </main>;
}
