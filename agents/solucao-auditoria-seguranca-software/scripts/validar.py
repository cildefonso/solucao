#!/usr/bin/env python3
"""Confere a auditoria contra o código e as próprias regras.

  validar.py --saida PASTA [--parcial]

Saída 0: sem erros. Saída 1: há erros. --parcial mostra o andamento sem cobrar linhas pendentes.
"""
import argparse
import re
from collections import Counter
from pathlib import Path

from comum import Fonte, catalogo, indicadores, ler_json, ler_matriz, sair, vazamentos

try:
    from cvss import CVSS3, CVSS4
except ImportError:
    CVSS3 = CVSS4 = None

FAIXAS = {"Crítica": (9.0, 10.0), "Alta": (7.0, 8.9), "Média": (4.0, 6.9), "Baixa": (0.1, 3.9)}
PRIORIDADE = {"Crítica": "P1", "Alta": "P2", "Média": "P3", "Baixa": "P4"}
OBRIGATORIOS = ["titulo", "resumoPublico", "justificativaConfianca", "descricao", "controleEsperado", "preCondicoes",
                "controlesCompensatorios", "impacto", "testeRegressao"]
STATUS = {"Aberto", "Em correção", "Corrigido", "Mitigado", "Risco aceito", "Reaberto"}
RE_LOCAL = re.compile(r"^(.+?)(?:#L|:)(\d+)$")
RE_MARCA = re.compile(r"\[(?:SEGREDO|DADO_PESSOAL)_REMOVIDO\]")
MAPA_OWASP = re.compile(r"^(?:A(?:0[1-9]|10):20(?:21|25)|API(?:[1-9]|10):2023|LLM(?:0[1-9]|10):20(?:25|26)|ASI(?:0[1-9]|10):2026)$")


def norm(s):
    return re.sub(r"\s+", " ", s).strip()


def confere(trecho, linhas, n):
    """Compara o trecho com o arquivo a partir da linha n; marcadores valem como curinga."""
    for i, t in enumerate(trecho):
        if not t:
            continue
        if n - 1 + i >= len(linhas):
            return False
        rx = ".*".join(re.escape(x) for x in RE_MARCA.split(t))
        if not re.search(rx, norm(linhas[n - 1 + i])):
            return False
    return True


def texto(v):
    return isinstance(v, str) and len(v.strip()) >= 3


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--saida", required=True)
    p.add_argument("--parcial", action="store_true")
    a = p.parse_args()
    pasta = Path(a.saida)
    erros, avisos = [], []
    E, A = erros.append, avisos.append

    cat = catalogo()
    ctx = ler_json(pasta / "contexto.json")
    inv = ler_json(pasta / "inventario-componentes.json")
    dados = ler_json(pasta / "achados.json")
    linhas = ler_matriz(pasta)
    for nome, alvo in (("inventário", inv), *((k, dados.get(k, [])) for k in ("achados", "hardening", "descartados", "pontosFortes"))):
        if not isinstance(alvo, list) or not all(isinstance(q, dict) for q in alvo):
            sair(f"{nome}: deve ser uma lista de objetos", 1)
    for q in dados.get("achados", []):
        for k, tipo in (("correcao", dict), ("evidencias", list), ("requisitos", list), ("componentes", list), ("cwe", list), ("owasp", list), ("criteriosAceite", list)):
            if q.get(k) is not None and not isinstance(q[k], tipo):
                sair(f"{q.get('id')}: campo {k} deve ser {'objeto' if tipo is dict else 'lista'}", 1)
        if not all(isinstance(ev, dict) for ev in q.get("evidencias") or []):
            sair(f"{q.get('id')}: evidências devem ser objetos", 1)
    fonte = Fonte(ctx["repositorio"], ctx.get("commit"))
    if not ctx.get("commit") and fonte.impressao() != ctx["identificador"]:
        E("os arquivos mudaram desde o início da auditoria; reavalie e crie nova auditoria ou use um commit")

    def local(arq, n, onde):
        if not arq:
            return E(f"{onde}: sem arquivo")
        t = fonte.ler(arq)
        if t is None:
            return E(f"{onde}: arquivo inexistente no alvo: {arq}")
        ls = t.splitlines()
        if not isinstance(n, int) or isinstance(n, bool) or not 1 <= n <= max(1, len(ls)):
            return E(f"{onde}: linha {n} fora de {arq} ({len(ls)} linhas)")
        return ls

    # inventário
    ids = [c.get("id") for c in inv]
    for i, q in Counter(ids).items():
        if q > 1:
            E(f"inventário: ID repetido {i}")
    for c in inv:
        if c.get("id") != "SISTEMA" and c.get("arquivo"):
            local(c["arquivo"], c.get("linha", 1), f"inventário {c.get('id')}")
        elif c.get("id") != "SISTEMA":
            A(f"inventário {c.get('id')}: sem arquivo de origem")
    if not any(c.get("tipo") == "endpoint" for c in inv) and not a.parcial:
        A("inventário sem endpoints: confirme que o sistema não expõe nenhum e registre isso")

    # matriz
    lista = [x for x in dados.get("achados", [])]
    ids_ach = {x.get("id") for x in lista}
    ligados = {}
    for v, q in Counter((x["componente"], x["requisito"]) for x in linhas).items():
        if q > 1:
            E(f"matriz: combinação repetida {v[0]}:{v[1]}")
    for x in linhas:
        v = x["verificacao"] or f"{x['componente']}:{x['requisito']}"
        s, r = x["situacao"], x["resultado"]
        if x["componente"] not in ids:
            E(f"{v}: componente fora do inventário")
        if x["requisito"] not in cat and not x["requisito"].startswith("v5.0.0-"):
            E(f"{v}: requisito desconhecido")
        if s not in ("PENDENTE", "EM_ANDAMENTO", "VERIFICADO", "NAO_APLICAVEL", "NAO_VERIFICADO"):
            E(f"{v}: situação inválida '{s}'")
        if s == "VERIFICADO":
            if r not in ("ATENDE", "NAO_ATENDE"):
                E(f"{v}: VERIFICADO exige resultado ATENDE ou NAO_ATENDE")
            if not x["evidencia"]:
                E(f"{v}: VERIFICADO sem evidência")
            for parte in x["evidencia"].split(";"):
                m = RE_LOCAL.match(parte.strip())
                if m and " " not in m.group(1):
                    local(m.group(1), int(m.group(2)), v)
        elif r:
            E(f"{v}: resultado só existe quando VERIFICADO")
        if s in ("NAO_APLICAVEL", "NAO_VERIFICADO") and len(x["justificativa"]) < 10:
            E(f"{v}: {s} exige justificativa")
        if s == "NAO_VERIFICADO" and not x["proximo_passo"]:
            E(f"{v}: NAO_VERIFICADO exige próximo passo")
        refs = [y.strip() for y in re.split(r"[;,]", x["achado"]) if y.strip()]
        if r == "NAO_ATENDE" and not refs:
            E(f"{v}: NAO_ATENDE sem achado vinculado")
        for y in refs:
            if y not in ids_ach:
                E(f"{v}: achado inexistente {y}")
            if r == "NAO_ATENDE":
                ligados.setdefault(y, set()).add((x["componente"], x["requisito"]))
    existe = {(x["componente"], x["requisito"]) for x in linhas}
    essenc = ctx["modo"] in ("rapido", "diff")
    esperados = [k for k, q in cat.items() if not essenc or "essencial" in q["marcas"]]
    for k in esperados:
        if ("SISTEMA", k) not in existe:
            E(f"matriz: requisito {k} removido; use NAO_APLICAVEL ou NAO_VERIFICADO")
    for c in inv:
        if c.get("tipo") == "endpoint":
            for k in esperados:
                if "endpoint" in cat[k]["marcas"] and (c["id"], k) not in existe:
                    E(f"matriz: falta {c['id']}:{k}; rode iniciar.py --expandir")

    # achados
    for i, q in Counter(x.get("id") for x in lista).items():
        if q > 1:
            E(f"achado repetido {i}")
    sem_revisor, ids_ev = [], Counter()
    for x in lista:
        i = x.get("id") or "(sem id)"
        if not re.fullmatch(r"SEC-\d{3,}", str(i)):
            E(f"{i}: ID deve seguir SEC-001")
        for campo in OBRIGATORIOS:
            if not texto(x.get(campo)):
                E(f"{i}: campo obrigatório vazio: {campo}")
        cor = x.get("correcao") or {}
        for campo in ("imediata", "definitiva"):
            if not texto(cor.get(campo)):
                E(f"{i}: correção {campo} vazia")
        if not x.get("criteriosAceite"):
            E(f"{i}: sem critérios de aceite")
        sit, conf, sev = x.get("situacao"), x.get("confianca"), x.get("severidade")
        if sit not in ("Confirmado", "Provável", "Potencial"):
            E(f"{i}: situação inválida '{sit}' (descartado vai para 'descartados')")
        if conf not in ("Alta", "Média", "Baixa"):
            E(f"{i}: confiança inválida")
        if sit == "Confirmado" and conf == "Baixa":
            E(f"{i}: Confirmado com confiança Baixa é contraditório")
        if sev not in FAIXAS:
            E(f"{i}: severidade inválida '{sev}'")
        if x.get("status") not in STATUS:
            E(f"{i}: status inválido")
        if x.get("status") == "Risco aceito" and not (x.get("aceite") or {}).get("responsavel"):
            E(f"{i}: risco aceito exige aceite.responsavel, justificativa e validade")
        if x.get("status") == "Corrigido" and not (x.get("reteste") or {}).get("commit"):
            E(f"{i}: Corrigido exige reteste.commit e evidência")
        cv = x.get("cvss")
        if cv is None:
            if not texto(x.get("justificativaSemCVSS")):
                E(f"{i}: sem CVSS e sem justificativa")
        elif not isinstance(cv, dict) or not isinstance(cv.get("pontuacao"), (int, float)):
            E(f"{i}: cvss deve ter versao, vetor e pontuacao")
        else:
            nota, vetor = cv["pontuacao"], str(cv.get("vetor", ""))
            if not re.match(r"^CVSS:(?:4\.0|3\.1)/AV:", vetor):
                E(f"{i}: vetor CVSS inválido")
            elif CVSS4:
                try:
                    real = float(CVSS4(vetor).base_score if vetor.startswith("CVSS:4") else CVSS3(vetor).scores()[0])
                    if abs(real - nota) > 0.05:
                        E(f"{i}: pontuação {nota} não corresponde ao vetor ({real})")
                except Exception as e:  # vetor malformado
                    E(f"{i}: vetor CVSS rejeitado: {e}")
            else:
                A(f"{i}: pontuação CVSS não recalculada (biblioteca 'cvss' ausente)")
            if sev in FAIXAS and not FAIXAS[sev][0] <= nota <= FAIXAS[sev][1] and not texto(x.get("justificativaSeveridade")):
                E(f"{i}: severidade {sev} fora da faixa do CVSS {nota}; preencha justificativaSeveridade")
        if x.get("prioridade") not in ("P1", "P2", "P3", "P4"):
            E(f"{i}: prioridade inválida")
        elif sev in PRIORIDADE and x["prioridade"] != PRIORIDADE[sev] and not texto(x.get("justificativaPrioridade")):
            E(f"{i}: prioridade difere da severidade sem justificativaPrioridade")
        for c in x.get("cwe") or [None]:
            if not c or not re.fullmatch(r"CWE-\d+", str(c)):
                E(f"{i}: CWE ausente ou inválida")
        for o in x.get("owasp") or []:
            if not MAPA_OWASP.match(str(o)):
                E(f"{i}: código OWASP sem edição ou inválido: {o}")
        for r in x.get("requisitos") or [None]:
            if r not in cat and not str(r).startswith("v5.0.0-"):
                E(f"{i}: requisito ausente ou desconhecido: {r}")
        for c in x.get("componentes") or [None]:
            if c not in ids:
                E(f"{i}: componente ausente ou fora do inventário: {c}")
        for y in x.get("relacionados") or []:
            if y not in ids_ach:
                E(f"{i}: relacionado inexistente {y}")
        if sit in ("Confirmado", "Provável") and i not in ligados:
            E(f"{i}: nenhuma linha NAO_ATENDE da matriz aponta para este achado")
        if sit == "Potencial" and i in ligados:
            E(f"{i}: Potencial não sustenta NAO_ATENDE; use NAO_VERIFICADO")
        evs = x.get("evidencias") or []
        if not evs:
            E(f"{i}: sem evidência")
        for ev in evs:
            onde = f"{i}/{ev.get('id')}"
            ids_ev[ev.get("id")] += 1
            ls = local(ev.get("arquivo"), ev.get("linha"), onde)
            tr = [norm(t) for t in str(ev.get("trecho") or "").strip("\n").splitlines()]
            if not any(tr):
                E(f"{onde}: sem trecho")
            elif len(tr) > 12:
                E(f"{onde}: trecho com mais de 12 linhas")
            elif len(norm(RE_MARCA.sub("", " ".join(tr)))) < 4:
                E(f"{onde}: trecho sem conteúdo verificável além dos marcadores")
            elif ls and not confere(tr, ls, ev["linha"]):
                certo = next((k for k in range(1, len(ls) + 1) if confere(tr, ls, k)), None)
                E(f"{onde}: trecho não confere com {ev['arquivo']}:{ev['linha']}"
                  + (f"; ele está na linha {certo}" if certo else "; ele não existe no arquivo"))
        if sev in ("Crítica", "Alta") and not texto(x.get("revisor")):
            sem_revisor.append(i)
    for i, q in ids_ev.items():
        if not i or q > 1:
            E(f"evidência sem ID ou repetida: {i}")

    for n, x in enumerate([d for d in dados.get("descartados", []) if d.get("candidato")], 1):
        if not texto(x.get("motivo")) or not texto(x.get("controle")):
            E(f"descartado {n}: exige motivo e controle que o neutraliza")
        if x.get("arquivo"):
            local(x["arquivo"], x.get("linha", 1), f"descartado {n}")
    for n, x in enumerate([d for d in dados.get("pontosFortes", []) if d.get("descricao")], 1):
        local(x.get("arquivo"), x.get("linha"), f"ponto forte {n}")

    # vazamento nos artefatos
    for arq in sorted(pasta.iterdir()):
        if arq.is_file() and arq.suffix in (".json", ".csv", ".md", ".sarif", ".txt"):
            for n, tipo in vazamentos(arq.read_text(encoding="utf-8", errors="replace"))[:20]:
                E(f"dado sensível em {arq.name}:{n} ({tipo}); redija antes de seguir")

    tri = ler_json(pasta / "triagem.json", {})
    pend_t = sum(1 for c in tri.get("candidatos", []) if c.get("decisao") == "PENDENTE" and not c.get("contextoTeste"))
    if tri and pend_t:
        A(f"triagem: {pend_t} candidato(s) sem decisão")
    if not tri:
        A("triagem não executada")
    if sem_revisor:
        A("Crítica ou Alta sem revisor independente: " + ", ".join(sem_revisor))
    if not a.parcial:
        if not texto(ctx.get("resumoExecutivo")):
            E("contexto: resumoExecutivo vazio")
        if not texto((ctx.get("autorizacao") or {}).get("solicitante")):
            E("contexto: autorizacao.solicitante vazio")
        if not ctx.get("stack"):
            E("contexto: stack vazia")
        if not ctx.get("ferramentas"):
            A("contexto: nenhuma ferramenta registrada")

    ind = indicadores(linhas, dados)
    n = ind["contagem"]
    abertas = n["PENDENTE"] + n["EM_ANDAMENTO"]
    if erros or abertas:
        permitido = "EM_ABERTO"
    elif not n["NAO_VERIFICADO"] and not sem_revisor:
        permitido = "CONCLUIDA"
    elif all(texto(str((ctx.get("aceiteLimitacoes") or {}).get(k, ""))) for k in ("responsavel", "data", "reavaliacao")):
        permitido = "ENCERRADA_COM_LIMITACOES"
    else:
        permitido = "EM_ABERTO"
    ordem = ["EM_ABERTO", "ENCERRADA_COM_LIMITACOES", "CONCLUIDA"]
    if ctx.get("estado") not in ordem:
        E("contexto: estado inválido")
    elif ordem.index(ctx["estado"]) > ordem.index(permitido):
        E(f"estado declarado {ctx['estado']} não é sustentado; o permitido é {permitido}")

    print(f"Cobertura {ind['cobertura']} | Conformidade {ind['conformidade']} | Não verificados {ind['nao_verificados']} | "
          f"Endpoints completos {ind['endpoints_abs']}")
    print("Matriz: " + ", ".join(f"{k}={v}" for k, v in n.items()))
    if abertas:
        dom = Counter(x["requisito"].rsplit("-", 1)[0] for x in linhas if x["situacao"] in ("PENDENTE", "EM_ANDAMENTO"))
        print("Em aberto por domínio: " + ", ".join(f"{k}={v}" for k, v in dom.most_common()))
    print(f"Estado permitido: {permitido}")
    for titulo, itens in (("ERROS", erros), ("AVISOS", avisos)):
        if itens:
            print(f"\n{titulo} ({len(itens)})")
            for m in itens[:80]:
                print("  - " + m)
            if len(itens) > 80:
                print(f"  ... e mais {len(itens) - 80}")
    if not erros:
        print("\nSem erros de consistência. Isso confirma a rastreabilidade, não a correção das conclusões.")
    raise SystemExit(1 if erros else 0)


if __name__ == "__main__":
    main()
