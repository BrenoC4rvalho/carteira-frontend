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
| 05 | Em andamento |
| 06 | Pendente |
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

## Resultados dos testes
- `npm run build`: OK.
- `npx playwright test e2e/transactions.spec.ts` (desktop 1440×900 + mobile 390×844): 10/10 passaram.
- `npx playwright test e2e/movement-form.spec.ts` (desktop 1440×900 + mobile 390×844): 16/16 passaram.
- `npx playwright test e2e/accounts.spec.ts` (desktop 1440×900 + mobile 390×844): 10/10 passaram (36/36 acumulado). Comparação visual de Contas bancárias e Nova transferência contra o protótipo validada (`overflowX=0`).

## Bloqueios / pendências
- Playwright MCP indisponível (Chrome ausente); inspeção e comparação visual via Playwright library (`scripts/compare.mjs`).

## Próxima ação
Spec 05: Demais telas do protótipo (inventário, Cartões e faturas, Configurações/Metas/Subcategorias, Visão geral, Login/Cadastro/Perfil/Sair — FE-S05-T01…T07).
