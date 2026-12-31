# Instalación

## Requisitos

- **Node.js 18+** instalado en tu máquina

Si no tienes Node.js, instálalo en [nodejs.org](https://nodejs.org) y vuelve aquí.

---

## Un comando, eso es todo

En la raíz del proyecto heredado que quieres analizar:

```bash
npx github:cildefonso/solucao install
```

Para instalar con la interfaz gráfica (Windows y Mac), agrega `--gui`:

```bash
npx --prefer-online solucao@latest install --gui
```

![Ventana de instalación de Solucao en Windows, en portugués, con motores y equipos de agentes](img/solucao-installer.png)

El instalador hace todo esto por ti:

1. Detecta los motores de IA presentes en el entorno (Claude Code, Codex, Cursor, Gemini CLI, Windsurf)
2. Pregunta qué **Teams** de agentes instalar. `Solucao Agents Core` siempre está incluido; `Agentes de Migração`, `Code Forward Agents`, `Pricing and Size Agents`, `Corporate Stack` y `Translators N8N->Specs->Python` vienen marcados. El CLI expande cada Team elegido en sus agentes
3. Recopila el nombre del proyecto, idioma y preferencias
4. Copia los agentes a `.agents/skills/` y `.claude/skills/` (para Claude Code)
5. Crea el archivo de entrada del motor (`CLAUDE.md`, `AGENTS.md`, etc.)
6. Crea la estructura `.solucao/` con estado, configuración y plano
7. Genera el manifiesto SHA-256 para actualizaciones seguras en el futuro

!!! tip "El instalador está en portugués"
    Usa `espacio` para marcar, `a` para marcar o desmarcar todos y `enter` para continuar. Consulta [Teclas y confirmaciones](cli.md#teclas-y-confirmaciones).

Es como `npm install`, pero para tu equipo de agentes de ingeniería inversa.

---

## Qué se crea en el proyecto

```
proyecto-heredado/
├── .solucao/               ← estado, config y contexto del análisis
├── .agents/skills/         ← agentes universales (todos los motores)
├── .claude/skills/         ← mirror para Claude Code
├── CLAUDE.md               ← punto de entrada para Claude Code (si se detecta)
├── AGENTS.md               ← punto de entrada para Codex (si se detecta)
└── _solucao_sdd/           ← donde se generarán las specs (vacío inicialmente)
```

!!! success "Tus archivos quedan intactos"
    El instalador **solo crea archivos nuevos**. Nunca modifica ni elimina ningún archivo existente en tu proyecto.

---

## Backup antes de empezar

!!! warning "Recomendación fuerte: haz un backup"
    Aunque Solucao nunca modifica tus archivos, los agentes de IA pueden cometer errores. Antes de iniciar el análisis:

    1. Asegúrate de que todos los archivos están commiteados en Git
    2. Ten el repositorio en GitHub, GitLab o Bitbucket
    3. Haz una copia local de la carpeta como seguridad extra: `cp -r mi-proyecto mi-proyecto-backup`

    Si algo inesperado ocurre, `git restore .` lo resuelve.

---

## Agregar otro motor después

Si quieres añadir soporte para otro motor más tarde:

```bash
npx solucao add-engine
```

El instalador detecta lo que ya existe y agrega solo lo que falta.
