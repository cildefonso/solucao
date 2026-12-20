# Receitas: acesso e identidade

Sumário: AUTZ · OBJ · AUTN · TOK · SESS

Formato: `**ID** {marcas} correção. **Prova:** teste.` Marcas: `codigo`, `config`, `banco`, `externo` (depende de alguém fora do código), `processo`, `quebra` (pode afetar clientes existentes).

## AUTZ: autorização e isolamento

- **AUTZ-01** {codigo} Exija identidade em middleware ou filtro global e autorização declarada por operação. Corrija no ponto comum, não handler por handler, e liste as exceções públicas em um só lugar. **Prova:** sem credencial recebe 401; autenticado sem permissão recebe 403; nada muda no banco nos dois casos.
- **AUTZ-02** {config, quebra} Ative negar por padrão: `anyRequest().denyAll()` ou `authenticated()` (Spring), `quarkus.security.jaxrs.deny-unannotated-endpoints=true`, `FallbackPolicy` (.NET), guard global (Nest), dependência no router raiz (FastAPI). Antes, inventarie rotas sem anotação para não derrubar as legítimas. **Prova:** teste que percorre todas as rotas registradas e falha se alguma fora da lista pública responder sem credencial.
- **AUTZ-03** {codigo} Crie política nomeada por capacidade (`pedidos:excluir`), não por `if papel ==` espalhado, e aplique a todas as rotas e versões que chegam à função. **Prova:** matriz papel × rota administrativa, com negação para cada papel comum.
- **AUTZ-04** {codigo, quebra} Retire tenant e usuário do corpo, da query e do header; leia do contexto autenticado. Se o campo precisa existir por compatibilidade, compare e rejeite divergência. **Prova:** token do tenant A com identificador do tenant B recebe 403 ou 404.
- **AUTZ-05** {banco, quebra} Torne o isolamento obrigatório no banco: RLS habilitada e forçada, contexto por transação (`SET LOCAL` ou `set_config(..., true)`), conta da aplicação sem propriedade da tabela nem `BYPASSRLS`. Veja `exemplos-banco.md`. **Prova:** conectado com a conta da aplicação, consulta sem contexto devolve zero linhas e com contexto A não enxerga B.
- **AUTZ-06** {config, codigo} Deixe a decisão na aplicação e use o gateway como reforço. Normalize o caminho uma vez, rejeite codificação dupla e `;`, e alinhe a correspondência de barra final. **Prova:** variações do caminho (`/admin/`, `/Admin`, `/%61dmin`) recebem a mesma negação.
- **AUTZ-07** {codigo} Separe a alteração de papel em operação própria, exija permissão específica, impeça agir sobre si mesmo e conceder acima do que se possui. **Prova:** usuário tenta elevar a si e conceder papel maior; ambos negados.
- **AUTZ-08** {codigo} Inclua na mensagem quem iniciou e o tenant, emitidos pelo servidor, e reavalie a permissão no consumo, pois ela pode ter sido revogada. **Prova:** mensagem de usuário desativado é recusada e vai para tratamento.
- **AUTZ-09** {codigo, config} Componha a chave com tenant, usuário ou hash de permissões; envie `Cache-Control: private, no-store` em resposta autenticada. Limpe o cache contaminado no deploy. **Prova:** A e B pedem o mesmo recurso em sequência e cada um recebe o seu.
- **AUTZ-10** {codigo} Reproduza no servidor a regra que só existe na tela; mantenha a da tela como usabilidade. **Prova:** chamada direta à API, sem a interface, é negada.
- **AUTZ-11** {codigo} Encurte o access token e verifique versão de permissão ou lista de revogação nas operações sensíveis; ao desativar, encerre sessões e refresh tokens. **Prova:** após revogar, a próxima chamada sensível falha dentro do prazo definido.
- **AUTZ-12** {codigo} Propague a identidade do usuário por troca de token (RFC 8693) ou contexto assinado e autorize no serviço de destino. **Prova:** serviço confiável chama em nome de usuário sem permissão e é negado.

## OBJ: objeto e propriedade

- **OBJ-01** {codigo} Coloque o dono na própria consulta (`WHERE id = ? AND dono_id = ?`) ou use RLS. Mude a assinatura do repositório para exigir o usuário, de modo que esquecer não compile ou falhe. Procure todos os `findById` equivalentes. **Prova:** B pede, altera e exclui objeto de A; recebe 404 e o registro permanece igual.
- **OBJ-02** {codigo} Busque o filho pela cadeia completa (`item` com `pedido_id` e `dono_id`), em uma consulta. **Prova:** item válido de outro pedido é recusado.
- **OBJ-03** {codigo, quebra} Use DTO de entrada com campos permitidos e rejeite desconhecidos; mapeie explicitamente para a entidade. **Prova:** enviar `papel`, `dono_id`, `status` ou `saldo` não altera o registro.
- **OBJ-04** {codigo, quebra} Use DTO de saída por perfil e deixe de serializar entidade. Retire campo só após confirmar que nenhum cliente legítimo depende dele. **Prova:** o conjunto exato de chaves da resposta é comparado por perfil.
- **OBJ-05** {codigo} Filtre por permissão na consulta que monta o lote e defina o comportamento: recusar tudo ou devolver só o permitido. **Prova:** lote misto não lê nem altera item alheio, inclusive em totais.
- **OBJ-06** {codigo} Autorize antes de assinar; escopo por objeto e método, validade de minutos, nome gerado no servidor. **Prova:** URL expirada, de outro objeto ou com outro método falha.
- **OBJ-07** {codigo, quebra} Responda 404 idêntico em corpo e estrutura para inexistente e proibido; registre a diferença só internamente. **Prova:** comparação das duas respostas.
- **OBJ-08** {codigo} Autorize no resolver ou na camada de dados que ele usa, e em cada `subscribe`; reavalie em conexão longa. **Prova:** alcançar o objeto por nó, campo aninhado e assinatura, todos negados.

## AUTN: autenticação

- **AUTN-01** {codigo, config} Limite por conta e por origem em armazenamento compartilhado, com atraso progressivo em vez de bloqueio fixo. Cubra login, MFA, recuperação e reenvio de código. Origem vem do proxy confiável. **Prova:** após N falhas recebe 429, também em outra instância; a vítima ainda consegue entrar por origem conhecida.
- **AUTN-02** {codigo, quebra} Mesma mensagem, código e custo: calcule um hash fictício quando a conta não existe e envie e-mail de modo assíncrono. **Prova:** respostas iguais e medianas de tempo próximas em muitas amostras.
- **AUTN-03** {codigo, quebra} Mínimo de 15 caracteres com fator único ou 8 com MFA, aceite ao menos 64, consulte lista de comprometidas (por prefixo de hash ou base local) e retire regras de composição e troca periódica. Aplique na próxima troca, sem invalidar todos. **Prova:** casos-limite de tamanho, Unicode, espaço e senha listada.
- **AUTN-04** {codigo} Gere 32 bytes aleatórios, guarde o hash, expire em minutos, consuma de forma atômica e encerre as sessões após a troca. Monte o link com base configurada, nunca com `Host`. Invalide os tokens antigos no deploy. **Prova:** reuso, expiração e duas requisições simultâneas: só uma passa; `Host` forjado não muda o link.
- **AUTN-05** {codigo, externo, quebra} Exija o fator no servidor em todos os caminhos e ofereça WebAuthn. Implante por grupos, com período de inscrição e recuperação segura. **Prova:** sessão sem segundo fator não chega a rota privilegiada por nenhuma via.
- **AUTN-06** {codigo} Exija autenticação recente, confirme o novo e-mail antes de trocar e avise o endereço antigo. **Prova:** sessão válida, porém antiga, é desafiada.
- **AUTN-07** {codigo, config} Feche a rota ou justifique-a na lista pública versionada e revisada. **Prova:** o teste de AUTZ-02 cobre a rota.
- **AUTN-08** {externo, codigo} Desative a conta padrão, troque a credencial e faça a instalação exigir uma própria. **Prova:** inicialização falha com o valor padrão.
- **AUTN-09** {externo, processo} Crie identidade por serviço, com dono, escopo mínimo e expiração; prefira federação a chave longa. Migre com as duas válidas por prazo curto. **Prova:** credencial antiga recusada e nova negada fora do escopo.
- **AUTN-10** {codigo, banco} Use `iss` + `sub` como chave, exija `email_verified` e peça login na conta existente antes de vincular. Revise vínculos já criados por e-mail. **Prova:** provedor com e-mail igual não verificado não entra na conta.

## TOK: tokens, OAuth 2.0 e OIDC

- **TOK-01** {codigo} Troque decodificação por verificação com algoritmo fixado na configuração e chave do tipo certo. **Prova:** recusa `alg: none`, assinatura alterada, e HS256 assinado com a chave pública.
- **TOK-02** {codigo, config, quebra} Valide `iss`, `aud`, `exp` e `nbf` com tolerância de até 60 segundos; confirme antes os valores reais dos tokens emitidos. **Prova:** um token errado por claim, todos com 401.
- **TOK-03** {codigo} Fixe a URL do JWKS na configuração, escolha a chave por `kid` somente dentro desse conjunto, com cache e limite de recarga. **Prova:** `jku` externo não gera requisição; `kid` com caminho ou SQL é só "não encontrado".
- **TOK-04** {codigo, quebra} Aceite apenas access token com audiência da API e, quando houver, `typ: at+jwt`. **Prova:** ID token válido do mesmo emissor recebe 401.
- **TOK-05** {codigo, externo, quebra} Use biblioteca mantida com PKCE `S256`, `state` e `nonce` vinculados à sessão; registre redirect exato no provedor e desative Implicit e ROPC. **Prova:** callback com `state` trocado, sem `code_verifier` ou com redirect alterado falha.
- **TOK-06** {codigo} Rotacione a cada uso, guarde hash e família; reuso revoga a família. Tolere repetição de rede em janela de segundos. **Prova:** reutilizar um refresh antigo derruba a família.
- **TOK-07** {codigo, quebra} Mova para BFF com cookie `HttpOnly`, o que passa a exigir SESS-04. Remova o valor antigo do storage na atualização. **Prova:** após login, `localStorage` e `sessionStorage` sem token.
- **TOK-08** {codigo, config} Passe a credencial em header ou corpo, filtre parâmetros no log do proxy e envie `Referrer-Policy`. Revogue o que já foi registrado. **Prova:** sentinela enviada não aparece em log, URL nem telemetria.
- **TOK-09** {externo, codigo} Gere 32 bytes aleatórios por ambiente no cofre, ou migre para chave assimétrica. Na troca, aceite as duas por no máximo a vida do token; se houve exposição, corte a antiga na hora. **Prova:** início falha com segredo curto; token da chave antiga é recusado.

## SESS: sessões

- **SESS-01** {config} `HttpOnly`, `Secure`, `SameSite=Lax` ou `Strict`, `Path=/`, sem `Domain`, nome `__Host-`. Trocar o nome encerra as sessões: planeje. **Prova:** atributos no `Set-Cookie` de login, renovação e logout, atrás do proxy.
- **SESS-02** {codigo} Regenere o identificador no login e na elevação, copiando só o necessário. **Prova:** identificador anterior ao login não vale depois.
- **SESS-03** {codigo, config} Controle inatividade e limite absoluto no servidor e apague a sessão no logout. **Prova:** cookie copiado antes do logout recebe 401; relógio simulado cobre as duas expirações.
- **SESS-04** {codigo, quebra} Reative a proteção do framework, envie token no frontend e transforme `GET` que altera em `POST`. Desligar só é aceitável em API que ignora cookies. **Prova:** POST sem token ou de outra origem recebe 403 e nada muda.
- **SESS-05** {codigo} Compare `Origin` com allowlist antes do upgrade e revalide a sessão por temporizador ou evento. **Prova:** origem estranha não abre conexão; sessão revogada derruba a existente.

## Cuidados do domínio

- Corrija autorização **no ponto mais baixo que todas as rotas atravessam**. Um `if` no handler denunciado deixa as outras portas abertas.
- Todo teste de negação verifica também o **estado depois**: 403 com gravação já feita continua sendo falha.
- Teste de RLS com superusuário ou dono da tabela passa sem provar nada. Use a conta da aplicação.
- Fail closed em identidade derruba usuários se a configuração estiver errada. Implante com observação da taxa de 401/403 e plano de volta que não reabra a falha.
