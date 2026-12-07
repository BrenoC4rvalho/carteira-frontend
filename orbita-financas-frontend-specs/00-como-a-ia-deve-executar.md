# Spec 00 — Como executar a fase visual

## Objetivo e ordem

1. Leia o índice, as Specs 01 a 06 e as instruções do repositório. Confira o diretório, o estado do Git e as versões de Node.js e npm. Crie o projeto do zero com a Angular CLI conforme o procedimento abaixo.
2. Abra o protótipo com Playwright MCP e faça a inspeção da Spec 01. Dê prioridade à tela Movimentações e aos dois formulários. Construa a infraestrutura comum necessária a essas telas antes de expandir o escopo.
3. Execute Specs 02 e 03, depois 04 e 05. Use Playwright à medida que concluir os fluxos e execute toda a verificação da Spec 06 no fim.
4. Deixe Specs 07 e 08 com estado `Aguardando documentação do backend`. Só execute as duas em uma fase autorizada pelo usuário depois de receber a documentação da API. Nesta fase, telas e operações funcionam com dados simulados.
5. Caso o protótipo exija login, mantenha a aba e avise o usuário para fazer login. Aguarde o retorno do usuário ou a devolução do controle antes de prosseguir com a inspeção. Enquanto isso, trabalhe nas tarefas de preparação que independem do protótipo. Se o Playwright MCP estiver indisponível, registre a dependência e continue apenas o trabalho que pode ser verificado pelos recursos disponíveis. Evidência de inspeção e comparação visual exige observação do protótipo.

## Criação do projeto com a Angular CLI

- Use `ng new` com uma versão estável da Angular CLI compatível com o Node.js disponível. Se necessário, invoque-a por `npx`. Gere um workspace com aplicativo inicial, Angular Router, componentes standalone, CSS e npm. Configure Tailwind no projeto gerado e registre em `PROGRESSO.md` a versão da CLI, o comando usado e o diretório criado.
- Na ausência de caminho indicado, use uma pasta nova `orbita-financas`. Preserve arquivos de projetos existentes e, se houver colisão, use uma pasta nova dentro da área autorizada. Quando retomar a mesma execução, valide pelo `PROGRESSO.md`, `angular.json` e histórico Git e continue no workspace já criado.
- Passe `--skip-git` à CLI para fazer o primeiro commit de forma explícita. Use o repositório Git existente se ele já engloba o destino. Caso contrário, inicialize Git na raiz do frontend. Mantenha o lockfile no repositório e faça `npm run build` antes de validar a primeira tarefa `FE-S00-T01`. Inclua o workspace gerado, a configuração do Tailwind e `PROGRESSO.md` no commit inicial `chore(frontend): bootstrap Angular workspace (FE-S00-T01)`.

## Tarefas, evidências e commits

- Crie ou atualize `PROGRESSO.md` na raiz do projeto. Registre as specs, tarefa atual, critérios de aceitação, dependências, comandos, verificações, resultado observado e próxima ação. Na retomada, verifique o Git e os testes antes de recomeçar.
- Divida cada spec visual em tarefas com ID estável, como `FE-S03-T01`. Execute uma por vez. Para componentes interativos, escreva primeiro o cenário automatizado quando aplicável. Priorize os fluxos observáveis e as validações descritas nas specs.
- Ao concluir cada tarefa, rode testes direcionados e as verificações afetadas. Confira o diff e faça um commit local em inglês com o ID. Exemplo `feat(transactions): add income form (FE-S03-T02)`. Inclua o registro da tarefa no commit e confira no Git se ele foi criado antes de avançar. Ao fechar cada spec visual, use uma tag local como `frontend-spec-03`, respeitando tags existentes e o padrão do repositório.
- Continue automaticamente com a próxima tarefa elegível. Se uma tarefa bloquear, registre o motivo e prossiga nas independentes. Reserve a conclusão da fase para o build e o lint do projeto, as verificações mobile e desktop e os testes dos fluxos prioritários. Informe o que foi testado e quais itens ainda dependem de acesso ou decisão.

## Critérios transversais

- Use Angular e Tailwind CSS. Escreva o layout para celular como base, ampliando espaço e densidade conforme a referência nos breakpoints maiores.
- Preserve os textos, formatos brasileiros, hierarquia, estados e comportamentos observados no protótipo. Quando a spec explicitar uma mudança, aplique a regra da spec.
- Use navegação e interações reais no Angular com dados simulados. Separe estado de interface, modelos da tela e acesso aos dados locais. Prepare pontos de troca para integração posterior, sem escolher rotas ou formatos de API por suposição.
