import { rotearCanal, type PontoCanal } from './organograma-canais';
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

/** Fixed numeric grid coordinates are shared by screen and print, with mode-specific steps. */
export function posicionarOrganogramaVisual(grafo: GrafoOrganograma, impressao = false, opcoes: OpcoesVisuais = {}): LayoutOrganograma {
  if (!grafo.nos.length) return { nos: [], ligacoes: [], camadas: [], largura: 0, altura: 0 };
  const posicoes = resolverPosicoes(grafo, opcoes.posicoes);
  const mapaPosicoes = new Map(posicoes.map(p => [p.no_chave, p]));
  const fonte = impressao ? 19 : 13;
  const linha = impressao ? 20 : 18;
  const nos: NoVisual[] = grafo.nos.map(no => {
    const sociedade = !no.id.startsWith('pessoa:') && !no.id.startsWith('grupo:');
    const composicao: SocioComposicao[] = opcoes.incluirComposicao === false ? [] : opcoes.composicao?.get(no.id) ?? no.sociosOcultos;
    const temComposicao = sociedade && composicao.length > 0;
    const larguraNome = temComposicao ? impressao ? 310 : 230 : 0;
    const largura = temComposicao ? impressao ? opcoes.incluirDocumentos === false ? 420 : 610 : opcoes.incluirDocumentos === false ? 350 : 460 : impressao ? 280 : 260;
    const linhas = quebrarLinhas(no.nome, Math.floor((largura - 28) / (fonte * .52)));
    const composicaoVisual = temComposicao ? composicao.map(s => ({ nome: s.nome, percentual: s.percentual, linhas: quebrarLinhas(s.nome, Math.floor(larguraNome / (fonte * .52))), documento: opcoes.incluirDocumentos !== false ? s.documento ?? null : null })) : [];
    const altura = (impressao ? 14 : 28) + linhas.length * linha + (opcoes.incluirDocumentos !== false && no.documento ? linha : 0) + (composicaoVisual.length ? (impressao ? 24 : 40) + composicaoVisual.reduce((a,s) => a + s.linhas.length * linha, 0) : 0);
    const p = mapaPosicoes.get(no.id);
    return { ...no, x: 0, y: 0, largura, altura: Math.max(66 + (opcoes.incluirDocumentos !== false && no.documento ? linha : 0),altura), linhas, larguraNome, composicaoVisual, linhasSocios: composicaoVisual.map(s => `${s.nome} · ${s.percentual}`), camadaVisual: p?.camada ?? 0, posicaoPadrao: p?.padrao ?? true };
  });
  // A mode's step is global, not content-dependent offsets per node. Equal coordinates remain equal.
  let passoX = impressao ? 304 : 284;
  let passoY = 160;
  for (const a of nos) for (const b of nos) {
    const pa = mapaPosicoes.get(a.id); const pb = mapaPosicoes.get(b.id);
    if (!pa || !pb || pa.no_chave === pb.no_chave) continue;
    if (pa.camada === pb.camada && pb.coluna > pa.coluna) passoX = Math.max(passoX, (a.largura + 72) / (pb.coluna - pa.coluna));

  }
  for (const a of nos) for (const b of nos) {
    const pa=mapaPosicoes.get(a.id); const pb=mapaPosicoes.get(b.id);
    if (!pa || !pb || pb.camada<=pa.camada) continue;
    if(pa.coluna*passoX < pb.coluna*passoX+b.largura+48 && pa.coluna*passoX+a.largura+48>pb.coluna*passoX) passoY=Math.max(passoY,(a.altura+(impressao ? 48 : 96))/(pb.camada-pa.camada));
  }
  const minColuna = Math.min(0, ...posicoes.map(p=>p.coluna));
  const minCamada = Math.min(0, ...posicoes.map(p=>p.camada));
  const margem = 72;
  nos.forEach(n => { const p = mapaPosicoes.get(n.id); n.x = margem + ((p?.coluna ?? 0) - minColuna) * passoX; n.y = margem + ((p?.camada ?? 0) - minCamada) * passoY; });
  const largura = Math.max(...nos.map(n=>n.x+n.largura)) + margem;
  const altura = Math.max(...nos.map(n=>n.y+n.altura)) + margem;
  const camadas = [...new Set(nos.map(n=>n.camadaVisual))].sort((a,b)=>a-b).map(camada => ({ camada, nos: nos.filter(n=>n.camadaVisual===camada) }));
  const mapa = new Map(nos.map(n=>[n.id,n]));
  const canais = nos.flatMap(n=>[n.y-24,n.y-48,n.y+n.altura+24,n.y+n.altura+48]);
  const etiquetas: { x: number; y: number; largura: number; altura: number }[] = [];
  const ligacoes = grafo.ligacoes.map(l => {
    const origem = mapa.get(l.origem); const destino = mapa.get(l.destino);
    const larguraEtiqueta = l.percentual.length * (impressao ? 10 : 7) + 14;
    if (!origem || !destino) return { ...l, pontos: [], d: '', xEtiqueta: 0, yEtiqueta: 0, larguraEtiqueta };
    const x1 = origem.x + origem.largura/2; const y1 = origem.y+origem.altura;
    const x2 = destino.x + destino.largura/2; const y2 = destino.y;
    const inicio = { x: x1, y: y1+24 }; const fim = { x: x2, y: y2-24 };
    const meio = rotearCanal(inicio, fim, nos, largura, canais, altura);
    const pontos = meio.length ? [{ x:x1,y:y1 },...meio,{x:x2,y:y2}] : [];
    let xEtiqueta = x2 + 24; let yEtiqueta = y2 - 48;
    const cruza = (x:number,y:number) => [...nos, ...etiquetas].some(n=>x<n.x+n.largura+4 && x+larguraEtiqueta>n.x-4 && y<n.y+n.altura+4 && y+24>n.y-4);
    const xs=[x2+24, x2-larguraEtiqueta-24, destino.x+destino.largura+24, destino.x-larguraEtiqueta-24, ...nos.flatMap(n=>[n.x+n.largura+24,n.x-larguraEtiqueta-24])];
    let encontrada=false;
    for(let dy=0;dy<altura && !encontrada;dy+=24) for(const x of xs) {
      const y=y2-48-dy;
      if(x<0 || x+larguraEtiqueta>largura || y<0 || cruza(x,y)) continue;
      xEtiqueta=x;yEtiqueta=y;encontrada=true;break;
    }
    etiquetas.push({x:xEtiqueta,y:yEtiqueta,largura:larguraEtiqueta,altura:24});
    return {...l,pontos,d:caminhoArredondado(pontos),xEtiqueta,yEtiqueta,larguraEtiqueta};
  });
  return { nos,ligacoes,camadas,largura,altura };
}

/** Editor diagnostics never modify the user's coordinates. */
export function avisosLayout(layout: LayoutOrganograma): string[] {
  const avisos: string[] = [];
  for (const [i,a] of layout.nos.entries()) for (const b of layout.nos.slice(i+1)) {
    if (a.x < b.x+b.largura && a.x+a.largura>b.x && a.y<b.y+b.altura && a.y+a.altura>b.y) avisos.push(`Cartões sobrepostos: ${a.nome} / ${b.nome}`);
  }
  for (const l of layout.ligacoes) {
    if (!l.pontos.length) { avisos.push(`Sem canal livre: ${layout.nos.find(n=>n.id===l.origem)?.nome} → ${layout.nos.find(n=>n.id===l.destino)?.nome}`); continue; }
    for (let i=1;i<l.pontos.length;i++) {
      const a=l.pontos[i-1]; const b=l.pontos[i]; if(!a || !b) continue;
      if(layout.nos.some(n=>a.x===b.x ? a.x>n.x && a.x<n.x+n.largura && Math.max(a.y,b.y)>n.y && Math.min(a.y,b.y)<n.y+n.altura : a.y>n.y && a.y<n.y+n.altura && Math.max(a.x,b.x)>n.x && Math.min(a.x,b.x)<n.x+n.largura)) { avisos.push('Uma linha atravessa um cartão.'); break; }
    }
  }
  return avisos;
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
