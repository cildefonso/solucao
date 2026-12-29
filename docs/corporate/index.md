# Corporate Stack

The **Corporate Stack** Team groups the skills that create, evolve and migrate applications on the corporate reference stack: an **Angular** frontend (based on `XPTO-frontend`) and **Java Quarkus** microservices (based on `XPTO-BACKEND`), plus Postman API contracts, screens generated from images and code security auditing.

Unlike the other Teams, these skills do not depend on `_solucao_sdd/`: each one can be invoked directly on an existing repository or to start a new one. In the installer the Team is **pre-checked**.

---

## Frontend Angular

| Skill | Role | Command |
|-------|------|---------|
| **Angular Scaffold** | Creates the initial structure of a new Angular frontend following the `XPTO-frontend` patterns: asks for the project name, parameterizes identifiers, selector prefix, environments (including `sso.url`) and documentation, and validates with build, tests and health check | `/solucao-frontend-angular-atual` |
| **Angular Incremental** | Adds a feature to an existing Angular frontend: reads specs and the real architecture, confirms the backend API contract, delivers component, service, models, routes, navigation, translations and tests and, at the end, runs a security audit of the feature with `solucao-auditoria-seguranca-software` | `/solucao-frontend-angular-incremental` |
| **Angular Migration** | Upgrades Angular 16.2.0 to the latest stable version, one major at a time, with evidence, CI/CD adjustments and rollback | `/solucao-frontend-angular-migracao` |
| **Selection Pop-up** | Implements an accessible pop-up to select one item when the current feature returns multiple results | `/solucao-criar-pop-ups-funcionalidade` |
| **Button with Redirect** | Implements a button action that validates preconditions and navigates to another screen, transporting data safely (no sensitive data in the URL), with destination guard, F5/direct-access handling and tests | `/solucao-implementar-acao-botao-com-redirecionamento` |

## Backend Java Quarkus

| Skill | Role | Command |
|-------|------|---------|
| **Quarkus Scaffold** | Creates a new corporate Quarkus microservice: asks for project name, Java version, package prefix, HTTP port, OIDC, JDBC and JDK path | `/solucao-microservice-quarkus` |
| **Quarkus Incremental** | Adds a feature to an existing microservice in layers (DTO, Model, DAO, Service, Resource) with unit and integration tests | `/solucao-incremental-quarkus-microservice` |

## API contracts (Postman)

| Skill | Role | Command |
|-------|------|---------|
| **Postman** | Reads the JAX-RS / Quarkus REST Resources and generates or updates the Postman collection | `/solucao-endpoint-postman` |
| **Postman Incremental** | Adds the endpoints of new Resource classes to an existing collection | `/solucao-endpoint-incremental-postman` |

## Screens from images

| Skill | Role | Command |
|-------|------|---------|
| **Image to Web** | Converts one screenshot into a ZIP with responsive HTML, CSS, JS and assets | `/solucao-imagem-responsiva-web` |
| **Images to Web** | Converts a sequence of screenshots into navigable responsive pages, confirming which element triggers each transition | `/solucao-multi-imagens-responsiva-web` |

## Security

| Skill | Role | Command |
|-------|------|---------|
| **Code Security Audit** | Static and contextual security audit (tenant isolation, client-side authorization, IDOR, exposed keys, unsanitized inputs) with a PDF report and ready-to-use GitHub issues | `/solucao-auditoria-codigo` |
| **Software Security Audit** | Defensive audit of code, APIs, infrastructure and AI systems, with traceable evidence, a coverage matrix, a remediation plan and a PDF report | `/solucao-auditoria-seguranca-software` |
| **Software Security Fixes** | Fixes audit, SARIF and scanner findings at the root cause, with a search for variants and a test that fails before and passes after | `/solucao-correcao-seguranca-software` |

---

## Typical flows

**New application**

```
/solucao-microservice-quarkus → /solucao-endpoint-postman → /solucao-frontend-angular-atual → /solucao-frontend-angular-incremental
```

**New feature in an existing application**

```
/solucao-incremental-quarkus-microservice → /solucao-endpoint-incremental-postman → /solucao-frontend-angular-incremental
```

**Angular upgrade**

```
/solucao-frontend-angular-migracao → /solucao-auditoria-codigo
```
