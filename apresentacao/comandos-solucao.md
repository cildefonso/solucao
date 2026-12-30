# Comandos do Solucao

Guia de consulta dos comandos do Solucao, versão 1.2.85. Há dois tipos:

| Tipo | Onde usar | Para que serve |
|---|---|---|
| [Comandos do terminal](#comandos-do-terminal) | PowerShell ou outro terminal, na raiz do projeto | Instalar, atualizar e manter o Solucao |
| [Comandos do chat](#comandos-do-chat) | Chat da ferramenta de IA (Claude Code, GitHub Copilot, Codex e outras) | Analisar, especificar, criar e corrigir software |

**Requisito:** Node.js 18.20.2 ou superior.

## Início rápido

1. Abra o terminal na raiz do projeto e instale:

   **Pela interface gráfica (janela):**

   ```powershell
   npx --prefer-online solucao@latest install --gui
   ```

   **Pelo terminal (menus):**

   ```powershell
   npx --prefer-online solucao@latest install
   ```

   Execute **apenas um** dos dois comandos.

2. Abra o projeto na sua ferramenta de IA. Se ela já estava aberta, reinicie a sessão.
3. No chat, escolha por onde começar:

| Você quer | Digite no chat |
|---|---|
| Entender e documentar um sistema existente | `/solucao` |
| Começar um projeto novo | `/solucao-novo` |
| Criar ou evoluir uma funcionalidade | `/solucao-enviar` |
| Planejar a migração de um sistema legado | `/solucao-migrar` |
| Registrar um defeito | `/solucao-depuracao` |
| Auditar a segurança | `/solucao-auditoria-seguranca-software` |
| Gerar o mini-site da documentação | `/solucao-documentos` |
| Conhecer os agentes | `/solucao-agents-help` |

## Comandos do terminal

Execute sempre na **raiz do projeto**. O trecho `--prefer-online solucao@latest` garante o uso da versão mais recente.

| Comando | O que faz | Interface gráfica (`--gui`) |
|---|---|---|
| `install` | Instala o Solucao no projeto | Windows e Mac |
| `update` | Atualiza o Solucao e oferece as skills novas | Windows |
| `add-agent` | Adiciona agentes que o projeto ainda não tem | Windows |
| `add-engine` | Adiciona suporte a outra ferramenta de IA | Windows |
| `status` | Mostra a versão, a fase atual e o que falta | Não tem |
| `doctor` | Verifica se as skills estão instaladas e válidas | Não tem |
| `export-diagrams` | Exporta os diagramas Mermaid como imagens | Não tem |
| `uninstall` | Remove o Solucao do projeto | Não tem |

Sem `--gui`, as perguntas aparecem no terminal. Se a interface gráfica não puder ser aberta, o comando avisa e segue pelo terminal. No Windows, o `install` tenta antes abrir uma página no navegador.

### Instalar

Pela interface gráfica:

```powershell
npx --prefer-online solucao@latest install --gui
```

Pelo terminal:

```powershell
npx --prefer-online solucao@latest install
```

Pela página no navegador, se a janela não abrir no Windows:

```powershell
npx --prefer-online solucao@latest install --gui=navegador
```

No final, a instalação inclui no `.gitignore` do projeto tudo o que o Solucao instala ou gera, para esses arquivos não irem para o repositório. Se a equipe quiser compartilhá-los pelo Git, escolha **Fazer commit no projeto** na pergunta sobre o Git.

### Atualizar

Pela interface gráfica:

```powershell
npx --prefer-online solucao@latest update --gui
```

Pelo terminal:

```powershell
npx --prefer-online solucao@latest update
```

Os arquivos do Solucao que você editou são mantidos como estão.

### Adicionar agentes

Pela interface gráfica:

```powershell
npx --prefer-online solucao@latest add-agent --gui
```

Pelo terminal:

```powershell
npx --prefer-online solucao@latest add-agent
```

Todos os agentes da lista vêm marcados. Desmarque os que não quiser.

### Adicionar uma ferramenta de IA

Pela interface gráfica:

```powershell
npx --prefer-online solucao@latest add-engine --gui
```

Pelo terminal:

```powershell
npx --prefer-online solucao@latest add-engine
```

Ferramentas disponíveis: Claude Code, Codex, Cursor, Gemini CLI, Windsurf, Antigravity, Kiro, Opencode, Cline, Roo Code, GitHub Copilot, Aider, Amazon Q Developer.

### Ver o estado do projeto

```powershell
npx --prefer-online solucao@latest status
```

### Verificar e reparar a instalação

```powershell
npx --prefer-online solucao@latest doctor
npx --prefer-online solucao@latest doctor --fix        # reinstala as skills ausentes
npx --prefer-online solucao@latest doctor --verbose    # mostra mais detalhes
```

### Exportar diagramas

```powershell
npm install -g @mermaid-js/mermaid-cli                 # necessário uma única vez
npx --prefer-online solucao@latest export-diagrams
npx --prefer-online solucao@latest export-diagrams --format=png --output=diagramas
```

O formato padrão é SVG. A pasta de saída deve ficar dentro do projeto.

### Desinstalar

```powershell
npx --prefer-online solucao@latest uninstall
```

Digite `remove` para confirmar. Se a pasta de especificações existir, o comando pergunta se ela também deve ser excluída.

> **Atenção:** responder `s` a essa pergunta exclui as especificações. A resposta padrão é não.

### Ajuda e versão

```powershell
npx --prefer-online solucao@latest --help
npx --prefer-online solucao@latest --version
```

## Comandos do chat

São 85 comandos na instalação padrão, organizados em 9 equipes. Digite o comando no chat, seguido do seu pedido. Por exemplo:

```text
/solucao-frontend-angular-incremental Criar a tela de consulta de contratos
```

No **Codex**, troque a barra por cifrão: `$solucao` em vez de `/solucao`.

### Descoberta: entender um sistema existente

Sempre instalada. Comece por `/solucao`, que aciona os demais agentes na ordem certa.

| Comando | O que faz |
|---|---|
| `/solucao` | Analisa um sistema existente e gera as especificações, com pausas para você acompanhar |
| `/solucao-autonoma` | Faz o mesmo que `/solucao`, de ponta a ponta, sem pausas intermediárias |
| `/solucao-explorador` | Mapeia pastas, linguagens, frameworks, dependências e pontos de entrada |
| `/solucao-arqueologo` | Analisa cada módulo a fundo: algoritmos, fluxos e estruturas de dados |
| `/solucao-detetive` | Descobre as regras de negócio, as permissões e as decisões implícitas no código |
| `/solucao-arquiteto` | Reúne a arquitetura em diagramas, integrações e dívida técnica |
| `/solucao-escritor` | Escreve as especificações, com rastreabilidade até o código |
| `/solucao-avaliador` | Revisa as especificações e valida as lacunas com você |
| `/solucao-visor` | Documenta as telas a partir de capturas de tela |
| `/solucao-data-master` | Analisa o banco de dados: tabelas, relacionamentos, triggers e procedures |
| `/solucao-sistema-design` | Extrai cores, tipografia, espaçamentos e componentes visuais |
| `/solucao-agents-help` | Explica cada agente com analogias; bom ponto de partida para iniciantes |
| `/solucao-reconstrutor` | Reconstrói o software a partir das especificações, uma tarefa por vez |
| `/solucao-extracao-parte-principal` | Resume a essência do sistema em um único documento (`soul.md`) |

### Novo projeto: da ideia às especificações

Comece por `/solucao-novo`.

| Comando | O que faz |
|---|---|
| `/solucao-novo` | Conduz um projeto novo, da ideia às especificações |
| `/solucao-idealizador` | Explora o problema, o valor e as métricas de sucesso do projeto |
| `/solucao-pesquisador` | Transforma o público-alvo em personas, com suas jornadas de uso |
| `/solucao-desenhista-tecnico` | Reúne a ideia e as personas em um documento de requisitos do produto (PRD) |
| `/solucao-spec-sdd` | Divide o PRD em componentes e escreve uma especificação para cada um |

### Evolução: das especificações ao código

Comece por `/solucao-enviar`, que identifica a etapa atual e sugere a próxima.

Ordem usual: `requisitos` → `clarificar` (opcional) → `plano` → `pendencia` → `auditoria` e `qualidade` (opcionais) → `codificacao` → `sincronizar` (opcional).

| Comando | O que faz |
|---|---|
| `/solucao-enviar` | Conduz a evolução de uma funcionalidade, da ideia ao código |
| `/solucao-requisitos` | Transforma uma ideia em requisitos, considerando o sistema existente (`requisitos.md`) |
| `/solucao-clarificar` | Resolve as dúvidas dos requisitos com até cinco perguntas |
| `/solucao-plano` | Transforma os requisitos em uma proposta técnica do que muda no sistema |
| `/solucao-pendencia` | Divide a proposta técnica em tarefas pequenas (`actions.md`) |
| `/solucao-auditoria` | Confere se requisitos, plano e tarefas estão coerentes entre si; não altera nada |
| `/solucao-qualidade` | Avalia a clareza do texto dos requisitos; não altera nada |
| `/solucao-codificacao` | Escreve o código das tarefas planejadas |
| `/solucao-sincronizar` | Registra a funcionalidade entregue na documentação do sistema |
| `/solucao-principios` | Cria e mantém as regras permanentes do projeto |
| `/solucao-resumo` | Retoma uma funcionalidade pausada, sem perder o trabalho |
| `/solucao-enviar-autonomo` | Implementa uma fila de funcionalidades, de ponta a ponta, sem parar |

### Migração: planejar a troca de tecnologia

Use depois da descoberta. Comece por `/solucao-migrar`.

| Comando | O que faz |
|---|---|
| `/solucao-migrar` | Conduz o planejamento da migração de um sistema legado |
| `/solucao-consultor-paradigma` | Compara o modelo de programação do sistema atual com o da nova tecnologia |
| `/solucao-curador` | Define o que migrar, o que descartar e o que depende de decisão sua |
| `/solucao-estrategista` | Compara estratégias de migração e recomenda uma |
| `/solucao-designer` | Desenha a nova arquitetura, os modelos de domínio e de dados e o plano de migração |
| `/solucao-tradutor-tela` | Transforma as telas antigas em especificações para a nova tecnologia |
| `/solucao-inspetor` | Define como comprovar que o novo sistema se comporta como o antigo |

### Defeitos: registrar, investigar e corrigir

Sempre instalada. Registrar e corrigir são comandos separados.

| Comando | O que faz |
|---|---|
| `/solucao-depuracao` | Registra e classifica um defeito; não corrige |
| `/solucao-depuracao-resolver` | Corrige um defeito já registrado, a partir da causa raiz |
| `/solucao-depuracao-considerar` | Põe vários agentes para debater um defeito difícil, com um juiz independente |
| `/solucao-inspecao-detalhada` | Examina a fundo uma funcionalidade problemática; só diagnostica |
| `/solucao-depuracao-grafico` | Atualiza o índice e o grafo que ligam os defeitos às especificações |

### Stack corporativa: Angular, Quarkus, Spring Boot, C#, MCP e segurança

Cada comando pode ser usado diretamente.

| Comando | O que faz |
|---|---|
| `/solucao-frontend-angular-atual` | Cria um novo frontend Angular corporativo |
| `/solucao-frontend-angular-incremental` | Adiciona uma funcionalidade a um frontend Angular existente e, ao final, audita a segurança dela |
| `/solucao-frontend-angular-migracao` | Atualiza um projeto Angular 16.2.0 para a versão estável mais recente, uma versão principal por vez |
| `/solucao-criar-pop-ups-funcionalidade` | Cria um pop-up para escolher um item quando a consulta traz vários resultados |
| `/solucao-implementar-acao-botao-com-redirecionamento` | Faz um botão validar as condições e abrir outra tela |
| `/solucao-angular-frontend` | Cria um novo frontend Angular corporativo, com o plano registrado na pasta `plano` do projeto |
| `/solucao-angular-incremental-frontend` | Adiciona uma funcionalidade a um frontend Angular existente, com o plano registrado na pasta `plano` do projeto |
| `/solucao-microservice-quarkus` | Cria um novo microsserviço Quarkus corporativo |
| `/solucao-incremental-quarkus-microservice` | Adiciona uma funcionalidade a um microsserviço Quarkus existente |
| `/solucao-springboot-microservice` | Cria um novo microsserviço Spring Boot corporativo |
| `/solucao-incremental-springboot-microservice` | Adiciona uma funcionalidade a um microsserviço Spring Boot existente |
| `/solucao-c-sharp-microservice` | Cria um novo microsserviço C#/.NET corporativo |
| `/solucao-incremental-c-sharp-microservice` | Adiciona uma funcionalidade a um microsserviço C#/.NET existente |
| `/solucao-criar-mcp-quarkus` | Cria um servidor MCP em Java Quarkus |
| `/solucao-criar-mcp-incremental-quarkus` | Adiciona ferramentas ou recursos a um servidor MCP Quarkus existente |
| `/solucao-criar-mcp-springboot` | Cria um servidor MCP em Java Spring Boot |
| `/solucao-criar-mcp-c-sharp` | Cria um servidor MCP em C#/.NET |
| `/solucao-endpoint-postman` | Gera a coleção do Postman a partir dos endpoints Quarkus |
| `/solucao-endpoint-incremental-postman` | Inclui novos endpoints em uma coleção do Postman existente |
| `/solucao-imagem-responsiva-web` | Transforma uma captura de tela em página HTML/CSS/JS responsiva (ZIP) |
| `/solucao-multi-imagens-responsiva-web` | Transforma uma sequência de telas em páginas responsivas e navegáveis (ZIP) |
| `/solucao-auditoria-codigo` | Audita a segurança do código e gera relatório em PDF |
| `/solucao-auditoria-codigo-completo` | Audita a segurança do código com análise mais aprofundada do contexto |
| `/solucao-auditoria-sql-inject` | Procura riscos de SQL Injection, da entrada até o banco, e propõe correções |
| `/solucao-auditoria-seguranca-software` | Audita a segurança de código, APIs, infraestrutura e sistemas com IA. Gera o PDF `relatorio-auditoria-AAAAMMDDHHMMSS.pdf` |
| `/solucao-correcao-seguranca-software` | Corrige os achados de auditorias e scanners na causa raiz, com prova por testes |
| `/solucao-ajustes-sonar` | Corrige problemas apontados pelo SonarQube ou SonarLint |

### Documentação: mini-site e visualizações

Use depois da descoberta. Comece por `/solucao-documentos`.

| Comando | O que faz |
|---|---|
| `/solucao-documentos` | Gera o mini-site completo da documentação, em HTML |
| `/solucao-documentos-mapeador` | Cria as páginas de arquitetura 3D e o mapa de módulos |
| `/solucao-documentos-analista` | Cria o painel de métricas e gráficos |
| `/solucao-documentos-contador-historias` | Cria o glossário interativo e a apresentação |
| `/solucao-documentos-editor` | Junta as páginas e publica o mini-site, que funciona sem internet |
| `/solucao-arquitetura-3d` | Cria visualizações 3D interativas da arquitetura |
| `/solucao-selo-generativo` | Cria selos visuais únicos para o projeto |
| `/solucao-highcharts-visualizer` | Cria gráficos interativos em HTML a partir de dados |
| `/solucao-especialista-d3` | Cria visualizações 2D interativas de dados |
| `/solucao-prompt-de-imagem-json` | Cria prompts em JSON para gerar imagens de produtos |
| `/solucao-cria-wiki-frontend` | Cria um portal Angular para publicar a documentação |

### Precificação: tamanho, esforço e preço

Use nesta ordem.

| Comando | O que faz |
|---|---|
| `/solucao-perfil-precificacao` | Configura o seu perfil de preços, uma vez por projeto |
| `/solucao-fins-precificacao` | Mede o tamanho da funcionalidade em andamento |
| `/solucao-estimativa-preco` | Calcula três cenários de preço: por esforço, por valor e por mercado |

### Tradutores: outros formatos em especificações

Coloque os arquivos JSON do N8N em `n8n_json_workflows/` antes de executar.

| Comando | O que faz |
|---|---|
| `/solucao-n8n` | Transforma workflows do N8N (JSON) em especificações |

### Fora da instalação padrão

Instale com `add-agent`, se precisar.

| Comando | O que faz |
|---|---|
| `/solucao-fine-turning-qwen3-8-latest` | Treina o modelo Qwen3 8B em um Mac para tarefas sobre processos judiciais |

## Publicação de uma nova versão

Esta parte é para quem mantém o Solucao. Quem só usa a ferramenta não precisa destes passos.

| Etapa | Quem faz | O que acontece |
|---|---|---|
| 1. Preparar | Claude | Faz a mudança e define o número da versão |
| 2. Autorizar | Responsável pelo projeto | Autoriza o commit e o push na `solucao-v3` |
| 3. Fazer o merge | Claude, a pedido do responsável | Envia ao GitHub a `main` e a tag da versão, como `v1.2.84` |
| 4. Publicar no npm | Responsável pelo projeto | Executa `npm publish` na pasta do Solucao |
| 5. Atualizar os projetos | Claude, a pedido do responsável | Atualiza os projetos que usam o Solucao |

A versão nova pode levar alguns minutos para aparecer no npm. Confira antes da etapa 5:

```powershell
npm.cmd view solucao@latest version
```

## Problemas comuns

| Situação | O que fazer |
|---|---|
| Um comando não aparece ao digitar `/` | Reinicie a sessão da ferramenta de IA. No VS Code, use `Ctrl+Shift+P` → "Reload Window" |
| Uma skill está faltando | Execute `doctor`. Se ela foi instalada e sumiu, use `doctor --fix`; se nunca foi instalada, use `add-agent` |
| O `--gui` foi usado, mas os menus apareceram no terminal | Execute somente a linha que termina com `--gui`. Se as duas linhas forem coladas juntas, a primeira abre os menus |
| O `--gui` não abre a janela, mesmo sozinho | No `install`, use `--gui=navegador` (versão 1.2.83 ou superior). O aviso "Não foi possível" no terminal mostra o motivo |
| O `--gui` não tem efeito e nenhum aviso aparece | O computador pode estar usando uma versão antiga. Confira com `--version` ou, a partir da 1.2.84, no início da instalação: o `install` exige a 1.2.80 ou superior; os demais, a 1.2.81 |
| O PDF da auditoria de segurança não é gerado | Instale a biblioteca necessária: `python -m pip install reportlab` |
