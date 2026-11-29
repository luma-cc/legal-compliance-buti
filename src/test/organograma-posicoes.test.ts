import { describe, expect, it } from 'vitest';
import { construirOrganograma, formatarPercentualOrganograma, type NoOrganograma, type GrafoOrganograma } from '@/lib/societario/organograma';
import { resolverPosicoes, posicoesModeloE01 } from '@/lib/societario/organograma-posicoes';
import { avisosLayout, posicionarOrganogramaVisual } from '@/lib/societario/organograma-visual';
const nomes=['Cecília Engelhardt Rosa','Luiz Sebastião de Araújo Rosa','Nanina Engelhardt Rosa','Gustavo Raposo Vieira','Araçás Participações','Rodrigo de Freitas Dias','Associados Butiá','BPSA','Matheus Virgílio','Vandeir Ribeiro Gontijo Filho','PARTNERS','BGI','BTA','BTAI'];
const nos: NoOrganograma[]=nomes.map(nome=>({id:nome,nome,sociedadeId:nome,documento:null,cor:'azul',externa:false,grupo:false,ordem:0,ordemOrganograma:null,camadaOverride:null,camada:0,sociosOcultos:[]}));
const pares=[...nomes.slice(0,4).map(n=>[n,'Araçás Participações']),['Araçás Participações','BPSA'],['Rodrigo de Freitas Dias','BPSA'],['Matheus Virgílio','BPSA'],['Vandeir Ribeiro Gontijo Filho','BPSA'],['Associados Butiá','PARTNERS'],['BPSA','PARTNERS'],...['BGI','BTA','BTAI'].flatMap(n=>[['BPSA',n],['PARTNERS',n]])];
const grafo: GrafoOrganograma={nos,ligacoes:pares.map(([origem,destino],i)=>({id:String(i),origem:origem??'',destino:destino??'',percentual:'25,00%'}))};
describe('posições gravadas',()=>{
 it('posição decimal gravada tem precedência e nó sem posição fica abaixo dos pais',()=>{
  const ps=resolverPosicoes(grafo,[{no_chave:'BPSA',camada:2.5,coluna:1.7}]);
  expect(ps.find(p=>p.no_chave==='BPSA')).toEqual({no_chave:'BPSA',camada:2.5,coluna:1.7,padrao:false});
  expect(ps.find(p=>p.no_chave==='PARTNERS')?.camada).toBe(3.5);
  expect(ps.find(p=>p.no_chave==='PARTNERS')?.padrao).toBe(true);
 });
 it('modelo E.01 mantém colunas e camada decimal de Vandeir',()=>{
  const ps=posicoesModeloE01(grafo);
  expect(ps).toHaveLength(14);
  expect(ps.find(p=>p.no_chave==='Associados Butiá')).toEqual({no_chave:'Associados Butiá',camada:3,coluna:0.2});
  expect(ps.find(p=>p.no_chave==='Vandeir Ribeiro Gontijo Filho')).toEqual({no_chave:'Vandeir Ribeiro Gontijo Filho',camada:2.7,coluna:3.4});
 });
 for(const doc of [false,true]) for(const comp of [false,true]) it(`E.01 não sobrepõe cartões nem cruza cartões: doc=${doc}, comp=${comp}`,()=>{
  const composicao=new Map(['BPSA','BGI','BTA','BTAI','PARTNERS','Araçás Participações'].map(n=>[n,[{nome:'Nome completo de um sócio',percentual:'47,40%',documento:'123.456.789-00'}]]));
  const layout=posicionarOrganogramaVisual(grafo,true,{posicoes:posicoesModeloE01(grafo),incluirComposicao:comp,incluirDocumentos:doc,composicao});
  expect(avisosLayout(layout)).toEqual([]);
  for(const l of layout.ligacoes) for(const p of l.pontos) {expect(p.x).toBeGreaterThanOrEqual(0);expect(p.x).toBeLessThanOrEqual(layout.largura);expect(p.y).toBeGreaterThanOrEqual(0);expect(p.y).toBeLessThanOrEqual(layout.altura);}
 });
 it('modo sem composição usa largura compacta; documento aumenta altura, composição aumenta largura',()=>{
  const base={posicoes:posicoesModeloE01(grafo),composicao:new Map([['BPSA',[{nome:'Sócio',percentual:'25,00%'}]]])};
  const sem=posicionarOrganogramaVisual({...grafo,nos:nos.map(n=>({...n,documento:'123.456.789-00'}))},false,{...base,incluirComposicao:false,incluirDocumentos:false});
  const doc=posicionarOrganogramaVisual({...grafo,nos:nos.map(n=>({...n,documento:'123.456.789-00'}))},false,{...base,incluirComposicao:false,incluirDocumentos:true});
  expect(sem.nos[0]?.largura).toBe(260);expect(doc.nos[0]?.largura).toBe(260);
  expect(doc.nos[0]?.altura).toBeGreaterThan(sem.nos[0]?.altura??0);
  expect(posicionarOrganogramaVisual(grafo,false,{...base,incluirComposicao:true}).nos.find(n=>n.id==='BPSA')?.largura).toBe(420);
 });
 it('abrevia o nó sem mudar identidade, nome completo ou percentuais internos',()=>{
  const s={id:'s',nome:'Sociedade',sigla:'S',externa:false,cnpj:null,ordem:0,ordem_organograma:null,camada_organograma:null};
  const p={id:'p',nome:'Nome completo',nome_exibicao:'Nome curto',sociedade_id:'s',sociedade_socia_id:null,documento:null,quotas:null,percentual:47.4,mostrar_no_organograma:true,cor_organograma:null,ordem_organograma:null,camada_organograma:null};
  expect(construirOrganograma([s],[p]).nos.find(n=>n.id.startsWith('pessoa:'))).toMatchObject({id:'pessoa:nome:nome completo',nome:'Nome curto'});
  expect(p.nome).toBe('Nome completo');expect(p.percentual).toBe(47.4);
 });
});
describe('percentuais no organograma',()=>{
 for(const [numero,esperado] of [[25,'25,00%'],[47.4,'47,40%'],[4,'4,00%'],[6981/7000*100,'99,73%'],[19/7000*100,'0,27%'],[0.001,'0,001%']] as const) it(`${numero} → ${esperado}`,()=>expect(formatarPercentualOrganograma(numero)).toBe(esperado));
});
