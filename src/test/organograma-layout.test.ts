import { describe, expect, it } from 'vitest';
import { construirOrganograma, type SociedadeOrganograma, type SocioOrganograma } from '@/lib/societario/organograma';
import { posicionarOrganogramaVisual } from '@/lib/societario/organograma-visual';
import { layoutFolhaOrganograma } from '@/lib/societario/organograma-folha';
const empresa = (id: string): SociedadeOrganograma => ({ id, nome: id, sigla: id, externa: false, cnpj: null, ordem: 0, ordem_organograma: null, camada_organograma: null });
const participacao = (id: string, origem: string, destino: string): SocioOrganograma => ({ id, nome: origem, sociedade_id: destino, sociedade_socia_id: origem, documento: null, quotas: '1', percentual: 50, mostrar_no_organograma: false, cor_organograma: null, ordem_organograma: null, camada_organograma: null });
const grafo = construirOrganograma(['BPSA', 'Partners', 'BGI', 'BTA', 'BTAI'].map(empresa), [participacao('p', 'BPSA', 'Partners'), ...['BGI','BTA','BTAI'].flatMap(d => [participacao(`b-${d}`, 'BPSA', d), participacao(`p-${d}`, 'Partners', d)])]);
describe('layout vertical compartilhado', () => {
  for (const papel of [false,true]) {
    const layout = () => papel ? layoutFolhaOrganograma(grafo,new Map(),true,false) : posicionarOrganogramaVisual(grafo);
    it(`camadas descem sem mudar sua ordem (${papel ? 'PDF' : 'tela'})`, () => {
      const camadas=layout().camadas;
      for (let i=1;i<camadas.length;i++) {
        const anterior=camadas[i-1]; const atual=camadas[i];
        if (!anterior || !atual) throw new Error('Camada ausente');
        expect(Math.min(...atual.nos.map(n=>n.y))).toBeGreaterThan(Math.max(...anterior.nos.map(n=>n.y+n.altura)));
      }
    });
    it(`sociedades sem composição ficam compactas (${papel ? 'PDF' : 'tela'})`,()=> {
      for (const no of layout().nos) expect(no.largura).toBeGreaterThanOrEqual(220);
      for (const no of layout().nos) expect(no.largura).toBeLessThanOrEqual(300);
    });
    it(`ligações permanecem dentro da área e nunca fazem laço inferior (${papel ? 'PDF' : 'tela'})`,()=> {
      const desenho=layout();
      for (const l of desenho.ligacoes) {
        const destino=desenho.nos.find(n=>n.id===l.destino);
        if (!destino) throw new Error('Destino ausente');
        expect(l.pontos.length).toBeGreaterThan(1);
        for (const [i,p] of l.pontos.entries()) {
          expect(p.x).toBeGreaterThanOrEqual(0); expect(p.x).toBeLessThanOrEqual(desenho.largura);
          expect(p.y).toBeLessThanOrEqual(destino.y);
          if(i>0) expect(p.y).toBeGreaterThanOrEqual(l.pontos[i-1]?.y ?? 0);
        }
        for (const n of desenho.nos) expect(l.xEtiqueta+l.larguraEtiqueta<=n.x || l.xEtiqueta>=n.x+n.largura || l.yEtiqueta+18<=n.y || l.yEtiqueta>=n.y+n.altura).toBe(true);
      }
    });
  }
});
