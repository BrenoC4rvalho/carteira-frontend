# Spec 07 — Contrato e infraestrutura HTTP

**Aguardando documentação do backend.** Inicie somente depois que o usuário enviar a documentação e pedir a integração. O prompt inicial executa somente as Specs 00 a 06.

1. Leia o OpenAPI e o guia de integração entregues para a versão do backend que será usada. Mapeie cada tela e ação para a operação, parâmetros, campos, respostas, erros e permissões confirmados.
2. Registre divergências que afetem os fluxos e implemente apenas os contratos confirmados. Defina adaptação entre DTOs e modelos da interface, incluindo paginação, datas, estados, valores monetários e erros estáveis.
3. Configure a URL base e a estratégia de sessão segundo o contrato. Quando houver cookies e CSRF, implemente credenciais do navegador, token CSRF, renovação de sessão e logout conforme a documentação. Adote idempotência e controle de versão nos comandos que os exigirem.
4. Adicione testes de contrato ou de cliente HTTP para autenticação, erros e serialização. Mantenha o layout e as interações verificadas na fase visual.
