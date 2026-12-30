# CLI

Solucao tiene un CLI simple para gestionar la instalación y el ciclo de vida de los agentes en tu proyecto. Todos los comandos se ejecutan con `npx solucao` en la raíz del proyecto.

---

## Comportamiento inicial

Al iniciar y antes de mostrar el logo ASCII de Solucao, el CLI debe limpiar la pantalla del terminal. El logo debe aparecer en la parte superior del terminal, sin contenido anterior encima.

La firma `by cildefonso` debe aparecer en blanco en la última línea del arte, después de un margen a la derecha del final del `Solucao` grande. No debe quedar flotando a media altura del logo.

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

## Teclas y confirmaciones

Desde la versión 1.2.77, todas las preguntas y mensajes del CLI están en portugués. En las listas de selección de `install`, `add-agent` y `add-engine`:

| Tecla | En pantalla | Acción |
|-------|-------------|--------|
| `↑` / `↓` | `↑ e ↓` | Navega por la lista |
| `espacio` | `<espaço>` | Marca o desmarca el elemento |
| `a` | `<a>` | Marca o desmarca todos |
| `i` | `<i>` | Invierte la selección |
| `enter` | `<enter>` | Confirma y continúa |

Las preguntas de sí o no muestran `(S/n)` o `(s/N)`. Responde `s` (*sim*, sí) o `n` (*não*, no); `y` también vale como sí. La letra mayúscula es la respuesta por defecto, que se usa si solo presionas `enter`.

---

## Novedades de la versión 1.2.77

- **CLI en portugués:** las preguntas, los avisos y los mensajes finales de `install`, `add-agent`, `add-engine`, `update`, `status`, `uninstall` y `export-diagrams` ahora están en portugués.
- **Las confirmaciones aceptan `s`:** antes, solo `y` valía como sí, y cualquier otra letra tomaba la respuesta por defecto.
- **Todos los agentes tienen descripción:** la lista de `add-agent` ahora explica qué hace cada agente. Antes, 27 agentes mostraban solo su nombre técnico.

---

## Comandos disponibles

### `install`

```bash
npx github:cildefonso/solucao install
```

Instala Solucao en el proyecto heredado actual. Detecta los motores presentes, pregunta tus preferencias y crea toda la estructura necesaria.

Úsalo una vez, en la raíz del proyecto que quieres analizar.

#### Interfaz gráfica (Windows y Mac)

```bash
npx solucao@latest install --gui
```

Con `--gui`, el instalador identifica el sistema operativo y muestra las mismas preguntas en una sola pantalla: una ventana en Windows y una página en el navegador predeterminado en Mac. La página solo es accesible desde tu propio equipo, y cerrarla cancela la instalación. La pantalla solo recoge las respuestas; el progreso y el resumen siguen en la terminal. En Windows, si la ventana no se puede abrir (PowerShell bloqueado, por ejemplo), el instalador muestra el motivo y abre la página en el navegador; para ir directamente a la página, usa `--gui=navegador`. Si no se puede usar ninguna de las dos (Linux o acceso remoto), avisa y continúa con los menús.

#### Archivos de Solucao en Git

Al final, la instalación incluye en `.gitignore` todo lo que Solucao instala o genera: las skills, los archivos de entrada, `.solucao/` y las carpetas de salida. Las líneas que ya existen no se repiten, y un `CLAUDE.md` o `AGENTS.md` que ya era tuyo queda fuera. Para versionar estos archivos con el equipo, elige **Fazer commit no projeto** en la pregunta sobre Git. `.gitignore` no quita del repositorio lo que ya recibió un commit.

#### Layout del menú de instalación

El instalador debe tratar el menú como la interfaz principal, no como un volcado de texto. Las preguntas deben estar numeradas, tener una línea en blanco antes de la pregunta y, cuando haya opciones, una línea en blanco entre la pregunta y la lista.

Después de que el usuario confirma una pregunta de selección múltiple, el CLI no debe imprimir todos los elementos seleccionados en una sola línea continua. Esto queda prohibido porque genera un párrafo largo e ilegible. Usa una de estas alternativas:

- No renderizar la selección completa y avanzar a la siguiente pregunta.
- Renderizar un resumen corto, una línea por equipo.

El menú de agentes lista equipos, no agentes individuales. El usuario elige a nivel de equipo; el instalador expande cada equipo seleccionado en sus agentes:

1. `Solucao Agents Core` (renderizado en gris como separator, siempre instalado)
2. `Agentes de Migração`
3. `Code Forward Agents`
4. `Pricing and Size Agents`
5. `Corporate Stack`
6. `Translators N8N->Specs->Python` (marcado por defecto)

`Solucao Agents Core` se renderiza como un separator gris no seleccionable que visualmente muestra `(*)` como si fuera un ítem marcado y deshabilitado: el usuario lo ve, sabe que está incluido, y el cursor lo salta. Contiene todos los agentes de descubrimiento (Solucao, Scout, Soul Extractor, Archaeologist, Detective, Architect, Writer, Reviewer, Visor, Data Master, Design System, Agents Help, Reconstructor), por lo que el antiguo grupo "Discovery Add-ons" ya no existe como concepto separado. Aunque el menú oculta el detalle por agente, el resumen final de la instalación sigue desglosando el conteo por equipo (Discovery, Migration, Code Forward, New Project, Documentation, Translators, Pricing y Corporate Stack).

---

### `status`

```bash
npx solucao status
```

Muestra el estado actual del análisis: qué fase está en curso, qué agentes ya corrieron, qué falta completar.

Útil para tener una visión rápida antes de retomar una sesión.

---

### `update`

```bash
npx solucao update
```

Actualiza los agentes a la versión más reciente de Solucao.

El comando es inteligente: verifica el manifiesto SHA-256 de cada archivo y nunca sobreescribe archivos que hayas personalizado. Si hay skills que el proyecto todavía no tiene, el comando las lista y pregunta cuáles agregar.

En Windows, `--gui` hace las preguntas en una ventana: `npx solucao update --gui`. En los demás sistemas, el comando avisa y continúa con los menús.

---

### `add-agent`

```bash
npx solucao add-agent
```

Agrega un agente específico al proyecto. Útil si no instalaste todos los agentes en la instalación inicial y ahora quieres incluir, por ejemplo, el Data Master o el Design System.

La lista muestra una breve descripción de cada agente, en portugués. Todos los agentes vienen marcados: presiona `a` para desmarcarlos todos y marca solo los que quieras.

En Windows, `--gui` hace las preguntas en una ventana: `npx solucao add-agent --gui`. En los demás sistemas, el comando avisa y continúa con los menús.

---

### `add-engine`

```bash
npx solucao add-engine
```

Agrega soporte para un motor de IA que no estaba presente cuando instalaste.

En Windows, `--gui` hace las preguntas en una ventana: `npx solucao add-engine --gui`. En los demás sistemas, el comando avisa y continúa con los menús.

---

### `uninstall`

```bash
npx solucao uninstall
```

Elimina Solucao del proyecto: borra los archivos creados por la instalación.

Pide confirmación dos veces:

1. `Digite "remove" para confirmar a desinstalação`: escribe `remove` para confirmar la desinstalación.
2. `Remover também a pasta de especificações?`: ¿eliminar también la carpeta de especificaciones? Solo aparece si la carpeta existe, y la respuesta por defecto es no.

!!! warning "Responder `s` elimina las especificaciones"
    Desde la versión 1.2.77, `s` significa sí en la segunda pregunta y elimina la carpeta de especificaciones. En versiones anteriores, `s` se interpretaba como no.

!!! info "Tus archivos quedan intactos"
    `uninstall` elimina **solo** lo que Solucao creó. Ningún archivo original del proyecto es tocado. Las especificaciones generadas en `_solucao_sdd/` también se conservan, salvo que elijas eliminarlas en la segunda pregunta.
