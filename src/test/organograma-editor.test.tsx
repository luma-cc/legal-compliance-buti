import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { EditorPosicoesOrganograma } from '@/components/societario/EditorPosicoesOrganograma';
import type { DadosOrganograma } from '@/lib/societario/organograma-query';
const { upsert }=vi.hoisted(()=>({upsert:vi.fn().mockResolvedValue({error:null})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{from:()=>({upsert})}}));
const dados: DadosOrganograma={sociedades:[],socios:[],atos:[],alertas:[],posicoes:[],grafo:{nos:[{id:'a',nome:'Cecília Engelhardt Rosa',sociedadeId:null,documento:null,cor:'cinza',externa:false,grupo:false,ordem:0,ordemOrganograma:null,camadaOverride:null,camada:0,sociosOcultos:[]},{id:'b',nome:'Luiz Sebastião de Araújo Rosa',sociedadeId:null,documento:null,cor:'cinza',externa:false,grupo:false,ordem:0,ordemOrganograma:null,camadaOverride:null,camada:0,sociosOcultos:[]}],ligacoes:[]}};
function abrir(){render(<QueryClientProvider client={new QueryClient()}><EditorPosicoesOrganograma dados={dados} composicao={new Map()} documentos={false} incluirComposicao={false}/></QueryClientProvider>);fireEvent.click(screen.getByRole('button',{name:'Editar posições'}));}
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('salva camada e coluna decimais no banco sem alterar dados societários',async()=>{
 abrir();fireEvent.change(screen.getByLabelText('Camada de Cecília Engelhardt Rosa'),{target:{value:'2.5'}});fireEvent.change(screen.getByLabelText('Coluna de Cecília Engelhardt Rosa'),{target:{value:'1.7'}});fireEvent.click(screen.getByRole('button',{name:/^Salvar$/}));
 await waitFor(()=>expect(upsert).toHaveBeenCalledWith(expect.arrayContaining([{no_chave:'a',camada:2.5,coluna:1.7}]),{onConflict:'no_chave'}));
});
it('modelo só altera o rascunho dos nós confirmados e nada é gravado antes de Salvar',async()=>{
 abrir();fireEvent.click(screen.getByRole('button',{name:'Aplicar modelo E.01'}));
 const dialogo=within(screen.getAllByRole('dialog').at(-1) ?? screen.getByRole('dialog'));
 fireEvent.click(dialogo.getByRole('checkbox',{name:/Luiz Sebastião/}));
 fireEvent.click(dialogo.getByRole('button',{name:'Aplicar ao rascunho'}));
 expect(upsert).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:/^Salvar$/}));
 await waitFor(()=>expect(upsert).toHaveBeenCalledWith(expect.arrayContaining([{no_chave:'a',camada:0,coluna:0}]),{onConflict:'no_chave'}));
});
it('setas movem o cartão em 0,1 (Shift 0,5), desfazer/refazer e nada gravado antes de Salvar',async()=>{
 abrir();const cartao=screen.getByTestId('cartao-a');
 fireEvent.keyDown(cartao,{key:'ArrowRight'});fireEvent.keyDown(cartao,{key:'ArrowDown',shiftKey:true});
 expect(screen.getByLabelText('Coluna de Cecília Engelhardt Rosa')).toHaveValue(0.1);
 expect(screen.getByLabelText('Camada de Cecília Engelhardt Rosa')).toHaveValue(0.5);
 fireEvent.click(screen.getByRole('button',{name:'Desfazer'}));
 expect(screen.getByLabelText('Camada de Cecília Engelhardt Rosa')).toHaveValue(0);
 fireEvent.click(screen.getByRole('button',{name:'Refazer'}));
 expect(screen.getByLabelText('Camada de Cecília Engelhardt Rosa')).toHaveValue(0.5);
 expect(upsert).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Cancelar'}));expect(upsert).not.toHaveBeenCalled();
 abrir2();
});
function abrir2(){fireEvent.click(screen.getByRole('button',{name:'Editar posições'}));expect(screen.getByLabelText('Camada de Cecília Engelhardt Rosa')).toHaveValue(0);}
