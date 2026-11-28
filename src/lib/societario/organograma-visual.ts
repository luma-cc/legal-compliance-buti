import type { Ato, Sociedade } from './contratos-sociais';
import { quebrarLinhas, type GrafoOrganograma, type LigacaoOrganograma, type NoOrganograma } from './organograma';

export type AtoReferencia = Pick<Ato, 'id' | 'sociedade_id' | 'numero' | 'titulo' | 'data_registro' | 'data_efeitos' | 'altera_participacao'>;
type SociedadeReferencia = Pick<Sociedade, 'id' | 'sigla' | 'externa'>;

export interface ReferenciaOrganograma {
  chave: string;
  periodo: string;
  semAto: boolean;
  fonte: string;
  ato: { id: string; sociedade: string; numero: number; titulo: string; data: string } | null;
}

export function formatarMesAno(chave: string): string {
  const [ano, mes] = chave.split('-').map(Number);
  if (!ano || !mes || mes < 1 || mes > 12) return chave;
  const nome = new Date(Date.UTC(ano, mes - 1, 1)).toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' });
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)} ${ano}`;
}

export const TITULO_IMPRESSAO_ORGANOGRAMA = 'butia_organograma_societario';

/** Nome sugerido do arquivo PDF: o título base sufixado pelo mês de referência (AAAA-MM). */
export function tituloArquivoOrganograma(chave: string): string {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(chave) ? `${TITULO_IMPRESSAO_ORGANOGRAMA}_${chave}` : TITULO_IMPRESSAO_ORGANOGRAMA;
}

function chaveLocal(data: Date): string {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`;
}

function dataValida(data: string | null): data is string {
  if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const [ano, mes, dia] = data.split('-').map(Number);
  const convertida = new Date(Date.UTC(ano ?? 0, (mes ?? 1) - 1, dia ?? 1));
  return convertida.getUTCFullYear() === ano && convertida.getUTCMonth() === (mes ?? 0) - 1 && convertida.getUTCDate() === dia;
}

/** Escolhe o ato de participação mais recente sem misturar sociedades externas nem fuso horário. */
export function referenciaOrganograma(atos: AtoReferencia[], sociedades: SociedadeReferencia[], hoje = new Date()): ReferenciaOrganograma {
  const internas = new Map(sociedades.filter(s => !s.externa).map(s => [s.id, s.sigla]));
  const candidatos = atos.filter(a => a.altera_participacao && internas.has(a.sociedade_id))
    .map(a => ({ ato: a, data: a.data_registro || a.data_efeitos }))
    .filter((a): a is { ato: AtoReferencia; data: string } => dataValida(a.data))
    .sort((a, b) => b.data.localeCompare(a.data) || b.ato.numero - a.ato.numero || a.ato.id.localeCompare(b.ato.id));
  const escolhido = candidatos[0];
  if (!escolhido) {
    const chave = chaveLocal(hoje);
    return { chave, periodo: formatarMesAno(chave), semAto: true, fonte: 'sem ato de referência', ato: null };
  }
  const { ato, data } = escolhido;
  const chave = data.slice(0, 7);
  const sociedade = internas.get(ato.sociedade_id) ?? 'Sociedade';
  return {
    chave, periodo: formatarMesAno(chave), semAto: false, ato: { id: ato.id, sociedade, numero: ato.numero, titulo: ato.titulo, data },
    fonte: `${sociedade} · ato ${ato.numero} · ${ato.titulo}`,
  };
}

export interface NoVisual extends NoOrganograma {
  x: number;
  y: number;
  largura: number;
  altura: number;
  camadaVisual: number;
  linhas: string[];
  linhasSocios: string[];
}
export interface LigacaoVisual extends LigacaoOrganograma {
  d: string;
  xEtiqueta: number;
  yEtiqueta: number;
  larguraEtiqueta: number;
}
export interface CamadaVisual { camada: number; nos: NoVisual[] }
export interface LayoutOrganograma { nos: NoVisual[]; ligacoes: LigacaoVisual[]; camadas: CamadaVisual[]; largura: number; altura: number }

type Ponto = { x: number; y: number };
function caminhoArredondado(pontos: Ponto[], raio = 8): string {
  const limpos = pontos.filter((p, i) => i === 0 || p.x !== pontos[i - 1]?.x || p.y !== pontos[i - 1]?.y);
  const primeiro = limpos[0];
  if (!primeiro) return '';
  let d = `M ${primeiro.x} ${primeiro.y}`;
  for (let i = 1; i < limpos.length - 1; i += 1) {
    const anterior = limpos[i - 1]; const atual = limpos[i]; const proximo = limpos[i + 1];
    if (!anterior || !atual || !proximo) continue;
    const entrada = Math.hypot(atual.x - anterior.x, atual.y - anterior.y);
    const saida = Math.hypot(proximo.x - atual.x, proximo.y - atual.y);
    const r = Math.min(raio, entrada / 2, saida / 2);
    const antes = { x: atual.x - (atual.x - anterior.x) / entrada * r, y: atual.y - (atual.y - anterior.y) / entrada * r };
    const depois = { x: atual.x + (proximo.x - atual.x) / saida * r, y: atual.y + (proximo.y - atual.y) / saida * r };
    d += ` L ${antes.x} ${antes.y} Q ${atual.x} ${atual.y} ${depois.x} ${depois.y}`;
  }
  const ultimo = limpos.at(-1);
  if (ultimo) d += ` L ${ultimo.x} ${ultimo.y}`;
  return d;
}

/**
 * Layout apenas visual: pessoas com camada explícita abaixo de seu único destino viram
 * satélites laterais desse destino. As camadas calculadas em organograma.ts não mudam.
 */
export function posicionarOrganogramaVisual(grafo: GrafoOrganograma, impressao = false): LayoutOrganograma {
  if (!grafo.nos.length) return { nos: [], ligacoes: [], camadas: [], largura: 0, altura: 0 };
  const mapaOriginal = new Map(grafo.nos.map(n => [n.id, n]));
  const destinoSatelite = new Map<string, string>();
  for (const no of grafo.nos) {
    if (!no.id.startsWith('pessoa:') || no.camadaOverride == null) continue;
    const saidas = grafo.ligacoes.filter(l => l.origem === no.id);
    const destino = saidas.length === 1 ? mapaOriginal.get(saidas[0]?.destino ?? '') : undefined;
    if (destino && no.camada > destino.camada) destinoSatelite.set(no.id, destino.id);
  }
  const camadaDe = (no: NoOrganograma) => {
    const destino = destinoSatelite.get(no.id);
    return destino ? mapaOriginal.get(destino)?.camada ?? no.camada : no.camada;
  };
  const idsCamadas = [...new Set(grafo.nos.map(camadaDe))].sort((a, b) => a - b);
  const linhasPorCamada = idsCamadas.map(camada => {
    const base = grafo.nos.filter(n => n.camada === camada && !destinoSatelite.has(n.id));
    const ordenados: NoOrganograma[] = [];
    for (const no of base) {
      ordenados.push(no);
      ordenados.push(...grafo.nos.filter(n => destinoSatelite.get(n.id) === no.id));
    }
    for (const no of grafo.nos.filter(n => camadaDe(n) === camada && !ordenados.includes(n))) ordenados.push(no);
    return { camada, nos: ordenados };
  });
  const margem = impressao ? 24 : 32;
  const gapX = impressao ? 14 : 28;
  const gapY = impressao ? 42 : 72;
  const maximo = Math.max(...linhasPorCamada.map(c => c.nos.length), 1);
  const larguraCartao = impressao ? Math.max(146, Math.min(176, Math.floor((1000 - margem * 2 - gapX * (maximo - 1)) / maximo))) : 252;
  const largura = Math.max(impressao ? 960 : 900, ...linhasPorCamada.map(c => c.nos.length * (larguraCartao + gapX) - gapX + margem * 2));
  const nos: NoVisual[] = [];
  const camadas: CamadaVisual[] = [];
  let y = margem;
  for (const linha of linhasPorCamada) {
    const preparados = linha.nos.map(no => {
      const linhas = quebrarLinhas(no.nome, impressao ? 28 : 31);
      const linhasSocios = no.sociosOcultos.flatMap(s => quebrarLinhas(`${s.nome} · ${s.percentual}`, impressao ? 30 : 36));
      const altura = impressao
        ? 16 + linhas.length * 13 + (no.documento ? 13 : 0) + (linhasSocios.length ? 6 + linhasSocios.length * 12 : 0)
        : 24 + linhas.length * 18 + (no.documento ? 18 : 0) + (linhasSocios.length ? 10 + linhasSocios.length * 16 : 0);
      return { no, linhas, linhasSocios, altura: Math.max(impressao ? 48 : 66, altura) };
    });
    const alturaCamada = Math.max(...preparados.map(n => n.altura));
    const larguraLinha = preparados.length * (larguraCartao + gapX) - gapX;
    const inicio = (largura - larguraLinha) / 2;
    const posicionados = preparados.map((p, i) => ({
      ...p.no, x: inicio + i * (larguraCartao + gapX), y, largura: larguraCartao, altura: p.altura,
      camadaVisual: linha.camada, linhas: p.linhas, linhasSocios: p.linhasSocios,
    }));
    nos.push(...posicionados); camadas.push({ camada: linha.camada, nos: posicionados });
    y += alturaCamada + gapY;
  }
  const altura = y - gapY + margem;
  const mapa = new Map(nos.map(n => [n.id, n]));
  const ligacoes = grafo.ligacoes.map(l => {
    const origem = mapa.get(l.origem); const destino = mapa.get(l.destino);
    const larguraEtiqueta = Math.max(impressao ? 28 : 34, l.percentual.length * (impressao ? 6 : 7) + 14);
    if (!origem || !destino) return { ...l, d: '', xEtiqueta: 0, yEtiqueta: 0, larguraEtiqueta };
    const entradas = grafo.ligacoes.filter(e => e.destino === l.destino);
    const entrada = Math.max(0, entradas.findIndex(e => e.id === l.id));
    let pontos: Ponto[]; let xEtiqueta: number; let yEtiqueta: number;
    if (origem.camadaVisual === destino.camadaVisual) {
      const origemEsquerda = origem.x < destino.x;
      const x1 = origemEsquerda ? origem.x + origem.largura : origem.x;
      const x2 = origemEsquerda ? destino.x : destino.x + destino.largura;
      const y1 = origem.y + origem.altura / 2; const y2 = destino.y + destino.altura / 2;
      const meio = (x1 + x2) / 2;
      pontos = [{ x: x1, y: y1 }, { x: meio, y: y1 }, { x: meio, y: y2 }, { x: x2, y: y2 }];
      xEtiqueta = origemEsquerda ? x2 - larguraEtiqueta - 6 : x2 + 6;
      yEtiqueta = y2 - 9;
    } else if (destino.y > origem.y + origem.altura) {
      const x1 = origem.x + origem.largura / 2;
      const x2 = destino.x + destino.largura * (entrada + 1) / (entradas.length + 1);
      const y1 = origem.y + origem.altura; const y2 = destino.y;
      const tronco = y1 + (y2 - y1) * 0.46;
      pontos = [{ x: x1, y: y1 }, { x: x1, y: tronco }, { x: x2, y: tronco }, { x: x2, y: y2 }];
      xEtiqueta = Math.min(largura - larguraEtiqueta - 4, x2 + 6); yEtiqueta = y2 - 25;
    } else {
      const x1 = origem.x + origem.largura; const x2 = destino.x + destino.largura;
      const lateral = Math.max(x1, x2) + 18;
      const y1 = origem.y + origem.altura / 2; const y2 = destino.y + destino.altura / 2;
      pontos = [{ x: x1, y: y1 }, { x: lateral, y: y1 }, { x: lateral, y: y2 }, { x: x2, y: y2 }];
      xEtiqueta = Math.min(largura - larguraEtiqueta - 4, x2 + 5); yEtiqueta = y2 - 9;
    }
    return { ...l, d: caminhoArredondado(pontos), xEtiqueta, yEtiqueta, larguraEtiqueta };
  });
  return { nos, ligacoes, camadas, largura, altura };
}

/** Cartões e ligações que pertencem à genealogia do cartão sob o cursor. */
export function relacionadosOrganograma(grafo: GrafoOrganograma, id: string | null): Set<string> {
  const relacionados = new Set<string>();
  if (!id) return relacionados;
  relacionados.add(id);
  const visitar = (atual: string, direcao: 'origem' | 'destino') => {
    for (const ligacao of grafo.ligacoes.filter(l => l[direcao] === atual)) {
      const vizinho = direcao === 'origem' ? ligacao.destino : ligacao.origem;
      if (!relacionados.has(vizinho)) { relacionados.add(vizinho); visitar(vizinho, direcao); }
    }
  };
  visitar(id, 'origem'); visitar(id, 'destino');
  return relacionados;
}
