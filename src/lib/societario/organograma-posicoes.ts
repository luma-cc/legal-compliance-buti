import type { GrafoOrganograma } from './organograma';
export interface PosicaoOrganograma { no_chave: string; camada: number; coluna: number }
export interface PosicaoResolvida extends PosicaoOrganograma { padrao: boolean }

/** Persisted keys are authoritative; unknown nodes get the first unused column below parents. */
export function resolverPosicoes(grafo: GrafoOrganograma, gravadas: PosicaoOrganograma[] = []): PosicaoResolvida[] {
  const mapa = new Map(gravadas.map(p => [p.no_chave, { ...p, padrao: false }]));
  const pendentes = new Set(grafo.nos.filter(n => !mapa.has(n.id)).map(n => n.id));
  for (let rodada = 0; pendentes.size && rodada <= grafo.nos.length; rodada++) {
    for (const id of [...pendentes]) {
      const pais = grafo.ligacoes.filter(l => l.destino === id).map(l => l.origem);
      if (pais.some(p => !mapa.has(p)) && rodada < grafo.nos.length) continue;
      const camada = Math.max(0, ...pais.map(p => (mapa.get(p)?.camada ?? -1) + 1));
      let coluna = 0;
      while ([...mapa.values()].some(p => p.camada === camada && Math.abs(p.coluna - coluna) < 1)) coluna++;
      mapa.set(id, { no_chave: id, camada, coluna, padrao: true }); pendentes.delete(id);
    }
  }
  return grafo.nos.flatMap(n => { const p = mapa.get(n.id); return p ? [p] : []; });
}
const modelo = [
  ['Cecília Engelhardt Rosa',0,0], ['Luiz Sebastião de Araújo Rosa',0,1], ['Nanina Engelhardt Rosa',0,2], ['Gustavo Raposo Vieira',0,3],
  ['Araçás Participações',1,1.5], ['Rodrigo de Freitas Dias',1,3.2], ['Associados Butiá',3,0.2], ['BPSA',2,1.7],
  ['Matheus Virgílio',2,3.4], ['Vandeir Ribeiro Gontijo Filho',2.7,3.4], ['PARTNERS',3,1.7], ['BGI',4,0], ['BTA',4,1.7], ['BTAI',4,3.4],
] as const;
const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
export function posicoesModeloE01(grafo: GrafoOrganograma, aliases: Map<string, string[]> = new Map()): PosicaoOrganograma[] {
  return modelo.flatMap(([nome,camada,coluna]) => {
    const chave = normalizar(nome);
    const no = grafo.nos.find(n => [n.nome, ...(aliases.get(n.id) ?? [])].some(a => normalizar(a) === chave || normalizar(a).startsWith(chave)));
    return no ? [{ no_chave: no.id, camada, coluna }] : [];
  });
}
