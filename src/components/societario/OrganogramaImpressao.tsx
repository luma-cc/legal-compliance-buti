import type { LayoutOrganograma, NoVisual } from '@/lib/societario/organograma-visual';
import { escalaFolhaOrganograma } from '@/lib/societario/organograma-folha';
import { OrganogramaLegenda } from './OrganogramaLegenda';

function CartaoVetorial({ no, incluirDocumentos }: { no: NoVisual; incluirDocumentos: boolean }) {
  const documento = incluirDocumentos && no.documento;
  const fimCabecalho = 14 + no.linhas.length * 24 + (documento ? 24 : 0);
  let ySocio = fimCabecalho + 17 + 24 + 8 + 20;
  return <g className="organograma-cartao-svg" data-cor={no.cor} transform={`translate(${no.x} ${no.y})`}>
    <rect width={no.largura} height={no.altura} rx={5} className="organograma-svg-fundo" />
    <rect width={4} height={no.altura} rx={2} className="organograma-svg-barra" />
    <text x={14} y={34} className="organograma-svg-nome">{no.linhas.map((linha, i) => <tspan key={i} x={14} dy={i ? 24 : 0}>{linha}</tspan>)}</text>
    {documento && <text x={14} y={34 + no.linhas.length * 24} className="organograma-svg-documento">{documento}</text>}
    {no.composicaoVisual.length > 0 && <>
      <path d={`M 14 ${fimCabecalho + 8} H ${no.largura - 14}`} className="organograma-svg-divisoria" />
      <text x={14} y={fimCabecalho + 17 + 20} className="organograma-svg-nome">Composição</text>
      {no.composicaoVisual.map((socio, i) => {
        const y = ySocio;
        ySocio += 24;
        return <g key={i}>
          <text x={14} y={y} className="organograma-svg-texto">{socio.linhas.map((linha, j) => <tspan key={j} x={14} dy={j ? 24 : 0}>{linha}</tspan>)}</text>
          {socio.documento && <text x={no.larguraNome + 24} y={y} className="organograma-svg-documento">{socio.documento}</text>}
          <text x={no.largura - 14} y={y} textAnchor="end" className="organograma-svg-texto">{socio.percentual}</text>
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
  const escala = escalaFolhaOrganograma(layout);
  return <section className="organograma-impressao" aria-label="E.01 Organograma Societário para impressão">
    <div className="organograma-cabecalho-impressao">
      <p>E - EXECUTIVO</p>
      <img src="/assets/butia_investimentos_positivo.svg" alt="Butiá Investimentos" />
      <h1>E.01 Organograma Societário | {periodo}</h1>
    </div>
    {layout.nos.length ? <div className="organograma-area-desenho"><svg className="organograma-impressao-svg" width={`${escala.larguraMm}mm`} height={`${escala.alturaMm}mm`} data-fonte-minima-pt={escala.menorFontePt.toFixed(2)} viewBox={`0 0 ${layout.largura} ${layout.altura}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Sociedades, sócios e percentuais de participação">
      {layout.ligacoes.map(l => <g key={l.id}>
        <path d={l.d} className="organograma-ligacao" />
        <rect x={l.xEtiqueta} y={l.yEtiqueta} width={l.larguraEtiqueta} height={l.alturaEtiqueta} rx={4} className="organograma-percentual-fundo" />
        <text x={l.xEtiqueta + l.larguraEtiqueta / 2} y={l.yEtiqueta + l.alturaEtiqueta - 5} data-fonte={l.fonteEtiqueta} textAnchor="middle" className="organograma-percentual">{l.percentual}</text>
      </g>)}
      {layout.nos.map(no => <CartaoVetorial key={no.id} no={no} incluirDocumentos={incluirDocumentos} />)}
    </svg></div> : <p className="organograma-vazio">Nenhuma participação societária cadastrada para o organograma.</p>}
    <footer className="organograma-rodape">
      {incluirLegenda && <OrganogramaLegenda />}
      <p>Gerado em {geradoEm.toLocaleDateString('pt-BR')} {geradoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</p>
    </footer>
  </section>;
}
