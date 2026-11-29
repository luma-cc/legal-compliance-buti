import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react';
import type { LayoutOrganograma, NoVisual } from '@/lib/societario/organograma-visual';

export function ConteudoCartao({ no, incluirDocumentos }: { no: NoVisual; incluirDocumentos: boolean }) {
  return <>
    <div className="organograma-cartao-nome">{no.linhas.map((linha, i) => <span key={i}>{linha}</span>)}</div>
    {incluirDocumentos && no.documento && <div className="organograma-cartao-documento">{no.documento}</div>}
    {no.linhasSocios.length > 0 && <div className="organograma-cartao-socios"><strong>Composição</strong><table className="organograma-composicao-tabela"><colgroup><col />{incluirDocumentos && <col className="organograma-col-documento" />}<col className="organograma-col-percentual" /></colgroup><tbody>{no.composicaoVisual.map((socio, i) => <tr key={i}><td>{socio.nome}</td>{incluirDocumentos && <td>{socio.documento}</td>}<td>{socio.percentual}</td></tr>)}</tbody></table></div>}
  </>;
}

interface DiagramaProps {
  layout: LayoutOrganograma;
  incluirDocumentos: boolean;
  destacados?: Set<string>;
  aoPassar?: (id: string | null) => void;
  aoSelecionar?: (id: string) => void;
  editavel?: { selecionado: string | null; aoPressionar: (id: string, e: PointerEvent<HTMLDivElement>) => void; aoTeclar: (id: string, e: KeyboardEvent<HTMLDivElement>) => void; aoFocar: (id: string) => void };
}

export function OrganogramaDiagrama({ layout, incluirDocumentos, destacados, aoPassar, aoSelecionar, editavel }: DiagramaProps) {
  const interativo = Boolean(aoSelecionar);
  const estilo = { width: layout.largura, height: layout.altura } satisfies CSSProperties;
  return <div className={`organograma-diagrama ${interativo ? 'organograma-diagrama-interativo' : ''}`} style={estilo}>
    <svg className="organograma-ligacoes" width={layout.largura} height={layout.altura} viewBox={`0 0 ${layout.largura} ${layout.altura}`} aria-hidden="true">
      {layout.ligacoes.map(l => {
        const ativa = Boolean(destacados?.has(l.origem) && destacados.has(l.destino));
        const estado = destacados?.size ? ativa ? 'is-active' : 'is-dimmed' : '';
        return <g key={l.id} className={`organograma-aresta ${estado}`}>
          <path d={l.d} className="organograma-ligacao" />
          <rect x={l.xEtiqueta} y={l.yEtiqueta} width={l.larguraEtiqueta} height={18} rx={5} className="organograma-percentual-fundo" />
          <text x={l.xEtiqueta + l.larguraEtiqueta / 2} y={l.yEtiqueta + 13} textAnchor="middle" className="organograma-percentual">{l.percentual}</text>
        </g>;
      })}
    </svg>
    {layout.nos.map(no => {
      const ativo = Boolean(destacados?.has(no.id));
      const estado = destacados?.size ? ativo ? 'is-active' : 'is-dimmed' : '';
      const estiloCartao = { left: no.x, top: no.y, width: no.largura, height: no.altura } satisfies CSSProperties;
      const classe = `organograma-cartao-html ${estado}`;
      if (editavel) return <div key={no.id} role="button" tabIndex={0} data-cor={no.cor} data-testid={`cartao-${no.id}`} aria-label={`Mover ${no.nome}`} aria-pressed={editavel.selecionado === no.id}
        className={`${classe} organograma-cartao-arrastavel ${editavel.selecionado === no.id ? 'is-selected' : ''}`} style={estiloCartao}
        onPointerDown={e => editavel.aoPressionar(no.id, e)} onKeyDown={e => editavel.aoTeclar(no.id, e)} onFocus={() => editavel.aoFocar(no.id)}><ConteudoCartao no={no} incluirDocumentos={incluirDocumentos} /></div>;
      if (!interativo) return <div key={no.id} data-cor={no.cor} className={classe} style={estiloCartao}><ConteudoCartao no={no} incluirDocumentos={incluirDocumentos} /></div>;
      return <button key={no.id} type="button" data-cor={no.cor} className={classe} style={estiloCartao} aria-label={`Detalhes de ${no.nome}`}
        onMouseEnter={() => aoPassar?.(no.id)} onMouseLeave={() => aoPassar?.(null)} onFocus={() => aoPassar?.(no.id)} onBlur={() => aoPassar?.(null)}
        onClick={() => aoSelecionar?.(no.id)}><ConteudoCartao no={no} incluirDocumentos={incluirDocumentos} /></button>;
    })}
  </div>;
}
