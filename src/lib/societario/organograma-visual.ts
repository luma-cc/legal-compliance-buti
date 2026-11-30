import { rotearCanal, type PontoCanal, type ObstaculoCanal } from './organograma-canais';
import type { Ato, Sociedade, Socio } from './contratos-sociais';
import { resolverPosicoes, type PosicaoOrganograma } from './organograma-posicoes';
import { consolidarSocios, formatarPercentualOrganograma, percentualSocioNumero, quebrarLinhas, type GrafoOrganograma, type LigacaoOrganograma, type NoOrganograma } from './organograma';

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
  posicaoPadrao: boolean;
}
export interface LigacaoVisual extends LigacaoOrganograma {
  d: string;
  xEtiqueta: number;
  yEtiqueta: number;
  larguraEtiqueta: number;
  alturaEtiqueta: number;
  fonteEtiqueta: number;
  pontos: PontoCanal[];
}
export interface CamadaVisual { camada: number; nos: NoVisual[] }
export interface LayoutOrganograma { nos: NoVisual[]; ligacoes: LigacaoVisual[]; camadas: CamadaVisual[]; largura: number; altura: number; passoX: number; ysCamadas: { camada: number; y: number }[] }

export interface SocioComposicao { nome: string; percentual: string; documento?: string | null }

export function composicaoOrganograma(sociedades: Sociedade[], socios: Socio[]): Map<string, SocioComposicao[]> {
  const empresas = new Map(sociedades.map(s => [s.id, s]));
  const entradas = consolidarSocios(socios);
  const valor = (p: string) => p === '—' ? -Infinity : Number(p.replace('%', '').replaceAll('.', '').replace(',', '.'));
  return new Map(sociedades.map(s => [s.id, entradas.filter(p => p.sociedade_id === s.id)
    .map(p => ({ nome: p.nome_exibicao?.trim() || p.rotulo_organograma?.trim() || empresas.get(p.sociedade_socia_id ?? '')?.nome || p.nome, percentual: formatarPercentualOrganograma(p.grupo_consolidado ? p.percentual : percentualSocioNumero(p, socios)), documento: p.grupo_consolidado ? null : p.sociedade_socia_id ? empresas.get(p.sociedade_socia_id)?.cnpj ?? null : p.documento }))
    .sort((a, b) => valor(b.percentual) - valor(a.percentual) || a.nome.localeCompare(b.nome, 'pt-BR'))]));
}

interface OpcoesVisuais {
  composicao?: Map<string, SocioComposicao[]>;
  incluirComposicao?: boolean;
  incluirDocumentos?: boolean;
  compacto?: boolean;
  posicoes?: PosicaoOrganograma[];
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

/** Conservative font metrics keep geometry deterministic in both HTML and vector print. */
export function larguraTextoOrganograma(texto: string, fonte: number): number {
  return Math.ceil([...texto].reduce((s, c) => s + (/^[ilI1., :;|]$/.test(c) ? .3 : /^[MWmw@%]$/.test(c) ? .85 : /^[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ0-9]$/.test(c) ? .66 : .56), 0) * fonte);
}

export const FOLGA_EMPILHADOS = 20;
export const FOLGA_CONTORNO = 24;
export const SEPARACAO_SAIDAS = 12;

/** Cards sharing a column keep a visual gap; only drawing coordinates move, never saved positions. */
function afastarEmpilhados(nos: NoVisual[]) {
  for (let volta = 0; volta < nos.length; volta++) {
    let mudou = false;
    const ordenados = [...nos].sort((a, b) => a.y - b.y || a.x - b.x);
    for (const [i, b] of ordenados.entries()) for (const a of ordenados.slice(0, i)) {
      if (a.x >= b.x + b.largura || a.x + a.largura <= b.x) continue;
      const minimo = a.y + a.altura + FOLGA_EMPILHADOS;
      if (b.y >= a.y && b.y < minimo) { b.y = minimo; mudou = true; }
    }
    if (!mudou) return;
  }
}

type Trecho = { a: PontoCanal; b: PontoCanal; origem: string; destino: string };
function distanciaTrechos(t: Trecho, u: Trecho): number {
  const v = t.a.x === t.b.x;
  if (v !== (u.a.x === u.b.x)) return Infinity;
  const sobre = v
    ? Math.min(Math.max(t.a.y, t.b.y), Math.max(u.a.y, u.b.y)) - Math.max(Math.min(t.a.y, t.b.y), Math.min(u.a.y, u.b.y))
    : Math.min(Math.max(t.a.x, t.b.x), Math.max(u.a.x, u.b.x)) - Math.max(Math.min(t.a.x, t.b.x), Math.min(u.a.x, u.b.x));
  if (sobre <= 1) return Infinity;
  return v ? Math.abs(t.a.x - u.a.x) : Math.abs(t.a.y - u.a.y);
}
function trechoInvadeCartao(a: PontoCanal, b: PontoCanal, l: LigacaoVisual, nos: NoVisual[]): boolean {
  return nos.some(n => {
    const extremo = n.id === l.origem || n.id === l.destino;
    const f = extremo ? 0 : SEPARACAO_SAIDAS - .5;
    const fx = extremo ? 0 : FOLGA_CONTORNO - .5;
    return a.x === b.x
      ? a.x > n.x - fx && a.x < n.x + n.largura + fx && Math.max(a.y, b.y) > n.y - f && Math.min(a.y, b.y) < n.y + n.altura + f
      : a.y > n.y - f && a.y < n.y + n.altura + f && Math.max(a.x, b.x) > n.x - f && Math.min(a.x, b.x) < n.x + n.largura + f;
  });
}

/** Links leaving one card's base get ordered stems and their own horizontal lanes, 12 px apart, without crossings. */
export function redistribuirSaidasBase(ligacoes: LigacaoVisual[], nos: NoVisual[]) {
  const mapa = new Map(nos.map(n => [n.id, n]));
  const grupos = new Map<string, LigacaoVisual[]>();
  for (const l of ligacoes) {
    const o = mapa.get(l.origem); const d = mapa.get(l.destino); const p0 = l.pontos[0]; const pn = l.pontos.at(-1);
    if (!o || !d || !p0 || !pn || p0.y !== o.y + o.altura || pn.y !== d.y || d.y <= p0.y) continue;
    grupos.set(o.id, [...(grupos.get(o.id) ?? []), l]);
  }
  for (const [id, grupo] of grupos) {
    if (grupo.length < 2) continue;
    const o = mapa.get(id); if (!o) continue;
    const base = o.y + o.altura;
    const itens = grupo.map(l => ({ l, x2: l.pontos.at(-1)?.x ?? 0, y2: l.pontos.at(-1)?.y ?? 0, x1: 0 })).sort((a, b) => a.x2 - b.x2);
    const centro = o.x + o.largura / 2;
    itens.forEach((it, i) => { it.x1 = centro + (i - (itens.length - 1) / 2) * 24; });
    itens.forEach((it, i) => {
      const vizinhosOk = (x: number) => itens.every((v, j) => j === i || Math.abs(v.x1 - x) >= SEPARACAO_SAIDAS);
      if (Math.abs(it.x2 - it.x1) < 24 && it.x2 >= o.x + 12 && it.x2 <= o.x + o.largura - 12 && vizinhosOk(it.x2)) it.x1 = it.x2;
    });
    const esquerda = itens.filter(it => it.x2 < it.x1).sort((a, b) => a.x1 - b.x1);
    const direita = itens.filter(it => it.x2 > it.x1).sort((a, b) => a.x1 - b.x1);
    const yMin = base + SEPARACAO_SAIDAS;
    const yMax = Math.min(...grupo.map(l => l.yEtiqueta - 4), ...itens.map(it => it.y2 - SEPARACAO_SAIDAS));
    const faixas = Math.max(esquerda.length, direita.length);
    if (yMin + (faixas - 1) * SEPARACAO_SAIDAS > yMax) continue;
    const yFaixa = new Map<LigacaoVisual, number>();
    esquerda.forEach((it, i) => yFaixa.set(it.l, yMin + i * SEPARACAO_SAIDAS));
    direita.forEach((it, i) => yFaixa.set(it.l, yMin + (direita.length - 1 - i) * SEPARACAO_SAIDAS));
    const novos = new Map(itens.map(it => {
      const y = yFaixa.get(it.l);
      const pts: PontoCanal[] = y === undefined ? [{ x: it.x1, y: base }, { x: it.x2, y: it.y2 }] : [{ x: it.x1, y: base }, { x: it.x1, y }, { x: it.x2, y }, { x: it.x2, y: it.y2 }];
      return [it.l, pts];
    }));
    const etiquetas = ligacoes.filter(l => !grupo.includes(l));
    const valido = [...novos].every(([l, pts]) => pts.every((b, k) => {
      const a = pts[k - 1]; if (!a) return true;
      if (trechoInvadeCartao(a, b, l, nos)) return false;
      return !etiquetas.some(e => Math.max(a.x, b.x) > e.xEtiqueta && Math.min(a.x, b.x) < e.xEtiqueta + e.larguraEtiqueta && Math.max(a.y, b.y) > e.yEtiqueta && Math.min(a.y, b.y) < e.yEtiqueta + e.alturaEtiqueta);
    }));
    if (valido) for (const [l, pts] of novos) l.pontos = pts;
  }
}

function trechoInvadeEtiqueta(a: PontoCanal, b: PontoCanal, ligacoes: LigacaoVisual[]): boolean {
  return ligacoes.some(e => Math.max(a.x, b.x) > e.xEtiqueta && Math.min(a.x, b.x) < e.xEtiqueta + e.larguraEtiqueta
    && Math.max(a.y, b.y) > e.yEtiqueta && Math.min(a.y, b.y) < e.yEtiqueta + e.alturaEtiqueta);
}

/** Separate base exits by 12 px and converging entry lanes by 24 px, keeping every card port fixed. */
export function separarTrechos(ligacoes: LigacaoVisual[], nos: NoVisual[]) {
  const colocados: Trecho[] = [];
  const mapa = new Map(nos.map(n => [n.id, n]));
  const processadas = new Set<string>();
  const ordenadas: LigacaoVisual[] = [];
  const maiorFaixaHorizontal = (l: LigacaoVisual) => Math.max(0, ...l.pontos.slice(1).map((b, i) => {
    const a = l.pontos[i]; return a && a.y === b.y ? Math.abs(b.x - a.x) : 0;
  }));
  for (const ligacao of ligacoes) {
    if (processadas.has(ligacao.id)) continue;
    const grupo = ligacoes.filter(l => l.destino === ligacao.destino).sort((a, b) => maiorFaixaHorizontal(b) - maiorFaixaHorizontal(a));
    for (const l of grupo) if (!processadas.has(l.id)) { processadas.add(l.id); ordenadas.push(l); }
  }
  for (const l of ordenadas) {
    const pts = l.pontos;
    for (let k = 2; k < pts.length - 1; k++) {
      const a = pts[k - 1]; const b = pts[k]; const antes = pts[k - 2]; const depois = pts[k + 1];
      if (!a || !b || !antes || !depois) continue;
      const vertical = a.x === b.x;
      if ((antes.x === a.x) === vertical || (b.x === depois.x) === vertical) continue;
      const conflito = (pa: PontoCanal, pb: PontoCanal) => colocados.some(t => {
        const mesmaEntrada = t.destino === l.destino;
        if (!mesmaEntrada && t.origem !== l.origem) return false;
        const minimo = mesmaEntrada ? FOLGA_CONTORNO : SEPARACAO_SAIDAS;
        return distanciaTrechos({ a: pa, b: pb, origem: l.origem, destino: l.destino }, t) < minimo - .01;
      });
      if (!conflito(a, b)) continue;
      for (const passo of [1, -1, 2, -2, 3, -3, 4, -4]) {
        const d = passo * SEPARACAO_SAIDAS;
        const na = vertical ? { x: a.x + d, y: a.y } : { x: a.x, y: a.y + d };
        const nb = vertical ? { x: b.x + d, y: b.y } : { x: b.x, y: b.y + d };
        if (!vertical) {
          const origem = mapa.get(l.origem); const destino = mapa.get(l.destino);
          const entradaDescendente = origem && destino && origem.y + origem.altura <= destino.y;
          if (entradaDescendente ? na.y < Math.max(origem.y + origem.altura, antes.y) || na.y > Math.min(destino.y, depois.y)
            : na.y < Math.min(antes.y, depois.y) || na.y > Math.max(antes.y, depois.y)) continue;
        }
        const alterados = [[na, nb], [antes, na], [nb, depois]] as const;
        if (conflito(na, nb) || alterados.some(([pa, pb]) => trechoInvadeCartao(pa, pb, l, nos) || trechoInvadeEtiqueta(pa, pb, ligacoes))) continue;
        pts[k - 1] = na; pts[k] = nb; break;
      }
    }
    for (let k = 1; k < pts.length; k++) { const a = pts[k - 1]; const b = pts[k]; if (a && b) colocados.push({ a, b, origem: l.origem, destino: l.destino }); }
  }
}

/** Content-sized cards and cumulative integer layers preserve saved logical coordinates. */
export function posicionarOrganogramaVisual(grafo: GrafoOrganograma, impressao = false, opcoes: OpcoesVisuais = {}): LayoutOrganograma {
  if (!grafo.nos.length) return { nos: [], ligacoes: [], camadas: [], largura: 0, altura: 0, passoX: 0, ysCamadas: [] };
  const posicoes = resolverPosicoes(grafo, opcoes.posicoes);
  const mapaPosicoes = new Map(posicoes.map(p => [p.no_chave, p]));
  const fonte = impressao ? 20 : 14;
  const linha = impressao ? 24 : 18;
  const padding = impressao ? 14 : 16;
  const nos: NoVisual[] = grafo.nos.map(no => {
    const sociedade = !no.id.startsWith('pessoa:') && !no.id.startsWith('grupo:') && !no.grupo;
    const composicao: SocioComposicao[] = sociedade && opcoes.incluirComposicao !== false ? opcoes.composicao?.get(no.id) ?? no.sociosOcultos : [];
    const composicaoVisual = composicao.map(s => ({ nome: s.nome, percentual: s.percentual, linhas: [s.nome], documento: opcoes.incluirDocumentos !== false ? s.documento ?? null : null }));
    const larguraNome = Math.max(0, ...composicao.map(s => larguraTextoOrganograma(s.nome, fonte)));
    const larguraDocumento = Math.max(0, ...composicaoVisual.map(s => larguraTextoOrganograma(s.documento ?? '', fonte)));
    const larguraPercentual = Math.max(0, ...composicao.map(s => larguraTextoOrganograma(s.percentual, fonte)));
    const entradas = grafo.ligacoes.filter(l => l.destino === no.id && (mapaPosicoes.get(l.origem)?.camada ?? 0) < (mapaPosicoes.get(no.id)?.camada ?? 0) - .9);
    const larguraEntradas = entradas.length > 1 ? (entradas.length + 1) * (Math.max(...entradas.map(l => larguraTextoOrganograma(l.percentual, fonte))) + 24) : 0;
    const largura = Math.max(composicao.length ? 420 : impressao ? 280 : 260, composicao.length ? larguraNome + larguraDocumento + larguraPercentual + padding * 2 + (larguraDocumento ? 36 : 20) : 0, larguraEntradas);
    const linhas = quebrarLinhas(no.nome, Math.floor((largura - padding * 2) / (fonte * .62)));
    const documento = opcoes.incluirDocumentos !== false && no.documento;
    const altura = Math.max(66 + (documento ? linha : 0), padding * 2 + linhas.length * linha + (documento ? linha : 0) + (composicao.length ? 17 + linha + 8 + composicao.length * linha : 0));
    const p = mapaPosicoes.get(no.id);
    return { ...no, x: 0, y: 0, largura, altura, linhas, larguraNome, composicaoVisual, linhasSocios: composicaoVisual.map(s => `${s.nome} · ${s.percentual}`), camadaVisual: p?.camada ?? 0, posicaoPadrao: p?.padrao ?? true };
  });
  let passoX = impressao ? 328 : 308;
  for (const a of nos) for (const b of nos) {
    const pa = mapaPosicoes.get(a.id); const pb = mapaPosicoes.get(b.id);
    if (!pa || !pb || pa.no_chave === pb.no_chave) continue;
    if (Math.abs(pa.camada - pb.camada) < 1 && pb.coluna > pa.coluna) {
      const ligacao = grafo.ligacoes.find(l => l.origem === b.id && l.destino === a.id || l.origem === a.id && l.destino === b.id);
      const folga = ligacao ? Math.max(56, larguraTextoOrganograma(ligacao.percentual, fonte) + 24) : 56;
      passoX = Math.max(passoX, (a.largura + folga) / (pb.coluna - pa.coluna));
    }
  }
  const margem = 32;
  const minColuna = Math.min(0, ...posicoes.map(p => p.coluna));
  const minCamada = Math.floor(Math.min(0, ...posicoes.map(p => p.camada)));
  const maxCamada = Math.ceil(Math.max(...posicoes.map(p => p.camada)));
  const alturas = new Map<number, number>();
  nos.forEach(n => alturas.set(Math.floor(n.camadaVisual), Math.max(alturas.get(Math.floor(n.camadaVisual)) ?? 0, n.altura)));
  const ys = new Map<number, number>([[minCamada, margem]]);
  const espaco = opcoes.incluirComposicao !== false && nos.some(n => n.composicaoVisual.length) ? 72 : 56;
  for (let c = minCamada; c <= maxCamada; c++) {
    const entradas = Math.max(0, ...nos.filter(n => Math.floor(n.camadaVisual) === c + 1).map(n => grafo.ligacoes.filter(l => {
      const origem = mapaPosicoes.get(l.origem); return l.destino === n.id && origem && Math.floor(origem.camada) === c;
    }).length));
    const espacoCamada = entradas >= 3 ? Math.max(espaco, entradas * FOLGA_CONTORNO + (impressao ? 12 : 24)) : espaco;
    ys.set(c + 1, (ys.get(c) ?? margem) + (alturas.get(c) ?? 66) + espacoCamada);
  }
  nos.forEach(n => {
    const p = mapaPosicoes.get(n.id); const camada = p?.camada ?? 0; const base = Math.floor(camada); const fracao = camada - base;
    n.x = margem + ((p?.coluna ?? 0) - minColuna) * passoX;
    n.y = (ys.get(base) ?? margem) + fracao * ((ys.get(base + 1) ?? margem) - (ys.get(base) ?? margem));
  });
  afastarEmpilhados(nos);
  const largura = Math.max(...nos.map(n => n.x + n.largura)) + margem;
  const altura = Math.max(...nos.map(n => n.y + n.altura)) + margem;
  const camadas = [...new Set(nos.map(n => n.camadaVisual))].sort((a,b) => a-b).map(camada => ({ camada, nos: nos.filter(n => n.camadaVisual === camada) }));
  const mapa = new Map(nos.map(n => [n.id, n]));
  const lateral = (o: NoVisual, d: NoVisual) => Math.abs(o.camadaVisual - d.camadaVisual) < 1 && (o.x >= d.x + d.largura || o.x + o.largura <= d.x);
  const entradas = new Map(nos.map(n => [n.id, grafo.ligacoes.filter(l => { const o = mapa.get(l.origem); return l.destino === n.id && o && !lateral(o, n); }).sort((a,b) => (mapa.get(a.origem)?.x ?? 0) - (mapa.get(b.origem)?.x ?? 0) || a.id.localeCompare(b.id))]));
  const canais = nos.flatMap(n => [n.y - 24, n.y - 48, n.y + n.altura + 24, n.y + n.altura + 48]);
  const planos = grafo.ligacoes.map(l => {
    const origem = mapa.get(l.origem); const destino = mapa.get(l.destino);
    const larguraEtiqueta = larguraTextoOrganograma(l.percentual, fonte) + 8;
    const alturaEtiqueta = impressao ? espaco === 56 ? 20 : 24 : 18;
    const fonteEtiqueta = impressao ? espaco === 56 ? 16 : 20 : 12;
    if (!origem || !destino) return { ...l, pontos: [], d: '', xEtiqueta: 0, yEtiqueta: 0, larguraEtiqueta, alturaEtiqueta, fonteEtiqueta };
    let pontos: PontoCanal[] = [];
    let xEtiqueta = 0; let yEtiqueta = 0;
    if (lateral(origem, destino)) {
      const direita = origem.x > destino.x;
      const x1 = direita ? origem.x : origem.x + origem.largura;
      const x2 = direita ? destino.x + destino.largura : destino.x;
      const topo = Math.max(origem.y, destino.y) + 12;
      const fundo = Math.min(origem.y + origem.altura, destino.y + destino.altura) - 12;
      const y1 = topo <= fundo ? Math.min(fundo, Math.max(topo, origem.y + origem.altura / 2)) : origem.y + origem.altura / 2;
      const y2 = topo <= fundo ? y1 : Math.min(destino.y + destino.altura - 12, Math.max(destino.y + 12, y1));
      const inicio = { x: x1 + (direita ? -24 : 24), y: y1 };
      const fim = { x: x2 + (direita ? 24 : -24), y: y2 };
      const meio = rotearCanal(inicio, fim, nos, largura, canais, altura);
      pontos = meio.length ? [{ x: x1, y: y1 }, ...meio, { x: x2, y: y2 }] : [];
      xEtiqueta = direita ? x2 + 6 : x2 - 6 - larguraEtiqueta;
      yEtiqueta = y2 - 6 - alturaEtiqueta;
    } else {
      const colegas = entradas.get(destino.id) ?? [];
      const indice = colegas.findIndex(e => e.id === l.id);
      const x2 = destino.x + destino.largura * (indice + 1) / (colegas.length + 1);
      const y2 = destino.y;
      const intermediarios = nos.some(n => n.id !== origem.id && n.id !== destino.id && n.y > origem.y && n.y < destino.y && n.x < origem.x + origem.largura && n.x + n.largura > origem.x);
      const externa = destino.camadaVisual > origem.camadaVisual + 1 && intermediarios && Math.abs(destino.x - origem.x) > 24;
      const direita = destino.x > origem.x;
      const saidas = grafo.ligacoes.filter(e => {
        const d = mapa.get(e.destino);
        return e.origem === origem.id && d && !lateral(origem,d) && (d.camadaVisual <= origem.camadaVisual + 1 || Math.abs(d.x - origem.x) < 24);
      }).sort((a,b) => (mapa.get(b.destino)?.camadaVisual ?? 0) - (mapa.get(a.destino)?.camadaVisual ?? 0) || (mapa.get(a.destino)?.x ?? 0) - (mapa.get(b.destino)?.x ?? 0));
      const indiceSaida = saidas.findIndex(e => e.id === l.id);
      const x1 = externa ? origem.x + (direita ? origem.largura : 0) : origem.x + origem.largura / 2 - Math.max(0, indiceSaida) * 24;
      const y1 = externa ? origem.y + origem.altura - 12 : origem.y + origem.altura;
      const inicio = { x: x1 + (externa ? direita ? 24 : -24 : 0), y: y1 + (externa ? 0 : 24) };
      const fim = { x: x2, y: y2 - 24 };
      const meio = rotearCanal(inicio, fim, nos, largura, canais, altura);
      pontos = meio.length ? [{ x: x1, y: y1 }, ...meio, { x: x2, y: y2 }] : [];
      xEtiqueta = x2 + 6;
      yEtiqueta = y2 - 8 - alturaEtiqueta;
    }
    return { ...l, pontos, d: caminhoArredondado(pontos), xEtiqueta, yEtiqueta, larguraEtiqueta, alturaEtiqueta, fonteEtiqueta };
  });
  // Labels are routing obstacles too: no foreign trunk may pass behind a percentage.
  const etiquetas: ObstaculoCanal[] = planos.map(l => ({ id: `etiqueta:${l.id}`, x: l.xEtiqueta, y: l.yEtiqueta, largura: l.larguraEtiqueta, altura: l.alturaEtiqueta, folga: 2 }));
  const reservas: ObstaculoCanal[] = [];
  const ligacoes = planos.map(l => {
    const primeiro = l.pontos[0]; const inicio = l.pontos[1]; const fim = l.pontos.at(-2); const ultimo = l.pontos.at(-1);
    if (!primeiro || !inicio || !fim || !ultimo) return l;
    const obstaculos = [...nos, ...etiquetas];
    let meio = rotearCanal(inicio, fim, [...obstaculos, ...reservas], largura, canais, altura);
    if (!meio.length) meio = rotearCanal(inicio, fim, obstaculos, largura, canais, altura);
    const pontos = meio.length ? [primeiro, ...meio, ultimo] : l.pontos;
    // Reserve the interior of each trunk, allowing distinct ports to converge near cards.
    for (let i = 2; i < pontos.length - 2; i++) {
      const a = pontos[i - 1]; const b = pontos[i]; if (!a || !b) continue;
      if (Math.hypot(b.x - a.x, b.y - a.y) <= 48) continue;
      const vertical = a.x === b.x;
      reservas.push({ id: `linha:${l.id}:${i}`, x: Math.min(a.x,b.x) + (vertical ? 0 : 24), y: Math.min(a.y,b.y) + (vertical ? 24 : 0), largura: vertical ? 0 : Math.abs(b.x-a.x)-48, altura: vertical ? Math.abs(b.y-a.y)-48 : 0, folga: 24 });
    }
    return { ...l, pontos, d: caminhoArredondado(pontos) };
  });
  redistribuirSaidasBase(ligacoes, nos);
  separarTrechos(ligacoes, nos);
  for (const l of ligacoes) l.d = caminhoArredondado(l.pontos);
  const ysCamadas = [...ys.entries()].sort((a,b) => a[0]-b[0]).map(([camada, y]) => ({ camada, y }));
  return { nos, ligacoes, camadas, largura, altura, passoX, ysCamadas };
}

/** Only geometric failures stay prominent; alignment advice and the remaining count are informational. */
export function classificarAvisosEditor(avisos: string[]) {
  return {
    total: avisos.length,
    criticos: avisos.filter(a => a.startsWith('Cartões sobrepostos') || a.includes('atravessa') || a.startsWith('Sem canal')),
    laterais: avisos.filter(a => a.startsWith('Ligação lateral sem alinhamento horizontal')),
  };
}

/** Editor diagnostics identify the connection and obstacle without changing saved positions. */
export function avisosLayout(layout: LayoutOrganograma, detalharEspacamento = false): string[] {
  const avisos: string[] = [];
  for (const [i,a] of layout.nos.entries()) for (const b of layout.nos.slice(i + 1)) {
    if (a.x < b.x + b.largura && a.x + a.largura > b.x && a.y < b.y + b.altura && a.y + a.altura > b.y) avisos.push(`Cartões sobrepostos: ${a.nome} / ${b.nome}`);
  }
  for (const l of layout.ligacoes) {
    const origem = layout.nos.find(n => n.id === l.origem); const destino = layout.nos.find(n => n.id === l.destino);
    const nome = `${origem?.nome} → ${destino?.nome}`;
    if (detalharEspacamento && origem && destino && Math.abs(origem.camadaVisual - destino.camadaVisual) < 1 && new Set(l.pontos.map(p => p.y)).size > 1) avisos.push(`Ligação lateral sem alinhamento horizontal nas posições atuais: ${nome}.`);
    if (!l.pontos.length) {
      const bloqueadores = layout.nos.filter(n => n.id !== l.origem && n.id !== l.destino && origem && destino && n.y < Math.max(origem.y + origem.altura, destino.y + destino.altura) && n.y + n.altura > Math.min(origem.y, destino.y));
      avisos.push(`Sem canal livre: ${nome}${bloqueadores.length ? `; cartões na faixa: ${bloqueadores.map(n => n.nome).join(', ')}` : ''}`);
      continue;
    }
    for (let i = 1; i < l.pontos.length; i++) {
      const a = l.pontos[i - 1]; const b = l.pontos[i]; if (!a || !b) continue;
      for (const n of layout.nos) if (a.x === b.x ? a.x > n.x && a.x < n.x + n.largura && Math.max(a.y,b.y) > n.y && Math.min(a.y,b.y) < n.y + n.altura : a.y > n.y && a.y < n.y + n.altura && Math.max(a.x,b.x) > n.x && Math.min(a.x,b.x) < n.x + n.largura) avisos.push(`Linha ${nome} atravessa o cartão ${n.nome}.`);
    }
  }
  if (detalharEspacamento) for (const [i,l] of layout.ligacoes.entries()) for (const outra of layout.ligacoes.slice(i + 1)) {
    let proximas = false;
    for (let j = 1; j < l.pontos.length; j++) for (let k = 1; k < outra.pontos.length; k++) {
      const a = l.pontos[j - 1]; const b = l.pontos[j]; const c = outra.pontos[k - 1]; const d = outra.pontos[k];
      if (!a || !b || !c || !d || (a.x === b.x) !== (c.x === d.x)) continue;
      const vertical = a.x === b.x;
      const distancia = vertical ? Math.abs(a.x - c.x) : Math.abs(a.y - c.y);
      const sobreposicao = vertical ? Math.min(Math.max(a.y,b.y),Math.max(c.y,d.y)) - Math.max(Math.min(a.y,b.y),Math.min(c.y,d.y)) : Math.min(Math.max(a.x,b.x),Math.max(c.x,d.x)) - Math.max(Math.min(a.x,b.x),Math.min(c.x,d.x));
      if (distancia < 23.9 && sobreposicao > 2) proximas = true;
    }
    if (proximas) {
      const nome = (e: LigacaoVisual) => `${layout.nos.find(n => n.id === e.origem)?.nome} → ${layout.nos.find(n => n.id === e.destino)?.nome}`;
      avisos.push(`Trechos paralelos com menos de 24 px: ${nome(l)} / ${nome(outra)}.`);
    }
  }
  return [...new Set(avisos)];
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
