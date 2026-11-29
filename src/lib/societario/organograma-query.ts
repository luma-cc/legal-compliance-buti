import { queryOptions } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Alerta, Sociedade, Socio } from './contratos-sociais';
import { construirOrganograma, type GrafoOrganograma } from './organograma';
import type { AtoReferencia } from './organograma-visual';
import type { PosicaoOrganograma } from './organograma-posicoes';

export interface DadosOrganograma {
  grafo: GrafoOrganograma;
  sociedades: Sociedade[];
  socios: Socio[];
  atos: AtoReferencia[];
  alertas: Alerta[];
  posicoes?: PosicaoOrganograma[];
}

async function carregarOrganograma(): Promise<DadosOrganograma> {
  const sociedades: Sociedade[] = []; const socios: Socio[] = []; const atos: AtoReferencia[] = []; const alertas: Alerta[] = [];
  async function sociedadesTodas() {
    for (let inicio = 0; ; inicio += 1000) {
      const { data, error } = await supabase.from('sociedades').select('*').order('id').range(inicio, inicio + 999);
      if (error) throw new Error('Não foi possível carregar as sociedades.');
      sociedades.push(...data); if (data.length < 1000) break;
    }
  }
  async function sociosTodos() {
    for (let inicio = 0; ; inicio += 1000) {
      const { data, error } = await supabase.from('socios').select('*').order('id').range(inicio, inicio + 999);
      if (error) throw new Error('Não foi possível carregar os sócios.');
      socios.push(...data); if (data.length < 1000) break;
    }
  }
  async function atosTodos() {
    for (let inicio = 0; ; inicio += 1000) {
      const { data, error } = await supabase.from('atos_societarios').select('id, sociedade_id, numero, titulo, data_registro, data_efeitos, altera_participacao').order('id').range(inicio, inicio + 999);
      if (error) throw new Error('Não foi possível carregar os atos de referência.');
      atos.push(...data); if (data.length < 1000) break;
    }
  }
  async function alertasTodos() {
    for (let inicio = 0; ; inicio += 1000) {
      const { data, error } = await supabase.from('alertas_societarios').select('*').order('id').range(inicio, inicio + 999);
      if (error) throw new Error('Não foi possível carregar os alertas.');
      alertas.push(...data); if (data.length < 1000) break;
    }
  }
  const posicoes: PosicaoOrganograma[] = [];
  async function posicoesTodas() {
    for (let inicio = 0; ; inicio += 1000) {
      const { data, error } = await supabase.from('organograma_posicoes').select('no_chave, camada, coluna').order('no_chave').range(inicio, inicio + 999);
      if (error) throw new Error('Não foi possível carregar as posições.');
      posicoes.push(...data); if (data.length < 1000) break;
    }
  }
  await Promise.all([sociedadesTodas(), sociosTodos(), atosTodos(), alertasTodos(), posicoesTodas()]);
  return { grafo: construirOrganograma(sociedades, socios), sociedades, socios, atos, alertas, posicoes };
}
export const organogramaQuery = queryOptions({ queryKey: ['organograma'], queryFn: carregarOrganograma, staleTime: 0 });
