# Spec 06 — Validação da fase visual

## Execução

- Inicie a aplicação Angular usando o script do projeto. Abra com Playwright MCP tanto a referência quanto a implementação e compare as mesmas telas, variantes, estados e larguras. Use pelo menos 390 × 844 e 1440 × 900, e confira o layout em 360 px para identificar conteúdo cortado. Valide cenários de toque e teclado quando pertinentes. Mantenha os testes reproduzíveis com fixtures conhecidas.
- Automatize os fluxos principais na suíte Playwright do repositório ou adicione uma configuração Angular compatível para a suíte E2E se ainda não houver. Execute-a contra a aplicação local. A automação da implementação deve funcionar com os dados simulados e sem sessão do protótipo.
- Compare alinhamento, largura, espaçamento, ordem de campos, visibilidade de botões, estados de seleção, hierarquia e navegação. Registre as diferenças relevantes e corrija o que puder reproduzir. Evite usar captura do protótipo como interface. A tela Angular deve ser composta por elementos e controles navegáveis.
- Rode build, lint e testes pelos scripts do projeto. No registro final, inclua comandos, resultados e evidências das telas verificadas, com indicação explícita de qualquer estado não observado ou teste bloqueado.

## Matriz mínima

| Fluxo | Verificação em celular e desktop |
| --- | --- |
| Movimentações | Trocar mês, combinar e limpar filtros, resultado vazio; conferir lista, totais e ações |
| Saída | Abrir, verificar campos e estados, impedir envio inválido e salvar lançamento válido |
| Entrada | Alternar tipo, validar o que for obrigatório, salvar sem meta e conferir o resultado |
| Diálogos | Cancelar, navegar com teclado, restaurar foco e alcançar as ações ao rolar |
| Contas | Abrir a transferência, rejeitar conta igual, salvar e preservar o total dos saldos |
| Configurações | Adicionar, editar e remover subcategorias, mantendo um único campo vazio ao final |
| Usuário | Cadastrar usuário simulado, entrar, editar perfil pelo menu e sair |
| Navegação | Percorrer as demais telas encontradas, checar overflow e testar as ações prioritárias |

## Encerramento

A fase termina com Specs 00 a 06 verificadas, os commits e tags correspondentes registrados, e a fase de integração em espera conforme a Spec 00.
