# Prompt para executar as Specs 07 e 08

Continue no projeto Angular existente do Órbita Finanças. Execute as Specs 07 e 08. A documentação do backend já está em `docs/api`. Leia o OpenAPI, o guia de integração e os arquivos complementares antes de alterar o frontend.

Mapeie cada tela e ação para o contrato da API e substitua os serviços simulados pelos serviços HTTP confirmados. Comece pela sessão e carteira ativa necessárias a Movimentações, integre Saída e Entrada, siga por Contas bancárias e Transferência, depois continue com as demais ações suportadas. Preserve o layout, os componentes, os filtros e as validações.

Crie `docs/integracao/PENDENCIAS-BACKEND.md`. Para cada funcionalidade que não puder ser integrada, registre a tela e a ação, a operação, campo ou regra faltante, a evidência, o impacto e o que precisa ser feito para desbloquear. Diferencie falha confirmada do backend, ausência no contrato e problema de ambiente. Continue automaticamente com as tarefas independentes. No modo integrado, ações indisponíveis devem ficar identificadas na interface e não devem simular sucesso.

Divida as specs em tarefas com IDs, atualize `PROGRESSO.md` e faça um commit local em inglês por tarefa validada. Rode build, lint, testes HTTP e Playwright em celular e desktop. Use um backend de teste para verificar os fluxos reais quando disponível. Entregue o resumo das integrações, dos testes executados e do que ainda depende do backend.
