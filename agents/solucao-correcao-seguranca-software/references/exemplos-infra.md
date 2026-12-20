# Exemplos: contêiner, Kubernetes, pipeline, nuvem e proxy

`<SHA>` e `<DIGEST>` são marcadores: consulte a fonte oficial e preencha. Não invente.

## Dockerfile (CONT-01 a CONT-04)

```dockerfile
# syntax=docker/dockerfile:1
FROM python:3.13-slim@sha256:<DIGEST> AS build
WORKDIR /app
COPY requirements.lock .
RUN pip install --require-hashes --no-deps --prefix=/deps -r requirements.lock

FROM python:3.13-slim@sha256:<DIGEST>
RUN useradd --uid 10001 --no-create-home --shell /usr/sbin/nologin app
COPY --from=build /deps /usr/local
COPY --chown=root:root src/ /app/src/
WORKDIR /app
USER 10001
CMD ["python", "-m", "src.app"]
```

`.dockerignore`: `.git`, `.env*`, `*.pem`, `node_modules`, `tests`. Segredo de build: `RUN --mount=type=secret,id=npm,target=/root/.npmrc npm ci`.

## Compose (CONT-05, CONT-06)

```yaml
services:
  api:
    read_only: true
    tmpfs: [/tmp]
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    ports: ["127.0.0.1:8080:8080"]
  db:
    expose: ["5432"]
```

## Kubernetes (K8S-01, K8S-03, K8S-04, K8S-07)

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: loja
  labels:
    pod-security.kubernetes.io/enforce: restricted
    pod-security.kubernetes.io/warn: restricted
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: negar-tudo, namespace: loja}
spec:
  podSelector: {}
  policyTypes: [Ingress, Egress]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: permitir-dns, namespace: loja}
spec:
  podSelector: {}
  policyTypes: [Egress]
  egress:
    - to:
        - namespaceSelector: {matchLabels: {kubernetes.io/metadata.name: kube-system}}
      ports: [{protocol: UDP, port: 53}, {protocol: TCP, port: 53}]
---
# trecho de spec.template.spec do Deployment
serviceAccountName: api
automountServiceAccountToken: false
securityContext: {runAsNonRoot: true, runAsUser: 10001, seccompProfile: {type: RuntimeDefault}}
containers:
  - name: api
    image: registro.exemplo.com/api@sha256:<DIGEST>
    securityContext:
      allowPrivilegeEscalation: false
      readOnlyRootFilesystem: true
      capabilities: {drop: [ALL]}
    resources:
      requests: {cpu: 100m, memory: 256Mi}
      limits: {memory: 256Mi}
```

## GitHub Actions (CICD-01 a CICD-05)

```yaml
on: pull_request
permissions: {}
jobs:
  testes:
    runs-on: ubuntu-24.04
    permissions: {contents: read}
    steps:
      - uses: actions/checkout@<SHA> # vX.Y.Z
        with: {persist-credentials: false}
      - name: Conferir título
        env:
          TITULO: ${{ github.event.pull_request.title }}
        run: printf '%s\n' "$TITULO"
```

SHA de uma tag: `git ls-remote https://github.com/actions/checkout 'refs/tags/vX.Y.Z*'`. Em tag anotada, use a linha terminada em `^{}`.

Confiança OIDC na AWS, com valores exatos:

```json
{"StringEquals": {
  "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
  "token.actions.githubusercontent.com:sub": "repo:empresa/loja:environment:producao"}}
```

O formato do `sub` pode variar conforme a configuração do repositório: confira a claim emitida antes de aplicar.

## Terraform (IAC-01, IAC-03, ARQ-03)

```hcl
resource "aws_s3_bucket_public_access_block" "dados" {
  bucket                  = aws_s3_bucket.dados.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}
# em aws_instance ou launch template
metadata_options {
  http_endpoint               = "enabled"
  http_tokens                 = "required"
  http_put_response_hop_limit = 1
}
```

Limite de salto 1 impede contêiner em rede bridge de alcançar os metadados. Se ele precisa de credencial, use identidade própria da carga.

## Nginx (WEB-05, WEB-06, API-01, API-11)

```nginx
server_tokens off;
limit_req_zone $binary_remote_addr zone=login:10m rate=5r/m;
server {
  listen 443 ssl;
  server_name app.exemplo.com;
  ssl_protocols TLSv1.2 TLSv1.3;
  client_max_body_size 2m;
  add_header Strict-Transport-Security "max-age=86400" always;
  add_header X-Content-Type-Options "nosniff" always;
  add_header Referrer-Policy "strict-origin-when-cross-origin" always;
  location = /login {
    limit_req zone=login burst=5 nodelay;
    limit_req_status 429;
    proxy_set_header Host app.exemplo.com;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_pass http://api:8080;
  }
}
```

`add_header` dentro de um `location` descarta os herdados: repita todos. Um servidor padrão deve recusar `Host` desconhecido. Atrás de CDN, configure `real_ip` antes de limitar por IP.

## Servidores de IA (IA-08, IA-11, CFG-06)

Ollama, vLLM e bancos vetoriais: escute em `127.0.0.1` (`OLLAMA_HOST=127.0.0.1:11434`) ou rede interna e publique por proxy com autenticação, limite de corpo, taxa e tempo. Não exponha rotas de administração, como baixar e apagar modelos.
