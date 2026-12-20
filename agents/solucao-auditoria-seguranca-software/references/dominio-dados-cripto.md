# Domínio: segredos, criptografia e dados pessoais

Sumário: SEG (segredos) · CRI (criptografia) · LGPD (proteção de dados)

## SEG: segredos

- **SEG-01** [A07, CWE-798] {essencial} Não há segredo em código, configuração versionada, imagem, documentação, exemplo ou teste.
- **SEG-02** [A07, CWE-540] O histórico Git em escopo foi analisado com saída redigida; refs não disponíveis (clone raso, branches ausentes) constam como limitação.
- **SEG-03** [A02, CWE-522] {essencial} Segredos são injetados em runtime por cofre ou mecanismo da plataforma, com acesso mínimo e trilha de acesso.
- **SEG-04** [A02, CWE-1188] {essencial} A aplicação não inicia em produção com segredo ausente, vazio, padrão ou de exemplo.
- **SEG-05** [A09, CWE-532] Segredos não aparecem em log, erro, telemetria, linha de comando ou dump.
- **SEG-06** [A07, CWE-324] Há rotação e revogação definidas, com segredos distintos por ambiente e por serviço.
- **SEG-07** [A02, CWE-522] Segredos no cliente (web, mobile, desktop) são tratados como públicos; nenhum dá acesso privilegiado.

## CRI: criptografia

- **CRI-01** [A04, CWE-916] {essencial} Senhas usam função dedicada com salt único e custo calibrado: Argon2id de preferência; scrypt, bcrypt (atenção ao limite de 72 bytes) ou PBKDF2 quando a plataforma ou a norma exigir.
- **CRI-02** [A04, CWE-338] {essencial} Tokens, códigos e chaves vêm de gerador criptográfico.
- **CRI-03** [A04, CWE-327] {essencial} Cifra é autenticada (AES-GCM, ChaCha20-Poly1305); não há ECB, DES, 3DES, RC4, nem MD5 ou SHA-1 em função de segurança.
- **CRI-04** [A04, CWE-323] Nonce ou IV nunca se repete com a mesma chave; há limite de uso ou rotação.
- **CRI-05** [A04, CWE-321] Chaves ficam em KMS ou HSM, separadas por ambiente e finalidade, com versão e rotação.
- **CRI-06** [A04, CWE-295] {essencial} Certificado e hostname são validados em todo cliente TLS, inclusive banco, fila e SMTP.
- **CRI-07** [A04, CWE-326] TLS 1.2 no mínimo e 1.3 de preferência, sem suítes fracas.
- **CRI-08** [A04, CWE-208] Comparação de HMAC, token e código é feita em tempo constante.
- **CRI-09** [A04, CWE-311] Dados confidenciais são cifrados em trânsito interno, repouso e backup, conforme a classificação.
- **CRI-10** [A04, CWE-326] RSA tem 2048 bits ou mais; curvas são padronizadas (P-256, Ed25519, X25519).
- **CRI-11** [A04, CWE-327] Há inventário criptográfico e agilidade para trocar algoritmo, com plano pós-quântico (ML-KEM, ML-DSA) para dados de sigilo longo.

## LGPD: proteção de dados

- **LGPD-01** [A06, CWE-359] {essencial} Dados pessoais e sensíveis (art. 5º, II) estão inventariados: onde entram, ficam, saem e quem acessa.
- **LGPD-02** [A06, CWE-359] {essencial} Coleta, resposta e tela trazem somente o necessário; CPF, NIS, dados bancários e contatos são mascarados quando o valor completo não é preciso.
- **LGPD-03** [A09, CWE-532] {essencial} Logs, traces, métricas, filas mortas e ferramentas de erro não recebem dados pessoais sem necessidade.
- **LGPD-04** [A01, CWE-598] Dados pessoais não trafegam em URL.
- **LGPD-05** [A09, CWE-778] Consultas e exportações em massa exigem permissão própria e deixam registro.
- **LGPD-06** [A06, CWE-212] Há mecanismo de retenção, eliminação e anonimização que alcança réplicas, caches, índices, backups e bases vetoriais.
- **LGPD-07** [A06, CWE-359] Existe suporte técnico aos direitos do titular (acesso, correção, portabilidade, eliminação).
- **LGPD-08** [A02, CWE-359] Teste e desenvolvimento não usam dados reais sem anonimização e controle equivalente.
- **LGPD-09** [A06, CWE-359] Operadores, suboperadores e transferência internacional (inclusive APIs de IA e telemetria) estão mapeados.
- **LGPD-10** [A09, CWE-778] O sistema fornece dados para avaliar e comunicar incidente no prazo regulatório: quem, quais dados, quantos titulares, quando.
- **LGPD-11** [A06, CWE-359] Pseudonimização não é tratada como anonimização; o risco de reidentificação por combinação foi avaliado.
- **LGPD-12** [A06, CWE-359] Dados de crianças e adolescentes e decisões automatizadas (art. 20) foram identificados e encaminhados ao encarregado.

## Como tratar segredos durante a auditoria

1. Nunca mostre o valor, nem parte dele: substitua por `[SEGREDO_REMOVIDO]`. Prefixos e últimos dígitos também identificam credenciais.
2. Registre tipo, arquivo, linha, commit e se há sinal de uso em produção.
3. Não teste a credencial. Ferramentas com verificação ativa devem rodar com ela desligada (TruffleHog: `--no-verification`).
4. Recomende **revogar primeiro**, depois remover do código e só então avaliar a reescrita do histórico. Reescrever histórico não desfaz a exposição.
5. Segredo com sinal de produção é escalonado de imediato, antes do relatório.

Descartes comuns: chave publicável por desenho (por exemplo `pk_live`, chave `anon` com RLS correta), placeholder evidente, vetor de teste público. Registre o motivo.

## Incidente com dados pessoais

A Resolução CD/ANPD nº 15/2024 fixa, em regra, **três dias úteis** para comunicar a ANPD e os titulares, contados do conhecimento de que o incidente afetou dados pessoais, com complementação em até 20 dias úteis e prazo em dobro para agentes de pequeno porte. O dever depende de risco ou dano relevante. Se a auditoria indicar exposição real, avise o responsável imediatamente: a decisão é do controlador, com encarregado e jurídico. Confirme a norma vigente antes de citar o prazo.

Não declare "em conformidade com a LGPD". A auditoria trata dos controles técnicos; base legal, retenção e transferência são conclusões jurídicas.
