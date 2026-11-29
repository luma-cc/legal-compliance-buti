export interface PontoCanal { x: number; y: number }
export interface ObstaculoCanal { id: string; x: number; y: number; largura: number; altura: number; folga?: number }

/** Orthogonal visibility routing inside the diagram with a 24px card clearance. */
export function rotearCanal(inicio: PontoCanal, fim: PontoCanal, obstaculos: ObstaculoCanal[], largura: number, canais: number[], altura = Math.max(inicio.y, fim.y) + 48): PontoCanal[] {
  const xs = [...new Set([inicio.x, fim.x, ...obstaculos.flatMap(n => [n.x - (n.folga ?? 24), n.x + n.largura + (n.folga ?? 24)])])].filter(x => x >= 24 && x <= largura - 24).sort((a, b) => a - b);
  const ys = [...new Set([inicio.y, fim.y, ...canais, ...obstaculos.flatMap(n=>[n.y-(n.folga ?? 24),n.y+n.altura+(n.folga ?? 24)])])].filter(y => y >= 24 && y <= altura-24).sort((a, b) => a - b);
  const pontos = ys.flatMap(y => xs.map(x => ({ x, y })));
  const chave = (p: PontoCanal) => `${p.x}:${p.y}`;
  const livres = new Map(pontos.filter(p => !obstaculos.some(n => p.x > n.x - (n.folga ?? 24) + .5 && p.x < n.x + n.largura + (n.folga ?? 24) - .5 && p.y > n.y - (n.folga ?? 24) + .5 && p.y < n.y + n.altura + (n.folga ?? 24) - .5)).map(p => [chave(p), p]));
  const cruzamento = (a: PontoCanal, b: PontoCanal) => obstaculos.some(n => a.x === b.x
    ? a.x > n.x - (n.folga ?? 24) + .5 && a.x < n.x + n.largura + (n.folga ?? 24) - .5 && Math.max(a.y, b.y) > n.y - (n.folga ?? 24) + .5 && Math.min(a.y, b.y) < n.y + n.altura + (n.folga ?? 24) - .5
    : a.y > n.y - (n.folga ?? 24) + .5 && a.y < n.y + n.altura + (n.folga ?? 24) - .5 && Math.max(a.x, b.x) > n.x - (n.folga ?? 24) + .5 && Math.min(a.x, b.x) < n.x + n.largura + (n.folga ?? 24) - .5);
  const distancia = new Map<string, number>([[`${chave(inicio)}:v`, 0]]);
  const anteriores = new Map<string, string>();
  const fila = [{ p: inicio, direcao: 'v', custo: 0, id: `${chave(inicio)}:v` }];
  let final = '';
  while (fila.length) {
    fila.sort((a, b) => a.custo - b.custo);
    const atual = fila.shift(); if (!atual) break;
    if (atual.custo !== distancia.get(atual.id)) continue;
    if (chave(atual.p) === chave(fim)) { final = atual.id; break; }
    const ix = xs.indexOf(atual.p.x); const iy = ys.indexOf(atual.p.y);
    const candidatos = [xs[ix - 1] == null ? null : { x: xs[ix - 1] ?? 0, y: atual.p.y }, xs[ix + 1] == null ? null : { x: xs[ix + 1] ?? 0, y: atual.p.y }, ys[iy - 1] == null ? null : { x: atual.p.x, y: ys[iy - 1] ?? 0 }, ys[iy + 1] == null ? null : { x: atual.p.x, y: ys[iy + 1] ?? 0 }];
    for (const proximo of candidatos) {
      if (!proximo || !livres.has(chave(proximo)) || cruzamento(atual.p, proximo)) continue;
      const direcao = proximo.x === atual.p.x ? 'v' : 'h'; const id = `${chave(proximo)}:${direcao}`;
      const custo = atual.custo + Math.abs(proximo.x - atual.p.x) + Math.abs(proximo.y - atual.p.y) + (direcao !== atual.direcao ? 48 : 0);
      if (custo >= (distancia.get(id) ?? Infinity)) continue;
      distancia.set(id, custo); anteriores.set(id, atual.id); fila.push({ p: proximo, direcao, custo, id });
    }
  }
  if (!final) return [];
  const caminho: PontoCanal[] = [];
  while (final) {
    const [x, y] = final.split(':').map(Number); caminho.unshift({ x: x ?? 0, y: y ?? 0 }); final = anteriores.get(final) ?? '';
  }
  return caminho.filter((p, i) => i === 0 || i === caminho.length - 1 || !(caminho[i - 1]?.x === p.x && caminho[i + 1]?.x === p.x || caminho[i - 1]?.y === p.y && caminho[i + 1]?.y === p.y));
}