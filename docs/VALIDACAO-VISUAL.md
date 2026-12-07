# Validação Visual e Funcional — Spec 06

## Escopo e Método
Comparação realizada entre o protótipo de referência (`https://orbita-financas.playfulbard128.chatgpt.site`) e a aplicação Angular (`http://localhost:4300`) usando Chromium via Playwright (`scripts/compare.mjs` e suíte `e2e/*.spec.ts`), com dados simulados determinísticos (`DEMO_DATE = '2026-12-06'`).

> Observação sobre o Playwright MCP: o servidor MCP do ambiente está configurado para o canal `chrome` (`/opt/google/chrome/chrome`, ausente nesta máquina). Conforme autorizado pelo usuário e previsto na Spec 00, toda a inspeção, captura comparativa e automação E2E foi executada diretamente sobre o Chromium instalado pelo Playwright (`~/.cache/ms-playwright`).

## Larguras e Telas Verificadas (`overflowX = 0` em todas)
| Tela / Variante | 1440 × 900 (Desktop) | 390 × 844 (Mobile) | 360 px (Compacto) | Ajustes aplicados na comparação |
| --- | --- | --- | --- | --- |
| Login e Criar conta | OK | OK | OK | Pré-preenchimento do e-mail salvo ao sair |
| Visão geral | OK (`cmp-dash-desktop`) | OK (`cmp-dash-mobile`) | OK | Alerta de reajuste, gráfico 6 meses clicável, metas com destaque de excesso |
| Movimentações + Filtros + Lote | OK (`cmp-tx-desktop`) | OK (`cmp-tx-mobile`) | OK | Renomeada `.collapse` → `.side-toggle` (colisão com Tailwind), totais de Entradas/Saídas exibidos |
| Modal Saída / Entrada | OK (`cmp-form-out-desktop`) | OK (`cmp-form-in-mobile`) | OK (rolagem até o CTA) | `dialog { margin: auto }`, projeção única em `<app-field>`, cor `muted` só em `<select>` obrigatório vazio |
| Contas bancárias + Transferência | OK (`cmp-accounts-desktop`) | OK (`cmp-transfer-mobile`) | OK | Transferência exclusiva em Contas, concluída por padrão para refletir nos saldos, estado `< 2` contas |
| Cartões de crédito + Fatura | OK (`cmp-cards-desktop`, `cmp-invoice-desktop`) | OK | OK | Espaçamento `.purchase-name .badge` (`margin-left: .35em`) |
| Configurações + Subcategorias | OK (`cmp-settings-desktop`) | OK | OK | Regra de soma exata 100% nas metas; 1 único input vazio ao final no editor de subcategorias |
| Meu perfil + Sair | OK | OK | OK | Edição reflete nas iniciais/nome do menu e membros; botão Sair ao lado de Editar perfil |

## Matriz Mínima Automatizada (`npm run e2e` — 52 testes: 26 cenários × 2 projetos)
- `e2e/transactions.spec.ts` (10 testes): listagem, totais, troca de mês, combinação/limpeza de filtros, resultado vazio, seleção e quitação em lote, ausência de transferência em Movimentações.
- `e2e/movement-form.spec.ts` (16 testes): abas Saída/Entrada, validações e preservação de dados, criação de Saída com meta e Entrada sem meta, limpeza de subcategoria ao trocar categoria, Cancelar/Escape com retorno de foco, prévia de parcelamento e edição.
- `e2e/accounts.spec.ts` (10 testes): soma total e saldos individuais, CRUD de conta com bloqueio de vínculo, rejeição de conta igual/valor inválido, transferência atualizando origem/destino sem alterar soma nem totais do mês, estado orientativo com `< 2` contas.
- `e2e/other-screens.spec.ts` (8 testes): Visão geral e navegação completa sem overflow, detalhe da fatura (Resumo/Gráfico, busca sem acento, filtro de parceladas, mover compra, pagar fatura), metas 100% e editor de subcategorias, fluxo completo Cadastro → Perfil → Sair → proteção de rota.
- `e2e/visual-matrix.spec.ts` (8 testes): varredura em 360 px de todas as rotas públicas/privadas e modal longo com reajuste, navegação por teclado (`Tab`/`Escape`) e retorno de foco, escopo de edição de recorrência, exportação e importação de categorias via link `#categorias=`.

## Scripts Verificados
- `npm run lint` (`eslint src e2e` com `angular-eslint` + `typescript-eslint`): 0 erros, 0 avisos.
- `npm test` (`ng test --watch=false` com Vitest): 2 arquivos, 5 testes passando.
- `npm run build` (`ng build`): bundle de produção gerado sem erros ou avisos.
- `npm run e2e` (`playwright test` em `desktop` 1440×900 e `mobile` 390×844): 52/52 testes passando.
