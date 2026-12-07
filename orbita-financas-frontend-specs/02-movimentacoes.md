# Spec 02 — Tela de Movimentações

## Layout e dados

- Reproduza a estrutura observada da página, com navegação do mês, totais de Entrada e Saída e ação de adicionar movimentação. Use os rótulos, a ordem e o agrupamento do protótipo. Em desktop, mantenha a leitura em lista ou tabela conforme observado. Em celular, dê prioridade a descrição, valor e status, preservando acesso aos demais detalhes e ações.
- Renderize descrição, data, classificação disponível, estado e valor em BRL. Quando houver compras de cartão na visão mensal, agrupe pela fatura e use a expansão ou detalhe para consultar as compras, conforme o protótipo. Evite somar uma fatura duas vezes ao exibir seu detalhamento.
- Filtre por mês e pelos controles efetivamente existentes no protótipo. Observe combinações, valores padrão, limpar filtros, resultado vazio e como o filtro se abre e fecha em celular. Diferencie visualmente filtros ativos e garanta que os itens exibidos respondam ao estado selecionado.
- Reproduza as ações e a seleção observadas. Se houver seleção de itens, mantenha-a coerente com mudança de filtro ou mês, e simule a ação em lote com retorno visível. Se houver menus, suportar toque, teclado e fechamento. Coloque o ponto de abertura dos formulários da Spec 03 na ação principal.

## Aceitação

- Alternar mês, aplicar e limpar filtros altera a lista simulada conforme os dados.
- A criação pela tela disponibiliza Saída e Entrada. A opção de transferência fica em Contas bancárias.
- As duas larguras apresentam a mesma informação essencial e os mesmos controles funcionais. Ao salvar um lançamento, lista e totais refletem os dados locais conforme o mês e os filtros.
