# Pendências de integração

Estado desta execução: a API real está saudável em `http://127.0.0.1:8080`, mas o frontend ainda não consome seus recursos. Não há falha confirmada de implementação no backend.

| Tela/ação | Operação | Estado/evidência | Impacto e desbloqueio |
| --- | --- | --- | --- |
| Login/cadastro | `POST /api/v1/auth/login`, `POST /api/v1/auth/register` | Contrato documentado em `docs/api/openapi.yaml`; cliente HTTP iniciado, sem ligação ao formulário nem teste de persistência nesta execução. | A sessão visual ainda é simulada. Ligar o formulário e validar cookies/CSRF contra a API. |
| Carteira ativa | `GET/POST /api/v1/wallets` | Contrato documentado; não integrado à store. | Dados seguem fixtures. Mapear DTOs e seleção de carteira ao estado remoto. |
| Movimentações, Saída e Entrada | `/api/v1/wallets/{walletId}/transactions`, `transaction-series`, settlements | Operações documentadas; não integradas nem testadas pela UI. | Criar/listar/editar/liquidar deve passar a usar API e idempotência. |
| Contas bancárias e transferência | `/bank-accounts`, `/transfers` | Operações documentadas; não integradas nem testadas pela UI. | Persistência e saldos seguem simulados; integrar listagem e mutações. |
| Configurações, cartões e visão mensal | categorias, metas, cartões, faturas, `/monthly-overview` | Operações existentes no OpenAPI; integração pendente. | Ações dessas telas não persistem na API. Mapear conforme contrato. |
| Origem/proxy local | `/api/v1` same-origin | Readiness real confirmou `200` na URL local; frontend ainda não tem proxy dev configurado. | Configurar proxy Angular ou URL de API adequada antes de chamadas do navegador. |

## Ambiente

O Compose foi iniciado com sucesso nesta execução; PostgreSQL ficou healthy e a readiness respondeu `{"status":"UP"}`. A execução anterior encontrou incompatibilidade de versão no volume PostgreSQL; essa condição não se repetiu após a correção informada. Nenhum usuário ou dado de teste foi criado nesta etapa.
