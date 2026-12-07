# Spec 01 — Referência, arquitetura e componentes

## Inspeção do protótipo

- Abra o endereço com Playwright MCP e mapeie rotas acessíveis, rótulos, menu, estados e ações. Comece em Movimentações. Abra o fluxo de criação, alterne entre Saída e Entrada, expanda filtros e registre o que muda com pagamento, categoria, recorrência e parcelamento quando esses campos existirem. Inspecione Contas bancárias e o fluxo de transferência em seguida.
- Capture ou registre evidências em aproximadamente 390 × 844 e 1440 × 900, ajustando as larguras se necessário para identificar os pontos de mudança. Anote ordem dos campos, largura e rolagem do modal, posição de botões, visibilidade dos filtros, estados selecionados, erros e menu. Use estados observados e dados fictícios em registros e testes.
- Identifique a biblioteca de ícones pelo código-fonte ou dependências do protótipo se estiverem disponíveis, ou por identificação verificável no material público. Use a mesma biblioteca e os mesmos ícones nas ações correspondentes. Se a biblioteca não puder ser confirmada, registre o que foi verificado. Continue o trabalho com a camada de ícones centralizada e marque a fidelidade dos ícones como pendente de confirmação, sem afirmar que usou a mesma biblioteca.

## Implementação Angular

- Use o workspace novo gerado pela Angular CLI na Spec 00. Use componentes standalone, Angular Router, Reactive Forms tipados e Tailwind CSS com valores compartilhados para cores, tipografia, espaçamento, radius e foco. Use cabeçalhos e landmarks semânticos.
- Organize por funcionalidade, com shell de navegação e componentes reutilizáveis para botões, controles com mensagens de erro, campos de moeda e data, filtros, status, diálogo, estado vazio e confirmação. Reuse um componente quando houver comportamento comum. Preserve regras e campos específicos dentro de cada funcionalidade.
- Responsividade começa com uma coluna e controles que cabem na largura útil do celular. Em telas maiores, reproduza as colunas, alinhamentos e densidade observados. Evite rolagem horizontal da página. Use rolagem interna quando o conteúdo do diálogo couber apenas parcialmente na altura disponível. Garanta foco visível, labels, navegação por teclado e retorno de foco após fechar.
- Crie fixtures que incluam meses distintos, categorias com e sem subcategorias, contas e itens pendentes e liquidados. Use valores de data, moeda e estado consistentes e previsíveis. Projete serviços simulados por funcionalidade e mantenha os modelos da interface independentes do futuro contrato HTTP.

## Aceitação

- O agente registra as telas e comportamentos observados nos dois tamanhos.
- Angular e Tailwind já sustentam o layout da primeira tela. Componentes comuns são usados pelos formulários e páginas seguintes.
- A biblioteca de ícones possui evidência de identificação ou uma pendência explícita com impacto descrito.
