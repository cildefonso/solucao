# Reconstructor

**Comando:** `/solucao-reconstrutor`
**Rol:** agente independiente (fuera del pipeline de Descubrimiento)

---

## 🧱 El constructor bottom-up

Cuando las specs ya existen, el Reconstructor puede reconstruir todo el sistema a partir de ellas, una tarea a la vez. Lee solo lo necesario en cada paso, ejecuta una única tarea por sesión y pausa, así una reconstrucción larga nunca consume más tokens de los necesarios.

---

## Qué hace

El Reconstructor convierte las specs del Solucao en un **plano de reconstrucción ejecutable** y luego implementa cada tarea bajo demanda, bottom-up.

Opera en dos modos:

1. **Modo planificación** (primera invocación): lee un conjunto pequeño de archivos, infiere el árbol de dependencias y produce `reconstruction-plano.md` con la lista completa de tareas. El orden se elige por profundidad de dependencia: schema y entidades núcleo primero, hojas del árbol antes que sus dependientes, capa de API y flujos de usuario al final.
2. **Modo ejecución** (cada invocación posterior): toma la siguiente tarea no marcada en el plano, lee únicamente los archivos que la tarea declara necesitar, la implementa, la marca como hecha y se detiene.

Si existe una carpeta `migration/` finalizada, el Reconstructor pregunta si reconstruir a partir de las **specs originales** (fiel al legado) o de las **specs de la migración** (sistema nuevo en la stack objetivo), y etiqueta el plano en consecuencia.

---

## Por qué bottom-up

Componentes sin dependencias primero, después todo lo que va arriba. Esto evita stubs, andamios y retrabajo: cada capa se apoya en algo que ya existe.

## Por qué una tarea por sesión

Preservación de tokens. Cada tarea lleva solo el contexto que necesita. Puedes pausar y retomar en cualquier momento sin reconstruir contexto, y cualquier agente puede tomar la siguiente tarea sin releer todo el proyecto.

---

## Qué lee (planificación)

- `.solucao/state.json` (metadatos del proyecto, si existen)
- `_solucao_sdd/lacunas.md` (cuando está disponible)
- `_solucao_sdd/relatorio-confianca.md` (cuando está disponible)
- `_solucao_sdd/arquitetura.md`
- `_solucao_sdd/dependencias.md`
- `_solucao_sdd/traceability/code-spec-matrix.md` (cuando está disponible)
- `_solucao_sdd/migration/handoff.md` (cuando hay migración concluida)

Los archivos a nivel de unit (`<unit>/requisitos.md`, `design.md`, `tasks.md`) no se leen en planificación, solo en la ejecución de la tarea correspondiente.

---

## Qué produce

| Archivo | Contenido |
|---------|-----------|
| `_solucao_sdd/reconstruction-plano.md` | Lista completa de tareas bottom-up con `Lee:` y `Listo cuando:` por tarea, más alertas pre-vuelo mapeadas desde `lacunas.md` |

Durante la ejecución, el Reconstructor escribe el código real en el proyecto objetivo (según `paradigm_decision.md`/`target_arquitetura.md` cuando la fuente es la migración). Cada tarea finalizada se marca en `reconstruction-plano.md`.

---

## Cuándo usarlo

- Después de que `/solucao` terminó y quieres reimplementar el legado desde cero bajo las specs originales.
- Después de que `/solucao-migrar` terminó y quieres materializar el sistema nuevo a partir de las specs de la migración.
- Como camino de recuperación: pausa cuando quieras y retoma después sin reiniciar el contexto.

---

## Cómo se conecta

```
/solucao  →  specs (_solucao_sdd/)
                  │
                  ▼
/solucao-reconstrutor  →  reconstruction-plano.md (una vez)  →  código, una tarea a la vez
```

Es **independiente del pipeline principal**: nunca bloquea `/solucao`, `/solucao-enviar` ni `/solucao-migrar`. Se invoca por separado cuando eliges reconstruir.
