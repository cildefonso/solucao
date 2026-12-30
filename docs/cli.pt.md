# CLI

O Solucao tem um CLI simples para gerenciar a instalação e o ciclo de vida dos agentes no seu projeto. Todos os comandos rodam com `npx solucao` na raiz do projeto.

---

## Comportamento inicial

Ao iniciar e antes de mostrar a logo ASCII do Solucao, o CLI deve limpar a tela do terminal. A logo deve aparecer no alto do terminal, sem conteúdo anterior acima dela.

A assinatura `by cildefonso` deve aparecer em branco na última linha da arte, depois de uma margem à direita do final do `Solucao` grande. Ela não deve ficar flutuando no meio da altura da logo.

Formato esperado:

```text
 _____       _
/  ___|     | |
\ `--.  ___ | |_   _  ___ __ _  ___
 `--. \/ _ \| | | | |/ __/ _` |/ _ \
/\__/ / (_) | | |_| | (_| (_| | (_) |
\____/ \___/|_|\__,_|\___\__,_|\___/  by cildefonso

  Framework de Engenharia Solução Baseado em IA
```

---

## Teclas e confirmações

Nas listas de seleção do `install`, do `add-agent` e do `add-engine`:

| Tecla | Ação |
|-------|------|
| `↑` / `↓` | Navega pela lista |
| `espaço` | Marca ou desmarca o item |
| `a` | Marca ou desmarca todos |
| `i` | Inverte a seleção |
| `enter` | Confirma e continua |

As perguntas de sim ou não mostram `(S/n)` ou `(s/N)`. Responda `s` ou `n`; `y` também vale como sim. A letra maiúscula é a resposta padrão, usada quando você apenas pressiona `enter`.

---

## Novidades da versão 1.2.77

- **CLI em português:** as perguntas, os avisos e as mensagens finais de `install`, `add-agent`, `add-engine`, `update`, `status`, `uninstall` e `export-diagrams` agora estão em português.
- **As confirmações aceitam `s`:** antes, só `y` valia como sim, e qualquer outra letra assumia a resposta padrão.
- **Todos os agentes têm descrição:** a lista do `add-agent` agora explica o que cada agente faz. Antes, 27 agentes mostravam só o nome técnico.

---

## Comandos disponíveis

### `install`

```bash
npx github:cildefonso/solucao install
```

Instala o Solucao no projeto legado atual. Detecta as engines presentes, pergunta suas preferências e cria toda a estrutura necessária.

Use uma vez, na raiz do projeto que você quer analisar.

#### Interface gráfica (Windows e Mac)

```bash
npx solucao@latest install --gui
```

Com `--gui`, o instalador identifica o sistema operacional e mostra as mesmas perguntas em uma única tela: uma janela no Windows e uma página no navegador padrão no Mac. A página só é acessível no próprio computador, e fechá-la cancela a instalação. A tela só coleta as respostas; o progresso e o resumo continuam no terminal. No Windows, se a janela não puder ser aberta (PowerShell bloqueado, por exemplo), o instalador mostra o motivo e abre a página no navegador; para ir direto à página, use `--gui=navegador`. Se nenhuma das duas puder ser usada (Linux ou acesso remoto), ele avisa e segue pelos menus.

#### Arquivos do Solucao no Git

No final, a instalação inclui no `.gitignore` tudo o que o Solucao instala ou gera: as skills, os arquivos de entrada, `.solucao/` e as pastas de saída. Linhas que já existem não são repetidas, e um `CLAUDE.md` ou `AGENTS.md` que já era seu fica de fora. Para versionar esses arquivos com a equipe, escolha **Fazer commit no projeto** na pergunta sobre o Git. O `.gitignore` não tira do repositório o que já recebeu commit.

#### Layout do menu de instalação

O instalador deve tratar o menu como interface principal, não como despejo de texto. As perguntas devem ser numeradas, ter uma linha em branco antes da pergunta e, quando houver opções, uma linha em branco entre a pergunta e a lista.

Após o usuário confirmar uma pergunta de múltipla escolha, o CLI não deve imprimir todos os itens selecionados em uma única linha contínua. Isso é proibido porque gera um parágrafo longo e ilegível. Use uma destas alternativas:

- Não renderizar a seleção completa e avançar para a próxima pergunta.
- Renderizar um resumo curto, uma linha por time.

O menu de agentes lista times, não agentes individuais. O usuário escolhe na granularidade de time; o instalador expande cada time selecionado nos seus agentes:

1. `Solucao Agents Core` (renderizado em cinza como separator, sempre instalado)
2. `Agentes de Migração`
3. `Code Forward Agents`
4. `Pricing and Size Agents`
5. `Corporate Stack`
6. `Translators N8N->Specs->Python` (marcado por padrão)

O `Solucao Agents Core` é renderizado como um separator cinza não selecionável que visualmente mostra `(*)` como se fosse um item marcado e desabilitado: o usuário enxerga, sabe que está incluído, e o cursor pula por cima. Ele contém todos os agentes de descoberta (Solucao, Scout, Soul Extractor, Archaeologist, Detective, Architect, Writer, Reviewer, Visor, Data Master, Design System, Agents Help, Reconstructor), então o antigo grupo "Discovery Add-ons" deixou de existir como conceito separado. Mesmo o menu escondendo o detalhe por agente, o resumo final da instalação continua quebrando a contagem por time (Discovery, Migration, Code Forward, New Project, Documentation, Translators, Pricing e Corporate Stack).

---

### `status`

```bash
npx solucao status
```

Mostra o estado atual da análise: qual fase está em andamento, quais agentes já rodaram, o que falta completar.

Útil para ter uma visão geral rápida antes de retomar uma sessão.

---

### `update`

```bash
npx solucao update
```

Atualiza os agentes para a versão mais recente do Solucao.

O comando é inteligente: ele verifica o manifesto SHA-256 de cada arquivo e nunca sobrescreve arquivos que você personalizou. Se você fez ajustes em algum agente, eles ficam intactos. Se houver skills que o projeto ainda não tem, o comando lista quais são e pergunta quais adicionar.

No Windows, `--gui` faz as perguntas em uma janela: `npx solucao update --gui`. Nos outros sistemas, o comando avisa e segue pelos menus.

---

### `add-agent`

```bash
npx solucao add-agent
```

Adiciona um agente específico ao projeto. Útil se você não instalou todos os agentes na instalação inicial e agora quer incluir, por exemplo, o Data Master ou o Design System.

A lista mostra uma breve descrição de cada agente. Todos os agentes vêm marcados: pressione `a` para desmarcar todos e marque só os que quiser.

No Windows, `--gui` faz as perguntas em uma janela: `npx solucao add-agent --gui`. Nos outros sistemas, o comando avisa e segue pelos menus.

---

### `add-engine`

```bash
npx solucao add-engine
```

Adiciona suporte a uma engine de IA que não estava presente quando você instalou. Por exemplo: instalou só para Claude Code e agora quer adicionar Codex também.

No Windows, `--gui` faz as perguntas em uma janela: `npx solucao add-engine --gui`. Nos outros sistemas, o comando avisa e segue pelos menus.

---

### `uninstall`

```bash
npx solucao uninstall
```

Remove o Solucao do projeto: apaga os arquivos criados pela instalação (`.solucao/`, `.agents/skills/solucao-*/`, os arquivos de entrada das engines).

Ele pede confirmação duas vezes:

1. `Digite "remove" para confirmar a desinstalação`: digite `remove` para confirmar.
2. `Remover também a pasta de especificações?`: só aparece se a pasta existir, e a resposta padrão é não.

!!! warning "Responder `s` exclui as especificações"
    Desde a versão 1.2.77, `s` significa sim na segunda pergunta e exclui a pasta de especificações. Nas versões anteriores, `s` era entendido como não.

!!! info "Seus arquivos continuam intactos"
    O `uninstall` remove **apenas** o que o Solucao criou. Nenhum arquivo original do projeto é tocado. As especificações geradas em `_solucao_sdd/` também são preservadas, a menos que você escolha excluí-las na segunda pergunta.
