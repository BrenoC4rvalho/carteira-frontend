# Órbita Finanças — Specs do frontend Angular

O protótipo [Órbita Finanças](https://orbita-financas.playfulbard128.chatgpt.site) é a referência visual e de interação. Na fase visual, crie o projeto com a Angular CLI e implemente as telas com dados simulados. Na fase de integração, continue no projeto existente e use a documentação do backend em `docs/api`.

| Spec | Entrega | Fase |
| --- | --- | --- |
| [00](00-como-a-ia-deve-executar.md) | Execução, tarefas, commits e retomada | Visual |
| [01](01-referencia-estrutura-e-componentes.md) | Inspeção, Angular, Tailwind, ícones e componentes | Visual |
| [02](02-movimentacoes.md) | Lista, filtros, mês, seleção e estados | Visual |
| [03](03-formularios-de-saida-e-entrada.md) | Formulários de Saída e Entrada e validações | Visual |
| [04](04-contas-bancarias-e-transferencias.md) | Contas bancárias e formulário de transferência | Visual |
| [05](05-demais-telas-do-prototipo.md) | Cartões, orçamento, configurações e demais telas visíveis | Visual |
| [06](06-validacao-visual-com-playwright.md) | Critérios visuais e funcionais em celular e desktop | Visual |
| [07](07-contrato-e-infraestrutura-http.md) | Mapear `docs/api`, autenticação e infraestrutura HTTP | Integração |
| [08](08-integracao-api-e-testes.md) | Integrar as telas, validar com a API e registrar pendências do backend | Integração |

O [prompt de execução](PROMPT.md) inicia todas as Specs 00 a 06 em sequência. Extraia esta pasta no ambiente em que o agente deve criar o projeto Angular.

Use o [prompt de integração](PROMPT-INTEGRACAO.md) no projeto Angular já criado para executar as Specs 07 e 08 com a documentação em `docs/api`.
