# Receitas: entrada, saída e APIs

Sumário: INJ · WEB · API · ARQ. Formato e marcas como em `receitas-acesso-identidade.md`.

## INJ: injeções

- **INJ-01** {codigo} Vincule valores por parâmetro do driver ou ORM. Escapar à mão não é correção. Em `LIKE`, escape `%` e `_` no valor e vincule mesmo assim; em lista, gere um marcador por item. **Prova:** texto com aspas é tratado como literal: devolve zero linhas, sem erro e sem linhas extras.
- **INJ-02** {codigo} Mapeie a opção recebida para um identificador constante (`{"data": "criado_em"}`) e recuse o resto. **Prova:** valor fora do mapa recebe 400; cada opção válida funciona.
- **INJ-03** {codigo} Exija tipo primitivo por esquema, construa o filtro no servidor e desative operadores de código. **Prova:** objeto no lugar de texto recebe 400.
- **INJ-04** {codigo} Prefira biblioteca ao processo externo. Se inevitável: lista de argumentos, sem shell, executável por caminho fixo, `--` antes de valores, timeout e ambiente mínimo. **Prova:** metacaracteres chegam como um único argumento; valor com `-` inicial não vira opção.
- **INJ-05** {codigo} Use a função de escape da biblioteca para filtro e, separadamente, para DN; em XPath, variáveis. **Prova:** `*` e parênteses são literais.
- **INJ-06** {codigo, quebra} Template é constante do projeto e o dado entra como variável. Se o usuário precisa editar modelos, use linguagem sem lógica (substituição por allowlist de campos), não sandbox de motor completo. **Prova:** expressão do motor aparece literalmente na saída.
- **INJ-07** {codigo} Substitua por parser próprio para o caso: `json.loads`, mapa de funções permitidas, avaliador aritmético com gramática fechada. **Prova:** expressão válida funciona; chamada de função é recusada.
- **INJ-08** {codigo, quebra} Migre para JSON ou Protobuf com esquema. Dados antigos: conversor único, isolado, e remoção do leitor antigo. Enquanto houver, aceite só conteúdo com HMAC verificado **antes** de desserializar. **Prova:** payload no formato antigo é recusado sem instanciar nada.
- **INJ-09** {codigo} Use a API de header do framework e rejeite caracteres de controle. **Prova:** CR e LF no valor geram 400 e nenhum header novo.
- **INJ-10** {codigo} Valide por esquema fechado, use `Map` ou `Object.create(null)` e atualize a biblioteca de mesclagem. **Prova:** após a entrada com `__proto__`, `({}).x` segue `undefined`.
- **INJ-11** {codigo} Reescreva sem quantificadores aninhados ou sobrepostos, limite o tamanho antes e, se possível, use motor linear (RE2) ou timeout nativo. **Prova:** entrada longa quase válida termina abaixo de um teto folgado; casos válidos iguais aos de antes.
- **INJ-12** {codigo, quebra} Esquema na borda com tipo, tamanho, faixa e recusa de campo extra. Canonicalize antes. Verifique os dados reais para não recusar nome legítimo. **Prova:** limites, um acima, tipo trocado, Unicode e campo extra.
- **INJ-13** {codigo} Trate o valor lido do banco como entrada e parametrize também o segundo uso. **Prova:** gravar texto com aspas e executar a rotina que o reutiliza.
- **INJ-14** {codigo, quebra} Prefixe com apóstrofo as células de texto que começam por caractere de fórmula e use biblioteca CSV. Não aplique a números negativos legítimos: trate-os como tipo numérico. **Prova:** abrir o arquivo mostra o texto; `-10` numérico segue número.

## WEB: navegador

- **WEB-01** {codigo} Volte ao escape padrão (`textContent`, interpolação). Se HTML é requisito, sanitize com biblioteca mantida e allowlist pequena, no ponto de saída. Valide também o esquema de URL em `href` e `src`. **Prova:** marcação enviada aparece como texto; no caso rico, atributos de evento somem e o formato permitido fica.
- **WEB-02** {codigo} Troque o sink (`innerHTML` → `textContent`, `eval` → parser) e valide a origem. **Prova:** teste de navegador com fragmento malicioso não cria elemento.
- **WEB-03** {codigo} Markdown sem HTML cru, depois sanitização; SVG enviado vira `<img>` de domínio separado ou é rasterizado. Ressanitize o conteúdo já salvo. **Prova:** documento com script, evento e `javascript:` sai limpo.
- **WEB-04** {codigo} Prefira identificador de destino a URL. Caso contrário, interprete com parser e compare a origem final com a base. **Prova:** `//x.test`, `/\x.test`, `https://ok@x.test` e `javascript:` voltam à página padrão.
- **WEB-05** {config, quebra} Implante em `Report-Only`, colete violações, mova scripts inline para arquivo ou nonce e só então aplique. Base: `default-src 'self'; script-src 'self' 'nonce-…'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`. Nonce novo por resposta, sem cache. **Prova:** header presente, nonce muda e a página principal funciona sem violação.
- **WEB-06** {config, quebra} Aplique no proxy, em todas as respostas. HSTS começa curto e cresce; `includeSubDomains` e `preload` só com todos os subdomínios em HTTPS, pois são difíceis de desfazer. **Prova:** headers em 200, 302, 404 e 500.
- **WEB-07** {config, quebra} Lista exata de origens por ambiente, `Vary: Origin`, credenciais só se necessário. **Prova:** origem válida aceita; `null`, sufixo parecido e subdomínio estranho não recebem o header.
- **WEB-08** {codigo} Compare `event.origin` por igualdade, valide o formato e envie com destino explícito. **Prova:** mensagem de outra origem é ignorada.
- **WEB-09** {codigo} Sirva localmente ou fixe versão com `integrity` e `crossorigin`. Script que muda sem versão não aceita SRI: isole ou troque. **Prova:** verificação no build compara hash.
- **WEB-10** {codigo, externo} Mova o uso para o servidor e **revogue o segredo**, porque ele já foi distribuído. Restrinja source maps à ferramenta de erros. **Prova:** busca no bundle final sem ocorrências.
- **WEB-11** {config} `frame-ancestors` na CSP e `X-Frame-Options` para legado. **Prova:** header na tela sensível.

## API: contratos, consumo e integrações

- **API-01** {codigo, config, quebra} Combine limite de taxa por identidade, corpo máximo, página máxima e timeout. Meça o uso real antes de fixar. **Prova:** um acima do limite recebe 429, 413 ou 400; o uso normal passa.
- **API-02** {codigo} Limite profundidade, custo, aliases e lote; em API própria, prefira operações persistidas. **Prova:** consulta acima do limite é recusada antes de executar resolvers.
- **API-03** {codigo, config} Cota por conta, dispositivo e destino, atrito progressivo e teto diário de gasto com alerta. **Prova:** repetição esgota a cota; o contador é compartilhado.
- **API-04** {codigo, config} Tratador global com mensagem genérica e código de correlação; detalhe só no log interno. **Prova:** exceção forçada não revela classe, SQL ou caminho.
- **API-05** {codigo, quebra} Declare os tipos aceitos por rota e responda 415 ao resto. **Prova:** JSON enviado como formulário é recusado.
- **API-06** {config, codigo, quebra} Remova a rota morta. Versão antiga em uso: meça, avise com header `Sunset` e iguale os controles enquanto existir. **Prova:** teste compara rotas registradas com o contrato.
- **API-07** {codigo, externo} HMAC sobre o corpo **bruto**, comparação em tempo constante, janela de minutos e ID já processado em armazenamento com expiração. **Prova:** corpo alterado, assinatura ausente, horário antigo e repetição são recusados.
- **API-08** {codigo, banco} Tabela com restrição única em (usuário, chave), hash do corpo e resposta salva. **Prova:** duas chamadas simultâneas geram um efeito; mesma chave com outro corpo recebe 409 ou 422.
- **API-09** {codigo} Cliente único com timeout, limite de bytes, sem redirect automático e validação por esquema. **Prova:** servidor simulado lento, gigante, malformado e com redirect.
- **API-10** {config, externo} Atualize proxy e servidor, rejeite requisição ambígua (`Content-Length` com `Transfer-Encoding`) e use HTTP/2 até a origem quando houver suporte. **Prova:** requisição ambígua recebe 400 em ambiente de teste isolado.
- **API-11** {config, codigo} Configure hosts permitidos e a quantidade ou rede exata de proxies; URL pública vem da configuração. **Prova:** `Host` e `X-Forwarded-For` forjados não mudam link nem limite.
- **API-12** {config} `no-store` em conteúdo autenticado; a CDN decide por header da origem, não por extensão; inclua na chave o que altera a resposta. **Prova:** `/conta/x.css` autenticado não fica em cache.

## ARQ: arquivos, SSRF e XML

- **ARQ-01** {codigo, quebra} Prefira identificador de destino configurado. Se a URL é do usuário, aceite `https`, porta 443 e hosts em allowlist. **Prova:** esquema, porta e host fora da lista são recusados sem conexão.
- **ARQ-02** {codigo, config} Resolva, valide **todos** os IPs, conecte ao IP validado mantendo o nome no TLS e repita a cada redirect. Reforce com firewall de saída. Veja `exemplos-python.md` e `exemplos-node.md`. **Prova:** loopback, rede privada, link-local, IPv6 mapeado, formato decimal e redirect para interno falham.
- **ARQ-03** {config, externo} Exija IMDSv2 com limite de salto 1 e bloqueie o endereço de metadados na rede. Confirme antes se algum SDK antigo depende da versão 1. **Prova:** política no IaC e acesso negado a partir do contêiner.
- **ARQ-04** {codigo, quebra} Limite tamanho durante a leitura, confira assinatura e extensão em allowlist, gere o nome e, para imagem, recodifique. **Prova:** conteúdo e extensão divergentes, arquivo acima do limite e nome com `../`.
- **ARQ-05** {config, codigo} Armazenamento privado fora do webroot e entrega por domínio separado, com `attachment` e `nosniff`. Mova os arquivos existentes. **Prova:** HTML enviado é baixado, não renderizado.
- **ARQ-06** {codigo} Resolva o caminho real e verifique que está **dentro** da base por relação de caminho, não por prefixo de texto. Melhor ainda: busque por ID. **Prova:** `../`, caminho absoluto, `base-outra` e symlink falham.
- **ARQ-07** {codigo} Valide cada entrada, recuse links, e conte bytes **lidos**, não os declarados. Use `filter="data"` em `tarfile`. **Prova:** entrada com `../`, symlink, excesso de itens e de expansão.
- **ARQ-08** {codigo, config} Proíba DTD; se necessário, desligue entidades externas e resolvedor. Configure cada fábrica, pois as opções não se propagam. **Prova:** documento com DTD falha e o XML de negócio continua aceito.
- **ARQ-09** {config, codigo} Atualize e execute em contêiner sem rede, usuário comum, limites de CPU, memória e tempo. **Prova:** arquivo corrompido falha só no isolamento; a chamada expira.
- **ARQ-10** {codigo} API segura de temporário, permissão restrita, remoção em `finally` e limpeza periódica. **Prova:** após sucesso e erro, o diretório fica vazio.

## Cuidados do domínio

- Corrija no **sink**. Validação de entrada ajuda, mas sozinha falha no próximo caminho que chega ao mesmo ponto.
- Nos testes, use valores inofensivos que mostram tratamento literal (aspas, `{{7*7}}`, `<b>x</b>`). Não escreva exploit funcional.
- Depois de XSS armazenado ou upload perigoso, o **dado já gravado** continua lá. Inclua a limpeza no plano.
- Limites e CSP quebram uso legítimo quando definidos no escuro. Observe primeiro, aplique depois.
