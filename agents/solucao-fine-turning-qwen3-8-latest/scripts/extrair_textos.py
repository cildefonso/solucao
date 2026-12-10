#!/usr/bin/env python3
"""Extrai o texto de uma pasta de processos (PDF, TXT, DOCX) para bruto/textos.jsonl.

Uso: python scripts/extrair_textos.py /caminho/da/pasta bruto/textos.jsonl

- Cada arquivo vira um processo (id = nome do arquivo sem extensão).
- Textos longos são cortados: começo (cabeçalho, número, partes) + final
  (dispositivo, certidão de trânsito), para caber no contexto de treino.
- PDFs escaneados (sem texto) são listados ao final: passe OCR neles antes
  (ex.: `brew install ocrmypdf` e `ocrmypdf entrada.pdf saida.pdf`).
"""
import json, re, sys
from pathlib import Path

INICIO, FIM = 4000, 6000  # caracteres mantidos do começo e do fim


def ler_pdf(p):
    from pypdf import PdfReader
    return "\n".join((pg.extract_text() or "") for pg in PdfReader(str(p)).pages)


def ler_docx(p):
    import docx
    return "\n".join(par.text for par in docx.Document(str(p)).paragraphs)


def ler(p):
    ext = p.suffix.lower()
    if ext == ".pdf":
        return ler_pdf(p)
    if ext == ".docx":
        return ler_docx(p)
    if ext in (".txt", ".md"):
        return p.read_text(encoding="utf-8", errors="ignore")
    return None


def limpar(t):
    t = re.sub(r"[ \t]+", " ", t)
    t = re.sub(r"\n{3,}", "\n\n", t)
    return t.strip()


def cortar(t):
    if len(t) <= INICIO + FIM:
        return t
    return t[:INICIO] + "\n\n[...trecho omitido...]\n\n" + t[-FIM:]


def main(pasta, saida):
    arquivos = sorted(p for p in Path(pasta).rglob("*") if p.is_file())
    Path(saida).parent.mkdir(parents=True, exist_ok=True)
    ok, sem_texto, ignorados = 0, [], []
    with open(saida, "w", encoding="utf-8") as f:
        for p in arquivos:
            try:
                t = ler(p)
            except Exception as e:
                ignorados.append(f"{p.name} ({e})")
                continue
            if t is None:
                ignorados.append(f"{p.name} (formato não suportado)")
                continue
            t = limpar(t)
            if len(t) < 200:
                sem_texto.append(p.name)
                continue
            f.write(json.dumps({"id": p.stem, "arquivo": str(p), "texto": cortar(t)},
                               ensure_ascii=False) + "\n")
            ok += 1
    print(f"Processos extraídos: {ok}")
    if sem_texto:
        print(f"\nSem texto (provavelmente escaneados, precisam de OCR): {len(sem_texto)}")
        for n in sem_texto:
            print("  -", n)
    if ignorados:
        print(f"\nIgnorados: {len(ignorados)}")
        for n in ignorados:
            print("  -", n)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
