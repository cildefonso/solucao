#!/usr/bin/env python3
"""Compara modelos no data/test.jsonl via API do Ollama.
Uso: python scripts/avaliar.py data/test.jsonl qwen3-juridico qwen3:8b
"""
import json, sys, requests

URL = "http://localhost:11434/api/chat"
CAMPOS_CRITICOS = ["numero_cnj", "resultado", "transitou_em_julgado", "data_transito_julgado",
                   "transitou", "data_transito"]

def perguntar(modelo, msgs, json_mode):
    body = {"model": modelo, "messages": msgs, "stream": False, "think": False,
            "options": {"temperature": 0}}
    if json_mode:
        body["format"] = "json"
    r = requests.post(URL, json=body, timeout=600)
    r.raise_for_status()
    return r.json()["message"]["content"]

def avaliar(arquivo, modelo):
    tot = acertos = json_ok = n_json = 0
    por_campo = {}
    for linha in open(arquivo, encoding="utf-8"):
        ex = json.loads(linha)
        msgs, ouro = ex["messages"][:-1], ex["messages"][-1]["content"]
        if ex["tarefa"] not in ("extracao", "verificacao_transito"):
            continue
        n_json += 1
        saida = perguntar(modelo, msgs, True)
        try:
            pred = json.loads(saida); json_ok += 1
        except json.JSONDecodeError:
            pred = {}
        esperado = json.loads(ouro)
        for c in CAMPOS_CRITICOS:
            if c in esperado:
                ok = pred.get(c) == esperado[c]
                a, t = por_campo.get(c, (0, 0)); por_campo[c] = (a + ok, t + 1)
                acertos += ok; tot += 1
    print(f"\n== {modelo} ==")
    print(f"JSON válido: {json_ok}/{n_json}")
    for c, (a, t) in por_campo.items():
        print(f"  {c}: {a}/{t} ({a / t:.0%})")
    print(f"Acurácia nos campos críticos: {acertos}/{tot} ({(acertos / tot if tot else 0):.0%})")

if __name__ == "__main__":
    for m in sys.argv[2:]:
        avaliar(sys.argv[1], m)
