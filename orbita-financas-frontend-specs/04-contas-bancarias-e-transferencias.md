# Spec 04 — Contas bancárias e transferências

## Tela e fluxo

- Reproduza a página de Contas bancárias, com soma dos saldos no topo e as contas listadas por nome e saldo. Use a organização, navegação, agrupamento e estados observados. Simule detalhes e ações que o protótipo expuser, como abrir uma conta e cadastrar saldo inicial.
- Deixe a ação e o formulário de transferência exclusivamente em Contas bancárias. Inspecione a apresentação no protótipo. Reuse o diálogo e os controles de moeda e data dos formulários, com campos de conta de origem, conta de destino, valor e a data conforme a referência. Se o protótipo oferecer outra entrada para esse mesmo formulário, siga a localização definida nesta spec.
- Exija duas contas diferentes e um valor positivo. Reproduza a validação e os avisos observáveis no protótipo. Na confirmação, aplique débito na origem e crédito de mesmo valor no destino, em uma única ação simulada. A soma dos saldos permanece igual e os totais de entrada e saída do mês são preservados. Ao cancelar ou invalidar, preserve o estado anterior.
- Se a carteira simulada tiver menos de duas contas disponíveis, mostre o estado observado para esse cenário ou reaproveite o padrão de estado vazio da aplicação com indicação de como cadastrar outra conta.

## Aceitação

- O formulário abre a partir de Contas bancárias em celular e desktop.
- Selecionar a mesma conta ou informar um valor inválido mantém os saldos. Uma transferência válida atualiza as duas contas e conserva a soma.
- Modais e controles compartilhados preservam leitura, foco e rolagem nos tamanhos testados.
