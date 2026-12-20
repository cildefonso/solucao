# Receitas: segredos, criptografia e dados pessoais

Sumário: SEG · CRI · LGPD · sequência de segredo exposto · migração de senhas e chaves. Formato e marcas como em `receitas-acesso-identidade.md`.

## SEG: segredos

- **SEG-01** {externo, codigo} Siga a sequência de segredo exposto, abaixo. No código, leia do ambiente ou cofre, sem valor padrão. **Prova:** scanner no commit final sem ocorrências e confirmação de revogação pelo responsável.
- **SEG-02** {externo, processo} Revogue. Reescrever histórico é opcional, coordenado e posterior, porque clones, forks e caches permanecem. **Prova:** confirmação de revogação; se houve reescrita, novo scan em clone limpo.
- **SEG-03** {config, externo} Cofre ou secret da plataforma, identidade da carga com leitura só do que usa, registro de acesso. **Prova:** outra identidade não lê; a aplicação inicia.
- **SEG-04** {codigo, quebra} Valide na inicialização: presente, tamanho mínimo, diferente dos exemplos; em produção, encerre com mensagem que não mostra o valor. **Prova:** início falha com ausente, vazio, curto e o valor do exemplo.
- **SEG-05** {codigo, config} Tipo que se oculta ao virar texto (`SecretStr`, `Sensitive`), filtro no logger como segunda barreira e segredo por arquivo ou stdin, não por argumento. Revogue o que já foi registrado. **Prova:** sentinela falsa passada por erro e log não aparece.
- **SEG-06** {processo, externo} Aceite duas versões durante a troca, automatize e separe por ambiente e serviço. **Prova:** ensaio de rotação sem indisponibilidade, registrado.
- **SEG-07** {codigo, externo} Passe a operação privilegiada ao backend e revogue a chave distribuída. Versões antigas do app deixam de funcionar: planeje a atualização. **Prova:** busca no pacote final.

## CRI: criptografia

- **CRI-01** {codigo, banco} Argon2id com ao menos 19 MiB, 2 iterações e paralelismo 1, subindo conforme o hardware. Alternativas: scrypt (N=2^17, r=8, p=1) ou PBKDF2-HMAC-SHA-256 com 600 mil iterações quando FIPS for exigido; bcrypt só em legado. Migre como descrito abaixo. **Prova:** hash antigo ainda entra e é atualizado; senha errada falha; parâmetros conferidos no texto do hash.
- **CRI-02** {codigo} `secrets`, `crypto.randomBytes`, `SecureRandom`, `RandomNumberGenerator`, `crypto/rand`; ao menos 128 bits para token. Invalide os já emitidos. **Prova:** teste substitui a fonte segura e confirma o uso; formato e tamanho corretos.
- **CRI-03** {codigo, banco, quebra} Use biblioteca de alto nível (Tink, libsodium, Fernet) ou AES-256-GCM com formato versionado. Leia o antigo, grave o novo, recifre e remova o leitor antigo. **Prova:** alterar um byte causa falha; dado legado é lido e regravado.
- **CRI-04** {codigo, banco} Nonce aleatório de 96 bits por operação, com rotação antes de 2^32 usos, ou contador persistente. Se houve repetição, trate a chave como comprometida. **Prova:** cifrar duas vezes o mesmo texto gera saídas diferentes.
- **CRI-05** {externo, config} Chave de dados cifrada por chave mestra no KMS, uma por finalidade, com identificador da versão junto ao dado. **Prova:** decifra versão antiga e nova; identidade de outro serviço é negada.
- **CRI-06** {config, codigo, quebra} Remova o desvio e **instale a CA interna** no repositório de confiança. Em banco, use verificação completa (`sslmode=verify-full`). **Prova:** certificado de CA desconhecida, expirado e com outro nome falham; o correto conecta.
- **CRI-07** {config, quebra} Perfil atual no balanceador e no servidor, mínimo TLS 1.2. Verifique clientes antigos nos logs antes. **Prova:** negociação em 1.0 e 1.1 falha; 1.2 e 1.3 funcionam.
- **CRI-08** {codigo} `hmac.compare_digest`, `crypto.timingSafeEqual` com tamanhos iguais, `MessageDigest.isEqual`, `CryptographicOperations.FixedTimeEquals`, `subtle.ConstantTimeCompare`. **Prova:** igual, diferente e tamanho diferente, sem exceção.
- **CRI-09** {config, externo} Ative na plataforma, com chave gerenciada; alguns recursos exigem recriação ou cópia. Cifre também backup e réplica. **Prova:** regra de IaC e conexão sem TLS recusada.
- **CRI-10** {externo, config} Gere novo par (P-256, Ed25519 ou RSA de 3072 bits), publique as duas chaves e retire a antiga após o prazo. **Prova:** chave nova aceita e antiga recusada depois da janela.
- **CRI-11** {processo} Liste algoritmo, uso, dono e prazo de sigilo; centralize em uma camada; priorize troca de chaves híbrida (X25519MLKEM768) onde houver suporte. **Prova:** teste de arquitetura impede uso direto fora da camada.

## LGPD: proteção de dados

- **LGPD-01** {processo} Gere o inventário a partir de modelos, logs e integrações e valide com o encarregado. **Prova:** campo pessoal novo sem classificação falha no CI.
- **LGPD-02** {codigo, quebra} DTO mínimo e mascaramento no servidor; valor completo só em operação própria, com permissão e registro. **Prova:** resposta comum traz CPF mascarado; a revelação exige permissão e gera evento.
- **LGPD-03** {codigo, config} Registre identificador interno em vez do dado, com allowlist de campos e filtro na ferramenta de erros. Trate os logs já gravados com o encarregado. **Prova:** CPF sintético sentinela não chega a nenhum coletor.
- **LGPD-04** {codigo, quebra} Mova para corpo ou identificador opaco e limpe logs e histórico do proxy. **Prova:** URLs geradas sem o campo.
- **LGPD-05** {codigo} Permissão própria, volume máximo, finalidade informada, registro e alerta. **Prova:** papel comum é negado; exportação cria evento com quantidade.
- **LGPD-06** {codigo, banco, processo} Rotina idempotente com prazos aprovados pelo jurídico, propagada a índice, cache, arquivo e base vetorial; backup expira por ciclo, com reaplicação após restaurar. **Prova:** registro vencido some de todos os destinos; retenção legal é respeitada. Comece em modo de simulação.
- **LGPD-07** {codigo, processo} Fluxos autenticados de acesso, correção, portabilidade e eliminação, com prazo e trilha. **Prova:** exportação traz só os dados do titular.
- **LGPD-08** {processo, externo} Dados sintéticos por gerador; elimine as cópias reais existentes. **Prova:** verificação automática procura CPFs válidos nas bases de teste.
- **LGPD-09** {processo, externo} Registre operador, finalidade, país, retenção e contrato; desligue o que não é necessário. **Prova:** allowlist de saída corresponde ao registro.
- **LGPD-10** {codigo, processo} Garanta trilha capaz de responder quem, o quê, quantos e quando, e ensaie o procedimento. **Prova:** simulação produz a lista de titulares afetados.
- **LGPD-11** {codigo, processo} Separe a chave de reversão, agregue ou generalize, e trate o resultado como dado pessoal até avaliação contrária. **Prova:** medida de unicidade por combinação de campos abaixo do limite acordado.
- **LGPD-12** {processo} Encaminhe ao encarregado; no código, aplique padrão protetivo e revisão humana da decisão. **Prova:** decisão automatizada registra critérios e permite contestação.

## Sequência de segredo exposto

1. **Conter:** peça ao responsável que revogue ou restrinja agora. Você não usa, não testa e não repete o valor.
2. **Substituir:** nova credencial, escopo menor, entregue direto no cofre, nunca pela conversa.
3. **Investigar:** quem tem acesso verifica os registros de uso desde a primeira exposição. Uso estranho vira incidente.
4. **Corrigir o código:** leitura do cofre, SEG-04 e remoção do valor.
5. **Prevenir:** scanner no pre-commit e bloqueio no push.
6. **Histórico:** decida depois, com aviso a todos que têm clone. Push forçado exige aprovação específica.

Ordem importa: remover do código antes de revogar anuncia o segredo e não o desativa.

## Migrar senhas sem forçar troca

1. Guarde algoritmo e parâmetros junto ao hash. Aumente a coluna se necessário.
2. No login bem-sucedido, verifique no formato antigo e regrave no novo.
3. Se o antigo é rápido (MD5, SHA), não espere: embrulhe todos de imediato (`argon2id(hash_antigo)`) e desembrulhe no login.
4. Após prazo definido, exija recuperação de quem não voltou e apague o caminho antigo.

Se a base vazou, o caminho é troca obrigatória, não migração gradual.

## Trocar chave com dados existentes

Versione o formato (`v2:kid:nonce:dados`), implante leitura dupla, depois escrita nova, recifre em lotes retomáveis, confira a contagem e só então retire a chave antiga. Faça cópia verificada antes. Perder a chave é perder o dado.
