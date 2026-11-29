import type { Ato, Sociedade, Socio } from './contratos-sociais';
import { consolidarSocios, formatarPercentual, percentualSocio, quebrarLinhas, type GrafoOrganograma, type LigacaoOrganograma, type NoOrganograma } from './organograma';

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
  composicaoVisual: { linhas: string[]; documento: string | null }[];
}
export interface LigacaoVisual extends LigacaoOrganograma {
  d: string;
  xEtiqueta: number;
  yEtiqueta: number;
  larguraEtiqueta: number;
}
export interface CamadaVisual { camada: number; nos: NoVisual[] }
export interface LayoutOrganograma { nos: NoVisual[]; ligacoes: LigacaoVisual[]; camadas: CamadaVisual[]; largura: number; altura: number }

export interface SocioComposicao { nome: string; percentual: string; documento?: string | null }

export function composicaoOrganograma(sociedades: Sociedade[], socios: Socio[]): Map<string, SocioComposicao[]> {
  const empresas = new Map(sociedades.map(s => [s.id, s]));
  const entradas = consolidarSocios(socios);
  const valor = (p: string) => p === '—' ? -Infinity : Number(p.replace('%', '').replaceAll('.', '').replace(',', '.'));
  return new Map(sociedades.map(s => [s.id, entradas.filter(p => p.sociedade_id === s.id)
    .map(p => ({ nome: p.rotulo_organograma?.trim() || empresas.get(p.sociedade_socia_id ?? '')?.nome || p.nome, percentual: p.grupo_consolidado ? formatarPercentual(p.percentual) : percentualSocio(p, socios), documento: p.grupo_consolidado ? null : p.sociedade_socia_id ? empresas.get(p.sociedade_socia_id)?.cnpj ?? null : p.documento }))
    .sort((a, b) => valor(b.percentual) - valor(a.percentual) || a.nome.localeCompare(b.nome, 'pt-BR'))]));
}

interface OpcoesVisuais {
  composicao?: Map<string, SocioComposicao[]>;
  incluirComposicao?: boolean;
  incluirDocumentos?: boolean;
  compacto?: boolean;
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
  const compacto = impressao && opcoes.compacto;
  const margem = compacto ? 8 : 32;
  const gapX = compacto ? 18 : impressao ? 52 : 80;
  const gapSatelite = compacto ? 72 : 112;
  const larguraCartao = compacto ? 254 : impressao ? 190 : 252;
  const fontes = compacto ? { nome: 12, documento: 11, socio: 11, padding: 16, cabecalho: 17 } : impressao ? { nome: 13, documento: 13, socio: 12, padding: 34, cabecalho: 22 } : { nome: 18, documento: 18, socio: 16, padding: 30, cabecalho: 26 };
  const preparar = (no: NoOrganograma): NoVisual => {
    const linhas = quebrarLinhas(no.nome, compacto ? 42 : impressao ? 25 : 28);
    const composicao: SocioComposicao[] = opcoes.incluirComposicao === false ? [] : opcoes.composicao?.get(no.id) ?? no.sociosOcultos;
    const composicaoVisual = composicao.map(s => ({ linhas: quebrarLinhas(`${s.nome} · ${s.percentual}`, compacto ? 42 : impressao ? 25 : 28), documento: opcoes.incluirDocumentos !== false ? s.documento ?? null : null }));
    const linhasSocios = composicaoVisual.flatMap(s => s.linhas);
    const altura = fontes.padding + linhas.length * fontes.nome + (opcoes.incluirDocumentos !== false && no.documento ? fontes.documento : 0)
      + (linhasSocios.length ? fontes.cabecalho + linhasSocios.length * fontes.socio + composicaoVisual.filter(s => s.documento).length * (compacto ? 11 : impressao ? 12 : 14) : 0);
    return { ...no, x: 0, y: 0, largura: larguraCartao, altura: Math.max(compacto ? 36 : 66, altura), camadaVisual: no.camada, linhas, linhasSocios, composicaoVisual };
  };
  const grupos = idsCamadas.map(camada => ({ camada, grupos: grafo.nos.filter(n => n.camada === camada && !destinoSatelite.has(n.id)).map(no => ({
    base: preparar(no), satelites: grafo.nos.filter(n => destinoSatelite.get(n.id) === no.id).map(preparar),
  })) }));
  const larguraGrupo = (g: { satelites: NoVisual[] }) => larguraCartao + (g.satelites.length ? gapSatelite + larguraCartao : 0);
  const paisLongos = [...new Set(grafo.ligacoes.filter(l => {
    const origem = mapaOriginal.get(l.origem); const destino = mapaOriginal.get(l.destino);
    return origem && destino && !destinoSatelite.has(origem.id) && idsCamadas.indexOf(destino.camada) !== idsCamadas.indexOf(origem.camada) + 1;
  }).map(l => l.origem))];
  const margemCanais = compacto ? 20 + paisLongos.length * 12 : 48 + paisLongos.length * 26;
  const largura = Math.max(900, ...grupos.map(c => c.grupos.reduce((s, g) => s + larguraGrupo(g), 0) + (c.grupos.length - 1) * gapX)) + margemCanais * 2;
  const nos: NoVisual[] = []; const camadas: CamadaVisual[] = [];
  let y = margem;
  for (const camada of grupos) {
    const larguraLinha = camada.grupos.reduce((s, g) => s + larguraGrupo(g), 0) + (camada.grupos.length - 1) * gapX;
    let x = (largura - larguraLinha) / 2;
    const posicionados: NoVisual[] = [];
    let alturaCamada = 0;
    for (const g of camada.grupos) {
      const alturaSatelites = g.satelites.reduce((s, n) => s + n.altura, 0) + Math.max(0, g.satelites.length - 1) * (compacto ? 12 : 28);
      const alturaGrupo = Math.max(g.base.altura, alturaSatelites);
      g.base.x = x; g.base.y = y + (alturaGrupo - g.base.altura) / 2;
      posicionados.push(g.base);
      let sy = y;
      for (const satelite of g.satelites) {
        satelite.x = x + larguraCartao + gapSatelite; satelite.y = sy; satelite.camadaVisual = camada.camada;
        posicionados.push(satelite); sy += satelite.altura + (compacto ? 12 : 28);
      }
      alturaCamada = Math.max(alturaCamada, alturaGrupo); x += larguraGrupo(g) + gapX;
    }
    nos.push(...posicionados); camadas.push({ camada: camada.camada, nos: posicionados });
    // One horizontal channel per parent, with clearance on both ends of the band.
    const paisCamada = new Set(grafo.ligacoes.filter(l => posicionados.some(n => n.id === l.origem) && !destinoSatelite.has(l.origem)).map(l => l.origem));
    y += alturaCamada + (compacto ? 24 + paisCamada.size * 14 : 72 + paisCamada.size * 26);
  }
  const altura = Math.max(...nos.map(n => n.y + n.altura)) + margem;
  const mapa = new Map(nos.map(n => [n.id, n]));
  const ligacoes = grafo.ligacoes.map(l => {
    const origem = mapa.get(l.origem); const destino = mapa.get(l.destino);
    const percentual = l.percentual;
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
      const horizontal = fundoCamada + (compacto ? 12 + canal * 14 : 24 + canal * 26);
      const indiceOrigem = idsCamadas.indexOf(origem.camadaVisual); const indiceDestino = idsCamadas.indexOf(destino.camadaVisual);
      if (indiceDestino === indiceOrigem + 1) {
        pontos = [{ x: x1, y: y1 }, { x: x1, y: horizontal }, { x: x2, y: horizontal }, { x: x2, y: y2 }];
      } else {
        // Long/cyclic links use outer lanes, never an intermediate card's edge.
        const lateral = margem + Math.max(0, paisLongos.indexOf(l.origem)) * (compacto ? 12 : 26);
        const chegada = y2 - (compacto ? 12 + entrada * 12 : 24 + entrada * 24);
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
