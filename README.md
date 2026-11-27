# Butiá Legal & Compliance

Base do aplicativo interno da Butiá, preservando o visual do projeto original.

## Seções
- **LEGAL**: Visão geral, Contratos, Wealth planning, Societário, Contencioso e Ferramentas.
- **COMPLIANCE**: Em breve.

As páginas de LEGAL exibem apenas o título e “Em construção”. Esta etapa não inclui dados, banco de dados ou integrações.

## Organização
- `src/config/menuLegal.ts` e `menuCompliance.ts`: grupos compartilhados pela home e sidebar.
- `src/config/rotas.ts`: destinos da navegação.
- `src/routes/legal/`: páginas de cada item.
- `src/components/EmConstrucao.tsx`: apresentação das páginas vazias.

## Desenvolvimento
- `bun run dev`: prévia local.
- `bun run test`: testes.
