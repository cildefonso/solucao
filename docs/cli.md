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

## Keys and confirmations

Since version 1.2.77, all CLI prompts and messages are in Portuguese. In the selection lists of `install`, `add-agent` and `add-engine`:

| Key | On screen | Action |
|-----|-----------|--------|
| `↑` / `↓` | `↑ e ↓` | Move through the list |
| `space` | `<espaço>` | Select or clear the item |
| `a` | `<a>` | Select or clear all items |
| `i` | `<i>` | Invert the selection |
| `enter` | `<enter>` | Confirm and continue |

Yes/no questions show `(S/n)` or `(s/N)`. Answer `s` (*sim*, yes) or `n` (*não*, no); `y` also works as yes. The uppercase letter is the default, used when you just press `enter`.

---

## What's new in 1.2.77

- **CLI in Portuguese:** the prompts, warnings and final messages of `install`, `add-agent`, `add-engine`, `update`, `status`, `uninstall` and `export-diagrams` are now in Portuguese.
- **Confirmations accept `s`:** before, only `y` counted as yes, and any other letter fell back to the default answer.
- **Every agent has a description:** the `add-agent` list now explains what each agent does. Before, 27 agents showed only their technical name.

---

## Available commands

### `install`

```bash
npx github:cildefonso/solucao install
```

Installs Solucao in the current legacy project. Detects present engines, asks for your preferences, and creates the entire required structure.

Use once, in the root of the project you want to analyze.

#### Graphical interface (Windows and Mac)

```bash
npx solucao@latest install --gui
```

With `--gui`, the installer detects the operating system and shows the same questions on a single screen: a window on Windows and a page in the default browser on Mac. The page is only reachable from your own computer, and closing it cancels the installation. The screen only collects the answers; progress and the summary stay in the terminal. On Windows, if the window cannot be opened (blocked PowerShell, for example), the installer shows the reason and opens the page in the browser; to go straight to the page, use `--gui=navegador`. If neither can be used (Linux or remote access), it says so and continues with the menus.

#### Solucao files in Git

At the end, the installation adds to `.gitignore` everything Solucao installs or generates: the skills, the entry files, `.solucao/` and the output folders. Existing lines are not repeated, and a `CLAUDE.md` or `AGENTS.md` that was already yours is left out. To version these files with your team, choose **Fazer commit no projeto** in the Git question. `.gitignore` does not remove files that were already committed.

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
6. `Translators N8N->Specs->Python` (checked by default)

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

The command is smart: it checks the SHA-256 manifest of each file and never overwrites files you've customized. If you made adjustments to any agent, they stay intact. If there are skills the project does not have yet, the command lists them and asks which ones to add.

On Windows, `--gui` asks the questions in a window: `npx solucao update --gui`. On other systems, the command says so and continues with the menus.

---

### `add-agent`

```bash
npx solucao add-agent
```

Adds a specific agent to the project. Useful if you didn't install all agents during the initial installation and now want to include, for example, Data Master or Design System.

The list shows a short description of each agent, in Portuguese. All agents come selected: press `a` to clear them all, then select only the ones you want.

On Windows, `--gui` asks the questions in a window: `npx solucao add-agent --gui`. On other systems, the command says so and continues with the menus.

---

### `add-engine`

```bash
npx solucao add-engine
```

Adds support for an AI engine that wasn't present when you installed. For example: you installed only for Claude Code and now want to add Codex.

On Windows, `--gui` asks the questions in a window: `npx solucao add-engine --gui`. On other systems, the command says so and continues with the menus.

---

### `uninstall`

```bash
npx solucao uninstall
```

Removes Solucao from the project: deletes the files created by the installation (`.solucao/`, `.agents/skills/solucao-*/`, engine entry files).

It asks for confirmation twice:

1. `Digite "remove" para confirmar a desinstalação`: type `remove` to confirm the uninstallation.
2. `Remover também a pasta de especificações?`: also delete the specifications folder? This appears only if the folder exists, and the default is no.

!!! warning "Answering `s` deletes the specifications"
    Since 1.2.77, `s` means yes in the second question and deletes the specifications folder. In earlier versions, `s` was treated as no.

!!! info "Your files stay intact"
    `uninstall` removes **only** what Solucao created. No original project file is touched. Specifications generated in `_solucao_sdd/` are also preserved, unless you choose to delete them in the second question.
