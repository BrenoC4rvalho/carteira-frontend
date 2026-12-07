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

## Inventário de rotas Angular e tarefas da Spec 05 (FE-S05-T01)
| Rota Angular | Tela de referência | Tarefa | Estados e interações |
| --- | --- | --- | --- |
| `/visao-geral` | Visão geral | FE-S05-T05 | 4 indicadores, alerta de reajuste, gráfico 6 meses clicável, metas com destaque de excesso, faturas abertas, próximas despesas, troca de mês/carteira |
| `/movimentacoes` | Movimentações | Spec 02/03 | Extrato mensal, totais, filtros, seleção em lote, modais de Saída/Entrada |
| `/cartoes` | Cartões de crédito | FE-S05-T02 | Grid de cartões, fatura aberta, limite usado/disponível, fechamento/vencimento, pagar fatura, estado vazio |
| `/cartoes/:id` | Detalhe da fatura | FE-S05-T02 | Navegação de mês da fatura, alternância Resumo/Gráfico, editar cartão (Admin), pagar fatura, busca e filtros de compras, mover compra entre faturas |
| `/contas` | Contas bancárias | Spec 04 | Soma total, cards por conta, criar/editar/excluir conta, modal exclusivo de transferência |
| `/configuracoes` | Gestão da carteira | FE-S05-T03, FE-S05-T04 | Metas de orçamento (soma exata 100%), editor de categorias/subcategorias (1 linha vazia ao final), exportar/importar via link `#categorias=`, membros, modo leitura para Membro, excluir carteira |
| `/login`, `/cadastro` | Entrar / Criar conta | FE-S05-T06 | Sessão simulada, validações de nome, e-mail, senha mínima de 8 caracteres e confirmação |
| `/perfil` | Meu perfil + Sair | FE-S05-T07 | Edição de nome/e-mail refletida no menu lateral e nos membros; botão Sair ao lado de Editar perfil limpa sessão e redireciona a `/login` |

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
