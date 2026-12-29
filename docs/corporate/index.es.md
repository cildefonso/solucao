# Corporate Stack

El Team **Corporate Stack** reúne las skills que crean, evolucionan y migran aplicaciones en la stack corporativa de referencia: frontend **Angular** (basado en `XPTO-frontend`) y microservicios **Java Quarkus** (basados en `XPTO-BACKEND`), además de contratos de API en Postman, pantallas generadas a partir de imágenes y auditoría de seguridad de código.

A diferencia de los demás Teams, estas skills no dependen de `_solucao_sdd/`: cada una puede invocarse directamente sobre un repositorio existente o para iniciar uno nuevo. En el instalador, el Team viene **marcado por defecto**.

---

## Frontend Angular

| Skill | Función | Comando |
|-------|---------|---------|
| **Scaffold Angular** | Crea la estructura inicial de un nuevo frontend Angular según los patrones de `XPTO-frontend`: solicita el nombre del proyecto, parametriza identificadores, prefijo de selector, environments (incluido `sso.url`) y documentación, y valida con build, tests y health check | `/solucao-frontend-angular-atual` |
| **Angular Incremental** | Añade una funcionalidad a un frontend Angular existente: lee specs y la arquitectura real, confirma el contrato de la API del backend, entrega componente, servicio, modelos, rutas, navegación, traducciones y tests y, al final, audita la seguridad de la funcionalidad con `solucao-auditoria-seguranca-software` | `/solucao-frontend-angular-incremental` |
| **Migración Angular** | Migra de Angular 16.2.0 a la última versión estable, una major a la vez, con evidencias, ajuste de CI/CD y rollback | `/solucao-frontend-angular-migracao` |
| **Pop-up de selección** | Implementa un pop-up accesible para seleccionar un ítem cuando la funcionalidad actual devuelve múltiples resultados | `/solucao-criar-pop-ups-funcionalidade` |
| **Botón con redirección** | Implementa la acción de un botón que valida precondiciones y navega a otra pantalla, transportando los datos de forma segura (sin datos sensibles en la URL), con guard en el destino, tratamiento de F5/acceso directo y tests | `/solucao-implementar-acao-botao-com-redirecionamento` |

## Backend Java Quarkus

| Skill | Función | Comando |
|-------|---------|---------|
| **Scaffold Quarkus** | Crea un nuevo microservicio Quarkus corporativo: solicita nombre del proyecto, versión de Java, prefijo de paquete, puerto HTTP, OIDC, JDBC y ruta de la JDK | `/solucao-microservice-quarkus` |
| **Quarkus Incremental** | Añade una funcionalidad a un microservicio existente por capas (DTO, Model, DAO, Service, Resource), con tests unitarios y de integración | `/solucao-incremental-quarkus-microservice` |

## Contratos de API (Postman)

| Skill | Función | Comando |
|-------|---------|---------|
| **Postman** | Lee los Resources JAX-RS / Quarkus REST y genera o actualiza la colección Postman | `/solucao-endpoint-postman` |
| **Postman Incremental** | Incorpora los endpoints de nuevas clases Resource a una colección existente | `/solucao-endpoint-incremental-postman` |

## Pantallas a partir de imágenes

| Skill | Función | Comando |
|-------|---------|---------|
| **Imagen a Web** | Convierte una captura de pantalla en un ZIP con HTML, CSS, JS y assets responsivos | `/solucao-imagem-responsiva-web` |
| **Imágenes a Web** | Convierte una secuencia de capturas en páginas responsivas navegables, confirmando qué elemento activa cada transición | `/solucao-multi-imagens-responsiva-web` |

## Seguridad

| Skill | Función | Comando |
|-------|---------|---------|
| **Auditoría de Seguridad de Código** | Auditoría estática y contextual de seguridad (aislamiento de inquilino, autorización en el cliente, IDOR, claves expuestas, inputs sin tratar) con informe en PDF e issues listas para GitHub | `/solucao-auditoria-codigo` |
| **Auditoría de Seguridad de Software** | Auditoría defensiva de código, APIs, infraestructura y sistemas con IA, con evidencia trazable, matriz de cobertura, plan de corrección e informe en PDF | `/solucao-auditoria-seguranca-software` |
| **Corrección de Seguridad de Software** | Corrige hallazgos de auditoría, SARIF y escáneres con causa raíz, búsqueda de variantes y una prueba que falla antes y pasa después | `/solucao-correcao-seguranca-software` |

---

## Flujos típicos

**Aplicación nueva**

```
/solucao-microservice-quarkus → /solucao-endpoint-postman → /solucao-frontend-angular-atual → /solucao-frontend-angular-incremental
```

**Nueva funcionalidad en una aplicación existente**

```
/solucao-incremental-quarkus-microservice → /solucao-endpoint-incremental-postman → /solucao-frontend-angular-incremental
```

**Actualización de Angular**

```
/solucao-frontend-angular-migracao → /solucao-auditoria-codigo
```
