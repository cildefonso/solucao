#!/usr/bin/env python3
"""Prova uma correção: o mesmo teste falha no commit vulnerável e passa no corrigido.

  provar.py --saida PASTA --achado SEC-001 --teste tests/test_x.py \\
            --comando "python -m pytest -q tests/test_x.py" --espera "assert 200 == 404" --executar

  provar.py --saida PASTA --repetir --executar      refaz todas as provas registradas no commit atual

EXECUTA código do projeto em cópias temporárias, sem shell e sem as variáveis de ambiente que parecem
segredo. Não é sandbox: rede e disco continuam acessíveis. Por isso exige --executar.
--espera é um trecho (texto literal) da mensagem da asserção que deve aparecer na falha.
--ligar node_modules aponta para a pasta de dependências do repositório (repita se preciso).
"""
import argparse
import datetime
import os
import re
import shlex
import shutil
import signal
import subprocess
import tempfile
from pathlib import Path

from comum import Fonte, carregar_plano, git, gravar_json, redigir, resolver_commit, sair

AMBIENTE = re.compile(r"(?i)no module named|modulenotfounderror|cannot find module|err_module_not_found|command not found|no tests? (?:ran|found|collected)"
                      r"|errors? during collection|error collecting|syntaxerror|compilation (?:error|failure)|cannot find symbol|build failed|undefined: ")
ENV_SENSIVEL = re.compile(r"(?i)secret|token|passw|senha|credential|api_?key|private|^AWS_|^AZURE_|^GOOGLE_|^GH_|^GITHUB_|^SSH_|^DATABASE_URL$|_DSN$")


def materializar(repo, commit, destino):
    destino.mkdir()
    idx = str(destino.parent / (destino.name + ".idx"))
    env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
    env.update(GIT_INDEX_FILE=idx, GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.devnull, GIT_NO_LAZY_FETCH="1")
    git_ = ["git", "-c", "core.fsmonitor=false", "-c", f"core.hooksPath={os.devnull}", "-c", f"safe.directory={repo}", "-C", str(repo)]
    for cmd in (["read-tree", commit], ["checkout-index", "-a", "-q", f"--prefix={destino}{os.sep}"]):
        r = subprocess.run(git_ + cmd, env=env, capture_output=True, text=True)
        if r.returncode:
            sair("não foi possível copiar o commit: " + r.stderr[:300])


def rodar(cmd, pasta, tempo):
    env = {k: v for k, v in os.environ.items() if not ENV_SENSIVEL.search(k) and not k.startswith("GIT_")}
    env.update(CI="true", PYTHONDONTWRITEBYTECODE="1")
    try:
        p = subprocess.Popen(cmd, cwd=pasta, env=env, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                             start_new_session=os.name == "posix")
    except OSError as e:
        sair(f"não foi possível executar {cmd[0]}: {e.strerror}")
    try:
        out, _ = p.communicate(timeout=tempo)
        cod = p.returncode
    except subprocess.TimeoutExpired:
        if os.name == "posix":
            os.killpg(p.pid, signal.SIGKILL)
        else:
            p.kill()
        out, _ = p.communicate()
        cod = None
    return cod, out.decode("utf-8", "replace")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--saida", required=True)
    p.add_argument("--achado")
    p.add_argument("--teste", action="append", default=[], help="arquivo de teste ou apoio, levado para a versão antiga")
    p.add_argument("--comando")
    p.add_argument("--espera")
    p.add_argument("--repetir", action="store_true")
    p.add_argument("--corrigido", default="HEAD")
    p.add_argument("--ligar", action="append", default=[])
    p.add_argument("--tempo", type=int, default=300)
    p.add_argument("--executar", action="store_true")
    a = p.parse_args()
    if not a.executar:
        sair("este script executa código do projeto. Confirme que o usuário autorizou e acrescente --executar")
    plano = carregar_plano(a.saida)
    if a.repetir:
        falhas = []
        for i in plano["itens"]:
            for pr in list(i["provas"]):
                print(f"== {i['achado']}")
                a.achado, a.teste, a.comando, a.espera, a.ligar = i["achado"], list(pr["testes"]), pr["comando"], pr["espera"], pr.get("ligar", [])
                try:
                    provar(a, plano)
                except SystemExit:
                    falhas.append(i["achado"])
        if falhas:
            sair("provas que não se repetem: " + ", ".join(falhas), 1)
        return
    if not (a.achado and a.teste and a.comando and a.espera):
        p.error("informe --achado, --teste, --comando e --espera, ou --repetir")
    provar(a, plano)


def provar(a, plano):
    if len(a.espera.strip()) < 4:
        sair("--espera precisa de um trecho específico da falha")
    item = next((i for i in plano["itens"] if i["achado"] == a.achado), None) or sair(f"achado fora do plano: {a.achado}")
    repo = Path(plano["repositorio"])
    novo = resolver_commit(repo, a.corrigido) or sair("commit corrigido não encontrado")
    base = plano["base"]
    if novo == base:
        sair("o commit corrigido é igual à base; faça o commit da correção e do teste antes")
    depois = Fonte(repo, novo)
    for t in a.teste:
        if depois.ler(t) is None:
            sair(f"teste não encontrado no commit corrigido: {t}")
    producao = [f for f in (e["arquivo"] for e in item["evidencias"]) if f in a.teste]
    if producao:
        sair("arquivo da evidência não pode ser levado como teste: " + ", ".join(producao))
    cmd = shlex.split(a.comando)

    tmp = Path(tempfile.mkdtemp(prefix="prova-"))
    try:
        for nome, commit in (("antes", base), ("depois", novo)):
            materializar(repo, commit, tmp / nome)
            for l in a.ligar:
                origem = (repo / l).resolve()
                if not origem.is_dir() or not origem.is_relative_to(repo):
                    sair(f"pasta para ligar não encontrada no repositório: {l}")
                alvo = tmp / nome / l
                alvo.parent.mkdir(parents=True, exist_ok=True)
                if not alvo.exists():
                    alvo.symlink_to(origem, target_is_directory=True)
        for t in a.teste:
            d = tmp / "antes" / t
            d.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(tmp / "depois" / t, d)
        c1, s1 = rodar(cmd, tmp / "antes", a.tempo)
        c2, s2 = rodar(cmd, tmp / "depois", a.tempo)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    motivo = None
    if c1 == 0:
        motivo = "o teste PASSOU no código vulnerável: ele não detecta a falha (ou o ambiente importa outra cópia do projeto)"
    elif c1 is None:
        motivo = "o teste excedeu o tempo no código vulnerável"
    elif a.espera not in s1:
        motivo = ("a falha parece ser de ambiente, não da vulnerabilidade" if AMBIENTE.search(s1)
                  else "a falha no código vulnerável não contém o texto de --espera")
    elif c2 is None:
        motivo = "o teste excedeu o tempo no código corrigido"
    elif c2 != 0:
        motivo = "o teste ainda FALHA no código corrigido"

    cauda = lambda s: "\n".join(redigir(x[:300]) for x in s.strip().splitlines()[-15:])
    print(f"antes  ({base[:10]}): saída {c1}\ndepois ({novo[:10]}): saída {c2}")
    if motivo:
        print(f"\nPROVA RECUSADA: {motivo}\n\n--- antes\n{cauda(s1)}\n\n--- depois\n{cauda(s2)}")
        raise SystemExit(1)
    nova = {"comando": redigir(a.comando), "espera": redigir(a.espera), "ligar": a.ligar, "testes": list(a.teste), "base": base, "corrigido": novo,
            "saidaAntes": c1, "saidaDepois": c2, "trechoAntes": cauda(s1),
            "data": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")}
    item["provas"] = [x for x in item["provas"] if x.get("comando") != nova["comando"]] + [nova]
    gravar_json(Path(a.saida) / "plano.json", plano)
    print(f"PROVA ACEITA e registrada em {a.achado}.")


if __name__ == "__main__":
    main()
