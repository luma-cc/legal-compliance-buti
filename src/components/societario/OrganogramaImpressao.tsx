import { OrganogramaDiagrama } from './OrganogramaDiagrama';
import type { LayoutOrganograma } from '@/lib/societario/organograma-visual';

export function OrganogramaImpressao({ layout, periodo, incluirDocumentos, geradoEm }: {
  layout: LayoutOrganograma;
  periodo: string;
  incluirDocumentos: boolean;
  geradoEm: Date;
}) {
  const escala = layout.nos.length ? Math.max(0.94, Math.min(1, 1000 / layout.largura, 600 / layout.altura)) : 1;
  return <section className="organograma-impressao" aria-label="E.01 Organograma Societário para impressão">
    <div className="organograma-cabecalho-impressao">
      <p>E - EXECUTIVO</p>
      <img src="/assets/butia_investimentos_positivo.svg" alt="Butiá Investimentos" />
      <h2>E.01 Organograma Societário | {periodo}</h2>
    </div>
    {layout.nos.length ? <div className="organograma-impressao-area" style={{ width: layout.largura * escala, height: layout.altura * escala }}>
      <div style={{ transform: `scale(${escala})`, transformOrigin: 'top left' }}>
        <OrganogramaDiagrama layout={layout} incluirDocumentos={incluirDocumentos} />
      </div>
    </div> : <p className="organograma-vazio">Nenhuma participação societária cadastrada para o organograma.</p>}
    <footer className="organograma-rodape">Gerado em {geradoEm.toLocaleDateString('pt-BR')} {geradoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</footer>
  </section>;
}
