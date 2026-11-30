import type { PosicaoOrganograma } from './organograma-posicoes';
import type { GrafoOrganograma } from './organograma';
import { posicionarOrganogramaVisual, type SocioComposicao, type LayoutOrganograma } from './organograma-visual';

/** Screen and paper share the same top-down geometry and internal channels. */
export function layoutFolhaOrganograma(grafo: GrafoOrganograma, composicao: Map<string, SocioComposicao[]>, documentos: boolean, incluirComposicao: boolean, posicoes: PosicaoOrganograma[] = []): LayoutOrganograma {
  return posicionarOrganogramaVisual(grafo, true, { composicao, incluirComposicao, incluirDocumentos: documentos, posicoes });
}

/** Usable drawing area inside A4 landscape after page margins, header and footer (mm). */
export const AREA_DESENHO_MM = { largura: 277, altura: 173 } as const;
export const FONTE_MINIMA_PT = 7;
const PT_POR_MM = 72 / 25.4;

export interface EscalaFolha { larguraMm: number; alturaMm: number; mmPorUnidade: number; menorFontePt: number; legivel: boolean }

/** Scales the drawing up or down to the usable area, keeping proportion; the area is a hard limit. */
export function escalaFolhaOrganograma(layout: Pick<LayoutOrganograma, 'largura' | 'altura' | 'ligacoes'>, area: { largura: number; altura: number } = AREA_DESENHO_MM): EscalaFolha {
  if (!layout.largura || !layout.altura) return { larguraMm: 0, alturaMm: 0, mmPorUnidade: 0, menorFontePt: 0, legivel: true };
  const mmPorUnidade = Math.min(area.largura / layout.largura, area.altura / layout.altura);
  const menorFonte = Math.min(20, ...layout.ligacoes.map(l => l.fonteEtiqueta));
  const menorFontePt = menorFonte * mmPorUnidade * PT_POR_MM;
  return { larguraMm: layout.largura * mmPorUnidade, alturaMm: layout.altura * mmPorUnidade, mmPorUnidade, menorFontePt, legivel: menorFontePt >= FONTE_MINIMA_PT - 1e-9 };
}
