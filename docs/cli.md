# CLI

Solucao has a simple CLI to manage the installation and lifecycle of agents in your project. All commands run with `npx solucao` in the project root.

---

## Initial behavior

When the CLI starts and before it shows the Solucao ASCII logo, it must clear the terminal screen. The logo should appear at the top of the terminal, with no previous content above it.

The `by cildefonso` signature must appear in white on the last line of the artwork, after a right-side margin from the end of the large `Solucao` word. It must not float in the middle of the logo height.

Expected format:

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

## Available commands

### `install`

```bash
npx github:cildefonso/solucao install
```

Installs Solucao in the current legacy project. Detects present engines, asks for your preferences, and creates the entire required structure.

Use once, in the root of the project you want to analyze.

#### Installation Menu Layout

The installer must treat the menu as the main interface, not as a text dump. Questions must be numbered, have a blank line before the question, and, when options are shown, a blank line between the question and the list.

After the user confirms a multi-select question, the CLI must not print every selected item in one continuous line. This is forbidden because it creates a long, unreadable paragraph. Use one of these alternatives:

- Do not render the full selection and continue to the next question.
- Render a short summary, one line per team.

The agents menu lists teams, not individual agents. The user picks at the team level; the installer expands each selected team into its agents:

1. `Solucao Agents Core` (rendered in gray as a separator, always installed)
2. `Agentes de Migração`
3. `Code Forward Agents`
4. `Pricing and Size Agents`
5. `Corporate Stack`
6. `Translators N8N->Specs->Python` (unchecked by default)

`Solucao Agents Core` is rendered as a gray, non-selectable separator that visually shows `(*)` as if it were a checked-and-disabled item: the user sees it, knows it is included, and the cursor skips over it. It contains all discovery agents (Solucao, Scout, Soul Extractor, Archaeologist, Detective, Architect, Writer, Reviewer, Visor, Data Master, Design System, Agents Help, Reconstructor), so the previous "Discovery Add-ons" group no longer exists as a separate concept. Even though the menu hides the agent-level detail, the final installation summary still breaks the count down by team (Discovery, Migration, Code Forward, New Project, Documentation, Translators, Pricing and Corporate Stack).

---

### `status`

```bash
npx solucao status
```

Shows the current analysis state: which phase is in progress, which agents have already run, what's left to complete.

Useful for a quick overview before resuming a session.

---

### `update`

```bash
npx solucao update
```

Updates agents to the latest version of Solucao.

The command is smart: it checks the SHA-256 manifest of each file and never overwrites files you've customized. If you made adjustments to any agent, they stay intact.

---

### `add-agent`

```bash
npx solucao add-agent
```

Adds a specific agent to the project. Useful if you didn't install all agents during the initial installation and now want to include, for example, Data Master or Design System.

---

### `add-engine`

```bash
npx solucao add-engine
```

Adds support for an AI engine that wasn't present when you installed. For example: you installed only for Claude Code and now want to add Codex.

---

### `uninstall`

```bash
npx solucao uninstall
```

Removes Solucao from the project: deletes the files created by the installation (`.solucao/`, `.agents/skills/solucao-*/`, engine entry files).

!!! info "Your files stay intact"
    `uninstall` removes **only** what Solucao created. No original project file is touched. Specifications generated in `_solucao_sdd/` are also preserved by default.
