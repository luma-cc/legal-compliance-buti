import { describe, expect, it } from 'vitest';
import type { GrafoOrganograma, NoOrganograma } from '@/lib/societario/organograma';
import { avisosLayout, classificarAvisosEditor, posicionarOrganogramaVisual } from '@/lib/societario/organograma-visual';
import { posicoesModeloE01 } from '@/lib/societario/organograma-posicoes';

const no = (id: string): NoOrganograma => ({ id, nome: id, sociedadeId: id, documento: null, cor: 'azul', externa: false, grupo: false, ordem: 0, ordemOrganograma: null, camadaOverride: null, camada: 0, sociosOcultos: [] });
const grafo: GrafoOrganograma = { nos: ['A', 'B', 'C', 'D'].map(no), ligacoes: [{ id: 'ab', origem: 'A', destino: 'B', percentual: '99,729%' }, { id: 'cb', origem: 'C', destino: 'B', percentual: '0,271%' }] };
const posicoes = [{ no_chave: 'A', camada: 0, coluna: 0 }, { no_chave: 'C', camada: 0, coluna: 2 }, { no_chave: 'B', camada: 1, coluna: 1 }, { no_chave: 'D', camada: 2, coluna: 1 }];
const composicao = new Map([['B', [{ nome: 'Sócio', percentual: '100%' }]]]);

describe('geometria por conteúdo', () => {
  for (const papel of [false, true]) {
    it(`altura acompanha uma linha por sócio e desloca a próxima camada (${papel})`, () => {
      const inicial = posicionarOrganogramaVisual(grafo, papel, { posicoes, composicao });
      const maior = posicionarOrganogramaVisual(grafo, papel, { posicoes, composicao: new Map([['B', [{ nome: 'Sócio', percentual: '50%' }, { nome: 'Outro', percentual: '50%' }]]]) });
      const b = inicial.nos.find(n => n.id === 'B'); const novoB = maior.nos.find(n => n.id === 'B');
      const d = inicial.nos.find(n => n.id === 'D'); const novoD = maior.nos.find(n => n.id === 'D');
      if (!b || !novoB || !d || !novoD) throw new Error('Nós ausentes');
      expect(novoB.altura - b.altura).toBe(papel ? 24 : 18);
      expect(novoD.y - d.y).toBe(novoB.altura - b.altura);
      expect(d.y - (b.y + b.altura)).toBe(72);
    });
    it(`modo compacto deixa 56 px entre camadas e alinha pelo topo (${papel})`, () => {
      const layout = posicionarOrganogramaVisual(grafo, papel, { posicoes, incluirComposicao: false });
      const a = layout.nos.find(n => n.id === 'A'); const b = layout.nos.find(n => n.id === 'B'); const c = layout.nos.find(n => n.id === 'C');
      if (!a || !b || !c) throw new Error('Nós ausentes');
      expect(a.y).toBe(c.y); expect(b.y - Math.max(a.y + a.altura, c.y + c.altura)).toBe(56);
    });
    it(`camada 2.7 interpola 70% entre camadas 2 e 3 (${papel})`, () => {
      const layout = posicionarOrganogramaVisual({ nos: ['A', 'B', 'C'].map(no), ligacoes: [] }, papel, { posicoes: [{ no_chave: 'A', camada: 2, coluna: 0 }, { no_chave: 'B', camada: 3, coluna: 0 }, { no_chave: 'C', camada: 2.7, coluna: 2 }] });
      const [a, b, c] = layout.nos; if (!a || !b || !c) throw new Error('Nós ausentes');
      expect(c.y).toBeCloseTo(a.y + .7 * (b.y - a.y));
    });
    it(`nome longo amplia a largura mínima de 420 sem criar outra linha (${papel})`, () => {
      const longo = 'Nome completo muito longo de um acionista com sobrenomes extensos';
      const layout = posicionarOrganogramaVisual(grafo, papel, { posicoes, composicao: new Map([['B', [{ nome: longo, percentual: '99,729%', documento: '12.345.678/0001-90' }]]]) });
      const b = layout.nos.find(n => n.id === 'B'); if (!b) throw new Error('Nó ausente');
      expect(b.largura).toBeGreaterThan(420); expect(b.composicaoVisual[0]?.linhas).toEqual([longo]);
    });
    it(`rótulos a 6 px da linha e 8 px acima da entrada, dentro de 40 px (${papel})`, () => {
      const layout = posicionarOrganogramaVisual(grafo, papel, { posicoes, incluirComposicao: false });
      for (const l of layout.ligacoes) {
        const fim = l.pontos.at(-1); if (!fim) throw new Error('Sem caminho');
        expect(l.xEtiqueta - fim.x).toBe(6);
        expect(fim.y - (l.yEtiqueta + l.alturaEtiqueta)).toBe(8);
        expect(Math.hypot(l.xEtiqueta - fim.x, l.yEtiqueta + l.alturaEtiqueta - fim.y)).toBeLessThan(40);
      }
      expect(layout.ligacoes[0]?.pontos.at(-1)?.x).not.toBe(layout.ligacoes[1]?.pontos.at(-1)?.x);
    });
    it(`nenhuma linha atravessa cartões (${papel})`, () => {
      const layout = posicionarOrganogramaVisual(grafo, papel, { posicoes, composicao });
      expect(layout.ligacoes.every(l => l.pontos.length >= 2)).toBe(true);
      expect(avisosLayout(layout)).toEqual([]);
    });
    it(`nenhum rótulo fica em cima de outra ligação (${papel})`, () => {
      const layout = posicionarOrganogramaVisual(grafo, papel, { posicoes, composicao });
      for (const l of layout.ligacoes) for (const outra of layout.ligacoes.filter(o => o.id !== l.id)) {
        for (let i = 1; i < outra.pontos.length; i++) {
          const a = outra.pontos[i - 1]; const b = outra.pontos[i]; if (!a || !b) throw new Error('Segmento ausente');
          const cruza = a.x === b.x ? a.x > l.xEtiqueta && a.x < l.xEtiqueta + l.larguraEtiqueta && Math.max(a.y,b.y) > l.yEtiqueta && Math.min(a.y,b.y) < l.yEtiqueta + l.alturaEtiqueta : a.y > l.yEtiqueta && a.y < l.yEtiqueta + l.alturaEtiqueta && Math.max(a.x,b.x) > l.xEtiqueta && Math.min(a.x,b.x) < l.xEtiqueta + l.larguraEtiqueta;
          expect(cruza).toBe(false);
        }
      }
    });
    it(`ligação lateral curta sai e entra pelos lados sem sair pela base (${papel})`, () => {
      const layout = posicionarOrganogramaVisual({ nos: [no('grupo:Associados'), no('PARTNERS')], ligacoes: [{ id: 'g', origem: 'grupo:Associados', destino: 'PARTNERS', percentual: '0,271%' }] }, papel, { posicoes: [{ no_chave: 'grupo:Associados', camada: 3, coluna: 0 }, { no_chave: 'PARTNERS', camada: 3, coluna: 1 }] });
      const l = layout.ligacoes[0]; const [origem, destino] = layout.nos;
      if (!l || !origem || !destino) throw new Error('Ligação ausente');
      expect(l.pontos.length).toBeGreaterThanOrEqual(2);
      expect(new Set(l.pontos.map(p => p.y)).size).toBe(1);
      expect(l.pontos[0]?.x).toBe(origem.x + origem.largura); expect(l.pontos.at(-1)?.x).toBe(destino.x);
      expect(destino.x - (origem.x + origem.largura)).toBeLessThanOrEqual(100);
    });
    it(`sócio à direita sai pelo lado esquerdo e chega à direita da sociedade (${papel})`, () => {
      const layout = posicionarOrganogramaVisual({ nos: [no('BPSA'), no('pessoa:Matheus')], ligacoes: [{ id: 'm', origem: 'pessoa:Matheus', destino: 'BPSA', percentual: '4,00%' }] }, papel, { posicoes: [{ no_chave: 'BPSA', camada: 2, coluna: 0 }, { no_chave: 'pessoa:Matheus', camada: 2, coluna: 1 }] });
      const l = layout.ligacoes[0]; const [destino, origem] = layout.nos;
      if (!l || !origem || !destino) throw new Error('Ligação ausente');
      expect(new Set(l.pontos.map(p => p.y)).size).toBe(1);
      expect(l.pontos[0]?.x).toBe(origem.x); expect(l.pontos.at(-1)?.x).toBe(destino.x + destino.largura);
      expect(origem.x - (destino.x + destino.largura)).toBeLessThanOrEqual(100);
    });
  }
  it('modelo muda Associados para camada 3 sem alterar outras posições ou o grafo', () => {
    const g: GrafoOrganograma = { nos: ['Associados Butiá', 'BPSA', 'PARTNERS', 'Vandeir Ribeiro Gontijo Filho'].map(no), ligacoes: [] };
    const antes = JSON.stringify(g);
    expect(posicoesModeloE01(g)).toEqual([{ no_chave: 'Associados Butiá', camada: 3, coluna: .2 }, { no_chave: 'BPSA', camada: 2, coluna: 1.7 }, { no_chave: 'Vandeir Ribeiro Gontijo Filho', camada: 2.7, coluna: 3.4 }, { no_chave: 'PARTNERS', camada: 3, coluna: 1.7 }]);
    expect(JSON.stringify(g)).toBe(antes);
  });
  it('editor separa orientação de alinhamento dos problemas geométricos e contabiliza todos os avisos', () => {
    const lateral = 'Ligação lateral sem alinhamento horizontal nas posições atuais: Vandeir → BPSA.';
    const sobreposicao = 'Cartões sobrepostos: A / B';
    const paralelas = 'Trechos paralelos com menos de 24 px: A → B / C → B.';
    const resultado = classificarAvisosEditor([lateral, sobreposicao, paralelas]);
    expect(resultado).toEqual({ total: 3, criticos: [sobreposicao], laterais: [lateral] });
  });
  it('editor identifica ligações paralelas com distância menor que 24 px', () => {
    const layout = posicionarOrganogramaVisual(grafo, false, { posicoes, composicao });
    const [a,b] = layout.ligacoes; if (!a || !b) throw new Error('Ligação ausente');
    a.pontos = [{x:10,y:10},{x:100,y:10}]; b.pontos = [{x:10,y:33},{x:100,y:33}];
    expect(avisosLayout(layout,true).some(a => a.includes('menos de 24 px'))).toBe(true);
    b.pontos = [{x:10,y:34},{x:100,y:34}];
    expect(avisosLayout(layout,true).some(a => a.includes('menos de 24 px'))).toBe(false);
  });
});