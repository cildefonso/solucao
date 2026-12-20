# Exemplos: Python

Adapte nomes e confira a versão instalada. Índice: dono do objeto · fail closed e JWT · SQL · processo · caminho · descompactação · SSRF · XML · segredo na partida · senha · webhook · FastAPI · Django.

## Dono do objeto (OBJ-01)

```python
def buscar_pedido(db, pedido_id: int, usuario_id: int):
    """O usuário é obrigatório: não existe versão sem ele."""
    return db.execute(
        "SELECT id, total FROM pedidos WHERE id = ? AND usuario_id = ?",
        (pedido_id, usuario_id),
    ).fetchone()
```

O handler devolve 404 quando vier `None`.

## Fail closed e JWT (EXC-01, TOK-01, TOK-02)

```python
import jwt

class NaoAutenticado(Exception):
    """Convertida em 401 pelo tratador global."""

def identificar(cabecalho, chave, emissor, audiencia):
    esquema, _, token = (cabecalho or "").partition(" ")
    if esquema.lower() != "bearer" or not token:
        raise NaoAutenticado
    try:
        return jwt.decode(
            token, chave, algorithms=["RS256"], issuer=emissor, audience=audiencia, leeway=30,
            options={"require": ["exp", "iss", "aud", "sub"]},
        )
    except jwt.InvalidTokenError as erro:
        raise NaoAutenticado from erro
```

Falha de rede ao buscar a chave deve virar 503, nunca acesso.

## SQL (INJ-01, INJ-02)

```python
ORDENACAO = {"nome": "nome", "preco": "preco_centavos"}

def buscar_produtos(db, termo: str, ordem: str):
    if ordem not in ORDENACAO:
        raise ValueError("ordenação inválida")
    literal = termo.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return db.execute(
        "SELECT id, nome FROM produtos WHERE nome LIKE ? ESCAPE '\\' ORDER BY " + ORDENACAO[ordem],
        (f"%{literal}%",),
    ).fetchall()
```

## Processo externo (INJ-04)

```python
import subprocess

def contar_linhas(caminho: str) -> str:
    r = subprocess.run(["/usr/bin/wc", "-l", "--", caminho], capture_output=True, text=True,
                       timeout=10, check=True, env={"LC_ALL": "C"})
    return r.stdout
```

## Caminho confinado (ARQ-06)

```python
from pathlib import Path

def caminho_seguro(base: Path, nome: str) -> Path:
    raiz = base.resolve(strict=True)
    alvo = (raiz / nome).resolve(strict=True)
    if not alvo.is_relative_to(raiz) or not alvo.is_file():
        raise PermissionError("arquivo fora da área permitida")
    return alvo
```

## Descompactação (ARQ-07)

```python
import stat, zipfile
from pathlib import Path

def extrair_zip(origem, destino: Path, max_itens=1000, max_bytes=100_000_000):
    raiz, total = destino.resolve(strict=True), 0
    with zipfile.ZipFile(origem) as z:
        itens = z.infolist()
        if len(itens) > max_itens:
            raise ValueError("itens demais")
        for i in itens:
            alvo = (raiz / i.filename).resolve()
            if not alvo.is_relative_to(raiz) or stat.S_ISLNK(i.external_attr >> 16):
                raise ValueError("entrada inválida")
            if i.is_dir():
                alvo.mkdir(parents=True, exist_ok=True)
                continue
            alvo.parent.mkdir(parents=True, exist_ok=True)
            with z.open(i) as e, open(alvo, "xb") as s:
                while bloco := e.read(65536):
                    total += len(bloco)  # bytes lidos de fato, não o tamanho declarado
                    if total > max_bytes:
                        raise ValueError("expansão acima do limite")
                    s.write(bloco)
```

Extraia em diretório temporário e mova só após o sucesso.

## SSRF com IP fixado (ARQ-01, ARQ-02)

```python
import ipaddress, socket
from urllib.parse import urlsplit
import urllib3

NAT64 = ipaddress.ip_network("64:ff9b::/96")

def ip_publico(texto: str) -> bool:
    ip = ipaddress.ip_address(texto)
    ip = getattr(ip, "ipv4_mapped", None) or ip
    if ip.version == 6 and (ip.sixtofour or ip.teredo or ip in NAT64):
        return False
    return ip.is_global and not ip.is_multicast

def baixar(url: str, hosts: set, limite=5_000_000) -> bytes:
    u = urlsplit(url)
    if u.scheme != "https" or u.username or u.password or (u.port or 443) != 443 or u.hostname not in hosts:
        raise ValueError("destino não permitido")
    ips = {x[4][0] for x in socket.getaddrinfo(u.hostname, 443, type=socket.SOCK_STREAM)}
    if not ips or not all(ip_publico(i) for i in ips):
        raise ValueError("endereço não permitido")
    # conecta ao IP validado, mas confere o certificado pelo nome
    with urllib3.HTTPSConnectionPool(
        sorted(ips)[0], 443, server_hostname=u.hostname, assert_hostname=u.hostname,
        cert_reqs="CERT_REQUIRED", timeout=urllib3.Timeout(connect=3, read=10), retries=False,
    ) as pool:
        caminho = (u.path or "/") + (f"?{u.query}" if u.query else "")
        r = pool.request("GET", caminho, headers={"Host": u.hostname}, redirect=False, preload_content=False)
        try:
            if r.status != 200:
                raise ValueError("resposta inesperada")
            corpo = r.read(limite + 1, decode_content=False)
        finally:
            r.close()
    if len(corpo) > limite:
        raise ValueError("resposta grande demais")
    return corpo
```

Não segue redirect: se precisar, chame a função de novo com a nova URL. Proxy corporativo muda o desenho: aplique a regra no proxy.

## XML sem DTD (ARQ-08)

```python
from lxml import etree

def ler_xml(dados: bytes):
    p = etree.XMLParser(resolve_entities=False, no_network=True, load_dtd=False, huge_tree=False)
    raiz = etree.fromstring(dados, p)
    if raiz.getroottree().docinfo.doctype:
        raise ValueError("DTD não permitida")
    return raiz
```

## Segredo validado na partida (SEG-04)

```python
import os

EXEMPLOS = {"troque-esta-chave", "changeme", "secret"}

def segredo(nome: str, minimo=32) -> str:
    valor = os.environ.get(nome, "")
    if len(valor) < minimo or valor.lower() in EXEMPLOS:
        raise RuntimeError(f"{nome} ausente ou fraco")  # nunca inclua o valor
    return valor
```

## Senha com migração (CRI-01)

```python
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

ph = PasswordHasher(time_cost=2, memory_cost=19456, parallelism=1)
FICTICIO = ph.hash("valor-para-igualar-o-tempo")

def conferir(guardado, senha, regravar, conferir_legado):
    if guardado is None:            # conta inexistente: gasta o mesmo tempo
        try:
            ph.verify(FICTICIO, senha)
        except VerificationError:
            pass
        return False
    if not guardado.startswith("$argon2"):
        if not conferir_legado(guardado, senha):
            return False
        regravar(ph.hash(senha))
        return True
    try:
        ph.verify(guardado, senha)
    except (VerificationError, InvalidHashError):
        return False
    if ph.check_needs_rehash(guardado):
        regravar(ph.hash(senha))
    return True
```

## Webhook (API-07)

```python
import hashlib, hmac, time

def webhook_valido(corpo_bruto: bytes, horario: str, assinatura: str, chave: bytes, janela=300) -> bool:
    if not horario.isascii() or not horario.isdigit() or abs(time.time() - int(horario)) > janela:
        return False
    esperado = hmac.new(chave, horario.encode() + b"." + corpo_bruto, hashlib.sha256).hexdigest()
    return hmac.compare_digest(esperado.encode(), assinatura.encode("utf-8", "replace"))
```

O formato assinado é do provedor: siga a documentação dele. Depois de validar, grave o ID do evento com restrição única para barrar repetição.

## FastAPI (AUTZ-02, OBJ-03, WEB-07)

```python
app = FastAPI(dependencies=[Depends(usuario_atual)])   # tudo exige identidade

class PerfilEntrada(BaseModel):
    model_config = ConfigDict(extra="forbid")
    nome: str = Field(min_length=1, max_length=120)

app.add_middleware(CORSMiddleware, allow_origins=["https://app.exemplo.com"], allow_credentials=True,
                   allow_methods=["GET", "POST"], allow_headers=["Authorization", "Content-Type"])
```

Rotas públicas ficam em outra aplicação ou router montado à parte, pois dependência global não se desliga por rota. `/docs` e `/openapi.json` não passam por ela: desative em produção.

## Django

`get_object_or_404(Pedido, pk=pk, dono=request.user)`; `fields` explícito em serializer e form; `format_html` no lugar de `mark_safe`; `SECURE_PROXY_SSL_HEADER` só se o proxy apaga o header do cliente; rode `manage.py check --deploy`.
