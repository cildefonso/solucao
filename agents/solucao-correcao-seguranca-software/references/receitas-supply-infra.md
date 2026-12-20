# Receitas: cadeia de suprimentos, infraestrutura e CI/CD

Sumário: SUP · CICD · CONT · K8S · IAC · CFG. Formato e marcas como em `receitas-acesso-identidade.md`.

## SUP: dependências e artefatos

- **SUP-01** {codigo, quebra} Suba para a **menor versão corrigida** compatível, lida no aviso oficial, e leia as notas. Transitiva: atualize o pai; se não houver, force a versão (`overrides`, `resolutions`, `constraints`, `dependencyManagement`) com prazo de remoção. Sem correção: remova o uso, isole ou mitigue. **Prova:** lockfile resolve a versão corrigida em **todas** as ocorrências, o scanner não acusa e a suíte passa.
- **SUP-02** {codigo, quebra} Migre em passos por versão maior, com testes antes. Biblioteca abandonada: substitua ou assuma manutenção com dono. **Prova:** teste de caracterização igual antes e depois.
- **SUP-03** {codigo, config} Versione o lockfile e use instalação congelada no CI e na imagem. Gere em ambiente limpo e revise o diff. **Prova:** manifesto divergente faz o build falhar.
- **SUP-04** {config, externo} Escopo próprio mapeado ao registry interno, um único índice com precedência (evite `--extra-index-url`) e nome reservado no registro público. Pacote suspeito: pare, trate como incidente e troque as credenciais da máquina. **Prova:** resolução mostra o registry esperado.
- **SUP-05** {config, quebra} Desative scripts por padrão (`ignore-scripts`) e permita os necessários por lista; confira qual mecanismo a versão do gerenciador usa. **Prova:** instalação limpa funciona e pacote de teste não executa script.
- **SUP-06** {config} Carência de 7 dias com exceção para correção de segurança: npm 11.10+ `min-release-age=7` (dias), pnpm 10.16+ `minimumReleaseAge: 10080` (minutos), uv `exclude-newer = "7 days"`, além do robô de atualização. Atenção às unidades. **Prova:** versão publicada hoje não é resolvida.
- **SUP-07** {config} Gere a partir da imagem ou do artefato final e anexe à release. **Prova:** o digest citado no SBOM é o publicado.
- **SUP-08** {config, externo} Assine com identidade do pipeline e **verifique na implantação** repositório, workflow e digest. **Prova:** artefato sem assinatura ou de outro repositório é barrado.
- **SUP-09** {codigo} Baixe versão fixa, confira SHA-256 guardado no repositório e só então execute. Hash obtido no mesmo lugar do arquivo não protege. **Prova:** arquivo alterado interrompe o build.
- **SUP-10** {processo, externo} Aplique a política; em conflito, substitua ou leve ao jurídico. **Prova:** verificação de licença no CI.

## CICD: pipelines

- **CICD-01** {config, quebra} `permissions: {}` no topo e o mínimo por job; peça ao administrador padrão somente leitura na organização. **Prova:** jobs passam; linter de workflow sem alerta.
- **CICD-02** {config} Substitua por SHA de 40 caracteres com a versão em comentário. Obtenha o SHA da tag **no repositório oficial**, confirme que não é de fork, e configure robô para atualizar. Nunca invente SHA. **Prova:** busca por `uses:` sem SHA vazia; o workflow executa.
- **CICD-03** {config, quebra} Troque por `pull_request`. Se precisa de privilégio, separe: um workflow sem segredo testa; outro, acionado depois, trata o artefato como dado e não executa código do PR. Considere que o GitHub passou a bloquear `pull_request_target` por padrão em repositórios públicos em 2026: verifique a política. **Prova:** PR de fork em repositório de teste roda sem segredo e com token de leitura.
- **CICD-04** {config} Passe por `env:` e use `"$VAR"` entre aspas. Interpolar a variável de novo com `${{ env.X }}` reabre a falha. **Prova:** título com aspas e `$(...)` é impresso literalmente.
- **CICD-05** {externo, config} Federe com `aud` e `sub` exatos, por ambiente protegido; apague a chave estática depois. **Prova:** outra branch não assume a função.
- **CICD-06** {externo} Regras de proteção, revisão obrigatória, sem exceção para administradores, e `CODEOWNERS` em `.github/`, IaC e arquivos de agente. **Prova:** push direto é recusado.
- **CICD-07** {externo, config} Runner efêmero por job, em rede isolada; repositório público usa runner hospedado. **Prova:** arquivo criado em um job não existe no seguinte.
- **CICD-08** {config} Não restaure cache em job de release e separe chaves por confiança; confira hash de artefato. **Prova:** release executa sem cache.
- **CICD-09** {config} Adote com linha de base, bloqueie primeiro o que é novo e exija motivo e prazo em supressão. Remova as supressões sem justificativa. **Prova:** PR com falha plantada é barrado.
- **CICD-10** {externo, config} Trusted publishing por OIDC, com ambiente protegido; revogue tokens longos. **Prova:** publicação de teste sem segredo armazenado.
- **CICD-11** {externo} Ambiente com aprovadores diferentes do autor. **Prova:** o autor não consegue aprovar.

## CONT: contêineres

- **CONT-01** {codigo, quebra} Crie usuário com UID fixo, ajuste dono dos diretórios graváveis e termine com `USER 10001`. Porta abaixo de 1024 vira porta alta. **Prova:** `id -u` diferente de zero e a aplicação inicia.
- **CONT-02** {codigo} Base mínima em suporte, por digest, com robô de atualização. Obtenha o digest do registry. **Prova:** scan sem crítica corrigível.
- **CONT-03** {codigo, externo} `RUN --mount=type=secret` e `.dockerignore`. Segredo que já esteve em camada: revogue e retire a imagem. **Prova:** `docker history` e inspeção das camadas sem o valor.
- **CONT-04** {codigo, quebra} Build em estágios e cópia só do artefato; preveja como depurar sem shell. **Prova:** compilador e fontes ausentes na imagem.
- **CONT-05** {config, quebra} Raiz somente leitura com `tmpfs` onde grava, `cap_drop: [ALL]`, `no-new-privileges`, sem `privileged` e sem socket. **Prova:** escrita na raiz falha e a suíte de fumaça passa.
- **CONT-06** {config, quebra} Remova `ports` de serviços internos ou vincule a `127.0.0.1`. Lembre que o Docker pode contornar o firewall do host. **Prova:** porta inacessível de outra máquina.

## K8S: Kubernetes

- **K8S-01** {config, quebra} Aplique `restricted` primeiro em `warn` e `audit`, ajuste as cargas e depois `enforce`. Veja `exemplos-infra.md`. **Prova:** pod privilegiado é recusado; aplicação sobe.
- **K8S-02** {config, quebra} Role por namespace com recursos e verbos usados, levantados do registro de auditoria. **Prova:** `kubectl auth can-i` nega o que saiu e permite o necessário.
- **K8S-03** {config} Conta própria e `automountServiceAccountToken: false`; se precisa da API, token projetado e curto. **Prova:** arquivo do token ausente no pod.
- **K8S-04** {config, quebra} Negação padrão nos dois sentidos, liberando DNS e os fluxos mapeados; confirme que o CNI aplica. **Prova:** pod de teste não alcança o banco; a aplicação alcança.
- **K8S-05** {config, externo} Cofre externo por identidade, ou criptografia no etcd com KMS e regravação dos secrets existentes. Secret em Git: revogue. **Prova:** leitura direta no etcd cifrada, ou o secret sincroniza do cofre.
- **K8S-06** {config, quebra} Substitua por volume persistente, `emptyDir` ou serviço. **Prova:** política de admissão recusa o campo.
- **K8S-07** {config} Defina a partir de medição; memória com limite, CPU com request e cota no namespace. **Prova:** pod sem limite é recusado ou recebe padrão.
- **K8S-08** {config, externo} `ClusterIP`, TLS no Ingress e painel atrás de VPN ou proxy com identidade. **Prova:** acesso externo ao painel falha.
- **K8S-09** {config, quebra} Política de assinatura por repositório e digest, primeiro em auditoria. **Prova:** imagem não assinada é recusada.

## IAC: nuvem e infraestrutura como código

- **IAC-01** {config, externo, quebra} Bloqueie acesso público na conta e no recurso e sirva por CDN ou URL assinada. Se havia dado exposto, preserve logs e trate como incidente. **Prova:** política no plano e acesso anônimo negado.
- **IAC-02** {config, externo, quebra} Reduza pelo uso observado, restrinja `PassRole` a funções nomeadas e aplique limite de permissões. **Prova:** simulador nega ação retirada; carga funciona.
- **IAC-03** {config, externo, quebra} Retire a origem aberta; administre por gerenciador de sessão ou bastião com identidade. Garanta a via nova **antes** de fechar a antiga. **Prova:** regra ausente no plano e administração funcionando.
- **IAC-04** {config, externo} Ative e verifique se o plano **recria** o recurso; se sim, migre por snapshot cifrado. **Prova:** plano sem destruição inesperada.
- **IAC-05** {config, externo} Backend remoto cifrado, com lock, versão e acesso por função. Revogue segredos que estiveram em estado local ou versionado. **Prova:** identidade comum não lê o estado.
- **IAC-06** {externo, config} Trilha em todas as regiões, enviada a conta separada com retenção imutável. **Prova:** evento de teste aparece no destino e não pode ser apagado pela conta de origem.
- **IAC-07** {config, quebra} Allowlist de saída por proxy ou endpoint privado, após observar destinos. **Prova:** destino estranho bloqueado.
- **IAC-08** {externo} Remova o registro **antes** do recurso e automatize a conferência. **Prova:** nenhum CNAME aponta para destino inexistente.
- **IAC-09** {config, processo} Plano periódico com alerta; importe ou desfaça mudança manual. **Prova:** alteração manual de teste gera alerta.

## CFG: configuração da aplicação

- **CFG-01** {config} Padrão seguro no código e recurso de desenvolvimento habilitado só no perfil próprio. **Prova:** início com perfil de produção e console ausente.
- **CFG-02** {config, quebra} Porta ou rede de gestão separada, expor só saúde e métricas, com autenticação. Confira sondas e coletor. **Prova:** externo recebe 404 ou 401; sonda interna funciona.
- **CFG-03** {config} Centralize e valide a configuração; mostre no início a origem de cada chave, sem valores. **Prova:** teste resolve o perfil de produção.
- **CFG-04** {config} Desligue banners e páginas padrão. É reforço, não substitui atualização. **Prova:** headers sem versão.
- **CFG-05** {banco, quebra} Contas separadas: dona, migração e aplicação, esta só com DML necessário. Inclua privilégios padrão para tabelas futuras. **Prova:** conta da aplicação não cria nem altera tabela; a suíte passa.
- **CFG-06** {config, externo, quebra} Autenticação, TLS, bind interno e firewall; troque a credencial nos clientes em janela planejada. **Prova:** conexão sem credencial e de rede externa falha.

## Cuidados do domínio

- `terraform apply`, `kubectl apply`, mudança de IAM, DNS e proteção de branch são **do responsável**. Entregue o diff, o plano e a ordem; não execute contra ambiente real.
- Antes de qualquer plano, procure `destroy` e `replace`. Correção que apaga banco é pior que a falha.
- Versão corrigida, SHA de action e digest de imagem são **consultados**, nunca lembrados. Sem rede, deixe o item `BLOQUEADO` com o comando para obtê-los.
- `npm audit fix --force` e atualização em massa misturam riscos. Uma dependência por commit.
