#!/usr/bin/env python3
"""Confere as correções contra o Git. Não executa código do projeto.

  conferir.py --saida PASTA [--parcial]

Saída 0: sem erros. Saída 1: há erros. --parcial aceita itens ainda em aberto.
"""
import argparse
import re
from collections import Counter
from pathlib import Path

from comum import Fonte, carregar_plano, git, localizar, mudou, resolver_commit, segredos_na_linha, vazamentos

FINAIS = {"CORRIGIDO_AGUARDA_RETESTE", "MITIGADO", "NAO_PROCEDE", "RISCO_ACEITO", "BLOQUEADO"}
STATUS = FINAIS | {"PENDENTE", "EM_ANDAMENTO"}
RE_TESTE = re.compile(r"(?i)(?:^|/)(?:tests?|__tests__|spec|e2e|fixtures?)/|(?:_test|\.test|\.spec|Tests?|IT)\.\w+$|(?:^|/)test_[^/]+$")
# regressões que costumam entrar disfarçadas de correção
SUSPEITOS = [
    ("supressão de scanner", r"(?i)\bnosemgrep\b|#\s*nosec\b|//\s*NOSONAR|gitleaks:allow|checkov:skip|trivy:ignore|tfsec:ignore"),
    ("teste desativado", r"@Disabled\b|@Ignore\b|pytest\.mark\.(?:skip|xfail)|unittest\.skip|\b(?:it|test|describe)\.(?:skip|only|todo)\s*\(|\bx(?:it|describe|test)\s*\(|\bt\.Skip\(|\[Fact\(Skip"),
    ("TLS sem validação", r"(?i)verify\s*=\s*False|rejectUnauthorized\s*:\s*false|InsecureSkipVerify\s*:\s*true|trust-all\s*=\s*true|CERT_NONE|_create_unverified_context"),
    ("erro engolido", r"except(?:\s+\w+)?\s*:\s*pass\b|catch\s*(?:\([^)\n]{0,80}\))?\s*\{\s*\}"),
    ("CORS amplo", r"(?i)allow_origins\s*=\s*\[\s*[\"']\*|AllowAnyOrigin|access-control-allow-origin[\"'\s:,]{1,6}\*"),
    ("CSRF desligado", r"(?i)csrf_exempt|csrf\(\)\.disable|IgnoreAntiforgeryToken"),
    ("política aberta", r"(?i)(?:using|with\s+check)\s*\(\s*true\s*\)|disable\s+row\s+level"),
    ("execução por shell", r"shell\s*=\s*True|shell\s*:\s*true"),
]
SUSPEITOS = [(n, re.compile(x)) for n, x in SUSPEITOS]


def texto(v, n=10):
    return isinstance(v, str) and len(v.strip()) >= n


def adicionadas(repo, base, novo):
    """Itera (arquivo, linha, conteúdo) das linhas acrescentadas."""
    s = git(repo, "-c", "core.quotePath=false", "diff", "--no-ext-diff", "--no-textconv", "--no-color", "--no-renames", "-U0",
            "--src-prefix=a/", "--dst-prefix=b/", base, novo)
    arq, n, cab = None, 0, True
    for l in s.split("\n"):
        if l.startswith("diff --git "):
            arq, cab = None, True
        elif cab and l.startswith("+++ "):
            arq = l[6:].rstrip("\t").strip('"') if l[4:6] == "b/" or l[4:6] == '"b' else None
        elif l.startswith("@@"):
            cab, n = False, int(re.search(r"\+(\d+)", l)[1])
        elif not cab and l.startswith("+") and arq:
            yield arq, n, l[1:]
            n += 1


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--saida", required=True)
    p.add_argument("--parcial", action="store_true")
    a = p.parse_args()
    pasta = Path(a.saida)
    plano = carregar_plano(pasta)
    repo, base = plano["repositorio"], plano["base"]
    novo = resolver_commit(repo, "HEAD")
    erros, avisos = [], []
    E, A = erros.append, avisos.append
    if not resolver_commit(repo, base):
        E("o commit de base não existe mais neste repositório")
        base = novo
    elif git(repo, "merge-base", "--is-ancestor", base, novo, ok=True) is None:
        E("a branch atual não descende da base do plano; a comparação não é válida")
    ramo = (git(repo, "symbolic-ref", "--short", "-q", "HEAD", ok=True) or "").strip()
    if novo != base and ramo in ("main", "master", "develop", "production"):
        E(f"as correções estão na branch {ramo}; use uma branch própria")
    fonte, velha = Fonte(repo, novo), Fonte(repo, base)
    intervalo = set(git(repo, "rev-list", f"{base}..{novo}").split())
    alterados = mudou(repo, base, novo)
    cobertos, aceitos_item = set(), plano.get("suspeitosAceitos") or {}

    for i, q in Counter(x["achado"] for x in plano["itens"]).items():
        if q > 1:
            E(f"{i}: item repetido")
    for it in plano["itens"]:
        i, st = it["achado"], it.get("status")
        if st not in STATUS:
            E(f"{i}: status inválido '{st}'")
            continue
        commits = []
        for c in it.get("commits") or []:
            sha = resolver_commit(repo, c)
            if not sha or sha not in intervalo:
                E(f"{i}: commit {c} não está entre a base e a versão atual")
            else:
                commits.append(sha)
                cobertos |= set(git(repo, "diff-tree", "--no-commit-id", "--name-only", "--no-renames", "-r", "-z", sha).split("\0")) - {""}
        if st in ("PENDENTE", "EM_ANDAMENTO"):
            if not a.parcial:
                E(f"{i}: ainda {st}; conclua ou use BLOQUEADO com justificativa")
            continue
        just = it.get("justificativa")
        if st in ("NAO_PROCEDE", "BLOQUEADO", "MITIGADO", "RISCO_ACEITO") and not texto(just, 20):
            E(f"{i}: {st} exige justificativa concreta")
        if st == "NAO_PROCEDE":
            m = re.search(r"([\w./@\[\]()-]+\.\w+):(\d+)", just or "")
            t = fonte.ler(m[1]) if m else None
            if t is None or not 1 <= int(m[2]) <= len(t.splitlines()):
                E(f"{i}: NAO_PROCEDE exige, na justificativa, o local existente (arquivo:linha) do controle")
        if st == "RISCO_ACEITO":
            ac = it.get("aceite") or {}
            if not all(texto(str(ac.get(k, "")), 3) for k in ("responsavel", "data", "validade")):
                E(f"{i}: RISCO_ACEITO exige aceite.responsavel, data e validade")
        if st == "MITIGADO" and not texto(it.get("residual")):
            E(f"{i}: MITIGADO exige risco residual e prazo em 'residual'")
        for x in it.get("acoesExternas") or []:
            if not texto(x.get("acao")):
                E(f"{i}: ação externa sem descrição; descreva ou remova com motivo em 'residual'")
            elif st == "CORRIGIDO_AGUARDA_RETESTE" and not (texto(x.get("responsavel"), 3) and x.get("confirmadaEm")):
                E(f"{i}: ação externa sem confirmação do responsável: {x['acao'][:60]}")
        if st != "CORRIGIDO_AGUARDA_RETESTE":
            continue

        if not it.get("requisitos"):
            E(f"{i}: escolha o requisito correspondente")
        if not texto(it.get("causaRaiz"), 20):
            E(f"{i}: causa raiz não descrita")
        v = it.get("variantes") or {}
        if not texto(v.get("busca")) or not isinstance(v.get("encontradas"), int):
            E(f"{i}: registre a busca de variantes e a quantidade encontrada")
        elif v["encontradas"] > 0 and not texto(v.get("destino")):
            E(f"{i}: variantes encontradas sem destino")
        if it.get("podeQuebrar") and not texto(it.get("reversao")):
            E(f"{i}: correção que pode afetar clientes ou dados exige plano em 'reversao'")
        if not commits and not (it.get("acoesExternas") and it.get("semTeste")):
            E(f"{i}: sem commit de correção")
        arqs = {e["arquivo"] for e in it.get("evidencias", []) if e.get("arquivo")}
        for e in it.get("evidencias", []):
            onde = localizar(e.get("trecho"), fonte.ler(e.get("arquivo", "")), e.get("linha"))
            if onde and not texto(e.get("permanece"), 20):
                E(f"{i}: o trecho vulnerável continua em {e['arquivo']}:{onde}; corrija ou explique em evidencias[].permanece")
        provas, sem = it.get("provas") or [], it.get("semTeste")
        if not provas:
            if not sem or not texto(sem.get("motivo"), 20) or not texto(sem.get("verificacao"), 20):
                E(f"{i}: sem prova; use provar.py ou preencha semTeste.motivo e semTeste.verificacao")
            else:
                A(f"{i}: corrigido sem teste automatizado")
        for pr in provas:
            if pr.get("saidaAntes") in (0, None) or pr.get("saidaDepois") != 0 or pr.get("base") != plano["base"]:
                E(f"{i}: prova inválida")
                continue
            if not resolver_commit(repo, pr.get("corrigido", "")):
                E(f"{i}: o commit da prova não existe mais; rode provar.py de novo")
                continue
            relev = arqs | set(pr.get("testes") or [])
            for sha in commits:
                relev |= set(git(repo, "diff-tree", "--no-commit-id", "--name-only", "--no-renames", "-r", "-z", sha).split("\0")) - {""}
            velhos = relev & mudou(repo, pr["corrigido"], novo)
            if velhos:
                E(f"{i}: prova desatualizada, mudou depois dela: {', '.join(sorted(velhos)[:4])}")
        if it.get("severidade") in ("Crítica", "Alta") and not texto(it.get("revisor"), 3):
            A(f"{i}: {it['severidade']} sem revisão humana")

    # o diff inteiro
    for arq, n, lin in adicionadas(repo, base, novo):
        teste = bool(RE_TESTE.search(arq))
        for tipo, _, _ in segredos_na_linha(lin, arq):
            (A if teste else E)(f"diff: possível segredo em {arq}:{n} ({tipo})")
        if arq.lower().endswith((".md", ".rst", ".lock")):
            continue
        for nome, rx in SUSPEITOS:
            if rx.search(lin[:2000]):
                chave = f"{arq}:{nome}"
                if texto(aceitos_item.get(chave), 20):
                    A(f"diff: {nome} em {arq}:{n}, aceito: {aceitos_item[chave][:80]}")
                else:
                    E(f"diff: {nome} em {arq}:{n}; remova ou justifique em suspeitosAceitos[\"{chave}\"]")
    antigos = {c for c, _ in velha.listar()}
    atuais = {c for c, _ in fonte.listar()}
    for c in sorted((antigos - atuais)):
        if RE_TESTE.search(c):
            E(f"diff: teste removido: {c}") if not texto(aceitos_item.get(f"{c}:teste removido"), 20) else A(f"diff: teste removido com justificativa: {c}")
    soltos = sorted(alterados - cobertos)
    if soltos:
        A("arquivos alterados fora dos commits listados: " + ", ".join(soltos[:8]))

    if not a.parcial:
        for k in ("suiteInicial", "suiteFinal"):
            s = plano.get(k) or {}
            if not texto(s.get("comando"), 2) or not texto(s.get("resultado"), 3):
                E(f"plano: preencha {k} (comando e resultado; se não houver suíte, diga isso)")
        c = (plano.get("suiteFinal") or {}).get("commit")
        if c and resolver_commit(repo, c) != novo:
            E("plano: suiteFinal foi executada em outro commit; rode de novo")
        elif not c:
            E("plano: informe suiteFinal.commit")
    for arq in sorted(pasta.iterdir()):
        if arq.is_file() and arq.suffix in (".json", ".md"):
            for n, tipo in vazamentos(arq.read_text(encoding="utf-8", errors="replace"))[:10]:
                E(f"dado sensível em {arq.name}:{n} ({tipo})")

    print("Itens: " + ", ".join(f"{k}={v}" for k, v in Counter(x.get("status") for x in plano["itens"]).items()))
    for t, l in (("ERROS", erros), ("AVISOS", avisos)):
        if l:
            print(f"\n{t} ({len(l)})\n" + "\n".join("  - " + x for x in l[:80]))
    if not erros:
        print("\nSem erros. O fechamento do achado depende do reteste independente.")
    raise SystemExit(1 if erros else 0)


if __name__ == "__main__":
    main()
