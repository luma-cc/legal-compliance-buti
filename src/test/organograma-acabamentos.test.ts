import { describe, expect, it } from 'vitest';
import type { GrafoOrganograma, NoOrganograma } from '@/lib/societario/organograma';
import { avisosLayout, posicionarOrganogramaVisual, type LayoutOrganograma } from '@/lib/societario/organograma-visual';
import { AREA_DESENHO_MM, escalaFolhaOrganograma } from '@/lib/societario/organograma-folha';

const no = (id: string): NoOrganograma => ({ id, nome: id, sociedadeId: id, documento: '123.456.789-00', cor: 'azul', externa: false, grupo: false, ordem: 0, ordemOrganograma: null, camadaOverride: null, camada: 0, sociosOcultos: [] });
const modos = [
  { papel: false, incluirComposicao: false, incluirDocumentos: false }, { papel: false, incluirComposicao: false, incluirDocumentos: true },
  { papel: true, incluirComposicao: false, incluirDocumentos: false }, { papel: true, incluirComposicao: true, incluirDocumentos: true },
];
const composicao = new Map([['P', [{ nome: 'Sócio', percentual: '50%' }, { nome: 'Outro', percentual: '50%' }]]]);

describe('cartões empilhados', () => {
  // Matheus (2.0) and Vandeir (2.7) in the same column used to touch.
  const grafo: GrafoOrganograma = { nos: ['M', 'V', 'X'].map(no), ligacoes: [] };
  const posicoes = [{ no_chave: 'M', camada: 2, coluna: 0 }, { no_chave: 'V', camada: 2.7, coluna: 0 }, { no_chave: 'X', camada: 3, coluna: 0 }];
  for (const { papel, ...opcoes } of modos) it(`mantém 20 px de folga vertical (${papel}, ${JSON.stringify(opcoes)})`, () => {
    const l = posicionarOrganogramaVisual(grafo, papel, { ...opcoes, posicoes });
    const [m, v, x] = ['M', 'V', 'X'].map(id => l.nos.find(n => n.id === id)!);
    expect(v!.y - (m!.y + m!.altura)).toBeGreaterThanOrEqual(20);
    expect(x!.y - (v!.y + v!.altura)).toBeGreaterThanOrEqual(20);
  });
  it('não altera as posições lógicas', () => {
    const l = posicionarOrganogramaVisual(grafo, true, { posicoes });
    expect(l.nos.find(n => n.id === 'V')?.camadaVisual).toBe(2.7);
  });
});

function trechos(l: LayoutOrganograma, id: string) {
  const pts = l.ligacoes.find(e => e.id === id)?.pontos ?? [];
  return pts.slice(1).map((b, i) => ({ a: pts[i]!, b }));
}

describe('linhas', () => {
  // P sits between A (top) and the three destinations; A also feeds B around P.
  const grafo: GrafoOrganograma = { nos: ['A', 'P', 'E', 'F', 'G', 'B'].map(no), ligacoes: [
    { id: 'pe', origem: 'P', destino: 'E', percentual: '10%' }, { id: 'pf', origem: 'P', destino: 'F', percentual: '20%' },
    { id: 'pg', origem: 'P', destino: 'G', percentual: '30%' }, { id: 'ab', origem: 'A', destino: 'B', percentual: '40%' }, { id: 'ap', origem: 'A', destino: 'P', percentual: '50%' },
  ] };
  const posicoes = [{ no_chave: 'A', camada: 0, coluna: 1.5 }, { no_chave: 'P', camada: 1, coluna: 1.5 }, { no_chave: 'E', camada: 2, coluna: 0 }, { no_chave: 'F', camada: 2, coluna: 1.6 }, { no_chave: 'G', camada: 2, coluna: 3 }, { no_chave: 'B', camada: 2, coluna: 4.5 }];
  for (const { papel, ...opcoes } of modos) {
    const l = posicionarOrganogramaVisual(grafo, papel, { ...opcoes, posicoes, composicao });
    it(`saídas da mesma base ficam a 12 px ou mais entre si (${papel}, ${opcoes.incluirComposicao})`, () => {
      const ids = ['pe', 'pf', 'pg'];
      for (const [i, x] of ids.entries()) for (const y of ids.slice(i + 1)) for (const t of trechos(l, x)) for (const u of trechos(l, y)) {
        const v = t.a.x === t.b.x; if (v !== (u.a.x === u.b.x)) continue;
        const sobre = v ? Math.min(Math.max(t.a.y, t.b.y), Math.max(u.a.y, u.b.y)) - Math.max(Math.min(t.a.y, t.b.y), Math.min(u.a.y, u.b.y))
          : Math.min(Math.max(t.a.x, t.b.x), Math.max(u.a.x, u.b.x)) - Math.max(Math.min(t.a.x, t.b.x), Math.min(u.a.x, u.b.x));
        if (sobre > 1) expect(v ? Math.abs(t.a.x - u.a.x) : Math.abs(t.a.y - u.a.y)).toBeGreaterThanOrEqual(12);
      }
    });
    it(`faixa vertical que contorna o cartão intermediário fica a 24 px ou mais (${papel}, ${opcoes.incluirComposicao})`, () => {
      const p = l.nos.find(n => n.id === 'P')!;
      for (const { a, b } of trechos(l, 'ab')) if (a.x === b.x && Math.max(a.y, b.y) > p.y && Math.min(a.y, b.y) < p.y + p.altura)
        expect(Math.min(Math.abs(a.x - p.x), Math.abs(a.x - p.x - p.largura))).toBeGreaterThanOrEqual(24);
      expect(avisosLayout(l).filter(a => a.includes('atravessa') || a.includes('sobrepostos'))).toEqual([]);
    });
  }
});

describe('entradas convergentes', () => {
  it('separa em 24 px as quatro entradas da Araçás sem mover as posições lógicas', () => {
    const nomes = ['Cecília', 'Luiz', 'Nanina', 'Gustavo'];
    const grafo: GrafoOrganograma = { nos: [...nomes, 'Araçás', 'Rodrigo'].map(no), ligacoes: nomes.map((nome, i) => ({ id: `e${i}`, origem: nome, destino: 'Araçás', percentual: '25%' })) };
    const posicoes = [...nomes.map((nome, coluna) => ({ no_chave: nome, camada: 0, coluna })), { no_chave: 'Araçás', camada: 1, coluna: 1 }, { no_chave: 'Rodrigo', camada: 1, coluna: 2.2 }];
    for (const { papel, ...opcoes } of modos) {
      const layout = posicionarOrganogramaVisual(grafo, papel, { ...opcoes, posicoes });
      const avisos = avisosLayout(layout, true).filter(a => a.includes('Araçás') && a.includes('menos de 24 px'));
      expect(avisos).toEqual([]);
      expect(layout.nos.find(n => n.id === 'Araçás')?.camadaVisual).toBe(1);
    }
  });
});

describe('escala da folha A4', () => {
  const base = { ligacoes: [{ fonteEtiqueta: 16 }] } as unknown as LayoutOrganograma;
  it('amplia um desenho menor que a folha até tocar a área útil, mantendo a proporção', () => {
    const e = escalaFolhaOrganograma({ ...base, largura: 600, altura: 300 });
    expect(e.larguraMm).toBeCloseTo(AREA_DESENHO_MM.largura); expect(e.alturaMm).toBeLessThanOrEqual(AREA_DESENHO_MM.altura);
    expect(e.larguraMm / e.alturaMm).toBeCloseTo(2); expect(e.mmPorUnidade).toBeGreaterThan(25.4 / 96);
  });
  it('reduz um desenho alto sem passar da área útil', () => {
    const e = escalaFolhaOrganograma({ ...base, largura: 1500, altura: 1400 });
    expect(e.alturaMm).toBeCloseTo(AREA_DESENHO_MM.altura); expect(e.larguraMm).toBeLessThan(AREA_DESENHO_MM.largura);
  });
  it('informa a menor fonte em pt e se fica acima de 7 pt', () => {
    expect(escalaFolhaOrganograma({ ...base, largura: 1525, altura: 658 }).legivel).toBe(true);
    const pequena = escalaFolhaOrganograma({ ...base, largura: 5000, altura: 1000 });
    expect(pequena.menorFontePt).toBeLessThan(7); expect(pequena.legivel).toBe(false);
  });
});
