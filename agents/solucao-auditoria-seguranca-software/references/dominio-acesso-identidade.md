# Domínio: acesso e identidade

Sumário: AUTZ (autorização e isolamento) · OBJ (acesso por objeto e propriedade) · AUTN (autenticação) · TOK (tokens e OAuth/OIDC) · SESS (sessões)

Formato: `**ID** [mapeamentos] {marcas} requisito`. Marcas: `essencial` entra no modo rápido; `endpoint` exige uma linha por endpoint na matriz.

## AUTZ: autorização e isolamento

- **AUTZ-01** [A01, API5, CWE-862] {essencial, endpoint} Cada operação não pública exige autenticação e autorização no servidor.
- **AUTZ-02** [A01, CWE-276] {essencial} A política é negar por padrão: rota nova sem regra explícita não fica acessível.
- **AUTZ-03** [A01, API5, CWE-285] {essencial} Funções administrativas exigem papel próprio; usuário comum não as alcança por método, versão ou rota alternativa.
- **AUTZ-04** [A01, CWE-639] {essencial} Tenant, organização e usuário usados em filtros vêm da identidade autenticada; valor enviado pelo cliente é comparado com ela.
- **AUTZ-05** [A01, CWE-284] O isolamento entre tenants tem mecanismo único e obrigatório (RLS, filtro global, schema ou banco), e a conta da aplicação não o contorna (`BYPASSRLS`, dono da tabela sem `FORCE ROW LEVEL SECURITY`, chave `service_role`).
- **AUTZ-06** [A01, CWE-863] Gateway, política por caminho e anotação por método são coerentes; divergência de normalização (barra final, maiúsculas, `;`, codificação dupla) não abre rota.
- **AUTZ-07** [A01, CWE-269] Usuário não altera o próprio papel, escopo ou tenant, nem concede permissão que não possui.
- **AUTZ-08** [A01, CWE-862] Jobs, filas e processamento assíncrono propagam e revalidam o contexto de segurança.
- **AUTZ-09** [A01, CWE-524] Chaves de cache incluem tenant, usuário e permissões; CDN e proxy não armazenam resposta autenticada.
- **AUTZ-10** [A01, CWE-602] Controles de frontend (guards, menu oculto) têm equivalente no servidor.
- **AUTZ-11** [A01, CWE-613] Revogar papel ou desativar usuário produz efeito em prazo definido, inclusive em tokens e sessões ativos.
- **AUTZ-12** [A01, CWE-441] Serviço interno que age em nome do usuário valida a permissão do usuário, não só a do serviço chamador (confused deputy).

## OBJ: objeto e propriedade

- **OBJ-01** [A01, API1, CWE-639] {essencial, endpoint} Todo acesso por identificador valida propriedade ou permissão sobre aquele objeto, em leitura, alteração, exclusão, download e exportação.
- **OBJ-02** [A01, API1, CWE-639] Relações pai e filho são conferidas: o filho pertence ao pai informado e ambos ao usuário.
- **OBJ-03** [A01, API3, CWE-915] {essencial} Escrita usa DTO ou allowlist de campos; papel, dono, status e saldo não são vinculáveis pelo cliente.
- **OBJ-04** [A01, API3, CWE-213] Respostas trazem somente os campos que o perfil pode ler; entidade de banco não é serializada diretamente.
- **OBJ-05** [A01, API1, CWE-639] Operações em lote, buscas, agregações e relatórios aplicam o mesmo controle a cada item.
- **OBJ-06** [A01, CWE-639] Arquivos e URLs pré-assinadas têm escopo por objeto, expiração curta e verificação antes da emissão.
- **OBJ-07** [A01, CWE-204] Objeto inexistente e objeto proibido não são distinguíveis quando a existência é informação sensível.
- **OBJ-08** [A01, API1, CWE-639] GraphQL (nós, campos e resolvers aninhados) e canais WebSocket autorizam cada objeto e cada assinatura, não só a conexão.

## AUTN: autenticação

- **AUTN-01** [A07, API2, CWE-307] {essencial} Login, MFA, recuperação e códigos têm limite de tentativas por conta e por origem, sem permitir bloqueio abusivo de terceiros.
- **AUTN-02** [A07, CWE-204] Login, cadastro e recuperação não revelam a existência da conta por mensagem, código HTTP ou tempo.
- **AUTN-03** [A07, CWE-521] Senha segue NIST SP 800-63B-4: mínimo de 15 caracteres quando é fator único e 8 quando há MFA, aceita ao menos 64, consulta lista de senhas comprometidas e não impõe composição nem troca periódica.
- **AUTN-04** [A07, CWE-640] {essencial} Recuperação usa token aleatório, de uso único, curta duração, armazenado como hash, e invalida as sessões existentes; o link não é montado com o header `Host`.
- **AUTN-05** [A07, CWE-308] MFA é exigido para perfis privilegiados, de preferência resistente a phishing (passkeys/WebAuthn), e vale em todos os caminhos de entrada (API, recuperação, dispositivo lembrado).
- **AUTN-06** [A07, CWE-620] Troca de e-mail, senha ou fator exige reautenticação e notifica o titular.
- **AUTN-07** [A07, CWE-306] {essencial} Cada endpoint público é intencional e está justificado no inventário.
- **AUTN-08** [A07, CWE-1392] Não há conta, senha ou chave padrão ativa.
- **AUTN-09** [A07, CWE-287] Identidades não humanas (contas de serviço, API keys) têm dono, escopo mínimo, expiração e rotação.
- **AUTN-10** [A07, CWE-287] Vínculo de conta externa exige e-mail verificado pelo provedor e usa `iss` + `sub` como chave, não o e-mail.

## TOK: tokens, OAuth 2.0 e OIDC

- **TOK-01** [A07, API2, CWE-347] {essencial} Assinatura de JWT é verificada com algoritmo fixado no servidor; `none`, troca entre HS e RS e decodificação sem verificação são recusados.
- **TOK-02** [A07, API2, CWE-287] {essencial} `iss`, `aud`, `exp` e `nbf` são validados, com tolerância de relógio pequena.
- **TOK-03** [A07, CWE-345] Chave de verificação vem de JWKS de emissor confiável; `jku`, `x5u`, `jwk` e `kid` recebidos no token não escolhem origem nem caminho de arquivo.
- **TOK-04** [A07, API2, CWE-287] A API aceita somente access token destinado a ela; ID token não serve como credencial de API.
- **TOK-05** [A07, CWE-352] Authorization Code usa PKCE `S256`, `state` ou PKCE vinculado à sessão, `nonce` em OIDC e comparação exata do redirect URI. Implicit e Resource Owner Password não são usados (RFC 9700).
- **TOK-06** [A07, CWE-613] Access token é curto; refresh token é rotacionado com detecção de reuso ou vinculado ao cliente (DPoP ou mTLS).
- **TOK-07** [A07, CWE-922] No navegador, tokens não ficam em `localStorage`; preferir BFF com cookie ou memória.
- **TOK-08** [A07, CWE-598] Tokens não aparecem em URL, `Referer`, log ou telemetria.
- **TOK-09** [A07, CWE-326] Segredo HMAC de JWT tem entropia de ao menos 256 bits e é distinto por ambiente.

## SESS: sessões

- **SESS-01** [A07, CWE-1004, CWE-614] {essencial} Cookie de sessão tem `HttpOnly`, `Secure`, `SameSite` coerente e, quando possível, prefixo `__Host-`.
- **SESS-02** [A07, CWE-384] O identificador é regenerado no login e na elevação de privilégio.
- **SESS-03** [A07, CWE-613] Há expiração por inatividade e absoluta, e o logout invalida a sessão no servidor (e no IdP quando aplicável).
- **SESS-04** [A01, CWE-352] {essencial} Operações com autenticação por cookie têm proteção contra CSRF, inclusive login e logout; `GET` não altera estado.
- **SESS-05** [A01, CWE-1385] WebSocket autenticado por cookie valida `Origin` no handshake e revalida a sessão em conexões longas.

## Como verificar e onde se erra

- Monte primeiro a tabela rota → método → autenticação → papel → objeto. Rotas sem linha nessa tabela são as mais prováveis de falhar. Compare rotas registradas no código com OpenAPI, gateway e Ingress.
- Para cada handler com ID, siga o valor até a consulta. A pergunta é: **que cláusula impede o usuário A de passar o ID de B?** Aceite filtro na consulta, política de RLS ativa na conexão usada ou verificação explícita antes do uso. Cite a linha dela.
- UUID não é autorização. Reduz enumeração, mas a falha continua.
- Antes de declarar ausência de controle, procure filtros globais, interceptors, middleware, anotação na classe base, `@PreAuthorize` em serviço e políticas no banco. Esse é o falso positivo mais comum em autorização.
- Com Supabase/PostgREST, a tabela exposta sem RLS é acessível pela chave `anon`. Verifique `ENABLE ROW LEVEL SECURITY`, cada política (`USING` e `WITH CHECK`), funções `SECURITY DEFINER` com `search_path` fixo, buckets de storage e uso de `service_role` fora do servidor. `user_metadata` é editável pelo usuário e não serve para autorizar.
- Filtro de tenant em ORM costuma ser ignorado por consulta nativa, `UPDATE` em lote e job sem contexto. Verifique esses três caminhos separadamente.
