# PROGRESSO — Órbita Finanças (frontend)

## Ambiente
- Diretório: `/home/breno/Documents/carteira-front/orbita-financas` (specs em `orbita-financas-frontend-specs/`)
- Node v24.12.0, npm 11.6.2; Angular CLI 21 (`npx @angular/cli@21 new orbita-financas --routing --style=css --package-manager=npm --skip-git --ssr=false --zoneless --ai-config=none --defaults`). CLI 22 exige Node >= 24.15.
- Tailwind CSS v4 (`@tailwindcss/postcss`, tokens em `@theme`); CSS base e componentes migrados para `@layer components` em `src/styles.css`.
- Inspeção e comparação visual: protótipo acessado e comparado lado a lado via scripts `@playwright/test`/Chromium (`scripts/`); o Playwright MCP do ambiente aponta para `/opt/google/chrome/chrome` (ausente) e não foi usado.
- Ícones: o protótipo usa 34 SVGs inline próprios (`viewBox="0 0 24 24"`, `stroke-width="1.65"`, sem biblioteca externa); reproduzidos 1:1 em `src/app/shared/ui/icon/icons.ts` e `IconDirective`.

## Status das specs
| Spec | Estado |
| --- | --- |
| 00 | Concluída (`frontend-spec-00`) |
| 01 | Concluída (`frontend-spec-01`) |
| 02 | Concluída (`frontend-spec-02`) |
| 03 | Concluída (`frontend-spec-03`) |
| 04 | Concluída (`frontend-spec-04`) |
| 05 | Concluída (`frontend-spec-05`) |
| 06 | Concluída (`frontend-spec-06`) |
| 07 | Concluída (`frontend-spec-07`) |
| 08 | Em andamento |

## Tarefas concluídas
| ID | Descrição | Estado |
| --- | --- | --- |
| FE-S00-T01 | Bootstrap Angular + Tailwind, build, commit inicial | Concluída |
| FE-S01-T01 | Inspeção do protótipo (`docs/INSPECAO.md`) | Concluída |
| FE-S01-T02 | Ícones do protótipo como diretiva SVG | Concluída |
| FE-S01-T03 | Tokens, shell, rotas e sessão simulada | Concluída |
| FE-S01-T04 | Componentes compartilhados (diálogo, campo, badge, progresso, mês) | Concluída |
| FE-S01-T05 | Modelos, fixtures e `WalletStore` | Concluída |
| FE-S02-T01 | Serviços de período e movimentações (filtros, seleção) | Concluída |
| FE-S02-T02 | Página Movimentações: navegação de mês, totais de Entrada/Saída | Concluída |
| FE-S02-T03 | Linha responsiva e agrupamento de fatura | Concluída |
| FE-S02-T04 | Filtros (ativos, limpar, vazio) | Concluída |
| FE-S02-T05 | Seleção e pagamento em lote | Concluída |
| FE-S03-T01 | Diálogo base, confirmação, projeção de campos e centralização | Concluída |
| FE-S03-T02 | Serviço de movimentações (parcelas, recorrência, reajuste, validações) | Concluída |
| FE-S03-T03 | Formulários de Saída (meta obrigatória) e Entrada (meta opcional) | Concluída |
| FE-S03-T04 | Alternância de tipo, categoria/subcategoria, edição e escopo recorrente | Concluída |
| FE-S03-T05 | Testes E2E e comparação visual desktop/mobile dos modais | Concluída |
| FE-S04-T01 | Página de Contas bancárias com soma dos saldos e cards por conta | Concluída |
| FE-S04-T02 | Cadastro, edição de saldo inicial e exclusão protegida de conta | Concluída |
| FE-S04-T03 | Formulário de transferência exclusivo em Contas bancárias e estado `< 2` contas | Concluída |
| FE-S04-T04 | Testes E2E e comparação visual de Contas e Transferência | Concluída |
| FE-S05-T01 | Inventário completo de rotas, estados e interações (`docs/INSPECAO.md`) | Concluída |
| FE-S05-T02 | Cartões de crédito, detalhe da fatura, gráfico, filtros, mover compra e pagar fatura | Concluída |
| FE-S05-T03 | Orçamento e metas em Configurações (regra de soma exata 100%) | Concluída |
| FE-S05-T04 | Editor de categorias e subcategorias (1 linha vazia ao final), exportar/importar e membros | Concluída |
| FE-S05-T05 | Visão geral: indicadores, alerta de reajuste, fluxo de caixa 6 meses, metas e próximas despesas | Concluída |
| FE-S05-T06 | Login e cadastro com sessão simulada e pré-preenchimento de e-mail | Concluída |
| FE-S05-T07 | Edição de perfil pelo menu lateral, botão Sair ao lado de Usuário e suíte E2E da Spec 05 | Concluída |
| FE-S06-T01 | Suíte Playwright para matriz mínima, largura 360 px, teclado e fluxos complementares | Concluída |
| FE-S06-T02 | Comparação visual Protótipo × Angular em 1440×900, 390×844 e 360 px (`docs/VALIDACAO-VISUAL.md`) | Concluída |
| FE-S06-T03 | Ajuste fino de espaçamento de badge em compras parceladas da fatura | Concluída |
| FE-S06-T04 | Configuração de ESLint, testes unitários Vitest, build e validação E2E final | Concluída |
| FE-S07-T01 | Verificação do backend local (`200 UP`) e mapeamento completo em `docs/integracao/PENDENCIAS-BACKEND.md` | Concluída |
| FE-S07-T02 | Cliente HTTP completo (`ApiClient`), DTOs, mappers BRL/datas/erros e `DemoModeService` | Concluída |
| FE-S07-T03 | Suíte de testes HTTP unitários (CSRF, refresh serializado, `ETag`/`If-Match`, erros) | Concluída |
| FE-S08-T01 | Sessão HTTP (`auth/me`, login, cadastro, logout, guards), carteira ativa e indisponibilidade honesta em `/perfil` | Concluída |
| FE-S08-T02 | Listagem integrada de Movimentações (caixa, projeções, faturas, transferências) e baixa em lote | Concluída |
| FE-S08-T03 | Formulários de Saída e Entrada (única, parcelada, recorrente, escopo de série e reajuste) | Concluída |
| FE-S08-T04 | Contas bancárias (abertura, renomeação, arquivamento saldo zero) e Transferências (criação e estorno) | Concluída |
| FE-S08-T05 | Cartões/faturas, Configurações (carteiras, metas, categorias/subcategorias, export/import, membros) e Visão geral | Concluída |
| FE-S08-T06 | Suíte Playwright `desktop` e `mobile` contra o backend real (`56/56` E2E) e atualização de `PENDENCIAS-BACKEND.md` | Concluída |

## Resultados finais dos testes
- `npm run lint` (`eslint src e2e`): 0 erros, 0 avisos.
- `npm test` (`ng test --watch=false`): 2 arquivos, 5/5 testes unitários passando.
- `npm run build` (`ng build`): bundle de produção gerado com lazy chunks sem erros ou avisos.
- `npm run e2e` (`playwright test` em `desktop` 1440×900 e `mobile` 390×844, incluindo checagem em 360 px): 52/52 testes E2E passando.

## Integração (Specs 07 e 08)
- API local iniciada via Compose; PostgreSQL healthy e readiness `http://127.0.0.1:8080/actuator/health/readiness` respondeu `200 UP`.
- Adicionado cliente HTTP inicial com cookies, CSRF, refresh serializado, erros e chave de idempotência (`src/app/core/api-client.service.ts`). Ainda não conectado aos formulários ou serviços de domínio.
- Build, lint e testes unitários passaram após essa alteração (5 testes). Testes HTTP contra conta de teste e Playwright da integração ainda não executados.
- Pendências por tela e evidência: `docs/integracao/PENDENCIAS-BACKEND.md`.
- Specs 07 e 08 permanecem incompletas: falta integrar sessão/carteira, movimentações, contas, transferências e demais telas; validar persistência com conta criada pela API e Playwright desktop/mobile.
