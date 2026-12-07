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
| 02–06 | Pendentes |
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

## Resultados dos testes
- `npm run build`: OK (Spec 01).

## Bloqueios / pendências
- Playwright MCP indisponível (Chrome ausente); inspeção via Playwright library.

## Próxima ação
Spec 02: Movimentações (FE-S02-T01…T05).
