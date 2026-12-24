#!/usr/bin/env python3
"""Cria a pasta da auditoria e mantém a matriz de cobertura.

  iniciar.py --repo CAMINHO --modo {rapido,padrao,completo,diff} --solicitante "NOME" [--base REF] [--saida PASTA]
      sem --saida, cria auditoria-seguranca-AAAAMMDD-HHMMSS na raiz do projeto
  iniciar.py --saida PASTA --expandir                      cria as linhas por endpoint do inventário
  iniciar.py --saida PASTA --nao-aplicavel "K8S=motivo"    marca um domínio ou requisito
"""
import argparse
import datetime
import os
from pathlib import Path

from comum import (PREFIXO_SAIDA, RE_PASTA_SAIDA, Fonte, catalogo, git, gravar, gravar_json, gravar_matriz, ler_json, ler_matriz,
                   resolver_commit, sair)

AMEACAS = """# Modelo de ameaças

## Ativos

| ID | Ativo | Por que importa | Classificação |
|---|---|---|---|

## Atores

| Ator | Acesso inicial | Motivação |
|---|---|---|

## Fluxos e fronteiras de confiança

```mermaid
flowchart LR
  %% substitua pelo fluxo real
```

## Ameaças

| ID | Fronteira | STRIDE | Ameaça | Ativo | Controle esperado | Requisitos | Prioridade |
|---|---|---|---|---|---|---|---|

## Casos de abuso do negócio

| Caso | Como alguém se beneficia | Requisitos |
|---|---|---|
"""


def linha(comp, rid):
    return {"verificacao": f"{comp}:{rid}", "componente": comp, "requisito": rid, "situacao": "PENDENTE"}


def selecionados(cat, modo):
    return {k: r for k, r in cat.items() if modo not in ("rapido", "diff") or "essencial" in r["marcas"]}


def criar(a):
    repo = Path(a.repo).resolve()
    if not repo.is_dir():
        sair(f"repositório não encontrado: {repo}")
    carimbo = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
    saida = Path(a.saida).resolve() if a.saida else repo / f"{PREFIXO_SAIDA}{carimbo}"
    if (saida / "contexto.json").exists():
        sair("já existe uma auditoria nessa pasta; retome-a ou escolha outra")
    if a.saida and saida.is_relative_to(repo) and not a.permitir_dentro:
        sair("a saída fica dentro do repositório auditado. Omita --saida para usar a pasta padrão, escolha outra ou, se o usuário pediu, use --permitir-dentro")
    if a.modo == "diff" and not a.base:
        sair("o modo diff exige --base")

    limitacoes, alterados, commit = [], None, None
    eh_git = not a.arvore and git(repo, "rev-parse", "--git-dir", ok=True) is not None
    if eh_git:
        topo = git(repo, "rev-parse", "--show-toplevel", ok=True)
        if topo and Path(topo.strip()).resolve() != repo:
            sair(f"--repo deve ser a raiz do repositório: {topo.strip()}")
        commit = resolver_commit(repo, a.ref)
        if not commit:
            sair(f"referência não encontrada: {a.ref}")
        if (git(repo, "rev-parse", "--is-shallow-repository", ok=True) or "").strip() == "true":
            limitacoes.append("Clone raso: o histórico Git não está completo para busca de segredos.")
        limitacoes.append("Foi analisado o conteúdo do commit; alterações não commitadas não fazem parte da auditoria.")
    else:
        if a.modo == "diff":
            sair("o modo diff exige um repositório Git")
        limitacoes.append("Análise da árvore de arquivos, sem commit; o histórico não foi avaliado.")
        anteriores = sorted(p.name for p in repo.iterdir() if p.is_dir() and RE_PASTA_SAIDA.match(p.name))
        if anteriores:
            limitacoes.append("Pastas de auditorias anteriores não analisadas: " + ", ".join(anteriores) + ".")
    if a.modo in ("rapido", "diff"):
        limitacoes.append(f"Modo {a.modo}: somente requisitos essenciais foram incluídos na matriz.")
    base = None
    if a.base:
        base = resolver_commit(repo, a.base)
        if not base:
            sair(f"base não encontrada: {a.base}")
        # três pontos: só o que a branch alterou desde o ancestral comum
        lista = git(repo, "diff", "--name-only", "-z", "--no-ext-diff", "--no-textconv", f"{base}...{commit}")
        alterados = [x for x in lista.split("\0") if x]

    identificador = commit or Fonte(repo).impressao()
    saida.mkdir(parents=True, exist_ok=True)
    try:
        os.chmod(saida, 0o700)
    except OSError:
        pass
    if saida.is_relative_to(repo):
        # achado aberto é sensível: a pasta se ignora no Git sem alterar o .gitignore do projeto
        gravar(saida / ".gitignore", "*\n")
    sel = selecionados(catalogo(), a.modo)
    gravar_json(saida / "contexto.json", {
        "versaoEsquema": "1.0", "projeto": a.projeto or repo.name, "repositorio": str(repo),
        "commit": commit, "identificador": identificador, "base": base, "arquivosAlterados": alterados,
        "modo": a.modo, "estado": "EM_ABERTO",
        "dataInicio": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
        "dataConclusao": None, "classificacao": "Confidencial",
        "autorizacao": {"solicitante": a.solicitante, "registro": a.autorizacao, "escopoIncluido": [],
                        "escopoExcluido": [], "tiposPermitidos": ["análise estática"]},
        "stack": [], "ferramentas": [], "limitacoes": limitacoes,
        "resumoExecutivo": "", "aceiteLimitacoes": None})
    gravar_json(saida / "inventario-componentes.json",
                [{"id": "SISTEMA", "tipo": "sistema", "nome": "Requisitos gerais do sistema"}])
    gravar_matriz(saida, [linha("SISTEMA", k) for k in sel])
    gravar_json(saida / "achados.json", {"achados": [], "hardening": [], "descartados": [], "pontosFortes": []})
    gravar(saida / "modelo-ameacas.md", AMEACAS)
    print(f"Auditoria criada em {saida}\nAlvo: {identificador}\nRequisitos na matriz: {len(sel)}")
    if alterados is not None:
        print(f"Arquivos alterados desde a base: {len(alterados)}")


def expandir(saida):
    cat = selecionados(catalogo(), ler_json(saida / "contexto.json")["modo"])
    por_ep = [k for k, r in cat.items() if "endpoint" in r["marcas"]]
    linhas = ler_matriz(saida)
    existe = {(x["componente"], x["requisito"]) for x in linhas}
    novas = 0
    for c in ler_json(saida / "inventario-componentes.json"):
        if c.get("tipo") != "endpoint":
            continue
        if not str(c.get("id", "")).startswith("EP-"):
            sair(f"endpoint com ID fora do padrão EP-000: {c.get('id')}")
        for rid in por_ep:
            if (c["id"], rid) not in existe:
                linhas.append(linha(c["id"], rid))
                novas += 1
    gravar_matriz(saida, linhas)
    print(f"Linhas criadas: {novas}. Total: {len(linhas)}")


def nao_aplicavel(saida, itens):
    linhas = ler_matriz(saida)
    for item in itens:
        alvo, _, motivo = item.partition("=")
        alvo, motivo = alvo.strip(), motivo.strip()
        if len(motivo) < 10:
            sair(f"{alvo}: informe um motivo verificável depois de '='")
        n = 0
        for x in linhas:
            if x["requisito"] == alvo or x["requisito"].rsplit("-", 1)[0] == alvo:
                if x["situacao"] == "VERIFICADO":
                    sair(f"{x['verificacao']} já está VERIFICADO; altere a linha na matriz se for engano")
                x.update(situacao="NAO_APLICAVEL", resultado="", justificativa=motivo)
                n += 1
        if not n:
            sair(f"nenhuma linha corresponde a {alvo}")
        print(f"{alvo}: {n} linha(s) marcadas como NAO_APLICAVEL")
    gravar_matriz(saida, linhas)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--saida")
    p.add_argument("--repo")
    p.add_argument("--ref", default="HEAD")
    p.add_argument("--base")
    p.add_argument("--modo", choices=["rapido", "padrao", "completo", "diff"], default="padrao")
    p.add_argument("--projeto")
    p.add_argument("--solicitante", default="")
    p.add_argument("--autorizacao", default="Pedido do usuário na conversa")
    p.add_argument("--arvore", action="store_true", help="analisa os arquivos em disco, não um commit")
    p.add_argument("--permitir-dentro", action="store_true")
    p.add_argument("--expandir", action="store_true")
    p.add_argument("--nao-aplicavel", action="append", default=[])
    a = p.parse_args()
    if a.expandir or a.nao_aplicavel:
        if not a.saida:
            p.error("--expandir e --nao-aplicavel exigem --saida com a pasta da auditoria")
        if a.nao_aplicavel:
            nao_aplicavel(Path(a.saida), a.nao_aplicavel)
        if a.expandir:
            expandir(Path(a.saida))
    elif a.repo:
        criar(a)
    else:
        p.error("informe --repo para criar, ou --expandir / --nao-aplicavel")


if __name__ == "__main__":
    main()
