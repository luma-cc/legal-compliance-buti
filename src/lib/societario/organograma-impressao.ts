import { z } from 'zod';
import { fallback } from '@tanstack/zod-adapter';
import { formatarMesAno, tituloArquivoOrganograma } from './organograma-visual';

export const buscaImpressaoOrganograma = z.object({
  mes: fallback(z.string(), '').default(''),
  doc: fallback(z.union([z.string(), z.number()]).transform(String), '1').default('1'),
  comp: fallback(z.union([z.string(), z.number()]).transform(String), '0').default('0'),
  leg: fallback(z.union([z.string(), z.number()]).transform(String), '1').default('1'),
});

export function opcoesImpressaoOrganograma(busca: z.infer<typeof buscaImpressaoOrganograma>, mesPadrao: string) {
  const mes = /^\d{4}-(0[1-9]|1[0-2])$/.test(busca.mes) ? busca.mes : mesPadrao;
  return { mes, periodo: formatarMesAno(mes), titulo: tituloArquivoOrganograma(mes), documentos: busca.doc !== '0', composicao: busca.comp === '1', legenda: busca.leg !== '0' };
}

export async function aguardarRecursosImpressao(folha: HTMLElement, sinal: AbortSignal) {
  await document.fonts.ready;
  await Promise.all(Array.from(folha.querySelectorAll('img')).map(async imagem => {
    if (sinal.aborted) return;
    await imagem.decode();
    if (!imagem.naturalWidth) throw new Error('Não foi possível carregar a logo para impressão.');
  }));
  if (sinal.aborted) return;
  await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}
