# Domínio: operação, lógica de negócio e IA

Sumário: LOG (registro e alerta) · EXC (condições excepcionais) · NEG (lógica de negócio) · IA (LLM, RAG, agentes e MCP)

## LOG: registro, alerta e resposta

- **LOG-01** [A09, CWE-778] {essencial} Autenticação, falha de autorização, mudança de permissão, operação administrativa, exclusão e exportação geram evento.
- **LOG-02** [A09, CWE-778] Evento traz quem, o quê, quando (UTC), origem, resultado e correlação; a identidade vem da sessão, não do corpo.
- **LOG-03** [A09, CWE-117] Dado externo em log é codificado ou estruturado, sem injeção de linha ou de marcação no visualizador.
- **LOG-04** [A09, CWE-779] Logs são centralizados, com acesso restrito, retenção definida e proteção contra alteração.
- **LOG-05** [A09, CWE-778] {essencial} Há alerta para eventos críticos, com destinatário e procedimento testado.
- **LOG-06** [A09, CWE-778] Falha do próprio registro é detectada e não abre a operação.

## EXC: condições excepcionais

- **EXC-01** [A10, CWE-636] {essencial} Erro em verificação de segurança resulta em negação (fail closed), inclusive timeout do IdP, do cache de permissões e do antifraude.
- **EXC-02** [A10, CWE-390, CWE-754] {essencial} Exceções não são engolidas em fluxo de segurança ou financeiro; retorno de erro é verificado.
- **EXC-03** [A10, CWE-460] Falha no meio da operação reverte a transação e libera recursos.
- **EXC-04** [A10, CWE-400] Timeouts, limites de pool, retentativa com recuo e circuit breaker evitam esgotamento em cascata.
- **EXC-05** [A10, CWE-755] Existe tratamento global que padroniza a resposta e registra o detalhe internamente.
- **EXC-06** [A10, CWE-1188] Feature flag ou configuração remota indisponível assume o valor seguro.
- **EXC-07** [A10] Backup tem restauração comprovada em ambiente isolado, com RPO e RTO, e cópia fora do alcance da conta de produção.

## NEG: lógica de negócio

- **NEG-01** [A06, CWE-840] {essencial} Preço, desconto, limite, saldo e elegibilidade são recalculados no servidor.
- **NEG-02** [A06, CWE-841] {essencial} Transições de estado são validadas; etapa não pode ser pulada, repetida ou invertida.
- **NEG-03** [A06, CWE-362] {essencial} Operações concorrentes de saldo, estoque, cupom ou estado usam transação, lock ou restrição única (TOCTOU).
- **NEG-04** [A06, CWE-20] Valores negativos, zero, extremos, arredondamento e moeda são tratados; dinheiro não usa ponto flutuante.
- **NEG-05** [A06, CWE-770] Há limite por usuário e período em operação de valor.
- **NEG-06** [A06, CWE-653] Quem solicita não aprova a própria operação quando a regra exige segregação.
- **NEG-07** [A06, CWE-799] Casos de abuso do modelo de ameaças têm controle e teste.

## IA: LLM, RAG, agentes e MCP

Códigos `LLM` são da edição 2026; `ASI` é o OWASP Top 10 for Agentic Applications 2026.

- **IA-01** [LLM01, ASI01, CWE-1427] {essencial} Conteúdo externo (documento, página, e-mail, imagem, saída de ferramenta) é tratado como dado; o desenho supõe que a injeção de prompt terá sucesso e limita o dano.
- **IA-02** [LLM10, ASI05, CWE-1426] {essencial} Saída do modelo é validada como entrada não confiável antes de HTML, SQL, shell, código, URL ou ferramenta; código gerado roda em sandbox.
- **IA-03** [LLM03, ASI02, ASI03] {essencial} Cada ferramenta tem escopo mínimo e executa com a permissão do usuário, verificada fora do modelo.
- **IA-04** [LLM03, ASI09] {essencial} Ação irreversível, financeira, de envio externo ou de permissão exige aprovação humana que mostra o efeito real.
- **IA-05** [LLM02, LLM01] {essencial} O agente não reúne, sem barreira, acesso a dado privado, exposição a conteúdo não confiável e canal de saída (inclusive imagem ou link renderizado).
- **IA-06** [LLM09, LLM02, CWE-639] {essencial} RAG filtra por permissão e tenant **antes** da recuperação; índice, metadados e cache de resposta herdam a permissão da fonte.
- **IA-07** [LLM08] Prompt de sistema e contexto oculto não contêm segredo nem servem como controle de acesso.
- **IA-08** [LLM06, CWE-770] Há limites de tokens, custo, passos, profundidade e tempo por usuário e por tarefa.
- **IA-09** [LLM04, ASI04, CWE-502] Modelos, adaptadores e datasets têm origem, hash e licença; pesos usam formato sem execução (safetensors, GGUF de fonte confiável) em vez de pickle, e `trust_remote_code` fica desligado.
- **IA-10** [LLM05, ASI06] Dados de treino, fine-tuning, base vetorial e memória têm controle de escrita, proveniência, revisão e possibilidade de reversão.
- **IA-11** [ASI04, ASI02] {essencial} Servidores MCP, skills e plugins vêm de allowlist e versão fixa; mudança na descrição de ferramenta é revisada; servidor remoto exige autenticação, valida audiência e não repassa o token do cliente.
- **IA-12** [ASI07, ASI08] Agentes autenticam mensagens entre si e há contenção de falha em cascata.
- **IA-13** [ASI10, A09] Ações do agente são registradas com identidade, entrada, ferramenta e aprovação, com meio de interrupção, sem gravar conteúdo sensível desnecessário.
- **IA-14** [LLM02, CWE-359] Dados pessoais enviados a provedor de IA estão mapeados; retenção e uso para treino foram definidos. Dataset de fine-tuning foi anonimizado e avaliado quanto à memorização.
- **IA-15** [LLM07] Respostas com efeito jurídico, financeiro ou de saúde têm fonte verificável e revisão humana.
- **IA-16** [A03, ASI04] {essencial} Configurações de assistentes no repositório (`CLAUDE.md`, `AGENTS.md`, `.cursor/`, `.mcp.json`, hooks, skills) são revisadas como código executável e cobertas por `CODEOWNERS`.

## Como verificar e onde se erra

- EXC é a categoria que scanners menos cobrem. Leia o `catch` de cada verificação de token, permissão, assinatura e antifraude e pergunte: **se isto lançar exceção, a requisição passa?**
- Em NEG, parta do modelo de ameaças, não de padrões de código. Procure leitura seguida de escrita sem lock e status recebido do cliente.
- "O prompt instrui o modelo a não fazer X" não é controle. Procure a verificação determinística fora do modelo.
- RLS não protege a base vetorial se a ingestão ou a busca usa conta de serviço.
- Ollama, vLLM, Jupyter, MLflow e bancos vetoriais costumam ficar sem autenticação por padrão: verifique bind e exposição.
- Arquivos GGUF, Modelfile e templates de chat também são entrada: confira origem e hash.
