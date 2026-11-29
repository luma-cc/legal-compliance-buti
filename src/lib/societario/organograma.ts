import type { Sociedade, Socio } from './contratos-sociais';

export type SociedadeOrganograma = Pick<Sociedade, 'id' | 'nome' | 'sigla' | 'cnpj' | 'externa' | 'ordem' | 'ordem_organograma' | 'camada_organograma'>;
export type SocioOrganograma = Pick<Socio, 'id' | 'sociedade_id' | 'sociedade_socia_id' | 'nome' | 'documento' | 'quotas' | 'percentual' | 'mostrar_no_organograma' | 'cor_organograma' | 'ordem_organograma' | 'camada_organograma'> & Partial<Pick<Socio, 'rotulo_organograma' | 'grupo_consolidado' | 'nome_exibicao'>>;
export interface NoOrganograma {
  id: string; sociedadeId: string | null; nome: string; documento: string | null;
  cor: 'azul' | 'cinza' | 'verde'; externa: boolean; grupo: boolean;
  ordem: number; ordemOrganograma: number | null; camadaOverride: number | null; camada: number;
  sociosOcultos: { nome: string; percentual: string }[];
}
export interface LigacaoOrganograma { id: string; origem: string; destino: string; percentual: string }
export interface GrafoOrganograma { nos: NoOrganograma[]; ligacoes: LigacaoOrganograma[] }

/** Brazilian notation only: periods group thousands, commas delimit decimals. */
export function converterQuotas(valor: string | null): number | null {
  if (valor == null || !/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/.test(valor.trim())) return null;
  const numero = Number(valor.trim().replaceAll('.', '').replace(',', '.'));
  return Number.isFinite(numero) ? numero : null;
}
export function formatarPercentual(numero: number | null): string {
  return numero == null || !Number.isFinite(numero) ? '—' : `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 }).format(numero)}%`;
}
export function formatarPercentualOrganograma(numero: number | null): string {
  if (numero == null || !Number.isFinite(numero)) return '—';
  const casas = numero !== 0 && Math.round(Math.abs(numero) * 100) === 0 ? 3 : 2;
  return `${new Intl.NumberFormat('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }).format(numero)}%`;
}
export function percentualSocioNumero(socio: SocioOrganograma, socios: SocioOrganograma[]): number | null {
  if (socio.percentual != null) return Number.isFinite(socio.percentual) ? socio.percentual : null;
  const quotas = socios.filter(s => s.sociedade_id === socio.sociedade_id).map(s => converterQuotas(s.quotas));
  if (!quotas.length || quotas.some(q => q == null)) return null;
  const total = quotas.reduce<number>((soma, q) => soma + (q ?? 0), 0);
  const quota = converterQuotas(socio.quotas);
  return total > 0 && quota != null ? quota / total * 100 : null;
}
export function percentualSocio(socio: SocioOrganograma, socios: SocioOrganograma[]): string {
  return formatarPercentual(percentualSocioNumero(socio, socios));
}

export interface EntradaSocietaria extends SocioOrganograma { membros: SocioOrganograma[] }

/** Presentation-only aggregation; calculate against all original shareholders, before rounding. */
export function consolidarSocios(socios: SocioOrganograma[]): EntradaSocietaria[] {
  const grupos = new Map<string, SocioOrganograma[]>();
  for (const socio of socios) {
    const chave = socio.grupo_consolidado?.trim() ? identidadeNoSocio(socio) : `socio:${socio.id}`;
    const membros = grupos.get(chave) ?? [];
    membros.push(socio); grupos.set(chave, membros);
  }
  return [...grupos.values()].flatMap<EntradaSocietaria>(membros => {
    const primeiro = membros[0];
    if (!primeiro) return [];
    const grupo = primeiro.grupo_consolidado?.trim();
    if (!grupo) return [{ ...primeiro, membros: [] }];
    const quotas = membros.map(s => converterQuotas(s.quotas)).filter((q): q is number => q != null);
    const percentuais = membros.map(s => percentualSocioNumero(s, socios));
    return [{ ...primeiro, id: identidadeNoSocio(primeiro), nome: grupo, grupo_consolidado: grupo,
      documento: null, sociedade_socia_id: null, nome_exibicao: null, rotulo_organograma: grupo, cor_organograma: 'verde',
      mostrar_no_organograma: membros.some(s => s.mostrar_no_organograma || Boolean(s.sociedade_socia_id)),
      quotas: quotas.length ? new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 20 }).format(quotas.reduce((a, b) => a + b, 0)) : null,
      percentual: percentuais.some(p => p == null) ? null : percentuais.reduce<number>((a, b) => a + (b ?? 0), 0), membros }];
  });
}

/** A group's identity is scoped to its recipient company, never a member's document. */
export function identidadeNoSocio(socio: SocioOrganograma): string {
  const grupo = socio.grupo_consolidado?.trim();
  return grupo ? `grupo:${socio.sociedade_id}:${grupo}` : identidadePessoa(socio);
}
const normalizarNome = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLowerCase();
export function identidadePessoa(socio: Pick<SocioOrganograma, 'nome' | 'documento'>): string {
  const documento = socio.documento?.replace(/[^\p{L}\p{N}]/gu, '').toUpperCase();
  return documento ? `pessoa:doc:${documento}` : `pessoa:nome:${normalizarNome(socio.nome)}`;
}

/** Condense cycles into strongly connected components before assigning layers. */
export function atribuirCamadas(nos: NoOrganograma[], ligacoes: LigacaoOrganograma[]): NoOrganograma[] {
  const mapa = new Map(nos.map(n => [n.id, n]));
  const filhos = new Map(nos.map(n => [n.id, ligacoes.filter(l => l.origem === n.id && mapa.has(l.destino)).map(l => l.destino)]));
  const indices = new Map<string, number>(); const baixos = new Map<string, number>();
  const pilha: string[] = []; const ativos = new Set<string>(); const componentes: string[][] = [];
  let indice = 0;
  function visitar(id: string) {
    indices.set(id, indice); baixos.set(id, indice++); pilha.push(id); ativos.add(id);
    for (const filho of filhos.get(id) ?? []) {
      if (!indices.has(filho)) { visitar(filho); baixos.set(id, Math.min(baixos.get(id) ?? 0, baixos.get(filho) ?? 0)); }
      else if (ativos.has(filho)) baixos.set(id, Math.min(baixos.get(id) ?? 0, indices.get(filho) ?? 0));
    }
    if (baixos.get(id) === indices.get(id)) {
      const componente: string[] = []; let atual: string | undefined;
      do { atual = pilha.pop(); if (atual != null) { ativos.delete(atual); componente.push(atual); } } while (atual != null && atual !== id);
      componentes.push(componente);
    }
  }
  nos.forEach(n => { if (!indices.has(n.id)) visitar(n.id); });
  const componentePorNo = new Map<string, number>(); componentes.forEach((c, i) => c.forEach(id => componentePorNo.set(id, i)));
  const camadas = new Map<string, number>(); const prontos = new Set<number>();
  function resolver(i: number) {
    if (prontos.has(i)) return;
    const ids = componentes[i] ?? []; const externos = ids.flatMap(id => filhos.get(id) ?? []).filter(id => componentePorNo.get(id) !== i);
    externos.forEach(id => { const comp = componentePorNo.get(id); if (comp != null) resolver(comp); });
    const base = externos.length ? Math.min(...externos.map(id => camadas.get(id) ?? 0)) - 1 : 0;
    ids.forEach(id => camadas.set(id, mapa.get(id)?.camadaOverride ?? base)); prontos.add(i);
  }
  componentes.forEach((_, i) => resolver(i));
  return nos.map(n => ({ ...n, camada: camadas.get(n.id) ?? 0 })).sort((a, b) => a.camada - b.camada || (a.ordemOrganograma ?? a.ordem) - (b.ordemOrganograma ?? b.ordem) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function construirOrganograma(sociedades: SociedadeOrganograma[], socios: SocioOrganograma[]): GrafoOrganograma {
  const entradas = consolidarSocios(socios);
  const sociedadesPorId = new Map(sociedades.map(s => [s.id, s])); const nos = new Map<string, NoOrganograma>();
  const ligacoes: LigacaoOrganograma[] = [];
  function incluirSociedade(id: string, cor?: string | null) {
    const s = sociedadesPorId.get(id); if (!s) return;
    if (!nos.has(id)) nos.set(id, {
      id, sociedadeId: s.externa ? null : s.id, nome: s.nome, documento: s.cnpj,
      cor: s.externa ? 'cinza' : cor === 'verde' ? 'verde' : 'azul', externa: s.externa, grupo: false,
      ordem: s.ordem, ordemOrganograma: s.ordem_organograma, camadaOverride: s.camada_organograma, camada: 0,
      sociosOcultos: entradas.filter(p => p.sociedade_id === id && !p.sociedade_socia_id && !p.mostrar_no_organograma).map(p => ({ nome: p.nome, percentual: p.grupo_consolidado ? formatarPercentual(p.percentual) : percentualSocio(p, socios) })),
    });
    else if (!s.externa && cor === 'verde') { const no = nos.get(id); if (no) no.cor = 'verde'; }
  }
  // Group companies with shareholders belong in the diagram even when people are hidden.
  sociedades.filter(s => !s.externa && socios.some(p => p.sociedade_id === s.id)).forEach(s => incluirSociedade(s.id));
  const ordenados = [...entradas].sort((a, b) => (a.ordem_organograma ?? Infinity) - (b.ordem_organograma ?? Infinity) || a.id.localeCompare(b.id));
  for (const socio of ordenados) {
    if (!sociedadesPorId.has(socio.sociedade_id)) continue;
    let origem: string;
    if (socio.sociedade_socia_id) {
      if (!sociedadesPorId.has(socio.sociedade_socia_id)) continue;
      origem = socio.sociedade_socia_id; incluirSociedade(origem, socio.cor_organograma);
    } else {
      if (!socio.mostrar_no_organograma) continue;
      origem = identidadeNoSocio(socio);
      if (!nos.has(origem)) {
        const rotulo = socio.nome_exibicao?.trim() || socio.rotulo_organograma?.trim() || socio.nome;
        const grupo = Boolean(socio.grupo_consolidado) || /^associados/i.test(rotulo);
        nos.set(origem, { id: origem, sociedadeId: null, nome: rotulo, documento: grupo ? null : socio.documento,
          cor: grupo || socio.cor_organograma === 'verde' ? 'verde' : socio.cor_organograma === 'azul' ? 'azul' : 'cinza', externa: false, grupo,
          ordem: sociedadesPorId.get(socio.sociedade_id)?.ordem ?? 0, ordemOrganograma: socio.ordem_organograma,
          camadaOverride: socio.camada_organograma, camada: 0, sociosOcultos: [],
        });
      }
    }
    incluirSociedade(socio.sociedade_id);
    ligacoes.push({ id: socio.id, origem, destino: socio.sociedade_id, percentual: formatarPercentualOrganograma(socio.grupo_consolidado ? socio.percentual : percentualSocioNumero(socio, socios)) });
  }
  return { nos: atribuirCamadas([...nos.values()], ligacoes), ligacoes };
}

export function quebrarLinhas(texto: string, limite = 27): string[] {
  const palavras = texto.trim().split(/\s+/).flatMap(p => p.length > limite ? Array.from({ length: Math.ceil(p.length / limite) }, (_, i) => p.slice(i * limite, (i + 1) * limite)) : [p]);
  const linhas: string[] = []; let linha = '';
  for (const palavra of palavras) { if (linha && `${linha} ${palavra}`.length > limite) { linhas.push(linha); linha = palavra; } else linha = linha ? `${linha} ${palavra}` : palavra; }
  if (linha) linhas.push(linha); return linhas;
}
export interface NoPosicionado extends NoOrganograma { x: number; y: number; largura: number; altura: number; linhas: string[]; linhasSocios: string[] }
export function posicionarOrganograma(grafo: GrafoOrganograma) {
  const camadas = [...new Set(grafo.nos.map(n => n.camada))].sort((a, b) => a - b);
  const larguraCartao = 260; const gap = 36; const margem = Math.max(55, grafo.ligacoes.length * 5 + 30);
  const largura = Math.max(1000, ...camadas.map(c => grafo.nos.filter(n => n.camada === c).length * (larguraCartao + gap) - gap + margem * 2));
  const nos: NoPosicionado[] = []; let y = 28;
  camadas.forEach(c => {
    const camada = grafo.nos.filter(n => n.camada === c);
    const preparados = camada.map(n => ({ n, linhas: quebrarLinhas(n.nome, 34), linhasSocios: n.sociosOcultos.flatMap(s => quebrarLinhas(`${s.nome} · ${s.percentual}`, 39)) }));
    const altura = Math.max(78, ...preparados.map(p => 32 + p.linhas.length * 17 + (p.n.documento ? 21 : 0) + (p.linhasSocios.length ? 16 + p.linhasSocios.length * 14 : 0)));
    const inicio = (largura - (camada.length * (larguraCartao + gap) - gap)) / 2;
    preparados.forEach((p, i) => nos.push({ ...p.n, linhas: p.linhas, linhasSocios: p.linhasSocios, x: inicio + i * (larguraCartao + gap), y, largura: larguraCartao, altura }));
    const proxima = camadas[camadas.indexOf(c) + 1];
    const maiorEntrada = Math.max(1, ...grafo.nos.filter(n => n.camada === proxima).map(n => grafo.ligacoes.filter(l => l.destino === n.id).length));
    y += altura + (proxima == null ? 32 : Math.max(64, maiorEntrada * 18 + 34));
  });
  return { nos, largura, altura: Math.max(200, y) };
}
