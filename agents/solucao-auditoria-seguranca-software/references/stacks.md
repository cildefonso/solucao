# Pontos de atenção por stack

Leia somente as seções da stack auditada. São pistas de onde olhar, não achados prontos.

## Java: Quarkus e Spring
- **Quarkus:** precedência entre `quarkus.http.auth.permission.*` e `@RolesAllowed`/`@PermitAll`; `quarkus.security.jaxrs.deny-unannotated-endpoints`; `quarkus.oidc.application-type`, `token.audience`, `token.issuer`; `/q/*` em produção; `quarkus.tls.trust-all`; perfis `%prod`; Panache com string concatenada.
- **Spring:** ordem de `requestMatchers` e `anyRequest().denyAll()`; `@EnableMethodSecurity` presente; autochamada que ignora `@PreAuthorize`; `management.endpoints.web.exposure.include`; `@Query` nativa; SpEL com entrada; `@ModelAttribute` em entidade; `@JsonTypeInfo(Id.CLASS)`; H2 console.
- **Ambos:** `ObjectInputStream`, `DocumentBuilderFactory` sem proteção, `java.util.Random`, `X509TrustManager` vazio, `ScriptEngine`.

## Node.js e TypeScript
- `child_process.exec`, `vm` (não é sandbox), `eval`, merge profundo, `express.json` sem limite, `trust proxy`, `helmet`, `jsonwebtoken.decode` no lugar de `verify`, `algorithms` ausente.
- Tipos do TypeScript não validam em runtime: procure Zod, Joi ou Ajv na borda.
- **Next.js:** Server Actions são endpoints públicos e precisam autorizar internamente; middleware não deve ser a única barreira; `NEXT_PUBLIC_*`; dados excessivos em props de Server para Client Components; `remotePatterns` amplo.
- **NestJS:** guard global ou por controller; `ValidationPipe` com `whitelist` e `forbidNonWhitelisted`.
- **Prisma:** `$queryRawUnsafe`, `$executeRawUnsafe`. **Sequelize/Knex:** `literal`, `raw`.

## Python
- `subprocess(..., shell=True)`, `pickle`, `joblib.load`, `yaml.load` sem `SafeLoader`, `torch.load` sem `weights_only=True`, `eval`, `verify=False`, `tarfile.extractall` sem `filter`, `tempfile.mktemp`, `assert` como controle (some com `-O`).
- **Django:** `DEBUG`, `ALLOWED_HOSTS`, `SECRET_KEY`, `mark_safe`, `raw()`, `extra()`, `csrf_exempt`, `fields = "__all__"`.
- **FastAPI:** rota sem `Depends` de autenticação; `response_model` ausente; `allow_origins=["*"]` com credenciais; `/docs` em produção.
- **Flask:** `render_template_string`, `debug=True`, `SECRET_KEY` fixa, `send_file` com caminho externo.

## C# e .NET
- `FallbackPolicy` com usuário autenticado; `[AllowAnonymous]`; `ValidateIssuer/Audience/Lifetime=false`; `FromSqlRaw` interpolado; `BinaryFormatter`; `TypeNameHandling`; `ServerCertificateCustomValidationCallback`; `UseDeveloperExceptionPage`; `[Bind]` e overposting.

## Go
- `fmt.Sprintf` em SQL; `text/template` para HTML; `InsecureSkipVerify`; `math/rand` para token; `http.Server` sem timeouts; erro ignorado com `_`; `pprof` exposto; corrida em mapa compartilhado.

## PHP
- Concatenação em consulta, `unserialize`, `include` dinâmico, comparação frouxa `==`, `$guarded = []`, `APP_DEBUG=true`, `{!! !!}`.

## Frontend: Angular, React e Vue
- `bypassSecurityTrust*`, `dangerouslySetInnerHTML`, `v-html`, `href` com `javascript:`, token em `localStorage`, segredo em variável de build, guard como único controle, source map público.

## PostgreSQL e Supabase
- RLS ligada **e** com política correta por comando; `FORCE ROW LEVEL SECURITY`; views sem `security_invoker`; `SECURITY DEFINER` com `search_path`; `service_role` no cliente; políticas `USING (true)`; buckets públicos; Edge Function sem verificação de JWT; pool que vaza `SET` de sessão (usar `SET LOCAL`).

## Mobile
- Segredo no pacote, tráfego em claro, WebView com ponte JavaScript, deep link sem validação, token fora de Keychain/Keystore. Use OWASP MASVS para auditoria dedicada.

## COBOL e legado
- SQL dinâmico montado com `STRING` (`EXEC SQL PREPARE`), `CALL` dinâmico por dado externo, tamanho de campo não conferido, gateway REST que confia em cabeçalho de identidade, credencial em JCL ou copybook.
