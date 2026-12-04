# Legal & Compliance
- [x] Preservar o visual e atualizar a marca e as seções.
- [x] Configurar os seis grupos LEGAL e suas páginas Em construção.
- [x] Remover Lâminas e Atribuição, dados, automações e testes dependentes.
- [x] Verificar navegação, telas desktop/mobile e testes, sem publicar ou integrar serviços.

## Acesso restrito
- [x] Ativar Cloud, login por email/senha e desativar cadastro público.
- [x] Criar somente usuarios_autorizados com RLS e proteção contra autoautorização.
- [x] Proteger todas as páginas preservando layout e adicionar saída e recuperação de senha.
- [x] Inserir Luana Marques e Marília Cervio nos e-mails informados.
- [x] Verificar bloqueio no navegador e 61 testes, sem publicar; explicar tabelas/arquivos na conclusão.
- [x] Verificar login autorizado e saída com a conta real de Luana.

## Verificação SharePoint do Societário
- [x] Criar consulta somente de leitura, restrita a usuários autorizados, com pastas recursivas, paginação e comparação de atos.
- [x] Adicionar botão e painel de resultados em Contratos sociais, sem ações de escrita.
- [x] Testar as regras, executar uma verificação real e informar totais e permissões da conexão.

## SharePoint C2a (estado e regras)
- [x] Guardar arquivos da pasta com status, regras e subpastas_atos vazia.
- [x] Atualizar nome/link/URI dos atos casados quando o arquivo é movido ou renomeado.
- [x] Painel com novos, ignorados, links atualizados e pastas novas.
- [x] Rodar a verificação real com conta temporária autorizada; sem escrita no SharePoint.

## SharePoint C2a.1
- [x] Corrigir presença e contadores com confirmação de gravação e erros visíveis.
- [x] Classificar documentos de apoio, prefixos de outras sociedades, Clicksign e minutas da constituição.
- [x] Mostrar atos sem arquivo e permitir vinculação confirmada somente no banco.
- [x] Testar regras e vinculação; executar verificação real e informar resultados.

## Versões assinadas
- [x] Adicionar vínculo opcional e papel com proteção contra duplicatas.
- [x] Classificar complementares, permitir vincular/desvincular e exibir segundo link.
- [x] Testar e executar verificação real; informar contadores e atos vinculados.

## C3 — Arrumação e leitura por IA
- [x] Status 'removido' e seção recolhida no painel
- [x] Ordenação dos atos por número ou data (BPSA por data)
- [x] Leitura de PDF por IA com revisão humana e histórico

## Edição de atos na linha do tempo
- [x] Permitir editar qualquer ato com documento somente para consulta.
- [x] Validar número inteiro e único, aceitar datas vazias e atualizar a ordenação.
- [x] Testar edição de ato não vigente e recusa de número duplicado, sem escrever no SharePoint.

## Organograma societário
- [x] Construir grafo somente de leitura, percentuais exatos e camadas tolerantes a ciclos.
- [x] Exibir folha paisagem com ligações, cartões e acesso às sociedades do grupo.
- [x] Gerar PDF vetorial por impressão, com documentos opcionais e data de geração.
- [x] Rodar 138 testes e conferir tela e impressão com dados reais usando conta temporária autorizada, sem publicar.

## Campos de participação e rótulo
- [x] Adicionar altera_participacao aos atos e rotulo_organograma aos sócios, sem mudar o desenho do organograma.
- [x] Incluir os campos nos formulários, testar gravação e confirmar RLS.

## Novo visual do Organograma
- [x] Separar tela HTML interativa e impressão A4, mantendo dados e regras societárias.
- [x] Corrigir camadas laterais, ligações ortogonais, rótulos e listas nos cartões.
- [x] Adicionar painel de detalhes, lista mobile, referência por atos e diálogo de PDF.
- [x] Testar regras novas e conferir tela, interações e impressão sem publicar.

## Ajustes de composição e impressão
- [x] Mostrar composição completa e ordenada, com opções independentes para tela e PDF.
- [x] Empilhar satélites e separar canais das ligações.
- [x] Imprimir SVG ajustado à página A4 e conferir tela, PDF e testes.

## Documentos, legenda e aba própria de PDF
- [x] Incluir documentos na composição e atualizar legenda da tela/PDF.
- [x] Abrir impressão em rota protegida sem moldura do app e aguardar fontes/logo.
- [x] Conferir parâmetros, tamanho mínimo de texto, PDF com dados reais e testes.

## Composição consolidada
- [x] Adicionar grupo opcional aos sócios e ao formulário, preservando RLS.
- [x] Compartilhar consolidação e percentuais entre grafo, composição, detalhes e Contratos sociais.
- [x] Testar quotas, percentuais, ligação única, documentos e gravação; verificar tela e impressão com conta e sociedade temporárias (167 testes passaram).

## Layout vertical do Organograma
- [x] Cartões largos com composição tabular, mantendo dados e regras.
- [x] Compartilhar layout vertical e canais internos entre tela e impressão.
- [x] Testar geometria e conferir PDF A4 com conta temporária: 173 testes; uma folha em ambas as opções, texto mínimo 7,01 pt, sem sobreposição de tabelas ou rótulos.

## Posições persistidas e modos do Organograma
- [x] Guardar posições decimais e nome abreviado com RLS autorizado.
- [x] Editor com prévia, confirmação do modelo E.01 e avisos geométricos.
- [x] Grade por modo, canais internos, percentuais e cabeçalho de impressão.
- [x] Testar regras e verificar tela, gravação e quatro PDFs com dados reais.

- Verificação real: quatro PDFs A4 de uma página, texto mínimo 7,04 pt, sem cartões/rótulos sobrepostos ou linhas atravessando cartões; ainda há trechos compartilhados de ligações, portanto separação universal de 24 px entre linhas não está garantida.

## Correções de geometria do Organograma
- [x] Medir cartões por conteúdo e calcular alturas das camadas com interpolação decimal.
- [x] Posicionar rótulos na entrada, rotear por laterais e canais externos sem atravessar cartões; avisar limitações de alinhamento e espaçamento.
- [x] Ajustar apenas o preset de Associados, sem reaplicar posições gravadas.
- [x] Testar geometria e conferir tela e quatro PDFs A4; registrar limitações e arquivos.

- Resultado: 209 testes passaram; quatro PDFs de uma página A4, texto mínimo 7,13 pt, sem transbordamentos ou rótulos sobre cartões/linhas. Persistem trechos paralelos abaixo de 24 px e a ligação de Vandeir tem cotovelo por falta de alinhamento vertical; editor avisa. Associados mantém camada 2 salva até confirmação do preset.

## Acabamentos do Organograma
- [x] Garantir 20 px entre cartões, 24 px de contorno e 12 px entre saídas; escala A4 com diagnóstico de 7 pt (230 testes).

## Acabamento dos avisos do editor
- [x] Substituir alertas sobre dados por um resumo orientado à revisão, sem bloquear salvar.
- [x] Separar os trechos paralelos das ligações da Araçás sem alterar posições ou regras de dados.
- [x] Testar avisos e espaçamento; conferir o editor e o PDF com dados reais, sem publicar.

- Resultado: 232 testes passaram. Araçás sem avisos de proximidade; Vandeir aparece como orientação quando há cotovelo; demais avisos são contados e apenas falhas geométricas ficam em vermelho. PDF A4 de uma página, texto mínimo 7,09 pt. Posições e dados não foram gravados.

## Agenda societária e Procurações
- [x] Agenda por prazo, filtros, contadores, concluir/adiar/editar/excluir e observações, sem sociedades externas.
- [x] Procurações por direção com situação calculada, divergência, filtros, edição, encerramento e observações.
- [x] Alerta de procurações na Agenda e testes.
- [ ] Conferir as telas logado com dados reais (não feito nesta etapa).

## Contratos
- [x] Tabelas contratos, empresas, aditivos e arquivos com RLS
- [x] Painel, Vencimentos, listas por categoria, gaveta e formulário
- [x] LGPD no CSV e testes

## Correção do menu Asset
- [x] Manter um único item Asset para a categoria distribuicao, preservando os demais itens.
- [x] Atualizar nomes na lista, metadados, apresentação compartilhada, gaveta e CSV, sem alterar dados ou status.
- [x] Rodar testes de contratos e navegação e conferir erros do app.
- A conferência das telas logadas depende de uma sessão autorizada; nenhuma conta ou autorização foi criada para preservar os dados.

## Contratos — Fase 2
- [x] Controle de IA desligado no banco e no servidor; configurações com confirmação.
- [x] Sincronização SharePoint somente leitura, contadores e prévia de contrapartes novas.
- [x] Leitura individual/lote limitada, PDFs de até 20 páginas e revisão seletiva atômica.
- [x] Testes com IA simulada, verificação de telas e relatório de arquivos, sem chamadas reais à IA.
- Verificação: 303 testes passaram; telas logadas desktop/mobile e aprovação seletiva com resposta simulada conferidas, dados temporários removidos e IA false ao terminar.
- Fornecedores: 190 arquivos, 85 novos vinculados na primeira consulta; última consulta: 0 novos, 0 sumidos, 190 sem alteração, 0 atualizados. Bloomberg retorna itemNotFound (404); nenhuma ausência foi gravada para essa pasta. Prévia de três novas contrapartes cancelada sem cadastro.
- Leitura real de documentos não executada por solicitação do usuário; sem garantia empírica de extração/latência da IA antes de habilitar.

## Wealth planning — Famílias (parte 1)
- [x] Tabelas com RLS e cascata; origem "familia" em Tarefas.
- [x] Lista com busca, exemplos e nova família (FAM-NN).
- [x] Ficha com 4 abas, salvamento ao sair do campo, validações e plano de ação.
- [x] Criar tarefa pela ficha e por etapa; Abrir origem volta à ficha.
- [x] Parte 2: indicadores, diagnóstico, alertas, partilha e cenários (cálculo puro, sem gravar).
- [x] Sucessão sem filhos com ascendentes/avós (CC 1.836–1.839), bens em estruturas fora da herança e base de cartório da holding.
- [ ] Validar com a Marília: regra de ascendentes e colaterais, bens em holding/offshore fora da herança e base de cartório da holding (só imóveis do titular, ×0,5 nos comuns).

## Menu lateral do Legal
- [x] Nova ordem, Visão geral abre o Painel e expande, Contencioso sem submenu; testes.

## Wealth — Guia de estudo e Modo estudo
- [x] Tabelas wealth_guia_temas e wealth_textos com acesso de autorizados
- [x] Página Guia de estudo com ?tema=, selos, edição e revisado hoje
- [x] Modo estudo na ficha (quadros, links de alertas) e nota CPC 25 em Processos
- [x] Textos da tela lidos de wealth_textos com reserva "Texto padrão"
- [ ] Importar o conteúdo (aguarda o SQL da Luana)

## Migração de Compliance e Gente-Gestão
- [ ] Levantar código e banco do módulo de origem, sem alterar Ops & Risks nem expor dados pessoais (bloqueado: link ou nome exato do projeto “Módulo Jurídico Butiá”).
- [ ] Documentar cada parte existente com campos, preenchimento, telas, integrações, lacunas, contagens, proteção, fórmulas e automações.
- [ ] Em Gente-Gestão, incluir pessoas/equipes, admissões/desligamentos e início do histórico, ausências, home office, certificações, indicadores e presença de sexo, idade, cor ou raça; somente campos e contagens, sem nomes.
- [ ] Antes de qualquer exportação, verificar e avisar se o link do módulo original ainda é público.
- [ ] Exportar somente coleções sem dado pessoal; demais partes ficam limitadas a estrutura e contagens.
- [ ] Inventariar uso de IA, instruções, dados enviados e eventual envio de nomes.

## Compliance — Fase 1
- [x] Tabelas, papéis, menu, Agenda regulatória, Políticas, Visão geral e Configurações.
- [x] Pendências na Visão geral e em Tarefas; testes das regras.
- [x] Frente MFO usa a BGI.
- [ ] Importar dados (aguarda o SQL da usuária).
- [ ] Fase 2: Atualizações cadastrais, QDD, Atas, Canal de Denúncias, KYC/KYE/KYP; permissões por seção.

## Compliance sem responsável e nome GG
- [x] Remover responsável de telas, filtros, geração de ocorrências e testes; tirar Configurações do Compliance.
- [x] Ordenar listas de atenção por gravidade e prazo, com rótulo visível.
- [x] Renomear o app para "GG, Legal & Compliance".
- [ ] Apagar de vez as colunas de responsável e a tabela de papéis — aguarda a usuária liberar mudanças incompatíveis em Configurações → Permissões do agente (hoje ficam só desativadas).
