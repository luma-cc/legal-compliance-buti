import type { GrafoOrganograma } from './organograma';
import { posicionarOrganogramaVisual, type SocioComposicao, type LayoutOrganograma } from './organograma-visual';

/** Landscape-only presentation: columns preserve the graph layers while packing full composition at readable size. */
export function layoutFolhaOrganograma(grafo: GrafoOrganograma, composicao: Map<string, SocioComposicao[]>, documentos: boolean, incluirComposicao: boolean): LayoutOrganograma {
  const base = posicionarOrganogramaVisual(grafo, true, { composicao, incluirComposicao, incluirDocumentos: documentos, compacto: true });
  const margem = 16; const larguraCartao = 198; const canal = 62;
  const camadas = base.camadas.map((c, coluna) => {
    let y = margem;
    const nos = c.nos.map(n => {
      const linhas = dividir(n.nome, 33);
      const composicaoVisual = n.composicaoVisual.map(s => ({ ...s, linhas: dividir(s.linhas.join(' '), 33) }));
      const linhasSocios = composicaoVisual.flatMap(s => s.linhas);
      const altura = 20 + linhas.length * 13 + (documentos && n.documento ? 12 : 0) + (linhasSocios.length ? 26 + linhasSocios.length * 12 + composicaoVisual.filter(s => s.documento).length * 12 : 0);
      const no = { ...n, x: margem + coluna * (larguraCartao + canal), y, largura: larguraCartao, altura, linhas, linhasSocios, composicaoVisual };
      y += altura + 16;
      return no;
    });
    return { ...c, nos };
  });
  const nos = camadas.flatMap(c => c.nos);
  if (!nos.length) return { ...base, largura: 0, altura: 0 };
  const mapa = new Map(nos.map(n => [n.id, n]));
  const largura = margem * 2 + camadas.length * larguraCartao + Math.max(0, camadas.length - 1) * canal;
  const baixo = Math.max(...nos.map(n => n.y + n.altura));
  const ligacoes = base.ligacoes.map(l => {
    const o = mapa.get(l.origem); const d = mapa.get(l.destino);
    if (!o || !d) return l;
    const entrada = base.ligacoes.filter(e => e.destino === d.id).findIndex(e => e.id === l.id);
    const saidas = base.ligacoes.filter(e => e.origem === o.id);
    const indice = saidas.findIndex(e => e.id === l.id);
    const y1 = o.y + o.altura * (indice + 1) / (saidas.length + 1);
    const entradas = base.ligacoes.filter(e => e.destino === d.id);
    const y2 = d.y + d.altura * (entrada + 1) / (entradas.length + 1);
    const x1 = o.x + o.largura; const x2 = d.x;
    let caminho: string;
    if (d.x === o.x) {
      const bus = x1 + 24;
      caminho = `M ${x1} ${y1} H ${bus} V ${y2} H ${x1}`;
    } else if (d.x - o.x <= larguraCartao + canal + 1 && d.x > o.x) {
      const meio = x1 + 20 + indice * 8;
      caminho = `M ${x1} ${y1} H ${meio} V ${y2} H ${x2}`;
    } else {
      const corredor = baixo + 16 + indice * 16;
      caminho = `M ${x1} ${y1} H ${x1 + 16} V ${corredor} H ${x2 - 16} V ${y2} H ${x2}`;
    }
    const lateral = d.x === o.x;
    return { ...l, d: caminho, larguraEtiqueta: 48, xEtiqueta: lateral ? x1 + 4 : x2 - 52, yEtiqueta: y2 - 18 };
  });
  return { nos, camadas, ligacoes, largura, altura: baixo + 80 };
}

function dividir(texto: string, limite: number): string[] {
  const linhas: string[] = []; let linha = '';
  for (const palavra of texto.split(/\s+/)) {
    if (linha && `${linha} ${palavra}`.length > limite) { linhas.push(linha); linha = palavra; }
    else linha = linha ? `${linha} ${palavra}` : palavra;
  }
  if (linha) linhas.push(linha);
  return linhas;
}
