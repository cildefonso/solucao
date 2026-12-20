"""Funções compartilhadas. Somente biblioteca padrão; só provar.py executa código do projeto, com pedido explícito."""
import hashlib
import functools
import json
import os
import re
import subprocess
import sys
from pathlib import Path

RAIZ_SKILL = Path(__file__).resolve().parent.parent
SEGREDO = "[SEGREDO_REMOVIDO]"
PESSOAL = "[DADO_PESSOAL_REMOVIDO]"
IGNORAR_DIRS = {".git", "node_modules", "vendor", "dist", "build", "target", ".venv", "venv",
                "__pycache__", ".next", ".gradle", ".terraform", "coverage", ".idea"}
MAX_ARQUIVO = 1_500_000

for fluxo in (sys.stdout, sys.stderr):
    if hasattr(fluxo, "reconfigure"):
        fluxo.reconfigure(encoding="utf-8", errors="replace")


def sair(msg, codigo=2):
    print(f"ERRO: {msg}", file=sys.stderr)
    raise SystemExit(codigo)


# ---------------------------------------------------------------- leitura e escrita
def ler_json(caminho, padrao=None):
    p = Path(caminho)
    if not p.exists():
        if padrao is not None:
            return padrao
        sair(f"arquivo não encontrado: {p}")
    try:
        return json.loads(p.read_text(encoding="utf-8-sig"))
    except json.JSONDecodeError as e:
        sair(f"JSON inválido em {p.name}: linha {e.lineno}, {e.msg}")


def gravar(caminho, texto):
    p = Path(caminho)
    tmp = p.with_name(p.name + ".tmp")
    tmp.write_text(texto, encoding="utf-8")
    try:
        os.chmod(tmp, 0o600)
    except OSError:
        pass
    os.replace(tmp, p)


def gravar_json(caminho, dados):
    gravar(caminho, json.dumps(dados, ensure_ascii=False, indent=2) + "\n")


# ---------------------------------------------------------------- git sem efeitos colaterais
def git(repo, *args, entrada=None, texto=True, ok=False):
    """Git em modo leitura: sem hooks, fsmonitor, configuração global nem acesso à rede."""
    amb = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
    amb.update(GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.devnull, GIT_TERMINAL_PROMPT="0",
               GIT_OPTIONAL_LOCKS="0", GIT_NO_LAZY_FETCH="1", GIT_NO_REPLACE_OBJECTS="1")
    cmd = ["git", "-c", "core.fsmonitor=false", "-c", f"core.hooksPath={os.devnull}",
           "-c", f"safe.directory={Path(repo).resolve()}", "--no-pager", "-C", str(repo), *args]
    try:
        r = subprocess.run(cmd, input=entrada, capture_output=True, env=amb)
    except FileNotFoundError:
        return None
    if r.returncode != 0:
        if ok:
            return None
        sair("git falhou: " + r.stderr.decode("utf-8", "replace").strip()[:400])
    return r.stdout.decode("utf-8", "replace") if texto else r.stdout


def resolver_commit(repo, ref):
    s = git(repo, "rev-parse", "--verify", "--end-of-options", f"{ref}^{{commit}}", ok=True)
    return s.strip() if s else None


class Fonte:
    """Lê arquivos do commit auditado ou, sem Git, da árvore de trabalho."""

    def __init__(self, repo, commit=None):
        self.repo = Path(repo).resolve()
        self.commit = commit or None
        self._cache = {}
        self._blobs = None

    def listar(self):
        """Devolve [(caminho, tamanho)] sem symlinks nem submódulos."""
        if self.commit:
            if self._blobs is None:
                self._blobs = {}
                bruto = git(self.repo, "ls-tree", "-r", "-l", "-z", "--full-tree", self.commit)
                for item in bruto.split("\0"):
                    if not item:
                        continue
                    meta, caminho = item.split("\t", 1)
                    modo, tipo, sha, tam = meta.split()
                    if tipo == "blob" and modo != "120000":
                        self._blobs[caminho] = (sha, int(tam) if tam.isdigit() else 0)
            return [(c, t) for c, (_, t) in self._blobs.items()]
        saida = []
        for base, dirs, arqs in os.walk(self.repo, followlinks=False):
            dirs[:] = [d for d in dirs if d not in IGNORAR_DIRS and not Path(base, d).is_symlink()]
            for a in arqs:
                p = Path(base, a)
                if not p.is_symlink() and p.is_file():
                    saida.append((p.relative_to(self.repo).as_posix(), p.stat().st_size))
        return sorted(saida)

    def ler(self, caminho):
        """Texto do arquivo, ou None se não existir, for symlink ou sair do repositório."""
        if caminho in self._cache:
            return self._cache[caminho]
        dados = None
        if self.commit:
            self.listar()
            item = self._blobs.get(caminho)
            if item:
                dados = git(self.repo, "cat-file", "blob", item[0], texto=False, ok=True)
        else:
            p = self.repo / caminho
            try:
                real = p.resolve(strict=True)
                if real.is_relative_to(self.repo) and not p.is_symlink() and real.is_file():
                    dados = real.read_bytes()
            except (OSError, ValueError):
                dados = None
        txt = None if dados is None else dados.decode("utf-8", "replace")
        self._cache[caminho] = txt
        return txt

    def varrer(self, caminhos):
        """Itera (caminho, texto) com um único processo git."""
        if not self.commit:
            for c in caminhos:
                t = self.ler(c)
                self._cache.pop(c, None)
                if t is not None:
                    yield c, t
            return
        self.listar()
        for i in range(0, len(caminhos), 200):
            lote = caminhos[i:i + 200]
            yield from ((c, d) for c, d in zip(lote, blobs(self.repo, [self._blobs[c][0] for c in lote]))
                        if d is not None)

    def impressao(self):
        """Identificador da árvore quando não há commit."""
        h = hashlib.sha256()
        for c, _ in self.listar():
            h.update(c.encode() + b"\0" + hashlib.sha256((self.repo / c).read_bytes()).digest())
        return "arvore-" + h.hexdigest()


def blobs(repo, shas):
    bruto = git(repo, "cat-file", "--batch", entrada=("\n".join(shas) + "\n").encode(), texto=False)
    pos = 0
    for _ in shas:
        fim = bruto.index(b"\n", pos)
        partes = bruto[pos:fim].split()
        pos = fim + 1
        if len(partes) != 3 or not partes[2].isdigit():
            yield None
            continue
        tam = int(partes[2])
        dados = bruto[pos:pos + tam]
        pos += tam + 1
        yield None if b"\0" in dados[:8000] else dados.decode("utf-8", "replace")


# ---------------------------------------------------------------- dados sensíveis
PADROES_SEGREDO = [
    ("chave privada", re.compile(r"-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----")),
    ("chave AWS", re.compile(r"\b(?:AKIA|ASIA)[0-9A-Z]{16}\b")),
    ("token GitHub", re.compile(r"\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{50,})")),
    ("token GitLab", re.compile(r"\bglpat-[A-Za-z0-9_-]{20,}")),
    ("token Slack", re.compile(r"\bxox[abeprs]-[A-Za-z0-9-]{10,}")),
    ("chave Google", re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b")),
    ("chave Stripe", re.compile(r"\b[rs]k_live_[0-9A-Za-z]{16,}")),
    ("chave de provedor de IA", re.compile(r"\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{24,}")),
    ("token npm", re.compile(r"\bnpm_[A-Za-z0-9]{36}\b")),
    ("JWT", re.compile(r"\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}")),
    ("credencial em URL", re.compile(r"\b[a-z][a-z0-9+.-]{1,20}://[^\s:/@'\"{}$<>]{1,100}:[^\s@'\"{}$<>/]{3,200}@", re.I)),
]
RE_ATRIB = re.compile(
    r"""(?ix)([\w.-]{0,60}(?:passw(?:or)?d|senha|secret|segredo|api[_-]?key|access[_-]?key|private[_-]?key
        |client[_-]?secret|auth[_-]?token|access[_-]?token|jwt[_-]?key)[\w.-]{0,40}["']?\s*(?::=|=>|=|:)\s*)
        (["'])([^"'\r\n]{6,200})\2""")
RE_ENV = re.compile(
    r"(?i)^(\s*(?:export\s+|ENV\s+|ARG\s+|-\s+)?[\w.-]{0,60}(?:password|passwd|senha|secret|api[_-]?key|access[_-]?key"
    r"|private[_-]?key|token)[\w.-]{0,40}\s*[=:]\s*)([^\s\"'#$<{][^\s#]{5,200})")
RE_PLACE = re.compile(
    r"(?i)^(?:\$|%|<|\{|process\.env|os\.environ|secretkeyref|x{3,}|\*{3,}|\.{3}|null$|none$|true$|false$|undefined$)"
    r"|REMOVIDO\]|\$\{|\{\{")
RE_CPF = re.compile(r"(?<![\w.-])(\d{3}\.\d{3}\.\d{3}-\d{2})(?![\w-])")
RE_CPF_NU = re.compile(r"(?i)\b(?:cpf|nr_?cpf|num_?cpf)\b\W{1,5}(\d{11})\b")
EXT_ENV = (".env", ".properties", ".yml", ".yaml", ".ini", ".conf", ".cfg", ".toml", ".sh", "dockerfile")


def cpf_valido(txt):
    d = [int(x) for x in txt if x.isdigit()]
    if len(d) != 11 or len(set(d)) == 1:
        return False
    for n in (9, 10):
        s = sum(d[i] * (n + 1 - i) for i in range(n)) * 10 % 11 % 10
        if s != d[n]:
            return False
    return True


def segredos_na_linha(linha, caminho=""):
    """Lista (tipo, início, fim) do valor sensível."""
    linha = linha[:4000]
    achados = [(nome, m.start(), m.end()) for nome, rx in PADROES_SEGREDO for m in rx.finditer(linha)]
    for m in RE_ATRIB.finditer(linha):
        if not RE_PLACE.search(m.group(3)):
            achados.append(("valor literal em campo de segredo", m.start(3), m.end(3)))
    base = caminho.lower().rsplit("/", 1)[-1]
    if base.startswith((".env", "dockerfile")) or base.endswith(EXT_ENV):
        m = RE_ENV.match(linha)
        if m and not RE_PLACE.search(m.group(2)):
            achados.append(("valor literal em configuração", m.start(2), m.end(2)))
    return achados


def redigir(linha, caminho=""):
    """Remove segredo e CPF de uma linha."""
    if re.search(r"PRIVATE KEY", linha):
        return SEGREDO
    for _, ini, fim in sorted(segredos_na_linha(linha, caminho), key=lambda x: -x[1]):
        linha = linha[:ini] + SEGREDO + linha[fim:]
    linha = RE_CPF.sub(lambda m: PESSOAL if cpf_valido(m.group(1)) else m.group(0), linha)
    return RE_CPF_NU.sub(lambda m: m.group(0).replace(m.group(1), PESSOAL) if cpf_valido(m.group(1)) else m.group(0), linha)


def vazamentos(texto):
    """Tipos de dado sensível ainda presentes em um artefato, com a linha."""
    saida = []
    for n, lin in enumerate(texto.splitlines(), 1):
        saida += [(n, nome) for nome, _, _ in segredos_na_linha(lin)]
        saida += [(n, "CPF") for rx in (RE_CPF, RE_CPF_NU) for m in rx.finditer(lin) if cpf_valido(m.group(1))]
    return saida



# ---------------------------------------------------------------- receitas
RE_REC = re.compile(r"^- \*\*([A-Z0-9]+-\d{2})\*\* \{([^}]*)\} (.+?) \*\*Prova:\*\* (.+)$")


@functools.lru_cache(maxsize=1)
def receitas():
    """Receitas por requisito; os guias são a fonte única."""
    r = {}
    for arq in sorted((RAIZ_SKILL / "references").glob("receitas-*.md")):
        for lin in arq.read_text(encoding="utf-8").splitlines():
            m = RE_REC.match(lin)
            if m:
                r[m[1]] = {"marcas": [x.strip() for x in m[2].split(",")], "correcao": m[3], "prova": m[4],
                           "guia": "references/" + arq.name}
    return r


def norm(s):
    return re.sub(r"\s+", " ", s).strip()


RE_MARCA = re.compile(r"\[(?:SEGREDO|DADO_PESSOAL)_REMOVIDO\]")


def localizar(trecho, texto, linha=None):
    """Linha (a partir de 1) em que o trecho aparece, a mais próxima da indicada; None se não existir."""
    t = [norm(x) for x in str(trecho or "").strip("\n").splitlines()]
    if not any(t) or texto is None:
        return None
    rx = [re.compile(".*".join(re.escape(p) for p in RE_MARCA.split(x))) for x in t]
    ls = [norm(x) for x in texto.splitlines()]
    ok = [i + 1 for i in range(len(ls) - len(t) + 1) if all(r.search(ls[i + k]) for k, r in enumerate(rx) if t[k])]
    return min(ok, key=lambda i: abs(i - (linha or 1))) if ok else None


def carregar_plano(pasta):
    p = ler_json(Path(pasta) / "plano.json")
    if not isinstance(p.get("itens"), list) or not all(isinstance(i, dict) and i.get("achado") for i in p["itens"]):
        sair("plano.json: 'itens' deve ser uma lista de objetos com 'achado'")
    return p


def mudou(repo, a, b):
    """Arquivos diferentes entre dois commits, sem seguir renomeação."""
    s = git(repo, "diff", "--name-only", "--no-renames", "-z", "--no-ext-diff", "--no-textconv", a, b)
    return {x for x in s.split("\0") if x}
