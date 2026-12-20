# Reconhecimento, inventário e modelo de ameaças

## 1. Stack

Registre em `contexto.json` componente, versão resolvida, arquivo de evidência e suporte. Confirme fim de suporte em fonte atual, não de memória; sem rede, deixe "não verificado".

Procure: runtime e framework; bibliotecas de autenticação e criptografia; banco, ORM, cache, fila, armazenamento; frontend e onde guarda token; contêiner, orquestrador, IaC, pipeline; gateway e CDN; serviços externos; componentes de IA.

## 2. Inventário

`inventario-componentes.json` é uma lista de:

```json
{"id":"EP-001","tipo":"endpoint","nome":"GET /pedidos/{id}","arquivo":"src/pedidos.py","linha":42,
 "autenticacao":"Bearer","papel":"cliente","dados":"pessoais","publico":false,"observacao":""}
```

Tipos: `endpoint`, `consumidor`, `job`, `servico`, `consulta`, `frontend`, `integracao`, `configuracao`, `infraestrutura`, `agente`. O componente `SISTEMA` já existe, para requisitos gerais.

Onde estão as rotas:

| Stack | Busca inicial |
|---|---|
| Quarkus, JAX-RS | `@Path`, `@GET`..., `@Incoming`, `@Scheduled` |
| Spring | `@*Mapping`, `@KafkaListener`, `@Scheduled`, rotas funcionais, Actuator |
| Express, Fastify, Nest | `app.`/`router.` + método, `@Controller`, plugins |
| Next.js e similares | `app/**/route.*`, `pages/api`, **Server Actions** (`"use server"`), `middleware` |
| FastAPI, Flask, Django | decoradores, `include_router`, `urls.py`, admin |
| .NET | `[Http*]`, `MapGet`..., `MapControllers` |
| Supabase | tabelas expostas, funções RPC, Edge Functions, storage |
| Outros | GraphQL resolvers, gRPC `.proto`, WebSocket, webhooks, MCP `tool` |

Reconcilie com OpenAPI, gateway e Ingress. Rota em um lugar só é pergunta a responder (API-06). Depois rode `iniciar.py --expandir` para criar as linhas por endpoint.

Em repositório grande, não amostre em silêncio. Priorize por risco e deixe o resto como `NAO_VERIFICADO`, com motivo. A cobertura vai refletir isso.

## 3. Modelo de ameaças

Preencha `modelo-ameacas.md` de forma curta e útil:

1. **Ativos:** o que dói perder, alterar ou parar.
2. **Atores:** anônimo, usuário, usuário de outro tenant, privilegiado, funcionário, fornecedor, dependência maliciosa, conteúdo que alimenta IA.
3. **Fronteiras de confiança:** diagrama Mermaid com fluxos e pontos onde a confiança muda.
4. **Ameaças:** STRIDE por fronteira; LINDDUN se houver dados pessoais. Cada linha tem ameaça, ativo, controle esperado, requisitos e prioridade.
5. **Casos de abuso:** como alguém lucra usando o sistema exatamente como foi feito.

| STRIDE | Comece por |
|---|---|
| Falsificação de identidade | AUTN, TOK, SESS, API-07 |
| Adulteração | OBJ-03, INJ, SUP, CICD |
| Repúdio | LOG |
| Divulgação | OBJ, LGPD, CRI, API-04 |
| Negação de serviço | API-01, EXC-04, IA-08 |
| Elevação de privilégio | AUTZ, K8S-02, IAC-02 |

A ordem da análise sai daqui: primeiro o que é exposto, toca ativo crítico e não tem segunda barreira.
