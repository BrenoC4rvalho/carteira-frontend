# PROGRESSO — Órbita Finanças (frontend)

## Ambiente
- Diretório: `/home/breno/Documents/orbita/frontend` (specs em `orbita-financas-frontend-specs/`, contrato da API em `docs/api/`)
- Node v24.12.0, npm 11.6.2; Angular CLI 21 (`@angular/cli` 21.0.5, standalone + signals + zoneless).
- Tailwind CSS v4 (`@tailwindcss/postcss`, tokens em `@theme`); CSS base e componentes migrados para `@layer components` em `src/styles.css`.
- Backend local: Carteira API `0.1.0` em `http://127.0.0.1:8080` (`/actuator/health/readiness` = `200 {"status":"UP"}`), acessada same-origin via `proxy.conf.json` (`/api/v1/**`).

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
| 08 | Concluída (`frontend-spec-08`) |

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
| FE-S08-T07 | Documentação no `README.md`, bateria final (`lint`, `test`, `build`, `e2e`) e fechamento da Spec 08 | Concluída |

## Resultados finais das verificações (separados por ambiente)

### 1. Verificações estáticas e unitárias/HTTP (Mocks controlados)
- `npm run lint` (`eslint src e2e`): **0 erros, 0 avisos**.
- `npm test` (`ng test --watch=false`): **3 arquivos, 11/11 testes passando** (`api-client.service.spec.ts` com 6 testes HTTP de CSRF, cookies, refresh serializado concorrente, `If-Match`/`409 VERSION_CONFLICT`, paginação e mappers; `wallet.store.spec.ts` com 4 testes de domínio; `app.spec.ts` com 1 teste).
- `npm run build` (`ng build`): **bundle de produção gerado sem erros ou avisos**.
- Playwright modo demonstração explícito (`?demo=1`, fixtures locais): **52/52 testes E2E passando** em `desktop` (`1440×900`), `mobile` (`390×844`) e `360 px`.

### 2. Verificações integradas com o Backend Real (`http://127.0.0.1:8080`)
- Playwright modo integrado real (`e2e/api-integration.spec.ts`): **4/4 testes E2E passando** (`2` fluxos ponta a ponta × `2` viewports `desktop` 1440×900 e `mobile` 390×844), validando com contas reais criadas na API e `page.reload()`:
  - `GET /auth/csrf`, `POST /auth/register`, `POST /auth/login`, `GET /auth/me` (sessão `HttpOnly`) e `POST /auth/logout` (bloqueio pós-logout);
  - Estado honesto de indisponibilidade em `/perfil` (*Salvar perfil* desabilitado);
  - `GET/POST /wallets` (carteira inicial + criação de 2ª carteira), `GET/POST/DELETE /wallets/{id}/members` (adição por e-mail e remoção com `If-Match`);
  - `GET/PUT /budget/targets` (metas 100% com `If-Match`), `GET/POST/PATCH /categories`, `GET/POST/PATCH/DELETE /subcategories`, `POST /category-exports` e `POST /category-imports` entre carteiras distintas;
  - `GET/POST/PATCH/DELETE /bank-accounts` (abertura `OPENING`, saldo inicial imutável na edição, bloqueio `409 ACCOUNT_BALANCE_NOT_ZERO` e arquivamento com saldo `0.00`);
  - `POST/GET /transfers` e `POST /transfers/{id}/reverse` (conservação de `walletBalance` e estorno);
  - `POST/GET /transactions` (Entrada com `initialSettlement` e Saída com `goalCode`), `POST/GET /transaction-series` (`INSTALLMENTS` e `RECURRING`), `PATCH /price-change` e `POST /transactions/batch-settlements`;
  - `GET /cards`, `GET/PATCH /cards/{id}`, `POST /purchases/{id}/move-invoice` (com `reason` e `version`), `POST /invoices/{closingMonth}/payments`, `GET /monthly-overview` e `GET /alerts` na Visão geral.
- Pendências abertas (exclusivamente por ausência no contrato `docs/api`, sem nenhuma falha de implementação no backend): documentadas em `docs/integracao/PENDENCIAS-BACKEND.md`.
