#!/usr/bin/env python3
"""Gera data/train|valid|test.jsonl no formato de chat do MLX.
Uso: python scripts/preparar_dataset.py bruto/casos_anotados.jsonl data
"""
import json, random, re, sys
from pathlib import Path

SYSTEM = (
    "Você é um assistente jurídico especializado em processos judiciais brasileiros "
    "com trânsito em julgado. Responda apenas com base no texto fornecido. "
    "Se uma informação não constar, use null ou diga 'não consta nos autos'. "
    "Nunca invente números de processo, datas, valores ou jurisprudência."
)

INSTRUCOES = {
    "extracao": "Extraia os dados do processo abaixo e responda somente com JSON no schema padrão.",
    "verificacao_transito": "Verifique se o processo abaixo transitou em julgado. Responda somente com JSON: {\"transitou\": bool, \"data_transito\": \"AAAA-MM-DD\"|null, \"fundamento\": str}.",
    "resumo": "Resuma a decisão abaixo indicando partes, pedido, resultado, dispositivo e situação do trânsito em julgado.",
    "prazos": "Com base no processo abaixo, indique os marcos de prazo relevantes após o trânsito em julgado.",
}

PADROES = [
    (re.compile(r"\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b"), "[CPF]"),
    (re.compile(r"\b\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2}\b"), "[CNPJ]"),
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+"), "[EMAIL]"),
    (re.compile(r"\(?\b\d{2}\)?\s?9?\d{4}-?\d{4}\b"), "[TELEFONE]"),
    (re.compile(r"\b\d{5}-?\d{3}\b"), "[CEP]"),
    (re.compile(r"\bOAB/?[A-Z]{2}\s?\d+", re.I), "[OAB]"),
]
CNJ = re.compile(r"\b(\d{7})-?(\d{2})\.?(\d{4})\.?(\d)\.?(\d{2})\.?(\d{4})\b")

def cnj_valido(n):
    m = CNJ.fullmatch(n.strip())
    if not m:
        return False
    seq, dv, ano, j, tr, orig = m.groups()
    return int(dv) == 98 - (int(f"{seq}{ano}{j}{tr}{orig}00") % 97)

def anonimizar(txt):
    # protege números CNJ antes das regex de CPF/telefone
    guardados = {}
    def guarda(m):
        k = f"__CNJ{len(guardados)}__"; guardados[k] = m.group(0); return k
    txt = CNJ.sub(guarda, txt)
    for rx, rep in PADROES:
        txt = rx.sub(rep, txt)
    for k, v in guardados.items():
        txt = txt.replace(k, v)
    return txt

def montar(caso):
    tarefa = caso["tarefa"]
    resp = caso["resposta"]
    if isinstance(resp, dict):
        n = resp.get("numero_cnj")
        if n and not cnj_valido(n):
            raise ValueError(f"{caso['id']}: número CNJ com dígito verificador inválido: {n}")
        resp = json.dumps(resp, ensure_ascii=False)
    return {"messages": [
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": f"{INSTRUCOES[tarefa]}\n\n{anonimizar(caso['texto'])}"},
        {"role": "assistant", "content": anonimizar(resp)},
    ], "_id": caso["id"], "_tarefa": tarefa}

def main(origem, destino, seed=42):
    casos = [json.loads(l) for l in open(origem, encoding="utf-8") if l.strip()]
    exemplos, erros = [], []
    for c in casos:
        try:
            exemplos.append(montar(c))
        except Exception as e:
            erros.append(str(e))
    random.Random(seed).shuffle(exemplos)
    n = len(exemplos); nv = max(1, int(n * 0.1)); nt = max(1, int(n * 0.1))
    partes = {"test": exemplos[:nt], "valid": exemplos[nt:nt + nv], "train": exemplos[nt + nv:]}
    out = Path(destino); out.mkdir(parents=True, exist_ok=True)
    for nome, itens in partes.items():
        with open(out / f"{nome}.jsonl", "w", encoding="utf-8") as f:
            for e in itens:
                linha = {"messages": e["messages"]}
                if nome == "test":
                    linha.update(id=e["_id"], tarefa=e["_tarefa"])
                f.write(json.dumps(linha, ensure_ascii=False) + "\n")
        print(f"{nome}: {len(itens)} exemplos")
    for e in erros:
        print("IGNORADO:", e)

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
