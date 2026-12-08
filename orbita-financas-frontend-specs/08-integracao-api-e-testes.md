# Spec 08 — Integração das telas e verificação final

Use a infraestrutura HTTP da Spec 07. Execute as tarefas independentes assim que os contratos correspondentes estiverem confirmados.

1. Integre autenticação e carteira ativa conforme a necessidade dos fluxos protegidos. Priorize Movimentações e os formulários de Saída e Entrada, depois Contas bancárias e Transferência. Para cada tela restante, integre as ações que tiverem suporte confirmado no backend. Preserve os filtros, as validações, os componentes e o layout responsivo existentes.
2. Valide carregamento, estado vazio, erros, permissões e atualização após mutações. Mantenha os fixtures para testes e modo de demonstração explícito. No modo integrado, quando a API não oferecer uma ação, deixe o restante da tela funcional e indique a indisponibilidade da ação sem simular sucesso ou salvar localmente como se tivesse persistido no backend.
3. Rode build, lint, testes HTTP e Playwright em desktop e celular. Use o backend de desenvolvimento ou teste para verificar persistência, estados e efeitos entre telas. Use fixtures ou contas de teste. Registre separadamente verificações feitas com o backend real e verificações feitas com mocks. Em caso de indisponibilidade do ambiente, registre a validação real como bloqueada e rode as verificações independentes.
4. Atualize o README com os comandos para iniciar o frontend e o backend de desenvolvimento, configurar a URL e reproduzir a verificação. Atualize `PROGRESSO.md` após cada tarefa e faça um commit local em inglês por tarefa validada. Aplique as tags de conclusão conforme a Spec 00. Mantenha pendências não verificadas como abertas.

## Registro das pendências do backend

Crie `docs/integracao/PENDENCIAS-BACKEND.md` com a situação de cada fluxo. Use uma linha por operação ou ação afetada. Mesmo que todas tenham sido integradas, mantenha o arquivo com o resultado da conferência.

| Tela e ação | Operação esperada | Estado | Evidência | Impacto e ação necessária |
| --- | --- | --- | --- | --- |
| Nome da tela e do fluxo | Método, rota ou `operationId`. Se não estiver documentada, indique a capacidade faltante | Integrada, bloqueada pelo backend, bloqueada por ambiente ou contrato a esclarecer | Referência ao arquivo e à operação, erro/status observado ou teste reproduzível | O que o usuário deixa de fazer e o que precisa mudar para retomar |

- Para operação ausente de `docs/api`, registre a ausência no contrato. Só afirme que falta implementação no backend se houver evidência no código ou no ambiente verificado.
- Para operação documentada que falha, registre versão ou ambiente testado, passos e resposta observada, sem dados sensíveis. Diferencie indisponibilidade do ambiente, falta de permissão ou configuração local e falha confirmada do backend.
- Quando faltar campo, filtro, permissão ou regra, especifique o contrato ou comportamento necessário. Vincule a pendência à tarefa em `PROGRESSO.md`, siga com o restante e indique no resumo final quais ações ainda dependem do backend.
