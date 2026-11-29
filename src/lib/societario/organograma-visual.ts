import { rotearCanal, type PontoCanal } from './organograma-canais';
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
  composicaoVisual: { linhas: string[]; nome: string; percentual: string; documento: string | null }[];
  larguraNome: number;
}
export interface LigacaoVisual extends LigacaoOrganograma {
  d: string;
  xEtiqueta: number;
  yEtiqueta: number;
  larguraEtiqueta: number;
  pontos: PontoCanal[];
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
  const margem = 24;
  const gapX = 96;
  const gapSatelite = 112;
  const fonte = impressao ? 19 : 13;
  const linhaNome = impressao ? 20 : 18;
  const linhaSocio = impressao ? 20 : 17;
  const preparar = (no: NoOrganograma): NoVisual => {
    const sociedade = mapaOriginal.has(no.id) && !no.id.startsWith('pessoa:') && !no.id.startsWith('grupo:');
    const composicao: SocioComposicao[] = opcoes.incluirComposicao === false ? [] : opcoes.composicao?.get(no.id) ?? no.sociosOcultos;
    const larguraNome = sociedade ? impressao ? 270 : Math.max(210, Math.min(410, ...composicao.map(s => s.nome.length * 6.5))) : 230;
    const larguraCartao = sociedade ? Math.max(420, larguraNome + (impressao ? 350 : 190)) : impressao ? 320 : 260;
    const linhas = quebrarLinhas(no.nome, Math.floor((larguraCartao - 32) / (impressao ? 9.5 : 7)));
    const composicaoVisual = composicao.map(s => ({ nome: s.nome, percentual: s.percentual,
      linhas: quebrarLinhas(s.nome, Math.floor(larguraNome / (fonte * 0.52))),
      documento: opcoes.incluirDocumentos !== false ? s.documento ?? null : null }));
    const linhasSocios = composicaoVisual.map(s => `${s.nome} · ${s.percentual}`);
    const altura = 28 + linhas.length * linhaNome + (opcoes.incluirDocumentos !== false && no.documento ? linhaNome : 0)
      + (composicaoVisual.length ? 48 + composicaoVisual.reduce((total, s) => total + s.linhas.length * linhaSocio, 0) : 0);
    return { ...no, x: 0, y: 0, largura: larguraCartao, larguraNome, altura: Math.max(66, altura), camadaVisual: no.camada, linhas, linhasSocios, composicaoVisual };
  };
  const grupos = idsCamadas.map(camada => ({ camada, grupos: grafo.nos.filter(n => n.camada === camada && !destinoSatelite.has(n.id)).map(no => ({
    base: preparar(no), satelites: grafo.nos.filter(n => destinoSatelite.get(n.id) === no.id).map(preparar),
  })) }));
  const larguraGrupo = (g: { base: NoVisual; satelites: NoVisual[] }) => g.base.largura + (g.satelites.length ? gapSatelite + Math.max(...g.satelites.map(n => n.largura)) : 0);
  const largura = Math.max(900, ...grupos.map(c => c.grupos.reduce((s, g) => s + larguraGrupo(g), 0) + (c.grupos.length - 1) * gapX)) + margem * 2;
  const nos: NoVisual[] = []; const camadas: CamadaVisual[] = [];
  const canais: number[] = [];
  let y = margem;
  for (const camada of grupos) {
    const larguraLinha = camada.grupos.reduce((s, g) => s + larguraGrupo(g), 0) + (camada.grupos.length - 1) * gapX;
    let x = (largura - larguraLinha) / 2;
    const posicionados: NoVisual[] = [];
    let alturaCamada = 0;
    for (const g of camada.grupos) {
      const alturaSatelites = g.satelites.reduce((s, n) => s + n.altura, 0) + Math.max(0, g.satelites.length - 1) * 24;
      const alturaGrupo = Math.max(g.base.altura, alturaSatelites);
      g.base.x = x; g.base.y = y;
      posicionados.push(g.base);
      let sy = y;
      for (const satelite of g.satelites) {
        satelite.x = x + g.base.largura + gapSatelite; satelite.y = sy; satelite.camadaVisual = camada.camada;
        posicionados.push(satelite); sy += satelite.altura + 24;
      }
      alturaCamada = Math.max(alturaCamada, alturaGrupo); x += larguraGrupo(g) + gapX;
    }
    nos.push(...posicionados); camadas.push({ camada: camada.camada, nos: posicionados });
    const pais = [...new Set(grafo.ligacoes.filter(l => posicionados.some(n => n.id === l.origem) && !destinoSatelite.has(l.origem)).map(l => l.origem))];
    for (let i = 0; i < Math.max(1, pais.length); i++) canais.push(y + alturaCamada + 24 + i * 24);
    y += alturaCamada + 56 + Math.max(0, pais.length - 1) * 24;
  }
  const altura = Math.max(...nos.map(n => n.y + n.altura)) + margem;
  const mapa = new Map(nos.map(n => [n.id, n]));
  const ligacoes = grafo.ligacoes.map(l => {
    const origem = mapa.get(l.origem); const destino = mapa.get(l.destino);
    const lateral = destinoSatelite.get(l.origem) === l.destino;
    const percentual = lateral && /^\d+%$/.test(l.percentual) ? l.percentual.replace('%', ',0%') : l.percentual;
    const larguraEtiqueta = Math.max(48, percentual.length * (impressao ? 9 : 7) + 14);
    if (!origem || !destino) return { ...l, percentual, d: '', pontos: [], xEtiqueta: 0, yEtiqueta: 0, larguraEtiqueta };
    const entradas = grafo.ligacoes.filter(e => e.destino === l.destino && !destinoSatelite.has(e.origem));
    const entrada = Math.max(0, entradas.findIndex(e => e.id === l.id));
    const camadaOrigem = camadas.find(c => c.camada === origem.camadaVisual);
    const fundoCamada = Math.max(...(camadaOrigem?.nos ?? [origem]).map(n => n.y + n.altura));
    const pais = [...new Set(grafo.ligacoes.filter(e => mapa.get(e.origem)?.camadaVisual === origem.camadaVisual && !destinoSatelite.has(e.origem)).map(e => e.origem))];
    const canal = Math.max(0, pais.indexOf(l.origem));
    let pontos: PontoCanal[]; let xEtiqueta: number; let yEtiqueta: number;
    if (lateral) {
      const yLateral = destino.y + 30 + grafo.ligacoes.filter(e => destinoSatelite.get(e.origem) === destino.id).findIndex(e => e.id === l.id) * 32;
      const x1 = origem.x; const x2 = destino.x + destino.largura;
      const y1 = origem.y + origem.altura / 2;
      const bus = x2 + 24 + grafo.ligacoes.filter(e => destinoSatelite.get(e.origem) === destino.id).findIndex(e => e.id === l.id) * 24;
      pontos = [{ x: x1, y: y1 }, { x: bus, y: y1 }, { x: bus, y: yLateral }, { x: x2, y: yLateral }];
      xEtiqueta = origem.x - larguraEtiqueta - 24; yEtiqueta = y1 - 28;
    } else {
      const x1 = origem.x + origem.largura / 2;
      const x2 = destino.x + destino.largura * (entrada + 1) / (entradas.length + 1);
      const y1 = origem.y + origem.altura; const y2 = destino.y;
      const inicio = { x: x1, y: fundoCamada + 24 + canal * 24 };
      const fim = { x: x2, y: y2 - 24 };
      const obstaculos = nos.filter(n => n.id !== origem.id && n.id !== destino.id);
      const direto = { x: fim.x, y: inicio.y };
      const horizontalLivre = !obstaculos.some(n => inicio.y > n.y - 24 && inicio.y < n.y + n.altura + 24 && Math.max(inicio.x, direto.x) > n.x - 24 && Math.min(inicio.x, direto.x) < n.x + n.largura + 24);
      const meio = horizontalLivre ? [inicio, ...rotearCanal(direto, fim, obstaculos, largura, canais)] : rotearCanal(inicio, fim, obstaculos, largura, canais);
      pontos = meio.length ? [{ x: x1, y: y1 }, ...meio, { x: x2, y: y2 }] : [];
      xEtiqueta = x2 + 8; yEtiqueta = y2 - 48;
    }
    return { ...l, percentual, pontos, d: caminhoArredondado(pontos), xEtiqueta, yEtiqueta, larguraEtiqueta };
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
