---
name: "solucao-fine-turning-qwen3-8-latest"
description: Conduz, de ponta a ponta, o fine-tuning LoRA/QLoRA do modelo Qwen3 8B (qwen3:8b no Ollama, equivalente a Qwen/Qwen3-8B no Hugging Face) em Mac com Apple Silicon usando MLX, para especializá-lo em processos judiciais brasileiros com trânsito em julgado. As tarefas abrangidas são extração estruturada de dados em JSON com schema fixo, verificação do trânsito em julgado, resumo de decisões e cálculo de marcos de prazo. Cobre a definição do escopo e das fontes (DataJud, tribunais, acervo próprio, excluindo processos em segredo de justiça) e a anotação revisada por advogados, com exemplos negativos. Prepara o dataset de chat com anonimização conforme a LGPD, validação do número CNJ e divisão em treino, validação e teste. Configura e executa o treino com mlx_lm, funde o adapter, converte para GGUF e quantiza com llama.cpp. Importa o modelo no Ollama com Modelfile e template oficial do Qwen3, com o modo de raciocínio desligado. Por fim, avalia o modelo ajustado contra o base, com critérios mínimos de produção, boas práticas de uso, solução de problemas e checklist final. Deve ser utilizada quando o usuário quiser treinar, ajustar ou especializar o Qwen3 8B para tarefas jurídicas sobre processos transitados em julgado, ou importar e avaliar esse modelo no Ollama.
license: IMAC
compatibility: Claude Code, Codex, Cursor, Gemini CLI e demais agentes compatíveis com Agent Skills.
metadata:
  author: cildefonso
  version: "1.0.0"
  framework: solucao
  team: cilde
  phase: fine-tuning
  role: soul-extractor
---

# Fine-tuning do Qwen3 8B para processos transitados em julgado (Ollama + MLX)

Use esta skill quando o usuário quiser especializar o Qwen3 8B (no Ollama, `qwen3:8b`, que é o mesmo que `qwen3:latest`) em tarefas jurídicas sobre processos com trânsito em julgado: extrair dados estruturados, resumir decisões, verificar se houve trânsito em julgado e calcular marcos de prazo.

## Fatos que orientam todo o fluxo

1. **O Ollama não treina modelos.** Ele só executa e importa. O treino é feito fora dele (aqui, com MLX no Mac Apple Silicon) e o resultado é importado no Ollama como GGUF.
2. O nome `qwen3.8:latest` não existe no Ollama. O modelo correto é `qwen3:8b`. O peso base equivalente no Hugging Face é `Qwen/Qwen3-8B`; para treinar com pouca memória, use `mlx-community/Qwen3-8B-4bit`.
3. Pipeline: **dataset anotado → anonimização (LGPD) → JSONL de chat → LoRA com MLX → fusão no modelo base → GGUF (llama.cpp) → quantização → Modelfile → `ollama create` → avaliação**.
4. O Ollama não quantiza GGUF na importação: quantize antes com `llama-quantize`.

## Requisitos

- Mac com Apple Silicon (M1 ou superior). 16 GB de RAM permitem QLoRA com batch 1; 32 GB ou mais é o confortável.
- ~60 GB livres em disco (modelo base fp16, fundido, GGUF f16 e quantizado).
- Python 3.10+, Homebrew, Ollama instalado.

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -U "mlx-lm[train]" huggingface_hub requests
brew install llama.cpp            # fornece llama-quantize
git clone https://github.com/ggml-org/llama.cpp ~/llama.cpp
pip install -r ~/llama.cpp/requirements.txt   # para convert_hf_to_gguf.py
ollama pull qwen3:8b              # para reaproveitar o template de chat
```

## Estrutura do projeto

```
projeto-juridico/
├── bruto/casos_anotados.jsonl   # anotações feitas por advogados
├── data/                        # train.jsonl, valid.jsonl, test.jsonl (gerados)
├── adapters/                    # saída do LoRA
├── fused/                       # modelo fundido (HF safetensors)
├── gguf/                        # GGUF f16 e quantizado
├── scripts/preparar_dataset.py
├── scripts/avaliar.py
├── lora_config.yaml
└── Modelfile
```

## Etapa 1 — Escopo e fontes dos dados

Defina as tarefas antes de coletar. Tarefas recomendadas:

| Tarefa | Entrada | Saída esperada |
|---|---|---|
| `extracao` | sentença/acórdão + certidão | JSON com campos fixos (abaixo) |
| `verificacao_transito` | andamentos/certidão | JSON `{transitou, data_transito, fundamento}` |
| `resumo` | acórdão ou sentença | resumo objetivo: partes, pedido, decisão, dispositivo, trânsito |
| `prazos` | data do trânsito | marcos como o prazo de 2 anos da ação rescisória (art. 975 do CPC) |

Schema fixo da extração (use sempre as mesmas chaves e `null` quando não constar):

```json
{
  "numero_cnj": "0000000-00.0000.0.00.0000",
  "tribunal": "", "orgao_julgador": "", "classe": "", "assunto": "",
  "polo_ativo": ["PARTE_1"], "polo_passivo": ["PARTE_2"],
  "tipo_decisao": "sentenca|acordao|decisao_monocratica",
  "resultado": "procedente|parcialmente_procedente|improcedente|extinto_sem_merito|provido|desprovido|parcialmente_provido",
  "dispositivo": "", "valor_condenacao": null, "honorarios": null,
  "transitou_em_julgado": true, "data_transito_julgado": "AAAA-MM-DD",
  "fase_atual": "cumprimento_de_sentenca|arquivado|outro"
}
```

Fontes típicas: API pública do DataJud (CNJ) para metadados e movimentações, consulta processual e diários dos tribunais, e acervo próprio do escritório. **Exclua processos em segredo de justiça.** Para cada caso, um advogado escreve ou revisa a resposta-ouro: a qualidade do fine-tuning é a qualidade dessas anotações.

Volume: 300–500 exemplos já mudam formato e estilo; 1.500–5.000 bem distribuídos entre tribunais, classes e resultados dão robustez. Inclua exemplos **negativos** (processo ainda sem trânsito, recurso pendente, certidão ausente) para o modelo aprender a dizer "não transitou" ou "não consta nos autos".

Textos longos: o contexto de treino recomendado é 4.096 tokens. Em vez do acórdão inteiro, use ementa + dispositivo + certidão de trânsito + últimos andamentos.

## Etapa 2 — Formato bruto

Cada linha de `bruto/casos_anotados.jsonl`:

```json
{"id": "caso-001", "tarefa": "extracao", "texto": "...texto da decisão e da certidão...", "resposta": {"numero_cnj": "...", "...": "..."}}
```

`resposta` é objeto JSON para `extracao` e `verificacao_transito`, e texto para `resumo` e `prazos`.

## Etapa 3 — Preparar, anonimizar e dividir o dataset

Salve como `scripts/preparar_dataset.py`:

```python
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
```

A anonimização por regex cobre CPF, CNPJ, e-mail, telefone, CEP e OAB. **Nomes de pessoas físicas não são cobertos**: substitua-os na anotação (PARTE_1, PARTE_2…) ou acrescente um NER em português (por exemplo spaCy `pt_core_news_lg`) e revise por amostragem antes de treinar.

## Etapa 4 — Treinar o LoRA com MLX

`lora_config.yaml`:

```yaml
model: "mlx-community/Qwen3-8B-4bit"   # QLoRA; com 64 GB+ pode usar "Qwen/Qwen3-8B"
train: true
data: "data"
fine_tune_type: lora
num_layers: 16          # 8 se faltar memória
batch_size: 1
iters: 1200             # ≈ épocas (2–3) × nº de exemplos de treino ÷ batch_size
learning_rate: 1e-5
max_seq_length: 4096
grad_checkpoint: true
mask_prompt: true       # perda só na resposta do assistente
adapter_path: "adapters"
steps_per_report: 10
steps_per_eval: 100
val_batches: 25
save_every: 100
seed: 42
lora_parameters:
  rank: 16
  scale: 20.0
  dropout: 0.05
```

```bash
mlx_lm.lora -c lora_config.yaml
```

Acompanhe `Train loss` e `Val loss`. Se a perda de validação subir enquanto a de treino cai, há overfitting: reduza `iters`, aumente `dropout` ou adicione dados. Erro de memória: reduza `num_layers`, `max_seq_length` ou feche outros apps.

Teste rápido do adapter antes de exportar:

```bash
mlx_lm.generate --model mlx-community/Qwen3-8B-4bit --adapter-path adapters \
  --max-tokens 800 --prompt "Verifique se o processo abaixo transitou em julgado... <texto>"
mlx_lm.lora --model mlx-community/Qwen3-8B-4bit --adapter-path adapters --data data --test   # perda no test.jsonl
```

## Etapa 5 — Fundir o adapter

Preferível: fundir no modelo base em precisão total (o adapter treinado no 4-bit é compatível com a mesma arquitetura e evita perder qualidade com a desquantização):

```bash
mlx_lm.fuse --model Qwen/Qwen3-8B --adapter-path adapters --save-path fused
```

Sem espaço/memória para o base em bf16, use o fallback:

```bash
mlx_lm.fuse --model mlx-community/Qwen3-8B-4bit --adapter-path adapters --save-path fused --dequantize
```

## Etapa 6 — Converter para GGUF e quantizar

```bash
mkdir -p gguf
python ~/llama.cpp/convert_hf_to_gguf.py fused --outfile gguf/qwen3-8b-juridico-f16.gguf --outtype f16
llama-quantize gguf/qwen3-8b-juridico-f16.gguf gguf/qwen3-8b-juridico-Q4_K_M.gguf Q4_K_M
```

`Q4_K_M` (~5 GB) é o equilíbrio padrão; use `Q5_K_M` ou `Q8_0` se a precisão de extração cair demais.

## Etapa 7 — Importar no Ollama

Reaproveite o template de chat oficial do Qwen3 para manter o formato usado no treino:

```bash
ollama show qwen3:8b --template > template.txt
```

`Modelfile` (cole o conteúdo de `template.txt` no TEMPLATE):

```
FROM ./gguf/qwen3-8b-juridico-Q4_K_M.gguf
TEMPLATE """<conteúdo de template.txt>"""
PARAMETER temperature 0.1
PARAMETER top_p 0.9
PARAMETER num_ctx 8192
PARAMETER stop "<|im_start|>"
PARAMETER stop "<|im_end|>"
SYSTEM """Você é um assistente jurídico especializado em processos judiciais brasileiros com trânsito em julgado. Responda apenas com base no texto fornecido. Se uma informação não constar, use null ou diga 'não consta nos autos'. Nunca invente números de processo, datas, valores ou jurisprudência."""
```

O SYSTEM deve ser idêntico ao usado no treino.

```bash
ollama create qwen3-juridico -f Modelfile
ollama run qwen3-juridico --think=false "Verifique se o processo abaixo transitou em julgado: ..."
```

O Qwen3 tem modo de raciocínio (`<think>`). Como as respostas do dataset não têm raciocínio, rode com o thinking desligado (`--think=false` no CLI ou `"think": false` na API).

## Etapa 8 — Avaliar contra o modelo base

Salve como `scripts/avaliar.py`:

```python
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
```

Critérios mínimos antes de usar em produção:
- JSON válido em ≥ 98% dos casos.
- `numero_cnj`, `transitou_em_julgado` e `data_transito_julgado` com acurácia claramente superior ao `qwen3:8b` base.
- Revisão humana por advogado de uma amostra de resumos (fidelidade ao dispositivo, nenhuma informação inventada).
- Teste com casos negativos: o modelo deve dizer que não houve trânsito ou que não consta, em vez de inventar data.

## Etapa 9 — Uso em produção

```bash
curl http://localhost:11434/api/chat -d '{
  "model": "qwen3-juridico", "stream": false, "think": false, "format": "json",
  "options": {"temperature": 0},
  "messages": [{"role": "user", "content": "Extraia os dados do processo abaixo e responda somente com JSON no schema padrão.\n\n<texto>"}]
}'
```

Boas práticas:
- Use as mesmas instruções de usuário do treino (`INSTRUCOES` do script).
- Valide o número CNJ da saída com `cnj_valido()` e rejeite respostas inválidas.
- Datas e prazos calculados pelo modelo são apoio, não certidão: confira sempre no sistema do tribunal.
- O fine-tuning ensina formato e critério, não conhecimento atualizado; para jurisprudência e legislação vigente, combine com RAG sobre fontes oficiais.
- Retreine quando houver novos padrões de documento (novo tribunal, novo sistema processual) ou queda nas métricas.

## Solução de problemas

| Sintoma | Causa provável | Ação |
|---|---|---|
| `ollama create` falha ou o modelo responde lixo | template de chat errado | refaça a Etapa 7 com `ollama show qwen3:8b --template` |
| Resposta começa com `<think>` longo | thinking ligado | `--think=false` / `"think": false` |
| Modelo não para de gerar | faltam stops | inclua `<|im_end|>` e `<|im_start|>` como `stop` |
| Kernel/memória estoura no treino | contexto ou camadas altos | `num_layers: 8`, `max_seq_length: 2048`, batch 1 |
| `convert_hf_to_gguf.py` não reconhece a arquitetura | llama.cpp antigo | `git -C ~/llama.cpp pull` e reinstale os requirements |
| Ótimo no treino, ruim no teste | overfitting ou dados pouco variados | menos iters, mais dados de tribunais e classes diferentes |
| Inventa datas de trânsito | poucos exemplos negativos | adicione casos sem trânsito e sem certidão |

## Checklist final

- [ ] Processos em segredo de justiça excluídos e dados pessoais anonimizados (LGPD)
- [ ] Respostas-ouro revisadas por advogado e schema único
- [ ] Split train/valid/test sem o mesmo processo em dois conjuntos
- [ ] Val loss estável e teste com o adapter antes de exportar
- [ ] GGUF quantizado importado com o template oficial do Qwen3
- [ ] Avaliação comparando `qwen3-juridico` com `qwen3:8b`
- [ ] Revisão humana de amostra antes do uso real