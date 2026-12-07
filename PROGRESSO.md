# PROGRESSO — Órbita Finanças (frontend)

## Ambiente
- Diretório: `/home/breno/Documents/carteira-front/orbita-financas` (specs em `orbita-financas-frontend-specs/`)
- Node v24.12.0, npm 11.6.2; Angular CLI 21 (`npx @angular/cli@21 new orbita-financas --routing --style=css --package-manager=npm --skip-git --ssr=false --zoneless --ai-config=none --defaults`). CLI 22 exige Node >= 24.15.
- Tailwind CSS v4 (`@tailwindcss/postcss`, tokens em `@theme`); CSS de componentes do protótipo migrado para `@layer components` em `src/styles.css`.
- Inspeção: protótipo acessado com scripts `@playwright/test`/Chromium (`scripts/`); o Playwright MCP está configurado para `chrome` (ausente) e não foi usado. Código-fonte público do protótipo (`app.js`, `styles.css`) lido em `inspect/` (ignorado pelo Git).
- Ícones: o protótipo usa SVGs inline próprios (sem biblioteca externa); reproduzidos 1:1.

## Status das specs
| Spec | Estado |
| --- | --- |
| 00 | Concluída (`frontend-spec-00`) |
| 01 | Concluída (`frontend-spec-01`) |
| 02 | Concluída (`frontend-spec-02`) |
| 03 | Concluída (`frontend-spec-03`) |
| 04 | Concluída (`frontend-spec-04`) |
| 05 | Concluída (`frontend-spec-05`) |
| 06 | Em andamento |
| 07 | Aguardando documentação do backend |
| 08 | Aguardando documentação do backend |

## Tarefas
| ID | Descrição | Estado |
| --- | --- | --- |
| FE-S00-T01 | Bootstrap Angular + Tailwind, build, commit inicial | Concluída (build OK) |
| FE-S01-T01 | Inspeção do protótipo (`docs/INSPECAO.md`) | Concluída |
| FE-S01-T02 | Ícones do protótipo como diretiva SVG | Concluída |
| FE-S01-T03 | Tokens, shell, rotas e sessão simulada | Concluída (build OK) |
| FE-S01-T04 | Componentes compartilhados (diálogo, campo, badge, progresso, mês) | Concluída (build OK) |
| FE-S01-T05 | Modelos, fixtures e `WalletStore` | Concluída (build OK) |
| FE-S02-T01 | Serviços de período e movimentações (filtros, seleção) | Concluída |
| FE-S02-T02 | Página: navegação de mês, totais de Entrada/Saída | Concluída (e2e) |
| FE-S02-T03 | Linha responsiva e agrupamento de fatura | Concluída (e2e) |
| FE-S02-T04 | Filtros (ativos, limpar, vazio) | Concluída (e2e) |
| FE-S02-T05 | Seleção e pagamento em lote | Concluída (e2e) |
| FE-S03-T01 | Diálogo base, confirmação, projeção de campos e centralização | Concluída (build OK) |
| FE-S03-T02 | Serviço de movimentações (parcelas, recorrência, reajuste, validações) | Concluída (build OK) |
| FE-S03-T03 | Formulários de Saída (meta obrigatória) e Entrada (meta opcional) | Concluída (e2e) |
| FE-S03-T04 | Alternância de tipo, categoria/subcategoria, edição e escopo recorrente | Concluída (e2e) |
| FE-S03-T05 | Testes E2E e comparação visual desktop/mobile dos modais | Concluída (16/16 e2e) |
| FE-S04-T01 | Página de Contas bancárias com soma dos saldos e cards por conta | Concluída (e2e) |
| FE-S04-T02 | Cadastro, edição de saldo inicial e exclusão protegida de conta | Concluída (e2e) |
| FE-S04-T03 | Formulário de transferência exclusivo em Contas bancárias e estado < 2 contas | Concluída (e2e) |
| FE-S04-T04 | Testes E2E e comparação visual de Contas e Transferência | Concluída (10/10 e2e) |
| FE-S05-T01 | Inventário de rotas, estados e interações (`docs/INSPECAO.md`) | Concluída |
| FE-S05-T02 | Cartões de crédito, detalhe da fatura, gráfico, filtros, mover compra e pagar fatura | Concluída (e2e) |
| FE-S05-T03 | Orçamento e metas em Configurações (validação de soma exata 100%) | Concluída (e2e) |
| FE-S05-T04 | Editor de categorias e subcategorias (1 linha vazia ao final), exportar/importar e membros | Concluída (e2e) |
| FE-S05-T05 | Visão geral: indicadores, alerta de reajuste, fluxo de caixa 6 meses, metas e próximas despesas | Concluída (e2e) |
| FE-S05-T06 | Login e cadastro com sessão simulada e validações | Concluída (e2e) |
| FE-S05-T07 | Edição de perfil pelo menu lateral, botão Sair ao lado de Usuário e suíte E2E da Spec 05 | Concluída (8/8 e2e) |

## Resultados dos testes
- `npm run build`: OK (todos os chunks lazy gerados sem warnings).
- `npx playwright test e2e/transactions.spec.ts` (desktop + mobile): 10/10 passaram.
- `npx playwright test e2e/movement-form.spec.ts` (desktop + mobile): 16/16 passaram.
- `npx playwright test e2e/accounts.spec.ts` (desktop + mobile): 10/10 passaram.
- `npx playwright test e2e/other-screens.spec.ts` (desktop + mobile): 8/8 passaram (44/44 acumulado).

## Bloqueios / pendências
- Playwright MCP indisponível (Chrome ausente); inspeção e comparação visual via Playwright library (`scripts/compare.mjs`).

## Próxima ação
Spec 06: Validação visual completa (390×844, 1440×900 e 360 px), lint (`ng lint`), testes unitários (`npm test`), matriz E2E completa e fechamento da fase visual (FE-S06-T01…T04).
