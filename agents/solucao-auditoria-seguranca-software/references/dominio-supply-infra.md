# Domínio: cadeia de suprimentos, infraestrutura e CI/CD

Sumário: SUP (dependências) · CICD (pipelines) · CONT (contêineres) · K8S (Kubernetes) · IAC (nuvem e IaC) · CFG (configuração)

## SUP: dependências e artefatos

- **SUP-01** [A03, CWE-1395] {essencial} Dependências diretas e transitivas foram comparadas com base de vulnerabilidades, pela versão resolvida no lockfile.
- **SUP-02** [A03, CWE-1104] Runtime, framework e bibliotecas estão em suporte; componentes abandonados têm plano.
- **SUP-03** [A03, CWE-494] {essencial} Lockfile com hash está versionado e o build o respeita (`npm ci`, `pip --require-hashes`, `--locked`).
- **SUP-04** [A03, CWE-427] {essencial} Pacotes internos têm escopo e registry fixos, sem confusão de dependência; nomes foram conferidos contra typosquatting e nomes inventados por IA.
- **SUP-05** [A03, CWE-506] Scripts de instalação são bloqueados ou permitidos por allowlist.
- **SUP-06** [A03, CWE-829] Atualizações têm revisão e intervalo de carência para versões recém-publicadas, com exceção para correção de segurança.
- **SUP-07** [A03, CWE-1395] SBOM (CycloneDX ou SPDX) é gerado por build e corresponde ao artefato entregue.
- **SUP-08** [A08, CWE-345] Artefatos são assinados e a proveniência (SLSA Build) é **verificada** na implantação, não só gerada.
- **SUP-09** [A03, CWE-494] Wrappers, binários e scripts baixados no build têm checksum verificado (sem `curl | sh`).
- **SUP-10** [A03] Licenças atendem à política da organização.

## CICD: pipelines

- **CICD-01** [A03, CWE-250] {essencial} Token do pipeline tem permissão mínima declarada por job.
- **CICD-02** [A03, CWE-829] {essencial} Actions e templates de terceiros são fixados por SHA completo; tag é mutável.
- **CICD-03** [A03, CWE-94] {essencial} Código de fork não executa com segredos ou token de escrita (`pull_request_target`, `workflow_run`, comentário em PR).
- **CICD-04** [A05, CWE-78] {essencial} Campos controláveis (título, branch, corpo de issue) não são interpolados em `run:`; passam por variável de ambiente entre aspas.
- **CICD-05** [A03, CWE-522] Acesso à nuvem usa OIDC, com confiança restrita por repositório, branch ou ambiente no `sub`; não há curinga amplo.
- **CICD-06** [A08, CWE-345] Branch principal exige revisão, checks e proteção contra push forçado, inclusive para administradores; `CODEOWNERS` cobre workflows e infraestrutura.
- **CICD-07** [A03, CWE-653] Runners próprios são efêmeros e não atendem repositório público.
- **CICD-08** [A08, CWE-349] Cache e artefatos de execução não confiável não alimentam build de release.
- **CICD-09** [A06, CWE-1053] Verificações de SAST, SCA, segredos e IaC rodam no pipeline e bloqueiam conforme política.
- **CICD-10** [A03, CWE-522] Publicação de pacote usa identidade federada ou token restrito, com MFA.
- **CICD-11** [A06, CWE-653] Implantação em produção exige aprovação e segrega funções.

## CONT: contêineres

- **CONT-01** [A02, CWE-250] {essencial} Processo roda como usuário não root.
- **CONT-02** [A03, CWE-1395] Imagem base é mínima, fixada por digest, atualizada e analisada.
- **CONT-03** [A02, CWE-538] {essencial} Segredos não ficam em camada, `ARG` ou `ENV`; `.dockerignore` exclui `.git`, `.env` e credenciais.
- **CONT-04** [A02, CWE-1188] Imagem final não contém ferramentas de build, código-fonte desnecessário nem shell quando dispensável.
- **CONT-05** [A02, CWE-250] Runtime usa raiz somente leitura, `no-new-privileges`, capabilities removidas, sem `--privileged` e sem socket do Docker.
- **CONT-06** [A02, CWE-668] Portas são publicadas somente onde necessário; Compose não expõe banco ou cache em todas as interfaces.

## K8S: Kubernetes

- **K8S-01** [A02, CWE-250] {essencial} Namespaces aplicam Pod Security Standard `restricted`, ou a exceção está justificada.
- **K8S-02** [A01, CWE-269] {essencial} RBAC é mínimo, sem curinga nem `cluster-admin` para cargas; atenção a `escalate`, `bind`, `impersonate`, criação de pods e leitura de secrets.
- **K8S-03** [A02, CWE-522] ServiceAccount é dedicada e o token não é montado quando não usado.
- **K8S-04** [A02, CWE-923] {essencial} NetworkPolicy nega entrada e saída por padrão, e o CNI a aplica de fato.
- **K8S-05** [A04, CWE-312] Secrets têm criptografia em repouso ou vêm de cofre externo; base64 não é proteção.
- **K8S-06** [A02, CWE-668] Não há `hostPath`, `hostNetwork`, `hostPID` ou `hostIPC` sem justificativa.
- **K8S-07** [A06, CWE-770] Requests, limits e cotas estão definidos.
- **K8S-08** [A02, CWE-668] Ingress, Gateway e `LoadBalancer` expõem somente o previsto, com TLS; painéis administrativos não são públicos.
- **K8S-09** [A08, CWE-345] Política de admissão verifica origem e assinatura de imagem.

## IAC: nuvem e infraestrutura como código

- **IAC-01** [A02, CWE-732] {essencial} Nenhum armazenamento, banco, snapshot ou fila é público sem decisão registrada.
- **IAC-02** [A01, CWE-269] {essencial} IAM não usa curinga amplo em ação e recurso; não há caminho de escalonamento (`PassRole`, criação de política, troca de função).
- **IAC-03** [A02, CWE-284] {essencial} Regras de rede não abrem portas administrativas ou de dados para qualquer origem.
- **IAC-04** [A04, CWE-311] Criptografia em repouso e em trânsito está habilitada.
- **IAC-05** [A02, CWE-312] Estado remoto é cifrado, tem lock e acesso restrito; contém segredos em claro.
- **IAC-06** [A09, CWE-778] Trilha de auditoria do provedor está ativa, centralizada e protegida contra exclusão.
- **IAC-07** [A02, CWE-923] Tráfego de saída é restrito para cargas sensíveis.
- **IAC-08** [A02, CWE-350] Registros DNS não apontam para recurso removido (subdomain takeover).
- **IAC-09** [A02, CWE-1188] Diferença entre código e ambiente real (drift) é detectada.

## CFG: configuração da aplicação

- **CFG-01** [A02, CWE-489] {essencial} Debug, console, dev services e hot reload estão desligados no perfil de produção.
- **CFG-02** [A02, API8, CWE-200] {essencial} Endpoints de gestão (`/actuator`, `/q/*`, `/metrics`, perfis de memória) exigem autenticação ou rede interna.
- **CFG-03** [A02, CWE-1188] A configuração efetiva foi determinada pela ordem de precedência (arquivo, perfil, variável, cofre), não só pelo arquivo.
- **CFG-04** [A02, CWE-497] Cabeçalhos e páginas não revelam versão sem necessidade.
- **CFG-05** [A01, CWE-250] Conta de banco da aplicação não é dona do schema nem superusuária; migração usa conta separada.
- **CFG-06** [A02, CWE-306] Redis, filas, buscadores e bancos exigem autenticação e não aceitam rede pública.

## Como verificar e onde se erra

- CVE só é achado depois de confirmar a versão **resolvida**, o intervalo afetado e o pacote correto. Classifique alcançabilidade: função usada, importada, ausente ou desconhecida. "Não alcançável" baixa a prioridade, não apaga o registro.
- Use EPSS e CISA KEV com data de consulta. Ausência não significa segurança.
- Consultas a OSV e similares enviam nomes e versões de pacotes para fora. Para projeto privado, isso precisa estar autorizado; use base offline se não estiver. Sem rede ou base, marque SUP-01 como `NAO_VERIFICADO`.
- Nunca cite CVE de memória. Sem fonte consultada na auditoria, registre "versão antiga, consulta pendente".
- `permissions` ausente em GitHub Actions herda o padrão da organização, que não está no repositório: situação Provável, não Confirmado.
- Manifesto mostra configuração **declarada**. Mutação por admission, override de Helm e console da nuvem mudam a efetiva.
- `tfsec` foi incorporado ao Trivy; prefira `trivy config`, Checkov ou KICS.
