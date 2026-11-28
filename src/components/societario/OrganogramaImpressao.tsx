import type { LayoutOrganograma, NoVisual } from '@/lib/societario/organograma-visual';
import { OrganogramaLegenda } from './OrganogramaLegenda';

function CartaoVetorial({ no, incluirDocumentos }: { no: NoVisual; incluirDocumentos: boolean }) {
  const documento = incluirDocumentos && no.documento;
  let ySocio = 12 + no.linhas.length * 13 + (documento ? 12 : 0) + 26;
  return <g className="organograma-cartao-svg" data-cor={no.cor} transform={`translate(${no.x} ${no.y})`}>
    <rect width={no.largura} height={no.altura} rx={5} className="organograma-svg-fundo" />
    <rect width={4} height={no.altura} rx={2} className="organograma-svg-barra" />
    <text x={10} y={14} className="organograma-svg-nome">{no.linhas.map((linha, i) => <tspan key={i} x={10} dy={i ? 13 : 0}>{linha}</tspan>)}</text>
    {documento && <text x={10} y={14 + no.linhas.length * 13} className="organograma-svg-documento">{documento}</text>}
    {no.composicaoVisual.length > 0 && <>
      <path d={`M 10 ${ySocio - 26} H ${no.largura - 10}`} className="organograma-svg-divisoria" />
      <text x={10} y={ySocio - 14} className="organograma-svg-nome">Composição</text>
      {no.composicaoVisual.map((socio, i) => {
        const y = ySocio;
        ySocio += socio.linhas.length * 12 + (socio.documento ? 12 : 0);
        return <g key={i}>
          <text x={10} y={y} className="organograma-svg-texto">{socio.linhas.map((linha, j) => <tspan key={j} x={10} dy={j ? 12 : 0}>{linha}</tspan>)}</text>
          {socio.documento && <text x={10} y={y + socio.linhas.length * 12} className="organograma-svg-documento">{socio.documento}</text>}
        </g>;
      })}
    </>}
  </g>;
}

export function OrganogramaImpressao({ layout, periodo, incluirDocumentos, incluirLegenda, geradoEm }: {
  layout: LayoutOrganograma;
  periodo: string;
  incluirDocumentos: boolean;
  incluirLegenda: boolean;
  geradoEm: Date;
}) {
  return <section className="organograma-impressao" aria-label="E.01 Organograma Societário para impressão">
    <div className="organograma-cabecalho-impressao">
      <p>E - EXECUTIVO</p>
      <img src="/assets/butia_investimentos_positivo.svg" alt="Butiá Investimentos" />
      <h1>E.01 Organograma Societário | {periodo}</h1>
    </div>
    {layout.nos.length ? <svg className="organograma-impressao-svg" viewBox={`0 0 ${layout.largura} ${layout.altura}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Sociedades, sócios e percentuais de participação">
      {layout.ligacoes.map(l => <g key={l.id}>
        <path d={l.d} className="organograma-ligacao" />
        <rect x={l.xEtiqueta} y={l.yEtiqueta} width={l.larguraEtiqueta} height={18} rx={4} className="organograma-percentual-fundo" />
        <text x={l.xEtiqueta + l.larguraEtiqueta / 2} y={l.yEtiqueta + 13} textAnchor="middle" className="organograma-percentual">{l.percentual}</text>
      </g>)}
      {layout.nos.map(no => <CartaoVetorial key={no.id} no={no} incluirDocumentos={incluirDocumentos} />)}
    </svg> : <p className="organograma-vazio">Nenhuma participação societária cadastrada para o organograma.</p>}
    <footer className="organograma-rodape">
      {incluirLegenda && <OrganogramaLegenda />}
      <p>Gerado em {geradoEm.toLocaleDateString('pt-BR')} {geradoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</p>
    </footer>
  </section>;
}
