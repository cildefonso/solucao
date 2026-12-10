# Passo a passo do treinamento — Qwen3 8B jurídico (processos transitados em julgado)

Fluxo: pasta de processos → texto → pré-anotação → revisão humana → dataset → treino LoRA (MLX) → GGUF → Ollama → avaliação.

## 1. Montar o projeto

```bash
mkdir -p ~/projeto-juridico && cd ~/projeto-juridico
unzip ~/Downloads/solucao-fine-turning-qwen3-8-latest.zip
cp -r solucao-fine-turning-qwen3-8-latest/scripts solucao-fine-turning-qwen3-8-latest/lora_config.yaml .
mkdir -p processos bruto
```

Coloque os processos (PDF, DOCX ou TXT) em `~/projeto-juridico/processos`. Exclua os que estão em segredo de justiça. O ideal é que cada arquivo tenha a decisão e a certidão de trânsito em julgado.

## 2. Instalar as ferramentas (só na primeira vez)

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -U "mlx-lm[train]" pypdf python-docx requests huggingface_hub
brew install llama.cpp
git clone https://github.com/ggml-org/llama.cpp ~/llama.cpp
pip install -r ~/llama.cpp/requirements.txt
ollama pull qwen3:8b
```

Em cada novo terminal, ative o ambiente: `cd ~/projeto-juridico && source .venv/bin/activate`.

## 3. Extrair os textos

```bash
python scripts/extrair_textos.py processos bruto/textos.jsonl
```

No final, o script lista os PDFs escaneados, que vêm sem texto. Passe OCR neles (`brew install ocrmypdf`, depois `ocrmypdf entrada.pdf saida.pdf`) e rode de novo. Textos longos ficam só com o começo e o final, onde costumam estar o número, as partes, o dispositivo e a certidão.

## 4. Gerar a pré-anotação com o modelo base

```bash
caffeinate -i python scripts/pre_anotar.py bruto/textos.jsonl bruto/pre_anotado.jsonl
```

Deixe o Mac ligado na tomada. Com 1000 processos, leva horas. Se parar no meio, rode o mesmo comando e ele continua de onde estava.

## 5. Revisar com os advogados (a etapa mais importante)

Em `bruto/pre_anotado.jsonl`, para cada processo:

- confira e corrija a `resposta`, principalmente `numero_cnj`, `resultado`, `transitou_em_julgado` e `data_transito_julgado`;
- troque nomes de pessoas físicas por PARTE_1, PARTE_2 e assim por diante;
- ao terminar, mude `"revisado": false` para `"revisado": true`.

Depois:

```bash
python scripts/separar_revisados.py bruto/pre_anotado.jsonl bruto/casos_anotados.jsonl
```

Dá para começar a treinar com cerca de 300 revisados e repetir o treino quando houver mais.

## 6. Gerar os conjuntos de treino, validação e teste

```bash
python scripts/preparar_dataset.py bruto/casos_anotados.jsonl data
```

Com 1000 revisados: cerca de 800 para treino, 100 para validação e 100 para teste.

## 7. Ajustar e rodar o treino

Em `lora_config.yaml`, defina `iters` como o número de exemplos de treino × 2 épocas (com 800 exemplos, `iters: 1600`). Depois:

```bash
caffeinate -i mlx_lm.lora -c lora_config.yaml
```

Acompanhe o `Val loss`: ele deve cair e se estabilizar. Se subir enquanto o `Train loss` continua caindo, pare e use o adapter salvo antes disso (os checkpoints ficam em `adapters/`). Se faltar memória, use `num_layers: 8` e `max_seq_length: 2048`.

## 8. Testar rapidamente o adapter

```bash
mlx_lm.lora --model mlx-community/Qwen3-8B-4bit --adapter-path adapters --data data --test
```

## 9. Exportar para o Ollama

```bash
mlx_lm.fuse --model Qwen/Qwen3-8B --adapter-path adapters --save-path fused
mkdir -p gguf
python ~/llama.cpp/convert_hf_to_gguf.py fused --outfile gguf/qwen3-8b-juridico-f16.gguf --outtype f16
llama-quantize gguf/qwen3-8b-juridico-f16.gguf gguf/qwen3-8b-juridico-Q4_K_M.gguf Q4_K_M
ollama show qwen3:8b --template > template.txt
cp solucao-fine-turning-qwen3-8-latest/Modelfile.exemplo Modelfile
```

Abra o `Modelfile` e troque `<conteúdo de template.txt>` pelo conteúdo do arquivo `template.txt`. Depois:

```bash
ollama create qwen3-juridico -f Modelfile
```

## 10. Comparar o modelo treinado com o base

```bash
python scripts/avaliar.py data/test.jsonl qwen3-juridico qwen3:8b
```

O modelo treinado deve gerar JSON válido em pelo menos 98% dos casos e acertar mais que o `qwen3:8b` original no número CNJ, no trânsito e na data. Antes de usar em casos reais, peça a um advogado que revise uma amostra das respostas.

## Observações

- A pré-anotação e o treino usam só a tarefa de extração. Ela já inclui se o processo transitou e a data do trânsito, e cada processo aparece uma única vez no conjunto de dados, então o mesmo processo não cai no treino e no teste ao mesmo tempo. Resumos podem entrar numa segunda rodada.
- O modelo é apoio: datas e prazos devem ser conferidos no sistema do tribunal.

## Modo automático

Em vez de rodar os passos 2 a 10 à mão, execute:

```bash
cd ~/Downloads/solucao-fine-turning-qwen3-8-latest
chmod +x treinar_fine_tuning.sh
./treinar_fine_tuning.sh
```

O script pergunta a pasta de criação do treinamento e a pasta onde estão os processos (Enter aceita o padrão; dá para arrastar a pasta do Finder). Ele avisa se nenhuma das duas existe, pede autorização para criar a pasta do treinamento e avisa se não houver processos na pasta informada. Depois, confere o Mac e as ferramentas e pede autorização antes de instalar qualquer coisa. Ele para na revisão humana (passo 5): revise, marque `"revisado": true` e rode o mesmo comando de novo para continuar até o modelo pronto no Ollama.

### Log e relatório

Cada passo aparece na tela com horário. Ao final de toda execução, inclusive quando o script para na revisão humana, dá erro ou é interrompido, são gravados:

- `<pasta do treinamento>/logs/execucao_<data>.log`: tudo o que apareceu na tela;
- `<pasta do treinamento>/relatorios/relatorio_fine_tuning_<data>.md`: status, próximo passo, resumo das etapas com duração, detalhes de cada etapa (avisos, erros e respostas às perguntas), logs gerados, evolução do Val loss e resultado da avaliação.
