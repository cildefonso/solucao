# Corporate Stack

O Team **Corporate Stack** reúne as skills que criam, evoluem e migram aplicações na stack corporativa de referência: frontend **Angular** (baseado no `XPTO-frontend`) e microsserviços **Java Quarkus** (baseados no `XPTO-BACKEND`), além de contratos de API no Postman, telas geradas a partir de imagens e auditoria de segurança de código.

Diferente dos demais Teams, essas skills não dependem do `_solucao_sdd/`: cada uma pode ser acionada diretamente sobre um repositório existente ou para iniciar um novo. No instalador, o Team vem **marcado por padrão**.

---

## Frontend Angular

| Skill | Função | Comando |
|-------|--------|---------|
| **Scaffold Angular** | Cria a estrutura inicial de um novo frontend Angular nos padrões do `XPTO-frontend`: solicita o nome do projeto, parametriza identificadores, prefixo de seletor, environments (incluindo `sso.url`) e documentação, e valida com build, testes e health check | `/solucao-frontend-angular-atual` |
| **Angular Incremental** | Adiciona uma funcionalidade a um frontend Angular existente: lê specs e a arquitetura real, confirma o contrato da API do backend, entrega componente, serviço, modelos, rotas, navegação, traduções e testes e, ao final, audita a segurança da funcionalidade com `solucao-auditoria-seguranca-software` | `/solucao-frontend-angular-incremental` |
| **Migração Angular** | Migra do Angular 16.2.0 para a última versão estável, uma major por vez, com evidências, ajuste de CI/CD e rollback | `/solucao-frontend-angular-migracao` |
| **Pop-up de seleção** | Implementa um pop-up acessível para selecionar um item quando a funcionalidade atual retorna múltiplos resultados | `/solucao-criar-pop-ups-funcionalidade` |
| **Botão com redirecionamento** | Implementa a ação de um botão que valida pré-condições e navega para outra tela, transportando os dados com segurança (sem dados sensíveis na URL), com guard no destino, tratamento de F5/acesso direto e testes | `/solucao-implementar-acao-botao-com-redirecionamento` |

## Backend Java Quarkus

| Skill | Função | Comando |
|-------|--------|---------|
| **Scaffold Quarkus** | Cria um novo microsserviço Quarkus corporativo: solicita nome do projeto, versão do Java, prefixo de pacote, porta HTTP, OIDC, JDBC e caminho da JDK | `/solucao-microservice-quarkus` |
| **Quarkus Incremental** | Adiciona uma funcionalidade a um microsserviço existente em camadas (DTO, Model, DAO, Service, Resource), com testes unitários e integrados | `/solucao-incremental-quarkus-microservice` |

## Contratos de API (Postman)

| Skill | Função | Comando |
|-------|--------|---------|
| **Postman** | Lê os Resources JAX-RS / Quarkus REST e gera ou atualiza a coleção Postman | `/solucao-endpoint-postman` |
| **Postman Incremental** | Incorpora os endpoints de novas classes Resource a uma coleção existente | `/solucao-endpoint-incremental-postman` |

## Telas a partir de imagens

| Skill | Função | Comando |
|-------|--------|---------|
| **Imagem para Web** | Converte uma captura de tela em um ZIP com HTML, CSS, JS e assets responsivos | `/solucao-imagem-responsiva-web` |
| **Imagens para Web** | Converte uma sequência de capturas em páginas responsivas navegáveis, confirmando qual elemento aciona cada transição | `/solucao-multi-imagens-responsiva-web` |

## Segurança

| Skill | Função | Comando |
|-------|--------|---------|
| **Auditoria de Segurança de Código** | Auditoria estática e contextual de segurança (isolamento de inquilino, autorização no cliente, IDOR, chaves expostas, inputs sem tratamento) com relatório em PDF e issues prontas para o GitHub | `/solucao-auditoria-codigo` |
| **Auditoria de Segurança de Software** | Auditoria defensiva de código, APIs, infraestrutura e sistemas com IA, com evidência rastreável, matriz de cobertura, plano de correção e relatório em PDF | `/solucao-auditoria-seguranca-software` |
| **Correção de Segurança de Software** | Corrige achados de auditoria, SARIF e scanners com causa raiz, busca de variantes e teste que falha antes e passa depois | `/solucao-correcao-seguranca-software` |

---

## Fluxos típicos

**Aplicação nova**

```
/solucao-microservice-quarkus → /solucao-endpoint-postman → /solucao-frontend-angular-atual → /solucao-frontend-angular-incremental
```

**Nova funcionalidade em aplicação existente**

```
/solucao-incremental-quarkus-microservice → /solucao-endpoint-incremental-postman → /solucao-frontend-angular-incremental
```

**Atualização do Angular**

```
/solucao-frontend-angular-migracao → /solucao-auditoria-codigo
```
