# Órbita Finanças — Frontend (Angular 21)

Aplicação web responsiva (mobile-first) do **Órbita Finanças**, construída com **Angular 21** (standalone + signals + zoneless) e **Tailwind CSS v4**, integrada à **Carteira API (`/api/v1`)** conforme o contrato em `docs/api/openapi.yaml` e `docs/api/guia-frontend.md`.

## Pré-requisitos

- **Node.js** `v24.12+` e **npm** `11+`
- **Backend de desenvolvimento (Carteira API)** em execução em `http://127.0.0.1:8080` (via Docker Compose com PostgreSQL)

Verifique a saúde do backend antes de iniciar os fluxos integrados:

```bash
curl -fsS http://127.0.0.1:8080/actuator/health/readiness
# Esperado: {"status":"UP"}
```

## Configuração de URL da API e Proxy

- **Em desenvolvimento (`npm start`)**: o servidor Angular usa `proxy.conf.json` (configurado em `angular.json`) para encaminhar `/api/v1/**` para `http://127.0.0.1:8080` preservando a mesma origem do navegador (`changeOrigin: false`), de forma que os cookies `HttpOnly` (`ACCESS_TOKEN` e `REFRESH_TOKEN`) e o cookie legível `XSRF-TOKEN` sejam gerenciados nativamente pelo navegador.
- **Em produção / customização**: o prefixo padrão é `/api/v1/` (mesma origem) e pode ser sobrescrito via o token de injeção `API_BASE_URL` em `src/app/core/api-client.service.ts`.

## Executando o Frontend

```bash
npm install
npm start
```

Acesse:
- **Modo integrado (padrão — consome a Carteira API real)**: `http://localhost:4200/`
  - No cadastro (`/cadastro`), use uma senha de **12 a 72 bytes UTF-8**.
  - No primeiro login de um usuário sem carteiras, a carteira inicial `"Carteira pessoal"` (`America/Sao_Paulo`) é criada automaticamente.
- **Modo demonstração explícito (fixtures locais determinísticas)**: `http://localhost:4200/login?demo=1`
  - Preserva os dados simulados (`src/app/core/seed.ts`) sem realizar mutações na API.

## Build, Lint e Testes

### 1. Lint (ESLint — TypeScript, templates Angular e E2E)

```bash
npm run lint
```

### 2. Testes Unitários e HTTP (Vitest)

Inclui testes de domínio simulado (`src/app/core/wallet.store.spec.ts`) e testes HTTP de contrato (`src/app/core/api-client.service.spec.ts`: CSRF, rotação de cookies, refresh serializado em `401` concorrente, `ETag`/`If-Match`, `Idempotency-Key`, paginação e erros `application/problem+json`):

```bash
npm test
```

### 3. Build de Produção

```bash
npm run build
```

Os artefatos otimizados são gerados em `dist/orbita-financas/`.

### 4. Testes End-to-End com Playwright (`desktop` 1440×900 e `mobile` 390×844)

A suíte Playwright sobe (ou reutiliza) `ng serve --port 4300` com `proxy.conf.json` apontando para `http://127.0.0.1:8080`:

```bash
# Suíte completa (integração com backend real + regressão visual com fixtures em ?demo=1)
npm run e2e

# Executar apenas a suíte integrada contra o backend real (desktop + mobile)
npx playwright test e2e/api-integration.spec.ts
```

## Mapeamento e Pendências de Contrato

Consulte `docs/integracao/PENDENCIAS-BACKEND.md` para a matriz completa por tela e operação, diferenciando operações **Integradas** e testadas no backend real das **Ausências no contrato (`docs/api`)** sinalizadas honestamente na interface sem simular persistência.
