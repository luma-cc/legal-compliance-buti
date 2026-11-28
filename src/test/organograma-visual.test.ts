import { describe, expect, it } from 'vitest';
import { formatarMesAno, posicionarOrganogramaVisual, referenciaOrganograma, tituloArquivoOrganograma } from '@/lib/societario/organograma-visual';
import { construirOrganograma, type SociedadeOrganograma, type SocioOrganograma } from '@/lib/societario/organograma';
import type { Ato } from '@/lib/societario/contratos-sociais';

const sociedade = (id: string, externa = false): SociedadeOrganograma => ({ id, nome: id, sigla: id, cnpj: null, externa, ordem: 0, ordem_organograma: null, camada_organograma: null });
const ato = (id: string, sociedade_id: string, data_registro: string | null, data_efeitos: string | null = null): Ato => ({
  id, sociedade_id, numero: Number(id.replace(/\D/g, '')) || 0, titulo: `Ato ${id}`, data_registro, data_efeitos, altera_participacao: true,
} as Ato);

describe('referência visual do organograma', () => {
  it('escolhe o ato marcado mais recente das sociedades do grupo e informa sua origem', () => {
    const referencia = referenciaOrganograma([
      ato('a1', 'interna', '2026-05-10'), ato('a2', 'interna', '2026-08-12'), ato('a3', 'externa', '2026-10-01'),
    ], [sociedade('interna'), sociedade('externa', true)]);
    expect(referencia.chave).toBe('2026-08');
    expect(referencia.periodo).toBe('Agosto 2026');
    expect(referencia.fonte).toContain('interna · ato 2');
    expect(referencia.semAto).toBe(false);
  });
  it('usa data_efeitos quando data_registro está vazia', () => {
    const referencia = referenciaOrganograma([ato('a7', 'interna', null, '2026-04-30')], [sociedade('interna')]);
    expect(referencia.chave).toBe('2026-04');
    expect(referencia.ato?.data).toBe('2026-04-30');
  });
  it('usa hoje e sinaliza a ausência quando nenhum ato está marcado', () => {
    const naoMarcado = { ...ato('a1', 'interna', '2026-05-10'), altera_participacao: false };
    const referencia = referenciaOrganograma([naoMarcado], [sociedade('interna')], new Date(2026, 10, 28));
    expect(referencia.chave).toBe('2026-11');
    expect(referencia.semAto).toBe(true);
    expect(referencia.fonte).toBe('sem ato de referência');
  });
  it('formata o mês em português com inicial maiúscula', () => {
    expect(formatarMesAno('2026-05')).toBe('Maio 2026');
  });
  it('sufixa o nome do PDF com o mês de referência', () => {
    expect(tituloArquivoOrganograma('2026-05')).toBe('butia_organograma_societario_2026-05');
  });
  it('mantém o título base quando a chave não é um mês', () => {
    expect(tituloArquivoOrganograma('')).toBe('butia_organograma_societario');
    expect(tituloArquivoOrganograma('2026-13')).toBe('butia_organograma_societario');
  });
});

describe('layout visual em camadas', () => {
  it('coloca pessoas com override à direita do destino e usa ligação lateral', () => {
    const grafo = construirOrganograma([sociedade('BPSA')], [
      { id: 'm', sociedade_id: 'BPSA', sociedade_socia_id: null, nome: 'Matheus', documento: null, quotas: null, percentual: 4,
        mostrar_no_organograma: true, cor_organograma: 'verde', ordem_organograma: 3, camada_organograma: 2 },
    ]);
    const layout = posicionarOrganogramaVisual(grafo);
    const pessoa = layout.nos.find(n => n.id.startsWith('pessoa:'));
    const destino = layout.nos.find(n => n.id === 'BPSA');
    const ligacao = layout.ligacoes[0];
    expect(pessoa?.camadaVisual).toBe(destino?.camadaVisual);
    expect(pessoa && destino ? pessoa.x > destino.x + destino.largura : false).toBe(true);
    expect(ligacao?.d.startsWith(`M ${pessoa?.x} `)).toBe(true);
  });
  it('usa o rótulo curto sem perder o nome original nos dados de sócios', () => {
    const socio: SocioOrganograma = {
      id: 'a', sociedade_id: 'BPSA', sociedade_socia_id: null, nome: 'Nome completo do associado', rotulo_organograma: 'Associados Butiá',
      documento: null, quotas: null, percentual: 1, mostrar_no_organograma: true, cor_organograma: 'verde', ordem_organograma: null, camada_organograma: null,
    };
    const grafo = construirOrganograma([sociedade('BPSA')], [socio]);
    expect(grafo.nos.find(n => n.id.startsWith('pessoa:'))?.nome).toBe('Associados Butiá');
    expect(socio.nome).toBe('Nome completo do associado');
  });
});
