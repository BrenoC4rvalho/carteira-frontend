# Inspeção do protótipo (FE-S01-T01)

Fonte: https://orbita-financas.playfulbard128.chatgpt.site (login de demonstração com e-mail e senha fictícios; `app.js` e `styles.css` públicos, copiados para `inspect/`, ignorada pelo Git).
Ferramenta: scripts `@playwright/test` com Chromium (`scripts/*.mjs`). O Playwright MCP não pôde ser usado: está configurado para o canal `chrome`, ausente nesta máquina.

## Telas e navegação (SPA sem rotas, estado em memória/`localStorage`)
| Tela | Conteúdo observado |
| --- | --- |
| Login / Criar conta | Cartão central, marca órbita, e-mail/senha (mín. 8), cadastro com nome e confirmação |
| Visão geral | 4 cards (saldo, entradas, saídas, balanço), alerta de reajuste, fluxo de caixa 6 meses, metas, faturas, próximas despesas, seletor mês/ano, carteira |
| Movimentações | Filtros (diálogo), navegação de mês `‹ Extrato · mês ›`, seleção, "Pagar selecionadas", lista/tabela, pagar todas/receber todas |
| Cartões de crédito | Cards com fatura, limite, fechamento/vencimento; detalhe com resumo/gráfico, lançamentos, mover compra |
| Contas bancárias | Saldo total, Nova transferência, Nova conta, editar/excluir |
| Configurações | Metas (soma 100%), categorias (editor com subcategorias), membros, export/import por link, excluir carteira |
| Meu perfil | Nome e e-mail; botão de sair ao lado do item do usuário no menu |

## Larguras e quebras
- < 560 px: 1 coluna, FAB "+" para nova movimentação, menu em gaveta (< 820 px).
- >= 560 px: formulários em 2 colunas, migalhas visíveis.
- >= 820 px: sidebar fixa 223 px (colapsável a 69 px), botão "Nova movimentação" no cabeçalho, 4 cards em linha.
- >= 1020 px: lista de movimentações em 6 colunas (check, descrição, categoria/conta, status, valor, editar).
- >= 1120 px: grids do painel 1,54fr/1fr.

## Formulários (Saída/Entrada)
Abas Saída/Entrada (apenas no formulário de movimentação; transferência não tem abas e só abre em Contas). Campos: Valor, Data, Descrição (span 2), Conta, Categoria, Subcategoria (opcional), Meta vinculada (somente Saída, obrigatória), "Já foi pago/recebido?", Frequência (Única, Parcelada, Recorrente), parcelas com prévia, periodicidade, alerta de reajuste. Trocar categoria limpa subcategoria. Erros no `form-error` (descrição vazia, contas iguais, reajuste inválido).

## Ícones
Biblioteca externa não existe: o protótipo define 38 ícones SVG inline (viewBox 24, stroke 1.65, round) no objeto `paths` do `app.js`. Reproduzidos 1:1 em `src/app/shared/ui/icon/icons.ts`. Fidelidade: confirmada (mesmos paths).
