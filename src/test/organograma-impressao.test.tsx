import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Organograma } from '@/components/societario/Organograma';
import { organogramaQuery, type DadosOrganograma } from '@/lib/societario/organograma-query';
import { construirOrganograma } from '@/lib/societario/organograma';
import { buscaImpressaoOrganograma, opcoesImpressaoOrganograma } from '@/lib/societario/organograma-impressao';
import type { Ato, Sociedade, Socio } from '@/lib/societario/contratos-sociais';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn() } }));
vi.mock('@tanstack/react-router', async importar => ({ ...await importar<typeof import('@tanstack/react-router')>(),
  useRouter: () => ({ buildLocation: ({ to, search }: { to: string; search: Record<string, string> }) => ({ href: `${to}?${new URLSearchParams(search)}` }) }),
}));
const sociedade = { id: 's1', sigla: 'BPSA', nome: 'Butiá Participações S.A.', externa: false } as Sociedade;
const socio = { id: 'p1', sociedade_id: 's1', sociedade_socia_id: null, nome: 'Matheus', documento: '123.456.789-00', quotas: '10', percentual: 4,
  mostrar_no_organograma: true, camada_organograma: null } as Socio;
const ato = { id: 'a1', sociedade_id: 's1', numero: 1, titulo: '1ª alteração', data_registro: '2026-05-10', data_efeitos: null, altera_participacao: true } as Ato;
const dados: DadosOrganograma = { grafo: construirOrganograma([sociedade], [socio]), sociedades: [sociedade], socios: [socio], atos: [ato], alertas: [] };
function desenhar() {
  const qc = new QueryClient(); qc.setQueryData(organogramaQuery.queryKey, dados);
  render(<QueryClientProvider client={qc}><Organograma /></QueryClientProvider>);
}
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('nova aba de impressão', () => {
  it('abre a página protegida com Maio 2026 e opções padrão sem alterar o título principal', () => {
    document.title = 'Organograma | Butiá GG, Legal & Compliance';
    const abrir = vi.spyOn(window, 'open').mockReturnValue({ opener: null } as Window);
    desenhar(); fireEvent.click(screen.getByRole('button', { name: 'Gerar PDF' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Gerar PDF' }));
    expect(abrir).toHaveBeenCalledWith('/legal/societario/organograma/imprimir?mes=2026-05&doc=1&comp=0&leg=1', '_blank');
    expect(document.title).toBe('Organograma | Butiá GG, Legal & Compliance');
  });
  it('envia o mês escolhido, composição ligada e documentos/legenda desligados', () => {
    const abrir = vi.spyOn(window, 'open').mockReturnValue({ opener: null } as Window);
    desenhar(); fireEvent.click(screen.getByRole('button', { name: 'Gerar PDF' }));
    const janela = within(screen.getByRole('dialog'));
    fireEvent.change(janela.getByLabelText('Mês/ano de referência'), { target: { value: '2026-08' } });
    for (const name of ['Incluir CPF/CNPJ', 'Incluir composição nos cartões', 'Incluir legenda']) fireEvent.click(janela.getByRole('checkbox', { name }));
    fireEvent.click(janela.getByRole('button', { name: 'Gerar PDF' }));
    expect(abrir).toHaveBeenCalledWith('/legal/societario/organograma/imprimir?mes=2026-08&doc=0&comp=1&leg=0', '_blank');
  });
});
describe('parâmetros da impressão', () => {
  it('aceita parâmetros numéricos do endereço e aplica cada opção', () => {
    const busca = buscaImpressaoOrganograma.parse({ mes: '2026-05', doc: 0, comp: 1, leg: 0 });
    expect(opcoesImpressaoOrganograma(busca, '2026-11')).toEqual({ mes: '2026-05', periodo: 'Maio 2026', titulo: 'butia_organograma_societario_2026-05', documentos: false, composicao: true, legenda: false });
  });
  it('adota o mês de referência e opções padrão quando faltam parâmetros', () => {
    expect(opcoesImpressaoOrganograma(buscaImpressaoOrganograma.parse({}), '2026-05')).toEqual({ mes: '2026-05', periodo: 'Maio 2026', titulo: 'butia_organograma_societario_2026-05', documentos: true, composicao: false, legenda: true });
  });
});
