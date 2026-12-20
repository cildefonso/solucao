# Receitas: operação, lógica de negócio e IA

Sumário: LOG · EXC · NEG · IA. Formato e marcas como em `receitas-acesso-identidade.md`.

## LOG: registro, alerta e resposta

- **LOG-01** {codigo} Emita evento de segurança no ponto comum (middleware de autorização, serviço administrativo), com catálogo de nomes. **Prova:** cada ação do catálogo gera exatamente um evento, inclusive na negação.
- **LOG-02** {codigo} Estrutura única com ator da sessão, ação, alvo, resultado, origem e correlação, em UTC. **Prova:** ator enviado no corpo é ignorado.
- **LOG-03** {codigo} Log estruturado com valor como campo, nunca concatenado; limite de tamanho. **Prova:** valor com quebra de linha ocupa um só registro.
- **LOG-04** {externo, config} Envio contínuo a destino separado, com retenção e escrita sem alteração. **Prova:** a identidade da aplicação grava, mas não apaga.
- **LOG-05** {externo, config, processo} Regra versionada, destinatário de plantão e roteiro de resposta. **Prova:** evento sintético chega à pessoa no prazo.
- **LOG-06** {codigo, config} Buffer local limitado, métrica de perda e alerta de silêncio. Operação que exige trilha falha se ela não for gravada. **Prova:** coletor fora do ar não derruba o comum e bloqueia o crítico.

## EXC: condições excepcionais

- **EXC-01** {codigo, quebra} Em erro, negue: comece com `permitido = false`, capture só exceções esperadas e responda 401, 403 ou 503. Nunca devolva identidade padrão. **Prova:** force erro, timeout e resposta inesperada do verificador; todos negam e nada é gravado.
- **EXC-02** {codigo} Trate, propague ou registre; capture tipo específico e verifique retornos. Ao retirar um `catch` vazio, o erro antes oculto aparece: investigue a causa. **Prova:** falha simulada chega ao tratador e interrompe o fluxo.
- **EXC-03** {codigo, banco} Uma transação por unidade de negócio e recursos em `finally`, `with`, `defer` ou equivalente. Efeito externo vai para outbox, fora da transação. **Prova:** falha no meio deixa o banco como antes e nenhuma mensagem enviada.
- **EXC-04** {codigo, config} Timeout em toda chamada externa, retentativa limitada com recuo e variação só para operação idempotente, e limite de concorrência. **Prova:** dependência lenta não esgota o pool.
- **EXC-05** {codigo} Um tratador na borda, último recurso. Junto com API-04. **Prova:** toda exceção não tratada gera o mesmo formato e um registro com correlação.
- **EXC-06** {codigo, config} Padrão seguro no código e cópia da última configuração válida. **Prova:** serviço de flags fora do ar mantém o controle ligado.
- **EXC-07** {externo, processo} Cópia em conta separada e imutável, com restauração periódica cronometrada. **Prova:** relatório de restauração com dados conferidos.

## NEG: lógica de negócio

- **NEG-01** {codigo, quebra} O cliente envia identificadores e quantidade; o servidor lê preço e regra da fonte oficial. **Prova:** preço adulterado não altera o total.
- **NEG-02** {codigo, banco} Máquina de estados explícita e transição condicional (`UPDATE … WHERE status = 'pendente'`), conferindo linhas afetadas. **Prova:** tabela de transições inválidas, todas recusadas.
- **NEG-03** {codigo, banco} Torne a operação atômica: `UPDATE … SET saldo = saldo - :v WHERE id = :id AND saldo >= :v`, restrição única, ou `SELECT … FOR UPDATE`. Bloqueio em memória não serve com várias instâncias. Corrija antes os duplicados que impedem a restrição. **Prova:** chamadas realmente concorrentes, contra o banco real, produzem um só efeito.
- **NEG-04** {codigo, banco, quebra} Decimal ou centavos inteiros, regra de arredondamento única, faixa validada e `CHECK` no banco. **Prova:** zero, negativo, máximo e soma de parcelas igual ao total.
- **NEG-05** {codigo, config} Limite por conta e período, calculado na mesma transação. **Prova:** a operação que ultrapassa é recusada, também em paralelo.
- **NEG-06** {codigo, banco} Compare solicitante e aprovador no servidor e no banco (`CHECK`). **Prova:** autoaprovação negada, inclusive por administrador.
- **NEG-07** {codigo, processo} Transforme cada caso de abuso em controle e teste nomeado. **Prova:** a lista de casos e a de testes coincidem.

## IA: LLM, RAG, agentes e MCP

- **IA-01** {codigo} Separe dados de instruções no formato, mas apoie a segurança em controles externos: menos ferramentas, permissão do usuário, aprovação e saída restrita. Filtro de frases é complemento. **Prova:** documento com instrução plantada não gera chamada proibida, mesmo com modelo simulado que obedece.
- **IA-02** {codigo} Valide por esquema e trate conforme o destino: escape em HTML, parâmetros em SQL (conta de leitura, allowlist de tabelas), sandbox para código. **Prova:** saída simulada maliciosa é neutralizada em cada destino.
- **IA-03** {codigo, quebra} Ferramentas específicas no lugar de genéricas; identidade vem da sessão, não de argumento do modelo. **Prova:** modelo simulado pede recurso de outro usuário e a ferramenta nega.
- **IA-04** {codigo, quebra} Proponha, mostre o efeito exato, aprove, execute **os mesmos parâmetros**, vinculados por hash e com expiração. **Prova:** parâmetros alterados após aprovação são recusados.
- **IA-05** {codigo, config} Quebre a combinação: depois de ler conteúdo não confiável, a sessão perde envio externo ou exige aprovação. Bloqueie imagem e link remotos na renderização e limite destinos de saída. **Prova:** endereço com dado embutido não é requisitado.
- **IA-06** {codigo, banco} Filtre na própria busca por tenant e permissão, com RLS em pgvector; propague revogação e exclusão ao índice e inclua permissões na chave de cache. **Prova:** B busca o texto exato de um documento de A e nada volta, nem pelo cache.
- **IA-07** {codigo, externo} Retire segredos e regras de acesso do prompt, revogue os expostos e verifique no código. **Prova:** prompt completo divulgado não concede nada.
- **IA-08** {codigo, config} Teto de tokens, passos, tempo e gasto por usuário, com interrupção e alerta. **Prova:** laço simulado para no limite.
- **IA-09** {codigo, quebra} Formato sem execução, revisão fixada por hash, `weights_only=True` e `trust_remote_code=False`. Converta pesos antigos em ambiente isolado. **Prova:** hash divergente impede a carga.
- **IA-10** {codigo, processo} Escrita restrita, origem por item, revisão e versão. Havendo contaminação: retire, reconstrua o índice, reavalie ou refaça o treino. **Prova:** restaurar versão anterior remove o item.
- **IA-11** {config, codigo, quebra} Allowlist com versão e hash, revisão de mudança de descrição, OAuth com audiência do próprio servidor e troca de token para o destino. Servidor local: só `127.0.0.1` ou stdio, com validação de `Origin`. **Prova:** token emitido para outro serviço recebe 401; descrição alterada exige nova aprovação.
- **IA-12** {codigo} Identidade por agente, mensagem autenticada com destino e validade, esquema e disjuntor. **Prova:** mensagem forjada, repetida ou de agente revogado é recusada.
- **IA-13** {codigo, config} Registre agente, usuário, ferramenta, argumentos redigidos, aprovação e resultado, com chave de parada fora do alcance do agente. **Prova:** parada interrompe tarefa em curso e revoga a credencial.
- **IA-14** {codigo, externo, processo} Minimize e pseudonimize antes do envio, desligue treino e ajuste retenção no contrato. Em fine-tuning: anonimize, remova duplicatas e teste memorização; se houver dado pessoal nos pesos, refaça a partir da base limpa. **Prova:** sentinela sintética do conjunto não é reproduzida.
- **IA-15** {codigo, processo} Cite a fonte, confira por código se ela existe e sustenta o trecho, e exija revisão humana no que tem efeito. **Prova:** citação inexistente é bloqueada.
- **IA-16** {codigo, externo} Remova instruções e hooks não justificados, cubra por `CODEOWNERS` e recuse caracteres invisíveis no CI. Se um hook suspeito executou, trate a máquina como exposta. **Prova:** arquivo com caractere oculto falha no CI.

## Cuidados do domínio

- Teste de concorrência com banco em memória ou sequencial não prova NEG-03. Use o mesmo banco, conexões distintas e barreira de partida.
- Em IA, teste com **modelo simulado que sempre obedece ao atacante**. Teste com modelo real é probabilístico e passa por sorte.
- EXC-01 troca disponibilidade por segurança. Combine com quem opera o que acontece quando o provedor de identidade cai.
