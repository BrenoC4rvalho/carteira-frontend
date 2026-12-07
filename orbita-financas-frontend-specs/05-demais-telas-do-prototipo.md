# Spec 05 — Demais telas do protótipo

## Inventário e paridade

- Depois de Movimentações e Contas bancárias, percorra os itens visíveis da navegação. Para cada tela encontrada, crie uma tarefa com rota, estados, componentes e comportamento a validar. Reproduza menus, layout, textos e ações visíveis. Use fixtures e transições locais para demonstrar as interações. Seleção e troca de carteira entram quando constarem no protótipo.
- Verifique as telas abaixo no protótipo e use os tratamentos observados. Se uma tela estiver protegida ou não estiver presente na referência acessível, registre isso no inventário e vincule a pendência à tarefa. Termine as telas que puder observar.

| Área | Cobertura esperada se a tela estiver no protótipo |
| --- | --- |
| Cartões | Lista ou cards, fechamento, vencimento e resumo da fatura. Abra o detalhe para mostrar as compras. Simule as ações de fatura presentes, respeitando valores e estados locais. |
| Orçamento e metas | Exibição de percentuais por meta, total e edição, quando disponíveis. Preserve a regra de soma de 100% ao salvar percentuais. |
| Configurações, categorias e subcategorias | Abra o editor de categoria. Mostre cada subcategoria em um campo editável, com botão de lixeira, e mantenha um campo vazio ao final. |
| Painel, alertas e demais itens visíveis | Reproduza layout, navegação, filtros, conteúdo e estados de acordo com o inventário. |

## Login, cadastro e menu do usuário

Implemente login e cadastro de usuário com sessão simulada. Use dados fictícios e reproduza os campos, estados e navegação observados. O item Usuário no menu abre a edição de perfil e tem a ação Sair ao lado. Salvar o perfil atualiza a exibição do usuário na sessão simulada. Sair limpa a sessão simulada e redireciona ao login. Se o protótipo ainda não mostrar alguma tela desse fluxo, use o padrão visual das telas observadas e registre o que não pôde ser comparado.

## Editor de subcategorias

Cada subcategoria existente deve aparecer no próprio input editável. Mostre um botão de lixeira associado à linha com nome acessível. Mantenha somente um input vazio de adição no final. Ao confirmar uma nova subcategoria com a interação observada, transforme o campo em uma linha editável e insira outro input vazio. Ignore entradas vazias ao salvar. Simule a edição e a remoção na mesma carteira ativa. O cancelamento do editor descarta as alterações locais em edição.

## Aceitação

- Todos os itens visíveis da navegação levam à tela correspondente e os principais controles funcionam com dados simulados nas larguras verificadas.
- É possível abrir uma fatura e ver seu detalhamento quando presente no protótipo.
- Cadastro, login, edição de perfil pelo menu e saída funcionam com dados simulados em celular e desktop.
- No editor de categorias, editar, excluir e acrescentar subcategorias mantém uma única linha vazia ao final e preserva os dados ao salvar. Cancelar descarta as mudanças em edição.
