# Agentes

Solucao coordina **9 Teams especializados** de agentes. Cada agente hace una cosa y la hace bien; cada Team agrupa a los agentes en torno a una fase del trabajo.

---

## Los 9 Teams

| Team | Función | En el instalador |
|------|---------|------------------|
| **Solucao Agents Core** | Descubrimiento y orquestación del legado: mapea, excava, interpreta y documenta. Detallado en las tablas siguientes. | Siempre instalado |
| **Code New Project Agents** | Pipeline greenfield, desde una idea en una línea hasta specs SDD. Ver [Code New Project Agents](../newproject/index.md). | Marcado por defecto |
| **Code Forward Agents** | Llevan adelante la entrega desde las specs: requisitos, plano, pendencia, auditoria, quality, codificacao. Ver [Code Forward Agents](../forward/index.md). | Marcado por defecto |
| **Agentes de Migração** | Convierten las specs del legado en un plan de reconstrucción en un stack moderno. Ver [Migración](../migracao/index.md). | Marcado por defecto |
| **Pricing and Size Agents** | Estiman esfuerzo, tamaño y precio sobre las specs. Ver [Pricing](../pricing/index.md). | Marcado por defecto |
| **Documentation Team** | Renderiza el conocimiento extraído como mini-sitio HTML autocontenido. Ver [Equipo de Documentación](../documentation/index.md). | Marcado por defecto |
| **Bug Agents** | Rastrea, debate y corrige defectos con trazabilidad causal hasta las specs. Ver [Bug Agents](../bugs/index.md). | Siempre instalado |
| **Corporate Stack** | Crean, evolucionan y migran aplicaciones en la stack corporativa: frontend Angular, microservicios Java Quarkus, contratos Postman, pantallas a partir de imágenes y auditoría de seguridad de código. Ver [Corporate Stack](../corporate/index.md). | Marcado por defecto |
| **Translators N8N->Specs->Python** | Adaptadores que transforman artefactos estructurados (p. ej. un workflow N8N) en specs. Ver [N8N Translator](n8n.md). | Marcado por defecto |

Las tablas siguientes detallan los agentes que componen el Team **Solucao Agents Core**.

---

## Agentes obligatorios

| Agente | Fase | Analogía | Función |
|--------|------|----------|---------|
| [Solucao](solucao.md) | Orquestación | El director de orquesta | Coordina todos los agentes, guarda checkpoints, guía al usuario |
| [Scout](explorador.md) | Reconocimiento | El agente inmobiliario | Mapea la superficie: carpetas, lenguajes, frameworks, dependencias |
| [Archaeologist](arqueologo.md) | Excavación | El excavador | Análisis profundo módulo a módulo: algoritmos, flujos, estructuras de datos |
| [Detective](detetive.md) | Interpretación | Sherlock Holmes | Extrae reglas de negocio implícitas, ADRs, máquinas de estado, permisos |
| [Architect](arquiteto.md) | Interpretación | El cartógrafo | Sintetiza todo en diagramas C4, ERD y mapa de integraciones |
| [Writer](redator.md) | Generación | El notario | Genera specs SDD, OpenAPI y user stories con trazabilidad de código |

---

## Agentes opcionales

| Agente | Analogía | Cuándo usar |
|--------|----------|-------------|
| [Reviewer](revisor.md) | El revisor de specs | Después del Writer: revisa specs críticamente y valida brechas |
| [Visor](visor.md) | El ilustrador forense | Cuando tengas screenshots del sistema disponibles |
| [Data Master](data-master.md) | El geólogo | Cuando haya DDL, migrations o modelos ORM disponibles |
| [Design System](sistema-design.md) | El estilista | Cuando haya archivos CSS, temas o screenshots de interfaz |

---

## Traductores (adaptadores de entrada)

Use cuando el "código" heredado no sea código fuente, sino un artefacto estructurado como un workflow visual. Generan una spec SDD y preparan el estado para que el pipeline principal continúe.

| Agente | Analogía | Cuándo usar |
|--------|----------|-------------|
| [N8N Translator](n8n.md) | El traductor jurado | Cuando tengas un workflow N8N exportado en JSON y quieras documentarlo como spec o portar a Python |

---

## Secuencia recomendada

```
/solucao → orquesta todo automáticamente

O manualmente:
Scout → Archaeologist (N sesiones) → Detective → Architect → Writer → Reviewer

Opcionales en cualquier fase:
Visor · Data Master · Design System
```
