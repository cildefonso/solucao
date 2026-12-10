#!/usr/bin/env python3
"""Copia só as linhas com "revisado": true para o arquivo usado no treino.

Uso: python scripts/separar_revisados.py bruto/pre_anotado.jsonl bruto/casos_anotados.jsonl
"""
import json, sys

total = revisados = 0
with open(sys.argv[2], "w", encoding="utf-8") as out:
    for linha in open(sys.argv[1], encoding="utf-8"):
        if not linha.strip():
            continue
        total += 1
        c = json.loads(linha)
        if c.get("revisado") is True:
            c.pop("revisado")
            out.write(json.dumps(c, ensure_ascii=False) + "\n")
            revisados += 1
print(f"{revisados} de {total} casos revisados copiados para {sys.argv[2]}")
