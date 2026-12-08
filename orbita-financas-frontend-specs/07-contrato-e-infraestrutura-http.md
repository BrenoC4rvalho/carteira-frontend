# Spec 07 — Contrato e infraestrutura HTTP

**Início da fase de integração.** Use o projeto Angular existente e a documentação já disponível em `docs/api` no repositório. O prompt da fase visual continua restrito às Specs 00 a 06.

1. Leia `docs/api/openapi.yaml`, `docs/api/guia-frontend.md` e os documentos complementares em `docs/api`. Se a estrutura do diretório usar outros nomes, localize os arquivos pelo conteúdo. Inspecione as rotas, telas e serviços simulados do frontend existente e confirme as instruções para subir o backend de desenvolvimento.
2. Mapeie cada tela e ação para a operação confirmada, com método e rota ou `operationId`, campos, respostas, erros e papéis. Registre o mapeamento e a situação em `docs/integracao/PENDENCIAS-BACKEND.md`, conforme a Spec 08. Se houver divergência entre o contrato e a execução, registre a evidência e prossiga com as operações independentes.
3. No Angular, implemente a URL base e a sessão conforme o contrato. Se a autenticação usar cookies e CSRF, mantenha os cookies sob controle do navegador e implemente o envio de credenciais, token CSRF, refresh e logout conforme o guia. Aplique idempotência e controle de versão nos comandos que os exigirem. Adapte DTOs para os modelos da interface, incluindo paginação, datas, valores monetários, estados e erros.
4. Adicione testes HTTP para autenticação, erros e serialização. Preserve o layout e as interações verificadas na fase visual. Atualize `PROGRESSO.md` e faça um commit local em inglês por tarefa validada, seguindo a Spec 00.
