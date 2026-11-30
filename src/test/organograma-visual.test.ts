import { describe, expect, it } from 'vitest';
import { composicaoOrganograma, formatarMesAno, posicionarOrganogramaVisual, referenciaOrganograma, tituloArquivoOrganograma } from '@/lib/societario/organograma-visual';
import { construirOrganograma, type SociedadeOrganograma, type SocioOrganograma } from '@/lib/societario/organograma';
import type { Ato, Sociedade, Socio } from '@/lib/societario/contratos-sociais';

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
  it('ignora o override antigo e usa posição persistida, com saída inferior e entrada superior', () => {
    const grafo = construirOrganograma([sociedade('BPSA')], [
      { id: 'm', sociedade_id: 'BPSA', sociedade_socia_id: null, nome: 'Matheus', documento: null, quotas: null, percentual: 4,
        mostrar_no_organograma: true, cor_organograma: 'verde', ordem_organograma: 3, camada_organograma: 2 },
    ]);
    const pessoaId=grafo.nos.find(n=>n.id.startsWith('pessoa:'))?.id;
    if(!pessoaId) throw new Error('Pessoa ausente');
    const layout=posicionarOrganogramaVisual(grafo,false,{posicoes:[{no_chave:pessoaId,camada:0,coluna:0},{no_chave:'BPSA',camada:1,coluna:0}]});
    const pessoa=layout.nos.find(n=>n.id===pessoaId);const destino=layout.nos.find(n=>n.id==='BPSA');
    if(!pessoa||!destino) throw new Error('Nós ausentes');
    expect(pessoa.camadaVisual).toBe(0);
    expect(layout.ligacoes[0]?.pontos[0]).toEqual({x:pessoa.x+pessoa.largura/2,y:pessoa.y+pessoa.altura});
    expect(layout.ligacoes[0]?.pontos.at(-1)).toEqual({x:destino.x+destino.largura/2,y:destino.y});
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

const socioComposicao = (id: string, percentual: number | null, quotas: string | null = null): Socio => ({
  id, created_at: '2026-05-01T00:00:00Z', sociedade_id: 'BPSA', sociedade_socia_id: null, nome: id, documento: null, quotas, percentual,
  rotulo_organograma: null, grupo_consolidado: null, nome_exibicao: null, mostrar_no_organograma: true, cor_organograma: null, ordem_organograma: null, camada_organograma: null,
});

describe('composição completa dos cartões', () => {
  it('inclui todos os sócios, mesmo ligados, ordena percentuais e deixa ausentes por último', () => {
    const socios = [socioComposicao('ausente', null), socioComposicao('Matheus', 4), socioComposicao('Vandeir', 1.2),
      { ...socioComposicao('holding', 94.8), sociedade_socia_id: 'holding', rotulo_organograma: 'Associados Butiá' }];
    const sociedades = [sociedade('BPSA'), sociedade('holding')] as Sociedade[];
    const composicao = composicaoOrganograma(sociedades, socios);
    expect(composicao.get('BPSA')).toEqual([
      { nome: 'Associados Butiá', percentual: '94,80%', documento: null }, { nome: 'Matheus', percentual: '4,00%', documento: null },
      { nome: 'Vandeir', percentual: '1,20%', documento: null }, { nome: 'ausente', percentual: '—', documento: null },
    ]);
    const grafo = construirOrganograma(sociedades, socios);
    const layout = posicionarOrganogramaVisual(grafo, false, { composicao });
    const cartao = layout.nos.find(n => n.id === 'BPSA');
    expect(cartao?.linhasSocios).toHaveLength(4);
    expect(cartao?.altura).toBeGreaterThanOrEqual(28 + 18 + 28 + 4 * 17);
  });
  it('preserva o cálculo por quotas e não inventa percentual quando falta quota', () => {
    const sociedades = [sociedade('BPSA')] as Sociedade[];
    expect(composicaoOrganograma(sociedades, [socioComposicao('menor', null, '20'), socioComposicao('maior', null, '80')]).get('BPSA'))
      .toEqual([{ nome: 'maior', percentual: '80,00%', documento: null }, { nome: 'menor', percentual: '20,00%', documento: null }]);
    expect(composicaoOrganograma(sociedades, [socioComposicao('quota', null, '20'), socioComposicao('ausente', null)]).get('BPSA')?.map(s => s.percentual)).toEqual(['—', '—']);
  });
  it('permite desligar a composição independentemente no desenho para impressão', () => {
    const sociedades = [sociedade('BPSA')] as Sociedade[]; const socios = [socioComposicao('Matheus', 4)];
    const grafo = construirOrganograma(sociedades, socios); const composicao = composicaoOrganograma(sociedades, socios);
    expect(posicionarOrganogramaVisual(grafo, false, { composicao, incluirComposicao: true }).nos.find(n => n.id === 'BPSA')?.linhasSocios).toEqual(['Matheus · 4,00%']);
    expect(posicionarOrganogramaVisual(grafo, true, { composicao, incluirComposicao: false }).nos.find(n => n.id === 'BPSA')?.linhasSocios).toEqual([]);
  });
  it('respeita o empilhamento decimal salvo de Matheus e Vandeir', () => {
    const socios = [socioComposicao('Matheus',4),socioComposicao('Vandeir',1.2)];
    const grafo=construirOrganograma([sociedade('BPSA')],socios);
    const posicoes=grafo.nos.map(n=>({no_chave:n.id,coluna:n.id==='BPSA'?1.7:3.4,camada:n.nome==='Vandeir'?2.7:2}));
    const layout=posicionarOrganogramaVisual(grafo,false,{posicoes});
    const m=layout.nos.find(n=>n.nome==='Matheus');const v=layout.nos.find(n=>n.nome==='Vandeir');
    if(!m||!v)throw new Error('Pessoas ausentes');
    const bpsa=layout.nos.find(n=>n.id==='BPSA');
    if(!bpsa)throw new Error('Sociedade ausente');
    expect(m.x).toBe(v.x);expect(v.y-m.y).toBeCloseTo(Math.max(.7*(Math.max(bpsa.altura,m.altura)+56), m.altura+20));
    expect(layout.ligacoes.map(l=>l.percentual)).toEqual(['4,00%','1,20%']);
  });

});


it('usa CPF de pessoa e CNPJ da sociedade na composição, sem preencher documentos ausentes', () => {
  const sociedades = [sociedade('BPSA'), { ...sociedade('holding'), cnpj: '12.345.678/0001-90' }] as Sociedade[];
  const socios = [{ ...socioComposicao('pessoa', 4), documento: '123.456.789-00' }, { ...socioComposicao('holding', 96), sociedade_socia_id: 'holding', documento: 'não usar' }, socioComposicao('ausente', null)];
  const composicao = composicaoOrganograma(sociedades, socios);
  expect(composicao.get('BPSA')?.map(s => s.documento)).toEqual(['12.345.678/0001-90', '123.456.789-00', null]);
  const grafo = construirOrganograma(sociedades, socios);
  expect(posicionarOrganogramaVisual(grafo, false, { composicao, incluirDocumentos: false }).nos.find(n => n.id === 'BPSA')?.composicaoVisual.map(s => s.documento)).toEqual([null, null, null]);
});

it('consolida o cartão e a impressão sem documentos dos membros do grupo', () => {
  const sociedades = [sociedade('BPSA')] as Sociedade[];
  const socios = [{ ...socioComposicao('a', null, '10'), grupo_consolidado: 'Associados Butiá', documento: '111.111.111-11' },
    { ...socioComposicao('b', null, '9'), grupo_consolidado: 'Associados Butiá', documento: '222.222.222-22' }, socioComposicao('BPSA', null, '6.981')];
  const composicao = composicaoOrganograma(sociedades, socios);
  expect(composicao.get('BPSA')).toEqual([{ nome: 'BPSA', percentual: '99,73%', documento: null }, { nome: 'Associados Butiá', percentual: '0,27%', documento: null }]);
  for (const impressao of [false, true]) {
    const cartao = posicionarOrganogramaVisual(construirOrganograma(sociedades, socios), impressao, { composicao, incluirDocumentos: true }).nos.find(n => n.id === 'BPSA');
    expect(cartao?.composicaoVisual).toHaveLength(2);
    expect(cartao?.composicaoVisual[1]?.documento).toBeNull();
    expect(cartao?.composicaoVisual[1]?.nome).toBe('Associados Butiá');
    expect(cartao?.composicaoVisual[1]?.percentual).toBe('0,27%');
  }
});
