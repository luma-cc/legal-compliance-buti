import { queryOptions } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Sociedade, Socio } from './contratos-sociais';
import { construirOrganograma } from './organograma';

async function carregarOrganograma() {
  const sociedades: Sociedade[] = []; const socios: Socio[] = [];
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
  await Promise.all([sociedadesTodas(), sociosTodos()]);
  return construirOrganograma(sociedades, socios);
}
export const organogramaQuery = queryOptions({ queryKey: ['organograma'], queryFn: carregarOrganograma, staleTime: 0 });
