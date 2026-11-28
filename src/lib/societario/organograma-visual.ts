import type { Ato, Sociedade, Socio } from './contratos-sociais';
import { percentualSocio, quebrarLinhas, type GrafoOrganograma, type LigacaoOrganograma, type NoOrganograma } from './organograma';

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

export function composicaoOrganograma(sociedades: Sociedade[], socios: Socio[]): Map<string, { nome: string; percentual: string }[]> {
  const nomes = new Map(sociedades.map(s => [s.id, s.nome]));
  const valor = (p: string) => p === '—' ? -Infinity : Number(p.replace('%', '').replaceAll('.', '').replace(',', '.'));
  return new Map(sociedades.map(s => [s.id, socios.filter(p => p.sociedade_id === s.id)
    .map(p => ({ nome: p.rotulo_organograma?.trim() || nomes.get(p.sociedade_socia_id ?? '') || p.nome, percentual: percentualSocio(p, socios) }))
    .sort((a, b) => valor(b.percentual) - valor(a.percentual) || a.nome.localeCompare(b.nome, 'pt-BR'))]));
}

interface OpcoesVisuais {
  composicao?: Map<string, { nome: string; percentual: string }[]>;
  incluirComposicao?: boolean;
  incluirDocumentos?: boolean;
}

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
export function posicionarOrganogramaVisual(grafo: GrafoOrganograma, impressao = false, opcoes: OpcoesVisuais = {}): LayoutOrganograma {
  if (!grafo.nos.length) return { nos: [], ligacoes: [], camadas: [], largura: 0, altura: 0 };
  const mapaOriginal = new Map(grafo.nos.map(n => [n.id, n]));
  const destinoSatelite = new Map<string, string>();
  for (const no of grafo.nos) {
    if (!no.id.startsWith('pessoa:') || no.camadaOverride == null) continue;
    const saidas = grafo.ligacoes.filter(l => l.origem === no.id);
    const destino = saidas.length === 1 ? mapaOriginal.get(saidas[0]?.destino ?? '') : undefined;
    if (destino && no.camada > destino.camada) destinoSatelite.set(no.id, destino.id);
  }
  const idsCamadas = [...new Set(grafo.nos.filter(n => !destinoSatelite.has(n.id)).map(n => n.camada))].sort((a, b) => a - b);
  const margem = 32;
  const gapX = impressao ? 52 : 80;
  const gapSatelite = 112;
  const larguraCartao = impressao ? 190 : 252;
  const fontes = impressao ? { nome: 13, documento: 13, socio: 12, padding: 34, cabecalho: 22 } : { nome: 18, documento: 18, socio: 16, padding: 30, cabecalho: 26 };
  const preparar = (no: NoOrganograma): NoVisual => {
    const linhas = quebrarLinhas(no.nome, impressao ? 25 : 28);
    const composicao = opcoes.incluirComposicao === false ? [] : opcoes.composicao?.get(no.id) ?? no.sociosOcultos;
    const linhasSocios = composicao.flatMap(s => quebrarLinhas(`${s.nome} · ${s.percentual}`, impressao ? 25 : 28));
    const altura = fontes.padding + linhas.length * fontes.nome + (opcoes.incluirDocumentos !== false && no.documento ? fontes.documento : 0)
      + (linhasSocios.length ? fontes.cabecalho + linhasSocios.length * fontes.socio : 0);
    return { ...no, x: 0, y: 0, largura: larguraCartao, altura: Math.max(66, altura), camadaVisual: no.camada, linhas, linhasSocios };
  };
  const grupos = idsCamadas.map(camada => ({ camada, grupos: grafo.nos.filter(n => n.camada === camada && !destinoSatelite.has(n.id)).map(no => ({
    base: preparar(no), satelites: grafo.nos.filter(n => destinoSatelite.get(n.id) === no.id).map(preparar),
  })) }));
  const larguraGrupo = (g: { satelites: NoVisual[] }) => larguraCartao + (g.satelites.length ? gapSatelite + larguraCartao : 0);
  const paisLongos = [...new Set(grafo.ligacoes.filter(l => {
    const origem = mapaOriginal.get(l.origem); const destino = mapaOriginal.get(l.destino);
    return origem && destino && !destinoSatelite.has(origem.id) && idsCamadas.indexOf(destino.camada) !== idsCamadas.indexOf(origem.camada) + 1;
  }).map(l => l.origem))];
  const margemCanais = 48 + paisLongos.length * 26;
  const largura = Math.max(900, ...grupos.map(c => c.grupos.reduce((s, g) => s + larguraGrupo(g), 0) + (c.grupos.length - 1) * gapX)) + margemCanais * 2;
  const nos: NoVisual[] = []; const camadas: CamadaVisual[] = [];
  let y = margem;
  for (const camada of grupos) {
    const larguraLinha = camada.grupos.reduce((s, g) => s + larguraGrupo(g), 0) + (camada.grupos.length - 1) * gapX;
    let x = (largura - larguraLinha) / 2;
    const posicionados: NoVisual[] = [];
    let alturaCamada = 0;
    for (const g of camada.grupos) {
      const alturaSatelites = g.satelites.reduce((s, n) => s + n.altura, 0) + Math.max(0, g.satelites.length - 1) * 28;
      const alturaGrupo = Math.max(g.base.altura, alturaSatelites);
      g.base.x = x; g.base.y = y + (alturaGrupo - g.base.altura) / 2;
      posicionados.push(g.base);
      let sy = y;
      for (const satelite of g.satelites) {
        satelite.x = x + larguraCartao + gapSatelite; satelite.y = sy; satelite.camadaVisual = camada.camada;
        posicionados.push(satelite); sy += satelite.altura + 28;
      }
      alturaCamada = Math.max(alturaCamada, alturaGrupo); x += larguraGrupo(g) + gapX;
    }
    nos.push(...posicionados); camadas.push({ camada: camada.camada, nos: posicionados });
    // One horizontal channel per parent, with clearance on both ends of the band.
    const paisCamada = new Set(grafo.ligacoes.filter(l => posicionados.some(n => n.id === l.origem) && !destinoSatelite.has(l.origem)).map(l => l.origem));
    y += alturaCamada + 72 + paisCamada.size * 26;
  }
  const altura = Math.max(...nos.map(n => n.y + n.altura)) + margem;
  const mapa = new Map(nos.map(n => [n.id, n]));
  const ligacoes = grafo.ligacoes.map(l => {
    const origem = mapa.get(l.origem); const destino = mapa.get(l.destino);
    const percentual = /^\d+%$/.test(l.percentual) ? l.percentual.replace('%', ',0%') : l.percentual;
    const larguraEtiqueta = Math.max(40, percentual.length * 7 + 14);
    if (!origem || !destino) return { ...l, percentual, d: '', xEtiqueta: 0, yEtiqueta: 0, larguraEtiqueta };
    const entradas = grafo.ligacoes.filter(e => e.destino === l.destino && !destinoSatelite.has(e.origem));
    const entrada = Math.max(0, entradas.findIndex(e => e.id === l.id));
    const paisCamada = [...new Set(grafo.ligacoes.filter(e => mapa.get(e.origem)?.camadaVisual === origem.camadaVisual && !destinoSatelite.has(e.origem)).map(e => e.origem))];
    const canal = Math.max(0, paisCamada.indexOf(l.origem));
    let pontos: Ponto[]; let xEtiqueta: number; let yEtiqueta: number;
    if (destinoSatelite.get(origem.id) === destino.id) {
      const x1 = origem.x; const x2 = destino.x + destino.largura;
      const bus = x2 + 32;
      const y1 = origem.y + origem.altura / 2; const y2 = destino.y + destino.altura / 2;
      pontos = [{ x: x1, y: y1 }, { x: bus, y: y1 }, { x: bus, y: y2 }, { x: x2, y: y2 }];
      xEtiqueta = origem.x - larguraEtiqueta - 8; yEtiqueta = y1 - 22;
    } else {
      const x1 = origem.x + origem.largura / 2;
      const x2 = destino.x + 24 + (destino.largura - 48) * (entrada + 1) / (entradas.length + 1);
      const y1 = origem.y + origem.altura; const y2 = destino.y;
      const camadaOrigem = camadas.find(c => c.camada === origem.camadaVisual);
      const fundoCamada = Math.max(...(camadaOrigem?.nos ?? [origem]).map(n => n.y + n.altura));
      const horizontal = fundoCamada + 24 + canal * 26;
      const indiceOrigem = idsCamadas.indexOf(origem.camadaVisual); const indiceDestino = idsCamadas.indexOf(destino.camadaVisual);
      if (indiceDestino === indiceOrigem + 1) {
        pontos = [{ x: x1, y: y1 }, { x: x1, y: horizontal }, { x: x2, y: horizontal }, { x: x2, y: y2 }];
      } else {
        // Long/cyclic links use outer lanes, never an intermediate card's edge.
        const lateral = margem + Math.max(0, paisLongos.indexOf(l.origem)) * 26;
        const chegada = y2 - 24 - entrada * 24;
        pontos = [{ x: x1, y: y1 }, { x: x1, y: horizontal }, { x: lateral, y: horizontal }, { x: lateral, y: chegada }, { x: x2, y: chegada }, { x: x2, y: y2 }];
      }
      xEtiqueta = x2 + 6; yEtiqueta = y2 - 22;
    }
    return { ...l, percentual, d: caminhoArredondado(pontos), xEtiqueta, yEtiqueta, larguraEtiqueta };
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
