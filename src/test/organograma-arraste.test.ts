import { expect, it } from 'vitest';
import { desfazer, encaixar, iniciarHistorico, moverPorTeclado, posicaoArrastada, refazer, registrar } from '@/lib/societario/organograma-arraste';
import type { LayoutOrganograma } from '@/lib/societario/organograma-visual';

const layout = { nos: [{ id: 'a', x: 32, y: 32 }], passoX: 300, ysCamadas: [{ camada: 0, y: 32 }, { camada: 1, y: 232 }, { camada: 2, y: 432 }] } as unknown as LayoutOrganograma;
it('encaixa na grade de 0,1', () => { expect(encaixar(1.234)).toBe(1.2); expect(encaixar(1.26)).toBe(1.3); expect(encaixar(-0.04)).toBe(-0); });
it('arraste em pixels vira unidades de camada/coluna encaixadas', () => {
  expect(posicaoArrastada(layout, { no_chave: 'a', camada: 0, coluna: 0 }, 160, 300)).toEqual({ no_chave: 'a', camada: 1.5, coluna: 0.5 });
});
it('setas movem 0,1 e Shift 0,5', () => {
  expect(moverPorTeclado({ no_chave: 'a', camada: 1, coluna: 1 }, 'ArrowLeft', false)).toEqual({ no_chave: 'a', camada: 1, coluna: 0.9 });
  expect(moverPorTeclado({ no_chave: 'a', camada: 1, coluna: 1 }, 'ArrowUp', true)).toEqual({ no_chave: 'a', camada: 0.5, coluna: 1 });
  expect(moverPorTeclado({ no_chave: 'a', camada: 1, coluna: 1 }, 'Enter', false)).toBeNull();
});
it('desfazer/refazer guarda pelo menos 20 passos', () => {
  let h = iniciarHistorico(0);
  for (let i = 1; i <= 25; i++) h = registrar(h, i);
  for (let i = 0; i < 20; i++) h = desfazer(h);
  expect(h.presente).toBe(5);
  h = refazer(h); expect(h.presente).toBe(6);
  h = registrar(h, 99); expect(h.futuro).toEqual([]);
});
