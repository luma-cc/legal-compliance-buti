import type { LayoutOrganograma, NoVisual } from '@/lib/societario/organograma-visual';

function CartaoVetorial({ no, incluirDocumentos }: { no: NoVisual; incluirDocumentos: boolean }) {
  const documento = incluirDocumentos && no.documento;
  const baseSocios = 16 + no.linhas.length * 13 + (documento ? 13 : 0);
  return <g className="organograma-cartao-svg" data-cor={no.cor} transform={`translate(${no.x} ${no.y})`}>
    <rect width={no.largura} height={no.altura} rx={7} className="organograma-svg-fundo" />
    <rect width={4} height={no.altura} rx={2} className="organograma-svg-barra" />
    <text x={13} y={20} className="organograma-svg-nome">{no.linhas.map((linha, i) => <tspan key={i} x={13} dy={i ? 13 : 0}>{linha}</tspan>)}</text>
    {documento && <text x={13} y={20 + no.linhas.length * 13} className="organograma-svg-texto">{documento}</text>}
    {no.linhasSocios.length > 0 && <>
      <path d={`M 13 ${baseSocios + 4} H ${no.largura - 12}`} className="organograma-svg-divisoria" />
      <text x={13} y={baseSocios + 17} className="organograma-svg-nome">Composição</text>
      <text x={13} y={baseSocios + 30} className="organograma-svg-texto">{no.linhasSocios.map((linha, i) => <tspan key={i} x={13} dy={i ? 12 : 0}>{linha}</tspan>)}</text>
    </>}
  </g>;
}

export function OrganogramaImpressao({ layout, periodo, incluirDocumentos, geradoEm }: {
  layout: LayoutOrganograma;
  periodo: string;
  incluirDocumentos: boolean;
  geradoEm: Date;
}) {
  return <section className="organograma-impressao" aria-label="E.01 Organograma Societário para impressão">
    <div className="organograma-cabecalho-impressao">
      <p>E - EXECUTIVO</p>
      <img src="/assets/butia_investimentos_positivo.svg" alt="Butiá Investimentos" />
      <h2>E.01 Organograma Societário | {periodo}</h2>
    </div>
    {layout.nos.length ? <div className="organograma-impressao-area">
      <svg className="organograma-impressao-svg" viewBox={`0 0 ${layout.largura} ${layout.altura}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Sociedades, sócios e percentuais de participação">
        {layout.ligacoes.map(l => <g key={l.id}>
          <path d={l.d} className="organograma-ligacao" />
          <rect x={l.xEtiqueta} y={l.yEtiqueta} width={l.larguraEtiqueta} height={18} rx={4} className="organograma-percentual-fundo" />
          <text x={l.xEtiqueta + l.larguraEtiqueta / 2} y={l.yEtiqueta + 13} textAnchor="middle" className="organograma-percentual">{l.percentual}</text>
        </g>)}
        {layout.nos.map(no => <CartaoVetorial key={no.id} no={no} incluirDocumentos={incluirDocumentos} />)}
      </svg>
    </div> : <p className="organograma-vazio">Nenhuma participação societária cadastrada para o organograma.</p>}
    <footer className="organograma-rodape">Gerado em {geradoEm.toLocaleDateString('pt-BR')} {geradoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</footer>
  </section>;
}
