import type { PosicaoOrganograma } from './organograma-posicoes';
import type { GrafoOrganograma } from './organograma';
import { posicionarOrganogramaVisual, type SocioComposicao, type LayoutOrganograma } from './organograma-visual';

/** Screen and paper share the same top-down geometry and internal channels. */
export function layoutFolhaOrganograma(grafo: GrafoOrganograma, composicao: Map<string, SocioComposicao[]>, documentos: boolean, incluirComposicao: boolean, posicoes: PosicaoOrganograma[] = []): LayoutOrganograma {
  return posicionarOrganogramaVisual(grafo, true, { composicao, incluirComposicao, incluirDocumentos: documentos, posicoes });
}
