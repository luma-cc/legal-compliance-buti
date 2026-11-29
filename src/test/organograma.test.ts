import { describe, expect, it } from 'vitest';
import { consolidarSocios, construirOrganograma, converterQuotas, formatarPercentual, percentualSocio, posicionarOrganograma, type SociedadeOrganograma, type SocioOrganograma } from '@/lib/societario/organograma';
const sociedade = (id: string, extra: Partial<SociedadeOrganograma> = {}): SociedadeOrganograma => ({ id, nome: id, sigla: id, cnpj: null, externa: false, ordem: 0, ordem_organograma: null, camada_organograma: null, ...extra });
const socio = (id: string, destino: string, extra: Partial<SocioOrganograma> = {}): SocioOrganograma => ({ id, sociedade_id: destino, sociedade_socia_id: null, nome: id, documento: null, quotas: null, percentual: null, mostrar_no_organograma: false, cor_organograma: null, ordem_organograma: null, camada_organograma: null, ...extra });
describe('Organograma societário', () => {
  it('converte quotas brasileiras sem confundir pontos com casas decimais', () => {
    expect(converterQuotas('99.983')).toBe(99983); expect(converterQuotas('1.234,50')).toBe(1234.5);
    expect(converterQuotas('47,4')).toBe(47.4); expect(converterQuotas('10.5')).toBeNull();
    expect(converterQuotas('quotas diversas')).toBeNull(); expect(converterQuotas('')).toBeNull(); expect(converterQuotas(null)).toBeNull();
  });
  it('prioriza o percentual gravado em pontos percentuais', () => {
    const p = socio('p', 's', { percentual: 47.4, quotas: '999' }); expect(percentualSocio(p, [p])).toBe('47,4%');
    expect(percentualSocio({ ...p, percentual: 0 }, [p])).toBe('0%');
  });
  it('usa a soma de todos os sócios, inclusive os que não aparecem', () => {
    const a = socio('a', 's', { quotas: '99.986' }); const b = socio('b', 's', { quotas: '14' });
    expect(percentualSocio(a, [a, b])).toBe('99,986%'); expect(percentualSocio(b, [a, b])).toBe('0,014%');
  });
  it('não estima quando qualquer quota não é numérica ou o total é zero', () => {
    const a = socio('a', 's', { quotas: '100' }); const b = socio('b', 's');
    expect(percentualSocio(a, [a, b])).toBe('—'); expect(percentualSocio({ ...a, quotas: '0' }, [{ ...a, quotas: '0' }])).toBe('—');
  });
  it('desenha sociedades sócias mesmo sem mostrar_no_organograma, mas oculta pessoas não marcadas', () => {
    const g = construirOrganograma([sociedade('holding'), sociedade('filha'), sociedade('isolada'), sociedade('externa', { externa: true })], [socio('h', 'filha', { sociedade_socia_id: 'holding' }), socio('e', 'holding', { sociedade_socia_id: 'externa' }), socio('p', 'filha')]);
    expect(g.ligacoes.map(l => l.id)).toEqual(['e', 'h']); expect(g.nos.map(n => n.id)).not.toContain('isolada');
    expect(g.nos.find(n => n.id === 'externa')?.sociedadeId).toBeNull(); expect(g.nos.find(n => n.id === 'filha')?.sociosOcultos).toEqual([{ nome: 'p', percentual: '—' }]);
  });
  it('deduplica a pessoa pelo documento, preservando todas as ligações', () => {
    const g = construirOrganograma([sociedade('a'), sociedade('b')], [socio('p1', 'a', { nome: 'Luana', documento: '123.456.789-00', mostrar_no_organograma: true }), socio('p2', 'b', { nome: 'Outro nome', documento: '12345678900', mostrar_no_organograma: true })]);
    expect(g.nos.filter(n => n.id.startsWith('pessoa:'))).toHaveLength(1); expect(g.ligacoes).toHaveLength(2); expect(g.ligacoes[0]?.origem).toBe(g.ligacoes[1]?.origem);
  });
  it('deduplica pelo nome sem documento e mantém Associados verde sem CPF', () => {
    const g = construirOrganograma([sociedade('s')], [socio('p', 's', { nome: 'Associados Butiá', mostrar_no_organograma: true }), socio('q', 's', { nome: ' ASSOCIADOS  BUTIÁ ', mostrar_no_organograma: true })]);
    const pessoa = g.nos.find(n => n.grupo); expect(g.nos.filter(n => n.grupo)).toHaveLength(1); expect(pessoa?.cor).toBe('verde'); expect(pessoa?.documento).toBeNull();
  });
  it('calcula camadas pela menor camada dos filhos', () => {
    const g = construirOrganograma(['a', 'b', 'c'].map(id => sociedade(id)), [socio('ab', 'b', { sociedade_socia_id: 'a' }), socio('bc', 'c', { sociedade_socia_id: 'b' })]);
    expect(Object.fromEntries(g.nos.map(n => [n.id, n.camada]))).toEqual({ a: -2, b: -1, c: 0 });
  });
  it('respeita override e o propaga aos pais automáticos', () => {
    const g = construirOrganograma([sociedade('a'), sociedade('b', { camada_organograma: 4 }), sociedade('c')], [socio('ab', 'b', { sociedade_socia_id: 'a' }), socio('bc', 'c', { sociedade_socia_id: 'b' })]);
    expect(g.nos.find(n => n.id === 'b')?.camada).toBe(4); expect(g.nos.find(n => n.id === 'a')?.camada).toBe(3); expect(g.nos.find(n => n.id === 'c')?.camada).toBe(0);
  });
  it('tolera ciclos e mantém todas as ligações', () => {
    const g = construirOrganograma([sociedade('a'), sociedade('b'), sociedade('c')], [socio('ab', 'b', { sociedade_socia_id: 'a' }), socio('ba', 'a', { sociedade_socia_id: 'b' }), socio('bc', 'c', { sociedade_socia_id: 'b' })]);
    expect(g.ligacoes).toHaveLength(3); expect(g.nos.find(n => n.id === 'a')?.camada).toBe(-1); expect(g.nos.find(n => n.id === 'b')?.camada).toBe(-1);
    expect(posicionarOrganograma(g).nos.every(n => Number.isFinite(n.x) && Number.isFinite(n.y))).toBe(true);
  });
  it('ordena na camada por ordem_organograma com fallback em ordem', () => {
    const g = construirOrganograma([sociedade('a', { ordem: 10, ordem_organograma: 1 }), sociedade('b', { ordem: 2 })], [socio('p', 'a'), socio('q', 'b')]);
    expect(g.nos.map(n => n.id)).toEqual(['a', 'b']);
  });
});

describe('composição consolidada', () => {
  const membro = (id: string, quotas: string | null, extra: Partial<SocioOrganograma> = {}) => socio(id, 'Partners', { quotas, grupo_consolidado: 'Associados Butiá', mostrar_no_organograma: true, documento: '123.456.789-00', ...extra });
  it('soma quotas numéricas e calcula o percentual sobre todas as quotas da sociedade', () => {
    const entradas = consolidarSocios([socio('BPSA', 'Partners', { quotas: '6.981' }), membro('a', '10'), membro('b', '9')]);
    expect(entradas.find(s => s.grupo_consolidado)?.quotas).toBe('19');
    expect(formatarPercentual(entradas.find(s => s.grupo_consolidado)?.percentual ?? null)).toBe('0,271%');
    expect(percentualSocio(socio('BPSA', 'Partners', { quotas: '6.981' }), [socio('BPSA', 'Partners', { quotas: '6.981' }), membro('a', '10'), membro('b', '9')])).toBe('99,729%');
  });
  it('mostra ausente se um membro não tem quota numérica nem percentual gravado', () => {
    const grupo = consolidarSocios([membro('a', null), membro('b', '—')])[0];
    expect(grupo?.quotas).toBeNull(); expect(grupo?.percentual).toBeNull();
    expect(formatarPercentual(grupo?.percentual ?? null)).toBe('—');
  });
  it('soma percentuais gravados da BPSA mesmo sem quotas', () => {
    const grupo = consolidarSocios([membro('Matheus', null, { sociedade_id: 'BPSA', percentual: 4 }), membro('Vandeir', null, { sociedade_id: 'BPSA', percentual: 1.2 })])[0];
    expect(formatarPercentual(grupo?.percentual ?? null)).toBe('5,2%');
  });
  it('soma valores gravados e calculados antes de arredondar', () => {
    const grupo = consolidarSocios([membro('a', '1', { percentual: 10 }), membro('b', '1'), socio('c', 'Partners', { quotas: '1' })]).find(s => s.grupo_consolidado);
    expect(formatarPercentual(grupo?.percentual ?? null)).toBe('43,333%');
  });
  it('gera um único nó verde e ligação do grupo, sem membros individuais nem documentos', () => {
    const grafo = construirOrganograma([sociedade('Partners')], [socio('BPSA', 'Partners', { quotas: '6.981' }), membro('a', '10'), membro('b', '9')]);
    expect(grafo.ligacoes).toHaveLength(1);
    expect(grafo.ligacoes[0]?.percentual).toBe('0,271%');
    expect(grafo.nos.filter(n => n.grupo)).toHaveLength(1);
    expect(grafo.nos.find(n => n.grupo)).toMatchObject({ nome: 'Associados Butiá', cor: 'verde', documento: null });
    expect(grafo.nos.some(n => n.nome === 'a' || n.nome === 'b')).toBe(false);
  });
  it('não mistura grupos de sociedades distintas', () => {
    const entradas = consolidarSocios([membro('a', '10'), membro('b', '30', { sociedade_id: 'BPSA' })]);
    expect(entradas.map(s => s.quotas)).toEqual(['10', '30']);
    expect(new Set(entradas.map(s => s.id)).size).toBe(2);
  });
  it('não estima um grupo parcialmente conhecido e não altera dados originais', () => {
    const socios = [membro('a', '10'), membro('b', null)];
    const copia = structuredClone(socios);
    expect(consolidarSocios(socios)[0]).toMatchObject({ quotas: '10', percentual: null });
    expect(socios).toEqual(copia);
  });
});
