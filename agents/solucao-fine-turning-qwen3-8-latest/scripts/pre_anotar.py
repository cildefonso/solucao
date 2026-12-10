#!/usr/bin/env python3
"""Gera uma PRÉ-anotação com o qwen3:8b base para os advogados revisarem.

Uso: python scripts/pre_anotar.py bruto/textos.jsonl bruto/pre_anotado.jsonl

- Pode ser interrompido e retomado: pula os ids que já estão na saída.
- Cada linha sai com "revisado": false. Depois da revisão humana, troque para
  true e corrija a "resposta". Só as linhas revisadas vão para o treino
  (use scripts/separar_revisados.py).
"""
import json, sys, time
from pathlib import Path
import requests

URL = "http://localhost:11434/api/chat"
MODELO = "qwen3:8b"

SCHEMA = {
    "numero_cnj": None, "tribunal": None, "orgao_julgador": None, "classe": None,
    "assunto": None, "polo_ativo": [], "polo_passivo": [],
    "tipo_decisao": "sentenca|acordao|decisao_monocratica",
    "resultado": "procedente|parcialmente_procedente|improcedente|extinto_sem_merito|provido|desprovido|parcialmente_provido",
    "dispositivo": None, "valor_condenacao": None, "honorarios": None,
    "transitou_em_julgado": None, "data_transito_julgado": "AAAA-MM-DD",
    "fase_atual": "cumprimento_de_sentenca|arquivado|outro",
}

PROMPT = (
    "Extraia os dados do processo abaixo e responda somente com JSON exatamente com estas chaves:\n"
    + json.dumps(SCHEMA, ensure_ascii=False, indent=1)
    + "\nUse null quando a informação não constar. Não invente datas, valores ou números.\n\n"
)


def anotar(texto):
    body = {"model": MODELO, "stream": False, "think": False, "format": "json",
            "options": {"temperature": 0, "num_ctx": 8192},
            "messages": [{"role": "user", "content": PROMPT + texto}]}
    r = requests.post(URL, json=body, timeout=900)
    r.raise_for_status()
    return json.loads(r.json()["message"]["content"])


def main(entrada, saida):
    feitos = set()
    if Path(saida).exists():
        feitos = {json.loads(l)["id"] for l in open(saida, encoding="utf-8") if l.strip()}
    casos = [json.loads(l) for l in open(entrada, encoding="utf-8") if l.strip()]
    pendentes = [c for c in casos if c["id"] not in feitos]
    print(f"Total: {len(casos)} | já feitos: {len(feitos)} | pendentes: {len(pendentes)}")
    with open(saida, "a", encoding="utf-8") as f:
        for i, c in enumerate(pendentes, 1):
            t0 = time.time()
            try:
                resp = anotar(c["texto"])
            except Exception as e:
                print(f"[{i}/{len(pendentes)}] {c['id']}: ERRO {e}")
                continue
            f.write(json.dumps({"id": c["id"], "tarefa": "extracao", "texto": c["texto"],
                                "resposta": resp, "revisado": False},
                               ensure_ascii=False) + "\n")
            f.flush()
            print(f"[{i}/{len(pendentes)}] {c['id']} ok ({time.time() - t0:.0f}s)")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
