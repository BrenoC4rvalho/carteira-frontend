# Spec 03 — Formulários de Saída e Entrada

## Estrutura e estados

- Inspecione e reproduza cada variante no Playwright MCP. Reuse o diálogo e a estrutura comum. Use título, botão de fechar, seletor de tipo e estados visuais da variante ativa conforme o protótipo. O seletor da tela Movimentações oferece somente Saída e Entrada.
- Monte a ordem e a distribuição de campos de acordo com cada variante. Registre primeiro o que é visível e condicional, incluindo, quando observados, descrição, valor, data, conta, meta, categoria, subcategoria, situação de pagamento ou recebimento, parcelas e recorrência. Em celular, empilhe os campos conforme a largura disponível. Em desktop, recomponha os grupos lado a lado conforme a referência.
- Saída exige meta quando o campo fizer parte do formulário. Entrada permite meta ausente e subcategoria permanece opcional. Use a configuração observada para os demais campos obrigatórios. Quando a categoria mudar, limpe uma subcategoria que não pertencer a ela. Use moeda e data em formato brasileiro, com valor positivo nas operações. Se o protótipo exibir confirmação de pagamento ou recebimento com conta, reproduza o estado e valide os dados necessários ao confirmar.
- Ao alternar de tipo, preserve campos comuns quando o protótipo fizer isso. Limpe os campos exclusivos desativados e impeça que sejam gravados no fixture. Exiba valores iniciais, dependências, controles desabilitados e erros conforme a variante. Envio inválido sinaliza os campos e mantém os dados preenchidos. Envio válido grava no estado simulado, fecha o diálogo e atualiza a tela. Cancelar fecha sem gravar. Siga a referência para os demais estados observáveis, incluindo edição e confirmações quando existirem.
- Mantenha ações acessíveis com teclado e toque, rótulos associados aos campos e mensagens relacionadas aos controles. Ao abrir em celular, confirme que o formulário continua utilizável até o último campo com teclado virtual e rolagem.

## Aceitação

- Cenários de Saída e Entrada validados em celular e desktop, incluindo abertura, alternância, estados condicionais, envio inválido e criação bem-sucedida.
- A gravação de Entrada sem meta é possível. O formulário de Saída aplica a validação de meta descrita acima. Trocar categoria e cancelar preservam um estado consistente.
- Nenhum formulário de transferência é acessível pela tela Movimentações.
