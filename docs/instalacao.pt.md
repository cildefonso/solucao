# Instalação

## Requisitos

- **Node.js 18+** instalado na máquina

Se você não tem Node.js, instale em [nodejs.org](https://nodejs.org) e volte aqui.

---

## Um comando, isso é tudo

Na raiz do projeto legado que você quer analisar:

```bash
npx github:cildefonso/solucao install
```

Para instalar pela interface gráfica (Windows e Mac), acrescente `--gui`:

```bash
npx --prefer-online solucao@latest install --gui
```

![Janela de instalação do Solucao no Windows, com motores e equipes de agentes](img/solucao-installer.png)

O instalador faz tudo isso pra você:

1. Detecta as engines de IA presentes no ambiente (Claude Code, Codex, Cursor, Gemini CLI, Windsurf)
2. Pergunta quais **Teams** de agentes instalar. `Solucao Agents Core` está sempre incluído; `Agentes de Migração`, `Code Forward Agents`, `Pricing and Size Agents`, `Corporate Stack` e `Translators N8N->Specs->Python` já vêm marcados. O CLI expande cada Team escolhido nos seus agentes
3. Coleta nome do projeto, idioma e preferências
4. Copia os agentes para `.agents/skills/` e `.claude/skills/` (para Claude Code)
5. Cria o arquivo de entrada da engine escolhida (`CLAUDE.md`, `AGENTS.md`, etc.)
6. Cria a estrutura `.solucao/` com estado, configuração e plano
7. Gera o manifesto SHA-256 para atualizações seguras no futuro

!!! tip "Teclas do instalador"
    Use `espaço` para marcar, `a` para marcar ou desmarcar todos e `enter` para continuar. Veja [Teclas e confirmações](cli.md#teclas-e-confirmacoes).

É tipo um `npm install`, mas para o seu time de agentes de engenharia solucao.

---

## O que é criado no projeto

```
projeto-legado/
├── .solucao/               ← estado, config e contexto da análise
├── .agents/skills/         ← agentes universais (todas as engines)
├── .claude/skills/         ← mirror para Claude Code
├── CLAUDE.md               ← ponto de entrada para Claude Code (se detectado)
├── AGENTS.md               ← ponto de entrada para Codex (se detectado)
└── _solucao_sdd/           ← onde as especificações serão geradas (vazio inicialmente)
```

!!! success "Seus arquivos ficam intactos"
    O instalador **só cria arquivos novos**. Jamais modifica ou apaga qualquer arquivo já existente no seu projeto.

---

## Backup antes de começar

!!! warning "Recomendação forte: faça um backup"
    Embora o Solucao nunca modifique seus arquivos, agentes de IA podem cometer erros. Antes de iniciar a análise:

    1. Certifique-se de que todos os arquivos estão commitados no Git
    2. Tenha o repositório no GitHub, GitLab ou Bitbucket
    3. Faça uma cópia local da pasta como segurança extra: `cp -r meu-projeto meu-projeto-backup`

    Se algo inesperado acontecer, `git restore .` resolve.

---

## Instalando em outra engine depois

Se depois quiser adicionar suporte a mais uma engine (por exemplo, você instalou só para Claude Code e agora quer Codex também):

```bash
npx solucao add-engine
```

O instalador detecta o que já existe e adiciona só o que falta.
