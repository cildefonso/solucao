#!/usr/bin/env python3
"""Gera pr.md (sem detalhes de exploração), relatorio-correcao.md (restrito) e reteste.json.

  entregar.py --saida PASTA [--parcial]
"""
import argparse
import subprocess
import sys
from pathlib import Path

from comum import carregar_plano, git, gravar, gravar_json, resolver_commit, sair

ROTULO = {"PENDENTE": "Pendente", "EM_ANDAMENTO": "Em andamento", "CORRIGIDO_AGUARDA_RETESTE": "Corrigido, aguarda reteste",
          "MITIGADO": "Mitigado", "BLOQUEADO": "Bloqueado", "NAO_PROCEDE": "Não procede", "RISCO_ACEITO": "Risco aceito"}


def md(v):
    return str(v or "").replace("<", "&lt;").replace("@", "@\u200b").replace("|", "\\|").replace("\n", " ")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--saida", required=True)
    p.add_argument("--parcial", action="store_true")
    a = p.parse_args()
    pasta = Path(a.saida)
    cmd = [sys.executable, str(Path(__file__).with_name("conferir.py")), "--saida", str(pasta)] + (["--parcial"] if a.parcial else [])
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8")
    if r.returncode:
        print(r.stdout + r.stderr)
        sair("corrija os erros antes de entregar", 1)
    plano = carregar_plano(pasta)
    itens, novo = plano["itens"], resolver_commit(plano["repositorio"], "HEAD")
    feitos = [i for i in itens if i["status"] in ("CORRIGIDO_AGUARDA_RETESTE", "MITIGADO")]
    ext = [(i, x) for i in itens for x in i.get("acoesExternas") or [] if x.get("acao")]

    s = ["# Correções de segurança", "", "> Rascunho. Em repositório público, abra por canal privado até a publicação da correção.", "",
         "## O que muda", ""]
    for i in feitos:
        s.append(f"- {md(i.get('resumoPublico') or 'Reforço de controle de segurança')} (ref. {i['achado']})")
    s += ["", "## Como foi verificado", "", f"- {sum(bool(i['provas']) for i in feitos)} de {len(feitos)} itens com teste que falhava antes e passa agora",
          f"- Suíte final: {md(plano['suiteFinal'].get('resultado')) or 'não registrada'}", "", "## Atenção na implantação", ""]
    s += [f"- {i['achado']}: {md(i['reversao'])}" for i in feitos if i.get("reversao")] or ["- Nada específico registrado."]
    s += ["", "## Para quem revisa", "", "- [ ] A verificação acontece antes do efeito", "- [ ] Não há outro caminho até o mesmo ponto",
          "- [ ] Quem tem direito continua com acesso", "- [ ] Nenhum teste ou alerta foi silenciado", ""]
    gravar(pasta / "pr.md", "\n".join(s))

    s = ["# Relatório de correção", "", "**Uso restrito.**", "", f"Projeto: {md(plano['projeto'])}  ", f"Base: `{plano['base']}`  ", f"Versão corrigida: `{novo}`", "",
         "| Achado | Severidade | Situação | Prova | Commits |", "|---|---|---|---|---|"]
    s += [f"| {i['achado']} | {i['severidade']} | {ROTULO[i['status']]} | {'teste' if i['provas'] else 'alternativa' if i.get('semTeste') else '-'} | "
          f"{', '.join(c[:10] for c in i['commits']) or '-'} |" for i in itens]
    s += ["", f"Suíte antes: {md(plano['suiteInicial'].get('resultado')) or 'não registrada'}  ", f"Suíte depois: {md(plano['suiteFinal'].get('resultado')) or 'não registrada'}", ""]
    for i in itens:
        s += [f"## {i['achado']}: {md(i['titulo'])}", "", f"**{ROTULO[i['status']]}**", ""]
        v = i.get("variantes") or {}
        for rot, val in (("Causa raiz", i.get("causaRaiz")), ("Justificativa", i.get("justificativa")),
                         ("Variantes", f"{v['busca']}: {v.get('encontradas')} encontrada(s). {v.get('destino') or ''}" if v.get("busca") else ""),
                         ("Dados e sessões existentes", i.get("saneamento")), ("Reversão", i.get("reversao")), ("Risco residual", i.get("residual")),
                         ("Verificação sem teste", (i.get("semTeste") or {}).get("verificacao")), ("Revisor", i.get("revisor"))):
            if val:
                s.append(f"- **{rot}:** {md(val)}")
        for pr in i["provas"]:
            s.append(f"- **Prova:** `{pr['comando'].replace('`', '')}` saiu com {pr['saidaAntes']} em `{pr['base'][:10]}` e {pr['saidaDepois']} em `{pr['corrigido'][:10]}`")
        s.append("")
    if ext:
        s += ["## Ações fora do código", "", "| Achado | Ação | Responsável | Confirmada em |", "|---|---|---|---|"]
        s += [f"| {i['achado']} | {md(x['acao'])} | {md(x.get('responsavel')) or 'a definir'} | {md(x.get('confirmadaEm')) or '**pendente**'} |" for i, x in ext]
    gravar(pasta / "relatorio-correcao.md", "\n".join(s) + "\n")

    gravar_json(pasta / "reteste.json", {"projeto": plano["projeto"], "auditoria": plano.get("auditoria"), "base": plano["base"], "commitCorrigido": novo,
        "arquivosAlterados": sorted(x for x in git(plano["repositorio"], "diff", "--name-only", "-z", "--no-ext-diff", plano["base"], novo).split("\0") if x),
        "itens": [{"achado": i["achado"], "requisitos": i["requisitos"], "componentes": i["componentes"], "status": i["status"],
                   "commits": i["commits"], "locaisOriginais": [f"{e.get('arquivo')}:{e.get('linha')}" for e in i["evidencias"]],
                   "buscaDeVariantes": (i.get("variantes") or {}).get("busca", ""), "testes": sorted({t for p in i["provas"] for t in p["testes"]})} for i in itens]})
    print(r.stdout.strip() + "\nGerados: pr.md, relatorio-correcao.md, reteste.json")


if __name__ == "__main__":
    main()
