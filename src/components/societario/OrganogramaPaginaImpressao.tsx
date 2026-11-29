import { useEffect, useMemo, useRef, useState } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { organogramaQuery } from '@/lib/societario/organograma-query';
import { composicaoOrganograma, referenciaOrganograma } from '@/lib/societario/organograma-visual';
import { aguardarRecursosImpressao, opcoesImpressaoOrganograma } from '@/lib/societario/organograma-impressao';
import { layoutFolhaOrganograma } from '@/lib/societario/organograma-folha';
import { OrganogramaImpressao } from './OrganogramaImpressao';

const rota = getRouteApi('/_authenticated/legal/societario/organograma_/imprimir');

export function OrganogramaPaginaImpressao() {
  const busca = rota.useSearch();
  const { data } = useSuspenseQuery(organogramaQuery);
  const referencia = referenciaOrganograma(data.atos, data.sociedades);
  const opcoes = opcoesImpressaoOrganograma(busca, referencia.chave);
  const folha = useRef<HTMLDivElement>(null);
  const [erro, setErro] = useState('');
  const [geradoEm] = useState(() => new Date());
  const layout = useMemo(() => layoutFolhaOrganograma(data.grafo, composicaoOrganograma(data.sociedades, data.socios), opcoes.documentos, opcoes.composicao, data.posicoes), [data, opcoes.composicao, opcoes.documentos]);

  useEffect(() => {
    const elemento = folha.current;
    if (!elemento) return;
    const controlador = new AbortController();
    const original = document.title;
    document.title = opcoes.titulo;
    void aguardarRecursosImpressao(elemento, controlador.signal).then(() => {
      if (!controlador.signal.aborted) window.print();
    }).catch(() => { if (!controlador.signal.aborted) setErro('Não foi possível preparar a impressão. Tente novamente.'); });
    return () => { controlador.abort(); document.title = original; };
  }, [opcoes.titulo, layout]);

  return <main className="organograma-pagina-impressao">
    {erro && <div className="organograma-erro-impressao"><p role="alert">{erro}</p><Button onClick={() => window.location.reload()}><Printer />Tentar novamente</Button></div>}
    <div ref={folha}><OrganogramaImpressao layout={layout} periodo={opcoes.periodo} incluirDocumentos={opcoes.documentos} incluirLegenda={opcoes.legenda} geradoEm={geradoEm} /></div>
  </main>;
}
