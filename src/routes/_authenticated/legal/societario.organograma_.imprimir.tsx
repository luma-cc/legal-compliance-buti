import { createFileRoute } from '@tanstack/react-router';
import { zodValidator } from '@tanstack/zod-adapter';
import { OrganogramaPaginaImpressao } from '@/components/societario/OrganogramaPaginaImpressao';
import { buscaImpressaoOrganograma } from '@/lib/societario/organograma-impressao';
import { tituloArquivoOrganograma } from '@/lib/societario/organograma-visual';
import { organogramaQuery } from '@/lib/societario/organograma-query';

export const Route = createFileRoute('/_authenticated/legal/societario/organograma_/imprimir')({
  staticData: { standalonePrint: true },
  validateSearch: zodValidator(buscaImpressaoOrganograma),
  head: ({ match }) => ({ meta: [
    { title: tituloArquivoOrganograma(match.search.mes) },
    { name: 'description', content: 'Folha A4 paisagem do organograma societário da Butiá para impressão.' },
    { property: 'og:title', content: 'Impressão do Organograma | Butiá GG, Legal & Compliance' },
    { property: 'og:description', content: 'Sociedades, sócios, documentos e percentuais de participação para impressão.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
    { name: 'robots', content: 'noindex, nofollow' },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(organogramaQuery),
  pendingComponent: () => <p role="status" className="p-5 text-sm text-muted-foreground">Preparando organograma…</p>,
  errorComponent: () => <p role="alert" className="p-5 text-sm text-destructive">Não foi possível carregar o organograma para impressão.</p>,
  component: OrganogramaPaginaImpressao,
});
