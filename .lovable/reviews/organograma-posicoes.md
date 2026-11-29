# Posições do Organograma — resultado

## Implementado
- Posições decimais persistidas com RLS autorizado e atualização automática da data.
- Editor com prévia, posições padrão, gravação e confirmação seletiva do modelo E.01.
- Modelo E.01 aplicado pela interface aos 14 nós encontrados nos dados reais; nenhum dado de participação ou nome completo foi alterado.
- Nome abreviado opcional no formulário, percentuais com duas casas no desenho (três para valores que arredondariam a zero).
- Cartões e grade por modo; cabeçalho centralizado e logotipo completo.

## Conferência
- Usuário temporário autorizado, removido da lista ao finalizar.
- Posição decimal 0,1 gravada e lida após recarregar; restaurada para coluna 0 do modelo.
- 189 testes passaram; último teste de editor e posições repetido: 16 passaram.
- Quatro PDFs pela rota de impressão: uma página A4 paisagem cada.
- Texto mínimo medido: só nomes 9,20 pt; nomes e documentos 9,09 pt; composição sem documentos 7,90 pt; composição com documentos 7,04 pt.
- Imagens dos quatro PDFs inspecionadas: cabeçalho correto, logo completo, nenhum cartão sobreposto, nenhuma linha atravessando cartão e nenhum rótulo sobre cartão ou outro rótulo.
- Celular sem transbordamento da página; tela desktop tem rolagem apenas dentro do desenho quando ele excede a área disponível.

## Limitação restante
Há trechos de ligações compartilhados ou próximos, especialmente na chegada ao centro superior de um mesmo destino; o mínimo universal de 24 px entre todas as linhas paralelas não está garantido. A impressão preserva o mínimo de fonte com os dados e posições E.01 conferidos; posições arbitrárias ou conteúdo futuro maior podem exceder a capacidade física de uma A4.

## Arquivos criados
- src/lib/societario/organograma-posicoes.ts
- src/components/societario/EditorPosicoesOrganograma.tsx
- src/test/organograma-posicoes.test.ts
- src/test/organograma-editor.test.tsx
- drizzle/migrations/0012_posicoes_organograma_nome_exibicao.sql e snapshot gerado

## Arquivos alterados
- src/components/societario/{Formularios,Organograma,OrganogramaImpressao,OrganogramaPaginaImpressao}.tsx
- src/lib/societario/{organograma,organograma-visual,organograma-canais,organograma-folha,organograma-query}.ts
- src/test/{organograma,organograma-visual,organograma-layout}.test.ts
- src/styles.css
- src/integrations/supabase/types.ts e diário gerado de migrações
- AGENTS.md e roadmap.md
