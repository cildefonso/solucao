#!/usr/bin/env python3
"""Monta o plano de correção a partir da auditoria, de um SARIF ou de um achado avulso.

  planejar.py --repo REPO --saida PASTA --auditoria PASTA_DA_AUDITORIA
  planejar.py --repo REPO --saida PASTA --sarif resultado.sarif
  planejar.py --repo REPO --saida PASTA --avulso "título|arquivo:linha|REQUISITO ou CWE-89|Alta"

Opções podem ser combinadas. Não altera o repositório.
"""
import argparse
import json
import os
import re
from pathlib import Path
from urllib.parse import unquote

from comum import Fonte, RAIZ_SKILL, git, gravar, gravar_json, ler_json, localizar, receitas, redigir, resolver_commit, sair

SEV = ["Crítica", "Alta", "Média", "Baixa"]
PRI = dict(zip(SEV, ["P1", "P2", "P3", "P4"]))
REQS = json.loads((RAIZ_SKILL / "assets/requisitos.json").read_text(encoding="utf-8"))


def por_cwe(cwes):
    return [k for k, r in REQS.items() if set(r["cwe"]) & set(cwes)]


def base_item(**k):
    item = {"achado": "", "origem": "", "titulo": "", "resumoPublico": "", "severidade": "Média", "prioridade": "P3",
            "requisitos": [], "requisitosCandidatos": [], "cwe": [], "componentes": [], "evidencias": [],
            "testeSugerido": "", "correcaoSugerida": {}, "criteriosAceite": []}
    item.update(k)
    return item


def da_auditoria(pasta, repo):
    ctx = ler_json(Path(pasta) / "contexto.json")
    itens, fora = [], []
    for a in ler_json(Path(pasta) / "achados.json").get("achados", []):
        if a.get("status") in ("Corrigido", "Risco aceito"):
            fora.append(f"{a['id']}: {a['status']}")
            continue
        itens.append(base_item(
            achado=a["id"], origem="auditoria", titulo=a.get("titulo", ""), resumoPublico=a.get("resumoPublico", ""),
            severidade=a.get("severidade", "Média"), prioridade=a.get("prioridade", "P3"), requisitos=a.get("requisitos") or [],
            cwe=a.get("cwe") or [], componentes=a.get("componentes") or [], evidencias=a.get("evidencias") or [],
            situacaoOriginal=a.get("situacao"), correcaoSugerida=a.get("correcao") or {},
            testeSugerido=a.get("testeRegressao", ""), criteriosAceite=a.get("criteriosAceite") or []))
    if Path(ctx.get("repositorio", "")).resolve() != repo:
        print("AVISO: a auditoria foi feita em outra pasta; confirme que é o mesmo projeto.")
    return itens, fora, ctx.get("commit")


def do_sarif(arq, fonte):
    itens, n = [], 0
    for run in ler_json(arq).get("runs", []):
        drv = run.get("tool", {}).get("driver", {})
        regras = {r.get("id"): r for r in drv.get("rules", [])}
        grupos = {}
        for r in run.get("results", []):
            if r.get("suppressions") or r.get("kind") in ("pass", "notApplicable"):
                continue
            grupos.setdefault(r.get("ruleId") or "sem-regra", []).append(r)
        for rid, res in grupos.items():
            n += 1
            regra = regras.get(rid, {})
            txt = json.dumps([regra.get("properties", {}), regra.get("relationships", []), regra.get("shortDescription", {}),
                              [r.get("properties", {}) for r in res[:1]]])
            cwe = sorted({"CWE-" + str(int(x)) for x in re.findall(r"(?i)cwe[-_ /]*0*(\d{1,4})", txt)})
            evs = []
            for r in res:
                for loc in r.get("locations", [])[:1]:
                    f = loc.get("physicalLocation", {})
                    cam = re.sub(r"^(?:file://)?\./", "", unquote(f.get("artifactLocation", {}).get("uri", "")))
                    lin = f.get("region", {}).get("startLine", 1)
                    t = fonte.ler(cam)
                    ls = t.splitlines() if t else []
                    evs.append({"id": f"EVD-S{n}-{len(evs) + 1}", "arquivo": cam, "linha": lin,
                                "trecho": redigir(ls[lin - 1], cam).strip() if 0 < lin <= len(ls) else ""})
            try:
                nota = float(regra.get("properties", {}).get("security-severity", ""))
                sev = "Crítica" if nota >= 9 else "Alta" if nota >= 7 else "Média" if nota >= 4 else "Baixa"
            except (TypeError, ValueError):
                sev = {"error": "Alta", "note": "Baixa"}.get(res[0].get("level"), "Média")
            direto = [rid] if rid in REQS else []
            msg = regra.get("shortDescription", {}).get("text") or res[0].get("message", {}).get("text") or rid
            itens.append(base_item(achado=f"EXT-{n:03}", origem=f"{drv.get('name', 'SARIF')}: {rid}", titulo=redigir(msg)[:200],
                                   severidade=sev, prioridade=PRI[sev], requisitos=direto,
                                   requisitosCandidatos=[] if direto else por_cwe(cwe), cwe=cwe, evidencias=evs,
                                   situacaoOriginal="Não validado"))
    return itens


def avulso(txt, n, fonte):
    p = [x.strip() for x in txt.split("|")]
    if len(p) != 4 or p[3] not in SEV:
        sair('use --avulso "título|arquivo:linha|REQUISITO ou CWE|Crítica, Alta, Média ou Baixa"')
    m = re.match(r"^(.+):(\d+)$", p[1])
    t = fonte.ler(m[1]) if m else None
    if t is None or not 1 <= int(m[2]) <= len(t.splitlines()):
        sair(f"local não encontrado no commit: {p[1]}")
    trecho = redigir(t.splitlines()[int(m[2]) - 1], m[1]).strip()
    if p[2] not in REQS and not re.fullmatch(r"CWE-\d+", p[2]):
        sair(f"requisito desconhecido: {p[2]}")
    req = [p[2]] if p[2] in REQS else []
    return base_item(achado=f"AVU-{n:03}", origem="pedido avulso", titulo=p[0], severidade=p[3], prioridade=PRI[p[3]],
                     requisitos=req, requisitosCandidatos=[] if req else por_cwe([p[2]]),
                     cwe=REQS[p[2]]["cwe"] if req else [p[2]], situacaoOriginal="Não validado",
                     evidencias=[{"id": f"EVD-A{n}", "arquivo": m[1], "linha": int(m[2]), "trecho": trecho}])


def onda(i):
    if any(r.startswith("SEG-") for r in i["requisitos"]) or i["prioridade"] == "P1":
        return 1
    return {"P2": 2, "P3": 3}.get(i["prioridade"], 4)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--repo", required=True)
    p.add_argument("--saida", required=True)
    p.add_argument("--auditoria")
    p.add_argument("--sarif", action="append", default=[])
    p.add_argument("--avulso", action="append", default=[])
    p.add_argument("--base", default="HEAD", help="commit vulnerável de partida")
    p.add_argument("--permitir-dentro", action="store_true")
    a = p.parse_args()
    repo, saida = Path(a.repo).resolve(), Path(a.saida).resolve()
    if not (a.auditoria or a.sarif or a.avulso):
        p.error("informe --auditoria, --sarif ou --avulso")
    if (saida / "plano.json").exists():
        sair("já existe um plano nessa pasta; retome-o ou escolha outra")
    if saida.is_relative_to(repo) and not a.permitir_dentro:
        sair("a saída fica dentro do repositório; o plano descreve falhas abertas. Escolha outra pasta")
    if git(repo, "rev-parse", "--git-dir", ok=True) is None:
        sair("é preciso um repositório Git. Se o projeto não tem, proponha ao usuário um 'git init' com commit inicial")
    if Path(git(repo, "rev-parse", "--show-toplevel").strip()).resolve() != repo:
        sair("--repo deve ser a raiz do repositório")
    base = resolver_commit(repo, a.base) or sair(f"commit não encontrado: {a.base}")
    fonte = Fonte(repo, base)

    itens, fora, commit_aud = da_auditoria(a.auditoria, repo) if a.auditoria else ([], [], None)
    for s in a.sarif:
        novos = do_sarif(s, fonte)
        for k in novos:
            k["achado"] = f"EXT-{sum(x['achado'].startswith('EXT-') for x in itens) + 1:03}"
            itens.append(k)
    itens += [avulso(t, n, fonte) for n, t in enumerate(a.avulso, 1)]
    if not itens:
        sair("nenhum achado em aberto para planejar", 1)

    rec = receitas()
    for i in itens:
        for ev in i["evidencias"]:
            t = fonte.ler(ev.get("arquivo", ""))
            achou = localizar(ev.get("trecho"), t, ev.get("linha"))
            ev["naBase"] = ("arquivo ausente" if t is None else "trecho ausente" if achou is None
                            else "confere" if achou == ev.get("linha") else f"movido para a linha {achou}")
        rs = [r for r in i["requisitos"] if r in rec]
        marcas = {m for r in rs for m in rec[r]["marcas"]}
        i.update(onda=onda(i), guias=sorted({rec[r]["guia"] for r in rs}),
                 exigeExterno="externo" in marcas, podeQuebrar=bool(marcas & {"quebra", "banco"}),
                 status="PENDENTE", causaRaiz="", commits=[], provas=[], semTeste=None,
                 variantes={"busca": "", "encontradas": None, "destino": ""},
                 acoesExternas=[], saneamento="", reversao="", residual="", justificativa="", revisor="")
        if i["exigeExterno"]:
            i["acoesExternas"] = [{"acao": "", "responsavel": "", "confirmadaEm": None, "evidencia": ""}]
    itens.sort(key=lambda i: (i["onda"], i["prioridade"], SEV.index(i["severidade"]) if i["severidade"] in SEV else 9, i["achado"]))

    saida.mkdir(parents=True, exist_ok=True)
    try:
        os.chmod(saida, 0o700)
    except OSError:
        pass
    gravar_json(saida / "plano.json", {"versaoEsquema": "1.0", "projeto": repo.name, "repositorio": str(repo), "base": base,
                                       "commitAuditado": commit_aud, "auditoria": str(Path(a.auditoria).resolve()) if a.auditoria else None,
                                       "suiteInicial": {"comando": "", "resultado": ""}, "suiteFinal": {"comando": "", "resultado": "", "commit": ""},
                                       "itens": itens})
    s = ["# Plano de correção", "", f"Base: `{base}`" + (f" (auditado em `{commit_aud}`)" if commit_aud and commit_aud != base else ""), ""]
    for o in sorted({i["onda"] for i in itens}):
        s += [f"## Onda {o}" + (": conter e corrigir primeiro" if o == 1 else ""), ""]
        for i in [x for x in itens if x["onda"] == o]:
            s += [f"### {i['achado']}: {i['titulo']}", "", f"{i['severidade']} · {i['prioridade']} · {', '.join(i['cwe']) or 'sem CWE'}"
                  + (" · **exige ação externa**" if i["exigeExterno"] else "") + (" · **pode afetar clientes ou dados**" if i["podeQuebrar"] else ""), ""]
            s += [f"- Evidência: `{e.get('arquivo')}:{e.get('linha')}` ({e['naBase']})" for e in i["evidencias"]]
            s += [f"- **{r}** (`{rec[r]['guia']}`): {rec[r]['correcao']} *Prova:* {rec[r]['prova']}" for r in i["requisitos"] if r in rec]
            if i["requisitosCandidatos"]:
                s.append("- Escolha o requisito correto depois de ler o código: " + ", ".join(i["requisitosCandidatos"]))
            if not i["requisitos"] and not i["requisitosCandidatos"]:
                s.append("- Sem receita direta: aplique `references/metodo.md`.")
            s.append("")
    gravar(saida / "plano.md", "\n".join(s) + "\n")
    print(f"Plano com {len(itens)} item(ns) em {saida}")
    for i in itens:
        est = sorted({e["naBase"] for e in i["evidencias"]}) or ["sem evidência"]
        print(f"  onda {i['onda']}  {i['achado']}  {i['prioridade']}  {','.join(i['requisitos'] or i['requisitosCandidatos'][:4]) or '-'}  [{'; '.join(est)}]  {i['titulo'][:70]}")
    for f in fora:
        print("  fora do plano: " + f)


if __name__ == "__main__":
    main()
