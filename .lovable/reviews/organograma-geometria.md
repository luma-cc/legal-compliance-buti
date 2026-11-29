# Conferência de geometria do Organograma

## Resultado verificado
- Conferência com conta temporária autorizada, não com a conta da usuária; autorização removida após o teste.
- Nenhum dado societário, regra de participação ou posição gravada foi alterado. Nenhuma migração. Nada publicado.
- Cartões dimensionados pelo conteúdo, composição em uma linha por sócio, mínimo 420 px e nomes da composição sem quebra.
- Camadas inteiras acumulam a altura máxima da camada anterior; camadas decimais interpolam. Topos coincidem para camadas iguais.
- Espaço entre camadas: 56 px compacto, 72 px com composição.
- Percentuais ficam na entrada do destino, 6 px ao lado da linha e 8 px acima do cartão; para entradas laterais, 6 px acima do trecho junto ao cartão.
- Quatro modos da tela: sem transbordamento interno. Celular 390 px: largura do documento 390 px.
- Quatro PDFs rasterizados e inspecionados: uma página A4 paisagem cada, 14 cartões e 16 ligações; sem texto fora dos cartões, cartões sobrepostos, linhas atravessando cartões, rótulos sobre cartões, rótulos sobre rótulos ou rótulos sobre outras linhas.
- Texto mínimo observado: sem composição 8,34 pt (com/sem documentos), composição sem documentos 7,68 pt, composição com documentos 7,13 pt.
- Todos os 209 testes passaram, incluindo 20 testes novos de geometria. Verificação automática sem erros.

## Limitações observadas
- Ainda há trechos paralelos compartilhados ou a menos de 24 px. O roteador reserva canais quando encontra alternativa, mas não garante separação universal; o editor identifica os pares de ligações afetados. Não seria correto dizer que o item 5c foi atendido integralmente.
- Vandeir, salvo na camada 2.7, fica abaixo da lateral da BPSA em todos os modos: sua ligação sai pela esquerda e chega à direita da BPSA, mas precisa de um cotovelo vertical; não é horizontal curta. O editor avisa. Torná-la totalmente horizontal exigiria mudar posições ou violar a interpolação/altura por conteúdo, e isso não foi feito.
- Associados Butiá segue na camada 2 gravada. O preset agora contém camada 3/coluna 0.2, mantendo as outras posições do preset; o diálogo foi conferido sem clicar em confirmar/gravar. Sua ligação lateral só passa a valer ao confirmar a nova posição. Nada foi reaplicado automaticamente.
- O mínimo de 7 pt foi verificado com os dados atuais; nomes e composições futuros maiores podem exigir mais área. Os cálculos são métricas conservadoras de fonte, não medição de cada glifo pelo navegador.

## Arquivos
Criados:
- `src/test/organograma-geometria.test.ts`
- `.lovable/reviews/organograma-geometria.md`

Alterados:
- `src/lib/societario/organograma-visual.ts`
- `src/lib/societario/organograma-canais.ts`
- `src/lib/societario/organograma-posicoes.ts`
- `src/components/societario/OrganogramaDiagrama.tsx`
- `src/components/societario/OrganogramaImpressao.tsx`
- `src/components/societario/EditorPosicoesOrganograma.tsx`
- `src/styles.css`
- `src/test/organograma-posicoes.test.ts`
- `src/test/organograma-visual.test.ts`
- `AGENTS.md`
- `roadmap.md`
