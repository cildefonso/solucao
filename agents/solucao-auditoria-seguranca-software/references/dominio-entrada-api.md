# Domínio: entrada, saída e APIs

Sumário: INJ (injeções) · WEB (navegador) · API (contratos e consumo) · ARQ (arquivos, SSRF e XML)

## INJ: injeções

- **INJ-01** [A05, CWE-89] {essencial} SQL usa parâmetros; nenhum valor externo é concatenado ou interpolado, inclusive em procedures e SQL dinâmico.
- **INJ-02** [A05, CWE-89] Identificadores dinâmicos (coluna, tabela, direção de ordenação) passam por allowlist, pois parâmetros não os protegem.
- **INJ-03** [A05, CWE-943] Consultas NoSQL rejeitam operadores e tipos vindos do cliente.
- **INJ-04** [A05, CWE-78, CWE-88] {essencial} Processos externos são chamados com lista de argumentos, sem shell, e com proteção contra argumento iniciado por `-`.
- **INJ-05** [A05, CWE-90, CWE-643] Filtros LDAP e XPath escapam ou parametrizam a entrada.
- **INJ-06** [A05, CWE-1336, CWE-917] {essencial} Entrada do usuário não é compilada como template nem como expressão (SSTI, SpEL, OGNL, EL).
- **INJ-07** [A05, CWE-95] {essencial} Não há `eval`, `new Function`, `exec` ou equivalente com dado externo.
- **INJ-08** [A08, CWE-502] {essencial} Desserialização de dado não confiável usa formato de dados puro, sem tipagem polimórfica aberta (`pickle`, `ObjectInputStream`, `BinaryFormatter`, YAML inseguro, `Id.CLASS`).
- **INJ-09** [A05, CWE-113] Cabeçalhos e redirecionamentos não recebem CR/LF nem valor externo sem validação.
- **INJ-10** [A05, CWE-1321] Mesclagem de objetos em JavaScript bloqueia `__proto__`, `constructor` e `prototype`.
- **INJ-11** [A10, CWE-1333] Expressões regulares aplicadas a entrada externa têm tempo linear ou limite de tamanho e de tempo.
- **INJ-12** [A05, CWE-20] {essencial, endpoint} Tipo, tamanho, formato e faixa são validados no servidor por allowlist, após canonicalização.
- **INJ-13** [A05, CWE-89] Dado armazenado continua não confiável ao ser reutilizado (injeção de segunda ordem).
- **INJ-14** [A05, CWE-1236] Exportações CSV e planilhas neutralizam células iniciadas por `=`, `+`, `-`, `@`, tabulação e CR.

## WEB: navegador

- **WEB-01** [A05, CWE-79] {essencial} Saída é codificada conforme o contexto (HTML, atributo, URL, JS, CSS); APIs que injetam HTML cru recebem somente conteúdo sanitizado por biblioteca mantida.
- **WEB-02** [A05, CWE-79] DOM não usa `location`, `postMessage`, `document.referrer` ou storage como origem de sinks perigosos.
- **WEB-03** [A05, CWE-79] Markdown, editor rico, SVG e HTML de e-mail são sanitizados no servidor ou imediatamente antes de renderizar.
- **WEB-04** [A01, CWE-601] Redirecionamentos e links aceitam somente destinos em allowlist e esquemas `https`/relativos.
- **WEB-05** [A02, CWE-693] {essencial} CSP sem `unsafe-inline` e `unsafe-eval` para scripts (nonce ou hash), com `object-src 'none'`, `base-uri` e `frame-ancestors`; considerar Trusted Types.
- **WEB-06** [A02, CWE-319] HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy` e `Permissions-Policy` são servidos, inclusive em páginas de erro.
- **WEB-07** [A02, CWE-942] {essencial} CORS usa allowlist exata; não reflete `Origin`, não aceita `null` nem sufixo frouxo, e não combina curinga com credenciais.
- **WEB-08** [A01, CWE-346] Receptores de `postMessage` validam `origin`; emissores definem destino exato.
- **WEB-09** [A08, CWE-353] Scripts de terceiros têm SRI ou são servidos localmente e constam do inventário.
- **WEB-10** [A02, CWE-540] Source maps, variáveis de build (`VITE_`, `NEXT_PUBLIC_`, `REACT_APP_`) e bundles não expõem segredo.
- **WEB-11** [A01, CWE-1021] Telas com ação sensível não podem ser enquadradas por terceiros.

## API: contratos, consumo e integrações

- **API-01** [A06, API4, CWE-770] {essencial, endpoint} Há limite de taxa, de tamanho de corpo, de página, de lote e de tempo de execução.
- **API-02** [A06, API4, CWE-770] GraphQL limita profundidade, complexidade, aliases e lote; introspecção em produção é decisão registrada.
- **API-03** [A06, API6, CWE-799] Fluxos sensíveis (cadastro, cupom, reserva, envio de SMS ou e-mail) têm proteção contra automação e custo abusivo.
- **API-04** [A10, CWE-209] {essencial} Erros não revelam stack trace, SQL, caminho, versão ou dado de outro usuário.
- **API-05** [A02, API8, CWE-436] `Content-Type` é exigido e validado; não há parser alternativo inesperado.
- **API-06** [A02, API9, CWE-1059] {essencial} Inventário de rotas confere com o exposto; versões antigas, debug e ambientes de teste estão desativados ou protegidos.
- **API-07** [A08, CWE-345] {essencial} Webhooks recebidos verificam assinatura sobre o corpo bruto, em tempo constante, com timestamp e proteção contra repetição.
- **API-08** [A06, CWE-837] Operações de escrita sensíveis são idempotentes e vinculam a chave ao usuário e ao conteúdo.
- **API-09** [A08, API10, CWE-346] Resposta de terceiro é validada como entrada; TLS, timeout, limite de tamanho e política de redirect estão definidos.
- **API-10** [A02, CWE-444] Proxy e backend interpretam requisições do mesmo modo (HTTP request smuggling, HTTP/2 para HTTP/1.1).
- **API-11** [A02, CWE-644] `Host` e `X-Forwarded-*` são aceitos somente do proxy confiável; não compõem links nem decisão de acesso.
- **API-12** [A02, CWE-525] Conteúdo autenticado não é cacheável por extensão ou caminho ambíguo (web cache deception) e a chave de cache inclui entradas que mudam a resposta.

## ARQ: arquivos, SSRF e XML

- **ARQ-01** [A01, API7, CWE-918] {essencial} Requisição a URL influenciada pelo usuário usa allowlist de destino, esquema e porta.
- **ARQ-02** [A01, API7, CWE-918] O IP efetivamente conectado é validado (redes privadas, loopback, link-local, IPv6 e formas alternativas), inclusive após redirect e nova resolução de DNS.
- **ARQ-03** [A01, CWE-918] Metadados de nuvem são inacessíveis à aplicação quando não necessários; em AWS, IMDSv2 obrigatório.
- **ARQ-04** [A06, CWE-434] {essencial} Upload valida tipo por conteúdo e extensão em allowlist, limita tamanho e gera nome no servidor.
- **ARQ-05** [A06, CWE-434] Arquivos ficam fora do webroot, sem execução, e são servidos de domínio separado ou com `Content-Disposition: attachment` e `nosniff`.
- **ARQ-06** [A01, CWE-22] {essencial} Caminho é canonicalizado e confinado ao diretório base, com tratamento de symlink.
- **ARQ-07** [A01, CWE-22, CWE-409] Descompactação rejeita caminho externo e symlink e limita tamanho, quantidade e razão de compressão.
- **ARQ-08** [A02, CWE-611, CWE-776] {essencial} Parsers XML desabilitam DTD e entidades externas, inclusive em SOAP, SAML, SVG e documentos Office.
- **ARQ-09** [A03, CWE-1395] Conversores de imagem, PDF e Office rodam atualizados e isolados, sem rede quando possível.
- **ARQ-10** [A06, CWE-400] Arquivos temporários têm nome imprevisível, permissão restrita, cota e remoção.

## Como verificar e onde se erra

- Comece pelo sink e volte até a origem. Um candidato de triagem só vira achado quando há caminho de dado não confiável até o sink, ou quando o requisito é violado independentemente de fluxo (por exemplo, CORS com credenciais refletindo origem).
- `raw`, `text()`, `nativeQuery` e `FromSqlRaw` não são falhas por si. Verifique se os valores são vinculados. `FromSqlInterpolated` parametriza; `FromSqlRaw($"...")` não.
- Frameworks escapam por padrão. O foco são as saídas do padrão: `|safe`, `th:utext`, `v-html`, `bypassSecurityTrust*`, `dangerouslySetInnerHTML`, `href` com valor do usuário.
- Validar URL com `startsWith` ou regex falha com `@`, redirect e DNS. Exija parsing e validação no momento da conexão.
- Limites podem estar no gateway. Se a configuração dele não está no escopo, registre `NAO_VERIFICADO` e diga qual arquivo falta, em vez de declarar ausência.
- Cabeçalhos de segurança podem vir do proxy ou da CDN. Aplique a mesma regra.
