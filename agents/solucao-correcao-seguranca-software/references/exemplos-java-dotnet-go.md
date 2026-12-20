# Exemplos: Java, .NET, Go, PHP e COBOL

Confira nomes de propriedades na documentação da versão instalada. Índice: Quarkus · Spring · Java puro · .NET · Go · PHP · COBOL.

## Quarkus

```properties
quarkus.security.jaxrs.deny-unannotated-endpoints=true
quarkus.oidc.auth-server-url=${OIDC_URL}
quarkus.oidc.application-type=service
quarkus.oidc.token.issuer=${OIDC_ISSUER}
quarkus.oidc.token.audience=minha-api
quarkus.http.limits.max-body-size=2M
%prod.quarkus.swagger-ui.always-include=false
quarkus.management.enabled=true
```

```java
@GET @Path("/{id}") @RolesAllowed("cliente")
public PedidoSaida buscar(@PathParam("id") Long id) {
    return Pedido.<Pedido>find("id = ?1 and donoId = ?2", id, jwt.getSubject())   // valores vinculados
            .firstResultOptional().map(PedidoSaida::de).orElseThrow(NotFoundException::new);
}
```

`quarkus.management.enabled` move saúde e métricas para outra porta: ajuste as sondas.

## Spring

```java
@Bean
SecurityFilterChain api(HttpSecurity http) throws Exception {
    return http
        .authorizeHttpRequests(a -> a
            .requestMatchers("/actuator/health").permitAll()
            .requestMatchers("/admin/**").hasRole("ADMIN")
            .requestMatchers("/api/**").authenticated()
            .anyRequest().denyAll())
        .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()))
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .csrf(c -> c.disable())   // aceitável só porque esta cadeia ignora cookies
        .build();
}
```

```properties
spring.security.oauth2.resourceserver.jwt.issuer-uri=${OIDC_ISSUER}
spring.security.oauth2.resourceserver.jwt.audiences=minha-api
management.endpoints.web.exposure.include=health,prometheus
server.error.include-stacktrace=never
```

Repositório: `Optional<Pedido> findByIdAndDonoId(Long id, String donoId)`. Ordenação: `Sort` com allowlist. `@PreAuthorize` não age em chamada interna do mesmo bean.

## Java puro

```java
static DocumentBuilder xmlSeguro() throws ParserConfigurationException {
    DocumentBuilderFactory f = DocumentBuilderFactory.newInstance();
    f.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
    f.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
    f.setAttribute(XMLConstants.ACCESS_EXTERNAL_DTD, "");
    f.setAttribute(XMLConstants.ACCESS_EXTERNAL_SCHEMA, "");
    f.setXIncludeAware(false);
    f.setExpandEntityReferences(false);
    return f.newDocumentBuilder();
}

static Path caminhoSeguro(Path base, String nome) throws IOException {
    Path raiz = base.toRealPath();
    Path alvo = raiz.resolve(nome).toRealPath();
    if (!alvo.startsWith(raiz) || !Files.isRegularFile(alvo)) throw new AccessDeniedException("fora da área permitida");
    return alvo;
}

static String token() {
    byte[] b = new byte[32];
    new SecureRandom().nextBytes(b);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
}
```

Desserialização: JSON com tipos concretos. Enquanto existir `ObjectInputStream`, aplique `ObjectInputFilter` com allowlist terminada em `!*`.

## .NET

```csharp
builder.Services.AddAuthorizationBuilder()
    .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o => {
    o.Authority = cfg["Oidc:Authority"];
    o.TokenValidationParameters = new() {
        ValidateIssuer = true, ValidateAudience = true, ValidAudience = "minha-api",
        ValidateLifetime = true, ValidateIssuerSigningKey = true,
        ValidAlgorithms = ["RS256"], ClockSkew = TimeSpan.FromSeconds(30)
    };
});
```

`FromSqlInterpolated($"... {valor}")` ou `FromSql` parametrizam; `FromSqlRaw` com interpolação não. Propriedade: `Where(p => p.Id == id && p.DonoId == usuario)`. Entrada por `record` próprio, nunca a entidade. `BinaryFormatter` sai em favor de `System.Text.Json`.

## Go

```go
srv := &http.Server{Addr: ":8080", Handler: http.MaxBytesHandler(mux, 2<<20),
	ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 15 * time.Second, WriteTimeout: 30 * time.Second, IdleTimeout: 60 * time.Second}

row := db.QueryRowContext(ctx, `SELECT total FROM pedidos WHERE id = $1 AND dono_id = $2`, id, usuario)
```

Arquivos: `os.OpenRoot(base)` (Go 1.24+) confina inclusive symlinks. HTML: `html/template`. Token: `crypto/rand`. Processo: `exec.CommandContext(ctx, "/usr/bin/wc", "-l", "--", arq)`. Nunca descarte `err` de verificação.

## PHP

PDO com `prepare` e `PDO::ATTR_EMULATE_PREPARES => false`; `password_hash($s, PASSWORD_ARGON2ID)` com `password_needs_rehash`; `json_decode` no lugar de `unserialize`; `hash_equals`; Laravel com `$fillable`, `{{ }}`, Policies e `APP_DEBUG=false`.

## COBOL

```cobol
EXEC SQL
    SELECT TOTAL INTO :WS-TOTAL FROM PEDIDOS
     WHERE ID = :WS-ID AND CLIENTE = :WS-CLIENTE-AUTENTICADO
END-EXEC
IF SQLCODE NOT = 0 PERFORM NEGAR-ACESSO END-IF
```

Use variáveis host ou `PREPARE` com marcadores e `EXECUTE ... USING`. `CALL` dinâmico passa por `EVALUATE` com nomes constantes. Valide tamanho e classe (`NUMERIC`) antes do `MOVE`. A identidade vem do gateway por canal autenticado, não de campo do cliente.
