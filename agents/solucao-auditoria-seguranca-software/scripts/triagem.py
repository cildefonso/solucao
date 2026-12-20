#!/usr/bin/env python3
"""Triagem estática por padrões: indica ONDE OLHAR. Candidato não é achado.

  triagem.py --saida PASTA [--historico] [--tudo]

Lê o alvo de contexto.json, não executa nada do repositório, não usa rede e redige valores sensíveis.
"""
import argparse
import re
from collections import Counter
from pathlib import Path

from comum import (Fonte, IGNORAR_DIRS, MAX_ARQUIVO, blobs, git, gravar_json, ler_json, redigir,
                   segredos_na_linha)

JS = (".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".vue", ".svelte")
PY, JV, CS = (".py",), (".java", ".kt", ".scala", ".groovy"), (".cs", ".cshtml", ".razor")
YML = (".yml", ".yaml")
CFG = YML + (".properties", ".env", ".json", ".toml", ".conf", ".ini")
HTML = (".html", ".htm", ".vue", ".svelte", ".jinja", ".jinja2", ".j2", ".ejs", ".hbs", ".erb", ".twig", ".php")

# texto entre aspas do mesmo tipo: aceita a outra aspa e escapes por dentro, como em "nome = '" + nome
LITERAL = r"""(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)"""

# (requisito, CWE, extensões, expressão, observação)
REGRAS = [
    ("INJ-01", "CWE-89", None, r"(?i)(?:execute|query|raw|prepare|createNativeQuery|createQuery|FromSqlRaw|ExecuteSqlRaw|text)\w*\s*\(\s*(?:f[\"']|\$@?\"|`[^`]*\$\{|{LIT}\s*(?:\+|%|\.format|\.concat))".replace("{LIT}", LITERAL), "SQL montado com valor variável"),
    ("INJ-01", "CWE-89", None, r"(?i)(?=[\"'`](?:select\s.+\sfrom|insert\s+into|update\s+\S+\s+set|delete\s+from)\b){LIT}\s*(?:\+|%\s*[\w(]|\.format\(|\|\|)".replace("{LIT}", LITERAL), "texto SQL concatenado"),
    ("INJ-01", "CWE-89", None, r"(?i)(?:\bf[\"']|`)[^\"'`]*\b(?:select\s.+\sfrom|insert\s+into|update\s+\S+\s+set|delete\s+from)\b[^`]*\{", "texto SQL interpolado"),
    ("INJ-01", "CWE-89", JS, r"\$(?:queryRawUnsafe|executeRawUnsafe)\b|\.literal\(", "consulta crua do ORM"),
    ("INJ-04", "CWE-78", PY, r"shell\s*=\s*True|os\.(?:system|popen)\s*\(", "execução por shell"),
    ("INJ-04", "CWE-78", JS, r"\b(?:exec|execSync)\s*\(\s*(?:`|[\"'][^\"']*[\"']\s*\+|\w+\s*[,)])|shell\s*:\s*true", "execução por shell (exec de regex é falso positivo)"),
    ("INJ-04", "CWE-78", JV, r"Runtime\.getRuntime\(\)\.exec|new\s+ProcessBuilder", "processo externo"),
    ("INJ-04", "CWE-78", CS, r"Process\.Start\s*\(|UseShellExecute\s*=\s*true", "processo externo"),
    ("INJ-06", "CWE-1336", PY, r"render_template_string\s*\(|\bTemplate\s*\(\s*(?:request|\w*input|\w*body)", "template a partir de dado"),
    ("INJ-06", "CWE-917", JV, r"parseExpression\s*\(|Ognl\.|createValueExpression", "expressão dinâmica"),
    ("INJ-07", "CWE-95", JS + PY, r"(?<![\w.])eval\s*\(|new\s+Function\s*\(|(?<![\w.])exec\s*\(\s*(?:request|compile|\w*code)", "avaliação de código"),
    ("INJ-08", "CWE-502", PY, r"\b(?:c?pickle|dill|joblib|marshal|shelve)\.(?:loads?|open)\s*\(|yaml\.(?:unsafe_load|full_load)\s*\(|yaml\.load\s*\((?!.*Safe)", "desserialização insegura"),
    ("IA-09", "CWE-502", PY, r"torch\.load\s*\((?!.*weights_only\s*=\s*True)|trust_remote_code\s*=\s*True", "carga de modelo com execução"),
    ("INJ-08", "CWE-502", JV, r"new\s+ObjectInputStream|enableDefaultTyping|activateDefaultTyping|Id\.(?:CLASS|MINIMAL_CLASS)|new\s+XMLDecoder", "desserialização insegura"),
    ("INJ-08", "CWE-502", CS, r"BinaryFormatter|TypeNameHandling\.(?!None)\w+|LosFormatter|NetDataContractSerializer", "desserialização insegura"),
    ("INJ-08", "CWE-502", (".php",), r"\bunserialize\s*\(", "desserialização insegura"),
    ("INJ-10", "CWE-1321", JS, r"\b(?:_|lodash)\.(?:merge|defaultsDeep|setWith|set)\s*\(", "mesclagem profunda"),
    ("WEB-01", "CWE-79", JS + HTML, r"\.(?:inner|outer)HTML\s*\+?=(?!=)|insertAdjacentHTML|document\.write(?:ln)?\s*\(|dangerouslySetInnerHTML|\bv-html\b|\[innerHTML\]|bypassSecurityTrust\w+|\{@html", "HTML sem escape"),
    ("WEB-01", "CWE-79", PY + HTML + CS + JV, r"\bmark_safe\s*\(|\|\s*safe\b|autoescape\s*(?:=\s*False|false)|th:utext|Html\.Raw\s*\(|\{!!", "escape desativado"),
    ("WEB-04", "CWE-601", None, r"(?i)(?:redirect|sendRedirect|location(?:\.href)?)\s*(?:\(|=)\s*[^;\n]{0,60}(?:req(?:uest)?\.(?:query|args|params|GET|getParameter)|searchParams)", "redirecionamento com valor externo"),
    ("WEB-05", "CWE-693", None, r"(?i)unsafe-(?:inline|eval)", "CSP permissiva"),
    ("WEB-07", "CWE-942", None, r"(?i)access-control-allow-origin[\"'\s:,=]+\*|allow_origins\s*=\s*\[\s*[\"']\*|origin\s*:\s*(?:true|[\"']\*)|AllowAnyOrigin|SetIsOriginAllowed\s*\(\s*_\s*=>\s*true|@CrossOrigin(?:\s*$|\(\s*(?:origins\s*=\s*)?[\"']\*)|cors\.origins\s*=\s*(?:\*|/\.\*/)", "CORS amplo"),
    ("WEB-08", "CWE-346", JS, r"addEventListener\s*\(\s*[\"']message[\"']|postMessage\s*\([^)]*,\s*[\"']\*[\"']", "postMessage: conferir origin"),
    ("TOK-01", "CWE-347", None, r"(?i)verify_signature[\"']?\s*[:=]\s*False|jwt\.decode\s*\([^)]*verify\s*=\s*False|algorithms?[\"']?\s*[:=]\s*\[?\s*[\"']none[\"']|ValidateIssuerSigningKey\s*=\s*false|SignatureValidator\s*=", "assinatura de JWT não verificada"),
    ("TOK-01", "CWE-347", JS, r"\bjwt\.decode\s*\(|jwtDecode\s*\(", "decode não verifica assinatura (aceitável só para exibição)"),
    ("TOK-02", "CWE-287", None, r"(?i)Validate(?:Issuer|Audience|Lifetime)\s*=\s*false|verify_(?:exp|aud|iss)[\"']?\s*[:=]\s*False|ignoreExpiration\s*:\s*true", "validação de token desligada"),
    ("TOK-07", "CWE-922", JS, r"(?i)(?:local|session)Storage\.setItem\s*\([^)]*(?:token|jwt|auth|session)", "token em storage do navegador"),
    ("SESS-01", "CWE-1004", None, r"(?i)http_?only[\"']?\s*[:=]\s*false|(?:cookie_)?secure[\"']?\s*[:=]\s*false|samesite[\"']?\s*[:=]\s*[\"']?none", "atributo de cookie permissivo"),
    ("SESS-04", "CWE-352", None, r"(?i)csrf_exempt|csrf\(\)\.disable|csrf\s*\(\s*(?:\w+\s*->\s*\w+\.disable|AbstractHttpConfigurer::disable)|IgnoreAntiforgeryToken|verify_authenticity_token,?\s*(?:raise|only|except)", "CSRF desligado"),
    ("AUTZ-01", "CWE-862", None, r"@PermitAll\b|\[AllowAnonymous\]|\.permitAll\s*\(|AllowAny\b|@Public\s*\(\)", "acesso público: confirmar intenção"),
    ("AUTZ-05", "CWE-284", (".sql",), r"(?i)disable\s+row\s+level|bypassrls|using\s*\(\s*true\s*\)|security\s+definer|grant\s+all\b", "isolamento no banco"),
    ("AUTZ-05", "CWE-284", JS + PY + HTML + CFG, r"(?i)service_role", "chave que ignora RLS: conferir uso no cliente"),
    ("OBJ-03", "CWE-915", None, r"(?i)fields\s*=\s*[\"']__all__[\"']|\$guarded\s*=\s*\[\s*\]|\.(?:create|update|assign)\s*\(\s*(?:\w+\s*,\s*)?req(?:uest)?\.(?:body|json|all\(\))|\*\*(?:request\.(?:json|form)|data|payload|body)\b", "possível mass assignment"),
    ("CRI-02", "CWE-338", None, r"Math\.random\s*\(|\brandom\.(?:random|randint|choice|choices|randrange)\s*\(|new\s+Random\s*\(|\"math/rand\"|mt_rand\s*\(", "gerador não criptográfico: só importa em uso de segurança"),
    ("CRI-03", "CWE-327", None, r"(?i)\b(?:md5|sha-?1)\b\s*[\"'(]|getInstance\s*\(\s*\"(?:MD5|SHA-?1|DES|DESede|RC4|AES(?:/ECB[^\"]*)?)\"|MODE_ECB|aes-\d+-ecb|CipherMode\.ECB|createHash\s*\(\s*[\"'](?:md5|sha1)", "algoritmo fraco"),
    ("CRI-06", "CWE-295", None, r"(?i)verify\s*=\s*False|rejectUnauthorized\s*:\s*false|NODE_TLS_REJECT_UNAUTHORIZED|InsecureSkipVerify\s*:\s*true|TrustAll|NoopHostnameVerifier|ServerCertificateCustomValidationCallback|_create_unverified_context|CERT_NONE|tls\.trust-all\s*=\s*true|curl\s[^\n]*\s(?:-k|--insecure)\b", "validação TLS desligada"),
    ("ARQ-01", "CWE-918", None, r"(?i)(?:requests|httpx|axios|fetch|urlopen|got|HttpClient\w*|RestTemplate|WebClient)\b(?:\.\w+)?\s*\(\s*[^)\n]{0,40}(?:req(?:uest)?\.|params|query|url\b)", "requisição com destino variável"),
    ("ARQ-06", "CWE-22", None, r"(?i)(?:open|send_file|sendFile|readFile(?:Sync)?|Paths\.get|new\s+File|File\.(?:Open|ReadAll\w*))\s*\([^)\n]*(?:req(?:uest)?\.|params|filename|file_name|nomeArquivo)", "caminho com valor externo"),
    ("ARQ-07", "CWE-22", None, r"\.extractall\s*\(|ZipInputStream|ZipFile\.ExtractToDirectory|getNextEntry\s*\(", "descompactação"),
    ("ARQ-08", "CWE-611", JV, r"(?:DocumentBuilderFactory|SAXParserFactory|XMLInputFactory|TransformerFactory|SchemaFactory)\.newInstance|new\s+SAXReader", "parser XML: conferir DTD"),
    ("ARQ-08", "CWE-611", PY + CS, r"resolve_entities\s*=\s*True|DtdProcessing\.Parse|XmlResolver\s*=\s*new|lxml\.etree|xml\.(?:sax|dom)", "parser XML: conferir DTD"),
    ("EXC-01", "CWE-636", None, r"(?i)(?:except[^:\n]*:|catch\s*(?:\([^)]*\))?\s*\{)\s*(?:return\s+true|return\s+next\(\)|next\(\))", "falha aberta"),
    ("EXC-02", "CWE-390", None, r"except(?:\s+\w+)?\s*:\s*pass\b|catch\s*(?:\([^)]*\))?\s*\{\s*\}", "exceção engolida"),
    ("LGPD-03", "CWE-532", None, r"(?i)(?:log(?:ger)?\.\w+|console\.\w+|print(?:ln)?)\s*\([^)\n]*(?:password|senha|token|secret|cpf|authorization)", "possível dado sensível em log"),
    ("CFG-01", "CWE-489", None, r"(?i)\bDEBUG\s*=\s*True\b|app\.run\([^)]*debug\s*=\s*True|APP_DEBUG\s*=\s*true|h2\.console\.enabled\s*=\s*true|UseDeveloperExceptionPage", "modo de desenvolvimento"),
    ("CFG-02", "CWE-200", CFG, r"(?i)exposure\.include\s*[=:]\s*[\"']?\*|swagger-ui\.always-include\s*[=:]\s*true|include:\s*[\"']\*[\"']", "endpoint de gestão exposto"),
    ("IA-03", "CWE-269", None, r"(?i)bypassPermissions|dangerously[-_]?skip[-_]?permissions|--yolo\b|auto_?approve[\"']?\s*[:=]\s*[\"']?(?:true|all)", "agente sem aprovação"),
    ("K8S-01", "CWE-250", YML, r"(?i)privileged:\s*true|allowPrivilegeEscalation:\s*true|runAsUser:\s*0\b|runAsNonRoot:\s*false", "contêiner privilegiado"),
    ("K8S-06", "CWE-668", YML, r"host(?:Path|Network|PID|IPC):\s*(?:true|$)", "acesso ao nó"),
    ("K8S-02", "CWE-269", YML, r"name:\s*cluster-admin|(?:verbs|resources|apiGroups):\s*\[\s*[\"']\*[\"']", "RBAC amplo"),
    ("CONT-05", "CWE-250", YML, r"docker\.sock|cap_add|network_mode:\s*[\"']?host", "isolamento do contêiner"),
    ("IAC-01", "CWE-732", (".tf", ".json") + YML, r"(?i)public-read|publicly_accessible\s*=\s*true|PubliclyAccessible[\"']?:\s*true|block_public_\w+\s*=\s*false|allUsers|allow_blob_public_access\s*=\s*true", "recurso público"),
    ("IAC-02", "CWE-269", (".tf", ".json") + YML, r"(?i)[\"']?(?:actions?|resources?)[\"']?\s*[:=]\s*\[?\s*[\"']\*[\"']", "permissão com curinga"),
    ("IAC-03", "CWE-284", (".tf",) + YML, r"0\.0\.0\.0/0|::/0", "origem irrestrita: conferir porta e sentido"),
    ("SUP-09", "CWE-494", None, r"(?:curl|wget)\s[^\n|]*\|\s*(?:sudo\s+)?(?:ba|z)?sh\b", "script remoto executado"),
]
REGRAS = [(r, c, e, re.compile(x), o) for r, c, e, x, o in REGRAS]
# tratamento de erro que devolve algo em arquivo que lida com identidade ou permissão
RE_FALHA_ABERTA = re.compile(r"(?:except\b[^\n]{0,160}:|catch\b[ \t]{0,8}(?:\([^)\n]{0,160}\))?[ \t]{0,8}\{)[ \t]{0,8}\r?\n(?:[^\n}]{0,300}\n){0,2}?[ \t]{0,80}return\s{1,8}(?!None\b|null\b|false\b|False\b|undefined\b|;)(?![^\n]{0,200}(?:40[0-9]|50[0-9]|[Uu]nauthor|[Ff]orbidden|[Ee]rr))")
RE_IDENT = re.compile(r"(?i)\bjwt\b|authoriz|authenticat|permiss|verify|\brole|papel|signature|assinatura")
RE_BIDI = re.compile("[\u202a-\u202e\u2066-\u2069]")
RE_INVIS = re.compile("[\u200b\u2060\U000e0000-\U000e007f]")
RE_USES = re.compile(r"^\s*-?\s*uses:\s*[\"']?([^\s\"'#]+)")
RE_GHA_INJ = re.compile(r"\$\{\{[^}]*github\.(?:event\.(?:issue|pull_request|comment|review|discussion|head_commit|commits|pages|workflow_run)\b|head_ref)[^}]*\}\}")
RE_SUPRIME = re.compile(r"(?i)\bnosemgrep\b|#\s*nosec\b|//\s*NOSONAR|gitleaks:allow|checkov:skip|tfsec:ignore|trivy:ignore|lgtm\[")
ARQ_SUPRIME = {".gitleaks.toml", ".gitleaksignore", ".semgrepignore", ".trivyignore", ".checkov.yaml", ".bandit", "osv-scanner.toml"}
RE_AGENTE = re.compile(r"(?i)(?:^|/)(?:CLAUDE(?:\.local)?\.md|AGENTS\.md|GEMINI\.md|SKILL\.md|\.mcp\.json|mcp\.json|\.cursorrules|\.windsurfrules|copilot-instructions\.md)$|(?:^|/)\.(?:claude|cursor|codex|gemini|windsurf)/")
RE_ENVARQ = re.compile(r"(?i)(?:^|/)\.env(?:\.(?!example$|sample$|template$|dist$)[\w.-]+)?$|\.(?:pem|p12|pfx|jks|keystore|kdbx)$|(?:^|/)(?:id_rsa|id_ed25519|credentials\.json|service[-_]account\w*\.json)$")
RE_DOC = re.compile(r"(?i)\.(?:md|rst|adoc|txt|lock|svg|map|csv)$|(?:^|/)(?:package-lock\.json|yarn\.lock|pnpm-lock\.yaml|go\.sum)$|\.min\.(?:js|css)$")
RE_TESTE = re.compile(r"(?i)(?:^|/)(?:tests?|__tests__|spec|fixtures?|examples?|docs?|samples?)/|(?:_test|\.test|\.spec|Test)\.\w+$")


def ignorado(c):
    return any(p in IGNORAR_DIRS for p in c.split("/")[:-1])


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--saida", required=True)
    p.add_argument("--historico", action="store_true", help="busca segredos em todos os objetos Git alcançáveis")
    p.add_argument("--tudo", action="store_true", help="no modo diff, analisa também arquivos não alterados")
    a = p.parse_args()
    saida = Path(a.saida)
    ctx = ler_json(saida / "contexto.json")
    fonte = Fonte(ctx["repositorio"], ctx.get("commit"))
    cands, vistos = [], set()

    def add(req, cwe, arq, n, trecho, obs):
        if (req, arq, n) in vistos:
            return
        vistos.add((req, arq, n))
        cands.append({"requisito": req, "cwe": cwe, "arquivo": arq, "linha": n,
                      "trecho": redigir(trecho.strip(), arq)[:240], "observacao": obs,
                      "contextoTeste": bool(RE_TESTE.search(arq)), "decisao": "PENDENTE"})

    todos = fonte.listar()
    nomes = {c for c, _ in todos}
    alvo = set(ctx["arquivosAlterados"]) if ctx.get("arquivosAlterados") is not None and not a.tudo else None
    grandes = [c for c, t in todos if t > MAX_ARQUIVO and not ignorado(c)]
    pulados = sorted({d for c, _ in todos for d in c.split("/")[:-1] if d in IGNORAR_DIRS})
    lista = [c for c, t in todos if t <= MAX_ARQUIVO and not ignorado(c) and (alvo is None or c in alvo)]

    for c in lista:
        if RE_ENVARQ.search(c):
            add("SEG-01", "CWE-798", c, 1, "(arquivo)", "arquivo de credencial versionado")
        if RE_AGENTE.search(c):
            add("IA-16", "CWE-1427", c, 1, "(arquivo)", "instrução ou configuração de agente: ler como dado")
        if c.rsplit("/", 1)[-1] in ARQ_SUPRIME:
            add("CICD-09", "CWE-1053", c, 1, "(arquivo)", "configuração que pode suprimir achados de scanner")

    lidos = 0
    for c, texto in fonte.varrer(lista):
        lidos += 1
        base = c.lower()
        nome = base.rsplit("/", 1)[-1]
        doc = bool(RE_DOC.search(c))
        gha = "/.github/workflows/" in "/" + base or nome in ("action.yml", "action.yaml")
        docker = nome.startswith("dockerfile") or nome.endswith((".dockerfile", "containerfile"))
        for n, lin in enumerate(texto.splitlines(), 1):
            if not re.search(r"(?:-lock\.|\.lock$|\.sum$)", nome):
                for tipo, _, _ in segredos_na_linha(lin, c):
                    add("SEG-01", "CWE-798", c, n, lin[:2000], tipo)
            if RE_BIDI.search(lin):
                add("IA-16", "CWE-1007", c, n, "(conteúdo oculto)", "controle bidirecional: código exibido difere do real")
            elif RE_INVIS.search(lin):
                add("IA-16", "CWE-1007", c, n, "(conteúdo oculto)", "caractere invisível")
            if doc:
                continue
            curta = lin[:2000]
            for req, cwe, exts, rx, obs in REGRAS:
                if (exts is None or base.endswith(exts) or (nome.startswith(".env") and ".env" in exts)) and rx.search(curta):
                    add(req, cwe, c, n, curta, obs)
            if RE_SUPRIME.search(curta):
                add("CICD-09", "CWE-1053", c, n, curta, "supressão de scanner: revisar motivo")
            if gha:
                m = RE_USES.match(curta)
                if m and not m.group(1).startswith(("./", "docker://")) and not re.search(r"@[0-9a-f]{40}$", m.group(1)):
                    add("CICD-02", "CWE-829", c, n, curta, "action não fixada por SHA")
                if re.search(r"\bpull_request_target\b|\bworkflow_run\b", curta):
                    add("CICD-03", "CWE-94", c, n, curta, "gatilho privilegiado")
                if RE_GHA_INJ.search(curta):
                    add("CICD-04", "CWE-78", c, n, curta, "campo controlável interpolado (seguro se for só env:)")
                if re.search(r"permissions:\s*write-all", curta):
                    add("CICD-01", "CWE-250", c, n, curta, "token com escrita total")
        if not doc and RE_IDENT.search(texto):
            for m in RE_FALHA_ABERTA.finditer(texto):
                n = texto.count("\n", 0, m.start()) + 1
                add("EXC-01", "CWE-636", c, n, texto.splitlines()[n - 1], "erro devolve valor: confirmar que nega acesso")
        if gha and "jobs:" in texto and not re.search(r"(?m)^[ \t]*permissions:", texto):
            add("CICD-01", "CWE-250", c, 1, "(ausência de permissions)", "herda o padrão da organização")
        if docker:
            usuarios = re.findall(r"(?im)^[ \t]*USER[ \t]+(\S+)", texto)
            if not usuarios or usuarios[-1].split(":")[0] in ("root", "0"):
                add("CONT-01", "CWE-250", c, 1, "(sem USER não root)", "conferir USER da imagem base")
            for n, lin in enumerate(texto.splitlines(), 1):
                if re.match(r"(?i)\s*FROM\s+", lin) and "@sha256:" not in lin and not re.search(r"(?i)\sscratch\b", lin):
                    add("CONT-02", "CWE-1395", c, n, lin, "imagem sem digest (ignore se for estágio anterior)")

    travas = {"package.json": ("package-lock.json", "yarn.lock", "pnpm-lock.yaml", "bun.lock", "npm-shrinkwrap.json"),
              "Cargo.toml": ("Cargo.lock",), "go.mod": ("go.sum",), "composer.json": ("composer.lock",),
              "Gemfile": ("Gemfile.lock",), "pyproject.toml": ("uv.lock", "poetry.lock", "pdm.lock", "pylock.toml", "requirements.txt")}
    for c in sorted(nomes):
        pasta, _, nome = c.rpartition("/")
        if nome in travas and not ignorado(c) and (alvo is None or c in alvo):
            partes = pasta.split("/") if pasta else []
            acima = ["/".join(partes[:i]) for i in range(len(partes), -1, -1)]
            if not any((f"{d}/{t}" if d else t) in nomes for d in acima for t in travas[nome]):
                add("SUP-03", "CWE-494", c, 1, "(sem lockfile)", "lockfile não encontrado")

    hist = None
    if a.historico:
        hist = {"objetos": 0, "ignoradosPorTamanho": 0}
        if not ctx.get("commit"):
            hist["erro"] = "não há repositório Git"
        else:
            repo = ctx["repositorio"]
            objs = {}
            for l in git(repo, "rev-list", "--objects", "--all").splitlines():
                sha, _, cam = l.partition(" ")
                if cam:
                    objs.setdefault(sha, cam)
            atuais = {v[0] for v in fonte._blobs.values()}
            info = git(repo, "cat-file", "--batch-check", entrada=("\n".join(objs) + "\n").encode())
            shas = []
            for l in info.splitlines():
                q = l.split()
                if len(q) == 3 and q[1] == "blob" and q[0] not in atuais and not ignorado(objs[q[0]]):
                    if int(q[2]) <= MAX_ARQUIVO:
                        shas.append(q[0])
                    else:
                        hist["ignoradosPorTamanho"] += 1
            for i in range(0, len(shas), 200):
                lote = shas[i:i + 200]
                for sha, t in zip(lote, blobs(repo, lote)):
                    hist["objetos"] += 1
                    cam = objs[sha]
                    if t is None or re.search(r"(?:-lock\.|\.lock$|\.sum$)", cam.lower()):
                        continue
                    for n, lin in enumerate(t.splitlines(), 1):
                        for tipo, _, _ in segredos_na_linha(lin, cam):
                            add("SEG-02", "CWE-540", f"{cam}@blob:{sha[:12]}", n, lin[:2000], f"{tipo} no histórico")

    cont = Counter(x["requisito"] for x in cands)
    gravar_json(saida / "triagem.json", {
        "aviso": "Candidatos por padrão textual. Cada um exige leitura do código; ausência de candidato não prova segurança.",
        "alvo": ctx["identificador"], "arquivosLidos": lidos, "arquivosGrandesNaoLidos": grandes,
        "pastasIgnoradas": pulados, "historico": hist, "porRequisito": dict(cont.most_common()),
        "candidatos": sorted(cands, key=lambda x: (x["contextoTeste"], x["requisito"], x["arquivo"], x["linha"]))})
    print(f"Arquivos lidos: {lidos}. Candidatos: {len(cands)} ({sum(x['contextoTeste'] for x in cands)} em teste ou exemplo).")
    for r, q in cont.most_common():
        print(f"  {r:9} {q}")
    if grandes:
        print(f"Não lidos por tamanho: {len(grandes)} (registre como limitação)")
    if pulados:
        print("Pastas versionadas ignoradas: " + ", ".join(pulados) + " (registre como limitação)")
    if hist:
        print("Histórico: " + ", ".join(f"{k}={v}" for k, v in hist.items()))


if __name__ == "__main__":
    main()
