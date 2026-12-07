# PROGRESSO — Órbita Finanças (frontend)

## Ambiente
- Diretório: `/home/breno/Documents/carteira-front/orbita-financas`
- Node v24.12.0, npm 11.6.2
- Angular CLI 21 (`npx @angular/cli@21`); a CLI 22 exige Node >= 24.15 e foi recusada.
- Comando: `npx @angular/cli@21 new orbita-financas --routing --style=css --package-manager=npm --skip-git --ssr=false --zoneless --ai-config=none --defaults`
- Tailwind CSS v4 via `@tailwindcss/postcss` (`.postcssrc.json`, `@import "tailwindcss"` em `src/styles.css`).
- Componentes standalone (padrão do Angular 21).

## Status das specs
| Spec | Estado |
| --- | --- |
| 00 | Concluída (tag `frontend-spec-00`) |
| 01–06 | Pendentes |
| 07 | Aguardando documentação do backend |
| 08 | Aguardando documentação do backend |

## Tarefas
| ID | Descrição | Estado |
| --- | --- | --- |
| FE-S00-T01 | Bootstrap Angular + Tailwind, build, commit inicial | Concluída (build OK) |

## Bloqueios
- Playwright MCP indisponível: Chrome ausente em `/opt/google/chrome/chrome` (`npx playwright install chrome` exige senha sudo). Inspeção do protótipo bloqueada até resolver.

- Protótipo exige login via "Continue with ChatGPT" (OAuth da conta do usuário; não há formulário de e-mail/senha). Inspeção bloqueada até o usuário entrar. Chromium do Playwright disponível; MCP configurado para `chrome` (inexistente).

## Próxima ação
Usuário rodar `node scripts/login.mjs` e entrar; depois iniciar Spec 01 com a sessão salva em `inspect/auth.json`.
