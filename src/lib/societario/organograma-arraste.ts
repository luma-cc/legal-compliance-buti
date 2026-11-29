import type { LayoutOrganograma } from './organograma-visual';
import type { PosicaoOrganograma } from './organograma-posicoes';

/** Positions are always layer/column units; drag snaps to 0.1 of each. */
export const PASSO_GRADE = 0.1;
export const encaixar = (v: number) => Math.round(Math.round(v / PASSO_GRADE) * PASSO_GRADE * 10) / 10;

/** Converts a pixel drag into layer/column units using the scale frozen at drag start. */
export function posicaoArrastada(layout: LayoutOrganograma, inicial: PosicaoOrganograma, dx: number, dy: number, encaixe = true): PosicaoOrganograma {
  const no = layout.nos.find(n => n.id === inicial.no_chave);
  const coluna = inicial.coluna + dx / (layout.passoX || 1);
  let camada = inicial.camada;
  if (no && layout.ysCamadas.length > 1) {
    const y = no.y + dy; const ys = layout.ysCamadas;
    let i = 0; while (i < ys.length - 2 && y >= (ys[i + 1]?.y ?? Infinity)) i++;
    const a = ys[i]!; const b = ys[i + 1]!;
    camada = a.camada + (y - a.y) / ((b.y - a.y) || 1);
  }
  return encaixe ? { no_chave: inicial.no_chave, camada: encaixar(camada), coluna: encaixar(coluna) } : { no_chave: inicial.no_chave, camada, coluna };
}

export function moverPorTeclado(p: PosicaoOrganograma, tecla: string, shift: boolean): PosicaoOrganograma | null {
  const passo = shift ? 0.5 : PASSO_GRADE;
  const d = { ArrowLeft: [0, -passo], ArrowRight: [0, passo], ArrowUp: [-passo, 0], ArrowDown: [passo, 0] }[tecla];
  if (!d) return null;
  return { no_chave: p.no_chave, camada: encaixar(p.camada + d[0]!), coluna: encaixar(p.coluna + d[1]!) };
}

export interface Historico<T> { passado: T[]; presente: T; futuro: T[] }
export const LIMITE_HISTORICO = 50;
export const iniciarHistorico = <T,>(v: T): Historico<T> => ({ passado: [], presente: v, futuro: [] });
export function registrar<T>(h: Historico<T>, v: T): Historico<T> {
  return { passado: [...h.passado, h.presente].slice(-LIMITE_HISTORICO), presente: v, futuro: [] };
}
export function desfazer<T>(h: Historico<T>): Historico<T> {
  const anterior = h.passado.at(-1); if (anterior === undefined) return h;
  return { passado: h.passado.slice(0, -1), presente: anterior, futuro: [h.presente, ...h.futuro] };
}
export function refazer<T>(h: Historico<T>): Historico<T> {
  const [proximo, ...resto] = h.futuro; if (proximo === undefined) return h;
  return { passado: [...h.passado, h.presente].slice(-LIMITE_HISTORICO), presente: proximo, futuro: resto };
}
