#!/usr/bin/env bash
# =============================================================================
# Fine-tuning do Qwen3 8B (qwen3:8b do Ollama) para processos transitados em
# julgado — execução automática no Mac (Apple Silicon).
#
# Uso:
#   ./treinar_fine_tuning.sh
#
# O script pergunta:
#   1. a pasta de criação do treinamento (dados, modelos e logs);
#   2. a pasta onde estão os processos (PDF, DOCX ou TXT).
# Dá para arrastar a pasta do Finder para o Terminal na hora de responder.
#
# Log: cada passo aparece na tela com horário e é gravado em
#   <treinamento>/logs/execucao_<data>.log            (log completo)
#   <treinamento>/relatorios/relatorio_fine_tuning_<data>.md  (todos os passos)
#
# O script pode ser executado várias vezes: cada etapa concluída é pulada.
# Ele PARA na revisão humana (etapa 5) e continua dali na próxima execução.
# Nada é instalado sem a sua autorização.
# =============================================================================
set -euo pipefail

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SCRIPTS="$SKILL_DIR/scripts"
PROJETO=""      # definido em definir_pastas
PROCESSOS=""    # definido em definir_pastas
LLAMA_CPP_DIR="$HOME/llama.cpp"
VENV=""         # definido em definir_pastas
MODELO_OLLAMA_BASE="qwen3:8b"
MODELO_MLX_TREINO="mlx-community/Qwen3-8B-4bit"
MODELO_HF_BASE="Qwen/Qwen3-8B"
MODELO_FINAL="qwen3-juridico"
MIN_REVISADOS=50          # abaixo disso o treino não roda
REC_REVISADOS=300         # abaixo disso pede confirmação
EPOCAS=2

# ----------------------------------------------------------------- utilidades
VERDE=$'\033[32m'; AMARELO=$'\033[33m'; VERMELHO=$'\033[31m'; AZUL=$'\033[34m'; NEGRITO=$'\033[1m'; FIM=$'\033[0m'

# ------------------------------------------------------------ log e relatório
# Tudo o que aparece na tela tem horário. Cada etapa, resultado, aviso, erro e
# resposta às perguntas também vai para um relatório em Markdown, gravado no
# final da execução (inclusive quando o script para na revisão ou dá erro).
INICIO_TS="$(date +%Y-%m-%d_%H%M%S)"
INICIO_SEG=$(date +%s)
INICIO_LEGIVEL="$(date '+%d/%m/%Y %H:%M:%S')"
MD_TMP="$(mktemp "${TMPDIR:-/tmp}/relatorio_fine_tuning.XXXXXX")"
MARCO_INICIO="$(mktemp "${TMPDIR:-/tmp}/inicio_fine_tuning.XXXXXX")"  # referência de horário, não é alterado
LOG_COMPLETO=""
ETAPA_ATUAL=""; ETAPA_INICIO=0
PASSOS_NOMES=(); PASSOS_DUR=(); PASSOS_STATUS=()
ETAPA_STATUS="ok"
STATUS="interrompido"; MOTIVO=""
RAM_GB=0

hora() { date +%H:%M:%S; }
dur()  { local t=$1; printf '%dh%02dm%02ds' $((t / 3600)) $((t % 3600 / 60)) $((t % 60)); }
md()   { printf '%s\n' "$*" >> "$MD_TMP"; }

fechar_etapa() {
  [[ -n "$ETAPA_ATUAL" ]] || return 0
  local d=$(( $(date +%s) - ETAPA_INICIO ))
  PASSOS_NOMES+=("$ETAPA_ATUAL"); PASSOS_DUR+=("$(dur "$d")"); PASSOS_STATUS+=("$ETAPA_STATUS")
  md ""; md "_Fim: $(hora) — duração: $(dur "$d")_"; md ""
  ETAPA_ATUAL=""
}

etapa() {
  fechar_etapa
  ETAPA_ATUAL="$*"; ETAPA_INICIO=$(date +%s); ETAPA_STATUS="ok"
  echo; echo "${NEGRITO}${AZUL}[$(hora)] ==> $*${FIM}"
  md "## $*"; md ""; md "_Início: $(hora)_"; md ""
}
ok()     { echo "${VERDE}[$(hora)]   ✔ $*${FIM}"; md "- ✅ $*"; }
aviso()  { echo "${AMARELO}[$(hora)]   ! $*${FIM}"; md "- ⚠️ $*"; [[ "$ETAPA_STATUS" == "ok" ]] && ETAPA_STATUS="aviso"; return 0; }
erro()   { echo "${VERMELHO}[$(hora)]   ✖ $*${FIM}" >&2; md "- ❌ $*"; ETAPA_STATUS="erro"; }
info()   { echo "  $*"; md "- ℹ️ $*"; }
morrer() { STATUS="erro"; MOTIVO="$*"; erro "$*"; exit 1; }

perguntar() {  # perguntar "texto" -> 0 se sim
  local r
  read -r -p "${NEGRITO}[$(hora)]   ? $1 [s/N] ${FIM}" r </dev/tty || r=""
  if [[ "$r" =~ ^([sS]|[sS][iI][mM]|[yY])$ ]]; then
    md "- ❓ $1 → **sim**"; return 0
  fi
  md "- ❓ $1 → **não**"; return 1
}

iniciar_log_completo() {  # depois que a pasta do treinamento existe
  mkdir -p "$PROJETO/logs"
  LOG_COMPLETO="$PROJETO/logs/execucao_$INICIO_TS.log"
  # mostra na tela e grava sem as cores no log completo
  exec > >(tee >(perl -pe 'BEGIN{$|=1} s/\e\[[0-9;]*m//g' >> "$LOG_COMPLETO")) 2>&1
  ok "Log completo desta execução: $LOG_COMPLETO"
}

finalizar() {
  local codigo=$?
  set +eu
  fechar_etapa
  if [[ "$STATUS" == "interrompido" && $codigo -ne 0 ]]; then
    MOTIVO="Execução interrompida (código $codigo)."
  fi
  local destino
  if [[ -n "$PROJETO" && -d "$PROJETO" ]]; then destino="$PROJETO/relatorios"; else destino="$SKILL_DIR/relatorios"; fi
  mkdir -p "$destino"
  local arq="$destino/relatorio_fine_tuning_$INICIO_TS.md"
  local total=$(( $(date +%s) - INICIO_SEG ))
  local status_txt proximo
  case "$STATUS" in
    concluido) status_txt="✅ Concluído"
               proximo="Teste o modelo com \`ollama run $MODELO_FINAL --think=false\` e peça a um advogado que revise uma amostra das respostas antes do uso real." ;;
    revisao)   status_txt="⏸️ Parado aguardando a revisão humana"
               proximo="Revise \`bruto/pre_anotado.jsonl\` (corrija as respostas, anonimize nomes e marque \`\"revisado\": true\`) e rode o script de novo." ;;
    erro)      status_txt="❌ Erro"
               proximo="Corrija o problema indicado e rode o script de novo; as etapas concluídas serão puladas." ;;
    *)         status_txt="⚠️ Interrompido"
               proximo="Rode o script de novo; ele continua de onde parou." ;;
  esac

  {
    echo "# Relatório de execução — Fine-tuning Qwen3 8B (processos transitados em julgado)"
    echo
    echo "| Item | Valor |"
    echo "|---|---|"
    echo "| Status | $status_txt |"
    [[ -n "$MOTIVO" ]] && echo "| Motivo | ${MOTIVO//$'\n'/ } |"
    echo "| Início | $INICIO_LEGIVEL |"
    echo "| Fim | $(date '+%d/%m/%Y %H:%M:%S') |"
    echo "| Duração total | $(dur "$total") |"
    echo "| Pasta do treinamento | \`${PROJETO:-não informada}\` |"
    echo "| Pasta dos processos | \`${PROCESSOS:-não informada}\` |"
    echo "| Mac | $(sysctl -n machdep.cpu.brand_string 2>/dev/null), ${RAM_GB} GB, macOS $(sw_vers -productVersion 2>/dev/null) |"
    [[ -n "$LOG_COMPLETO" ]] && echo "| Log completo | \`$LOG_COMPLETO\` |"
    echo
    echo "**Próximo passo:** $proximo"
    echo
    echo "## Resumo das etapas"
    echo
    echo "| # | Etapa | Resultado | Duração |"
    echo "|---|---|---|---|"
    local i ic
    for i in "${!PASSOS_NOMES[@]}"; do
      case "${PASSOS_STATUS[$i]}" in ok) ic="✅";; aviso) ic="⚠️";; *) ic="❌";; esac
      echo "| $((i + 1)) | ${PASSOS_NOMES[$i]} | $ic | ${PASSOS_DUR[$i]} |"
    done
    echo
    echo "# Detalhes de cada etapa"
    echo
    cat "$MD_TMP"
    if [[ -n "$PROJETO" && -d "$PROJETO/logs" ]]; then
      local logs; logs=$(find "$PROJETO/logs" -type f -name '*.log' -newer "$MARCO_INICIO" 2>/dev/null | sort)
      if [[ -n "$logs" ]]; then
        echo "# Logs gerados nesta execução"
        echo
        while IFS= read -r l; do echo "- \`$l\`"; done <<< "$logs"
        echo
      fi
      if [[ -f "$PROJETO/logs/treino.log" && "$PROJETO/logs/treino.log" -nt "$MARCO_INICIO" ]]; then
        echo "## Evolução da perda de validação (Val loss)"
        echo; echo '```text'
        grep -i "val loss" "$PROJETO/logs/treino.log" | tail -n 30
        echo '```'; echo
      fi
      if [[ -f "$PROJETO/logs/avaliacao.log" && "$PROJETO/logs/avaliacao.log" -nt "$MARCO_INICIO" ]]; then
        echo "## Resultado da avaliação"
        echo; echo '```text'
        cat "$PROJETO/logs/avaliacao.log"
        echo '```'; echo
      fi
    fi
  } > "$arq"
  rm -f "$MD_TMP" "$MARCO_INICIO"

  echo
  echo "${NEGRITO}[$(hora)] Resumo das etapas${FIM}"
  for i in "${!PASSOS_NOMES[@]}"; do
    case "${PASSOS_STATUS[$i]}" in ok) ic="✔";; aviso) ic="!";; *) ic="✖";; esac
    printf '  %s %s — %s\n' "$ic" "${PASSOS_NOMES[$i]}" "${PASSOS_DUR[$i]}"
  done
  echo "  Status: $status_txt — duração total $(dur "$total")"
  echo "${NEGRITO}  Relatório em Markdown: $arq${FIM}"
  sleep 1  # deixa o tee terminar de gravar o log completo
}
trap finalizar EXIT

contar_linhas() { if [[ -f "$1" ]]; then grep -c . "$1" || true; else echo 0; fi; }

# ------------------------------------------- pastas do treinamento e processos
normalizar_caminho() {  # trata ~, aspas e espaços escapados (arrastar do Finder)
  local c="$1"
  c="${c#"${c%%[![:space:]]*}"}"; c="${c%"${c##*[![:space:]]}"}"
  c="${c#\"}"; c="${c%\"}"; c="${c#\'}"; c="${c%\'}"
  c="${c//\\ / }"
  c="${c/#\~/$HOME}"
  [[ "$c" == /* ]] || c="$PWD/$c"
  while [[ "$c" == */ && "$c" != "/" ]]; do c="${c%/}"; done
  printf '%s' "$c"
}

pedir_pasta() {  # pedir_pasta "pergunta" "padrão" -> caminho
  local r
  read -r -p "${NEGRITO}  ? $1 ${FIM}[${2}]: " r </dev/tty || r=""
  [[ -z "$r" ]] && r="$2"
  normalizar_caminho "$r"
}

EXTENSOES=( -iname '*.pdf' -o -iname '*.docx' -o -iname '*.txt' -o -iname '*.md' )

definir_pastas() {
  etapa "Pastas do treinamento e dos processos"
  PROJETO="$(pedir_pasta "Pasta de criação do treinamento (dados, modelos e logs)" "$HOME/projeto-juridico")"
  PROCESSOS="$(pedir_pasta "Pasta onde estão os processos" "$PROJETO/processos")"
  info "Treinamento: $PROJETO"
  info "Processos:   $PROCESSOS"

  local existe_proj=1 existe_proc=1
  [[ -d "$PROJETO" ]] || existe_proj=0
  [[ -d "$PROCESSOS" ]] || existe_proc=0
  [[ -e "$PROJETO" && $existe_proj -eq 0 ]] && morrer "$PROJETO existe, mas não é uma pasta."
  [[ -e "$PROCESSOS" && $existe_proc -eq 0 ]] && morrer "$PROCESSOS existe, mas não é uma pasta."

  # 1. nenhuma das duas pastas existe
  if (( existe_proj == 0 && existe_proc == 0 )); then
    erro "Nenhuma das duas pastas existe:"
    erro "  pasta de criação do treinamento: $PROJETO"
    erro "  pasta dos processos:             $PROCESSOS"
  fi

  # 2. pasta de criação do treinamento não existe -> pedir autorização
  if (( existe_proj == 0 )); then
    aviso "A pasta de criação do treinamento não existe: $PROJETO"
    if perguntar "Criar essa pasta agora?"; then
      mkdir -p "$PROJETO" || morrer "Não foi possível criar $PROJETO."
      ok "Pasta criada: $PROJETO"
    else
      morrer "Sem a pasta de criação do treinamento não há como continuar."
    fi
  else
    ok "Pasta de criação do treinamento: $PROJETO"
  fi

  # 3. processos não estão na pasta informada
  if (( existe_proc == 0 )); then
    morrer "A pasta dos processos não existe: $PROCESSOS
    Crie a pasta, copie os processos (PDF, DOCX ou TXT) para ela e rode o script de novo."
  fi
  local n_proc n_outros
  n_proc=$(find "$PROCESSOS" -type f \( "${EXTENSOES[@]}" \) ! -name '.*' | wc -l | tr -d ' ')
  if (( n_proc == 0 )); then
    n_outros=$(find "$PROCESSOS" -type f ! -name '.*' | wc -l | tr -d ' ')
    if (( n_outros > 0 )); then
      morrer "A pasta $PROCESSOS tem $n_outros arquivo(s), mas nenhum processo em PDF, DOCX ou TXT.
    Copie os processos nesses formatos para a pasta e rode o script de novo."
    fi
    morrer "Não há processos na pasta informada: $PROCESSOS
    Copie os processos (PDF, DOCX ou TXT) para ela e rode o script de novo."
  fi
  ok "$n_proc processo(s) encontrado(s) em $PROCESSOS"
  (( n_proc < MIN_REVISADOS )) && aviso "Poucos processos ($n_proc). Para treinar são necessários pelo menos $MIN_REVISADOS revisados; o recomendado é $REC_REVISADOS ou mais."
  VENV="$PROJETO/.venv"
}

# ------------------------------------------------- 0. verificações do sistema
verificar_sistema() {
  etapa "0. Verificando o Mac"
  [[ "$(uname -s)" == "Darwin" ]] || morrer "Este script é para macOS."
  [[ "$(uname -m)" == "arm64" ]] || morrer "É preciso um Mac com Apple Silicon (M1 ou superior). O MLX não roda em Intel."
  ok "macOS $(sw_vers -productVersion) em Apple Silicon"

  local major; major="$(sw_vers -productVersion | cut -d. -f1)"
  (( major >= 14 )) || aviso "macOS 14 ou superior é recomendado para o MLX. Se houver erros, atualize o sistema."

  RAM_GB=$(( $(sysctl -n hw.memsize) / 1024 / 1024 / 1024 ))
  if (( RAM_GB < 16 )); then
    morrer "Memória de ${RAM_GB} GB. O treino do Qwen3 8B precisa de pelo menos 16 GB."
  elif (( RAM_GB < 32 )); then
    aviso "Memória de ${RAM_GB} GB: o treino vai usar configuração econômica (menos camadas e contexto menor)."
  else
    ok "Memória: ${RAM_GB} GB"
  fi

  local livre; livre=$(df -g "$PROJETO" | awk 'NR==2{print $4}')
  if (( livre < 60 )); then
    aviso "Espaço livre: ${livre} GB. O processo completo usa cerca de 60 GB (modelos, GGUF, cache)."
    perguntar "Continuar mesmo assim?" || exit 1
  else
    ok "Espaço livre em disco: ${livre} GB"
  fi
}

# ------------------------------------------------- 1. ferramentas necessárias
instalar_homebrew() {
  if command -v brew >/dev/null 2>&1; then ok "Homebrew"; return; fi
  for b in /opt/homebrew/bin/brew /usr/local/bin/brew; do
    if [[ -x "$b" ]]; then eval "$("$b" shellenv)"; ok "Homebrew"; return; fi
  done
  aviso "Homebrew não encontrado (gerenciador de pacotes usado para instalar o resto)."
  perguntar "Instalar o Homebrew agora (instalador oficial de brew.sh; pede a senha do Mac)?" \
    || morrer "O Homebrew é necessário. Instale em https://brew.sh e rode o script de novo."
  /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
  eval "$(/opt/homebrew/bin/brew shellenv)"
  ok "Homebrew instalado"
}

brew_garantir() {  # brew_garantir <comando> <fórmula> <descrição>
  local cmd="$1" formula="$2" desc="$3"
  if command -v "$cmd" >/dev/null 2>&1; then ok "$desc"; return; fi
  aviso "$desc não encontrado."
  perguntar "Instalar com 'brew install $formula'?" || morrer "$desc é necessário."
  brew install "$formula"
  ok "$desc instalado"
}

escolher_python() {
  PY_SIS=""
  for c in python3.13 python3.12 python3.11 python3.10 python3; do
    if command -v "$c" >/dev/null 2>&1 && \
       "$c" -c 'import sys; sys.exit(0 if sys.version_info >= (3,10) else 1)' 2>/dev/null; then
      PY_SIS="$(command -v "$c")"; break
    fi
  done
  if [[ -z "$PY_SIS" ]]; then
    aviso "Python 3.10 ou superior não encontrado."
    perguntar "Instalar com 'brew install python@3.12'?" || morrer "Python 3.10+ é necessário."
    brew install python@3.12
    PY_SIS="$(brew --prefix)/bin/python3.12"
  fi
  ok "Python: $("$PY_SIS" --version)"
}

garantir_ollama_rodando() {
  if curl -fs http://localhost:11434/api/tags >/dev/null 2>&1; then ok "Servidor do Ollama ativo"; return; fi
  aviso "O servidor do Ollama não está rodando."
  if [[ -d /Applications/Ollama.app ]]; then
    open -a Ollama
  else
    mkdir -p "$PROJETO/logs"
    nohup ollama serve >"$PROJETO/logs/ollama.log" 2>&1 &
  fi
  for _ in $(seq 1 30); do
    curl -fs http://localhost:11434/api/tags >/dev/null 2>&1 && { ok "Servidor do Ollama iniciado"; return; }
    sleep 1
  done
  morrer "Não consegui iniciar o Ollama. Abra o app Ollama e rode o script de novo."
}

verificar_ferramentas() {
  etapa "1. Verificando ferramentas"
  xcode-select -p >/dev/null 2>&1 || {
    aviso "Ferramentas de linha de comando da Apple (git, compiladores) não encontradas."
    perguntar "Instalar agora com 'xcode-select --install' (abre uma janela da Apple)?" || morrer "Necessário para continuar."
    xcode-select --install || true
    morrer "Conclua a instalação na janela da Apple e rode o script de novo."
  }
  ok "Command Line Tools da Apple"

  instalar_homebrew
  brew_garantir git git "Git"
  escolher_python
  brew_garantir llama-quantize llama.cpp "llama.cpp (llama-quantize)"
  if ! command -v ollama >/dev/null 2>&1 && [[ -x /Applications/Ollama.app/Contents/Resources/ollama ]]; then
    export PATH="/Applications/Ollama.app/Contents/Resources:$PATH"
  fi
  brew_garantir ollama ollama "Ollama"
  garantir_ollama_rodando

  # repositório do llama.cpp (script de conversão para GGUF)
  if [[ -f "$LLAMA_CPP_DIR/convert_hf_to_gguf.py" ]]; then
    ok "Conversor GGUF em $LLAMA_CPP_DIR"
  else
    aviso "Repositório do llama.cpp (conversor para GGUF) não encontrado em $LLAMA_CPP_DIR."
    perguntar "Clonar de github.com/ggml-org/llama.cpp?" || morrer "O conversor é necessário."
    git clone --depth 1 https://github.com/ggml-org/llama.cpp "$LLAMA_CPP_DIR"
    ok "llama.cpp clonado"
  fi

  # ambiente Python isolado do projeto
  if [[ ! -x "$VENV/bin/python" ]]; then
    aviso "Ambiente Python do projeto não existe ($VENV)."
    perguntar "Criar o ambiente virtual?" || morrer "O ambiente é necessário."
    "$PY_SIS" -m venv "$VENV"
  fi
  PY="$VENV/bin/python"
  ok "Ambiente Python do projeto"

  if "$PY" -c 'import mlx_lm, pypdf, docx, requests, huggingface_hub, gguf, transformers, sentencepiece' >/dev/null 2>&1; then
    ok "Pacotes Python (mlx-lm, pypdf, python-docx, requests e dependências do conversor)"
  else
    aviso "Faltam pacotes Python: mlx-lm[train], pypdf, python-docx, requests e as dependências do conversor GGUF."
    perguntar "Instalar com pip dentro do ambiente do projeto?" || morrer "Os pacotes são necessários."
    "$PY" -m pip install -U pip
    "$PY" -m pip install -U "mlx-lm[train]" pypdf python-docx requests huggingface_hub
    ( cd "$LLAMA_CPP_DIR" && { "$PY" -m pip install -r requirements/requirements-convert_hf_to_gguf.txt \
        || "$PY" -m pip install -r requirements.txt; } )
    # o requirements do llama.cpp pode trocar a versão do torch/transformers; garante o mlx-lm
    "$PY" -m pip install -U "mlx-lm[train]"
    ok "Pacotes instalados"
  fi

  if ollama list | awk 'NR>1{print $1}' | grep -qx "$MODELO_OLLAMA_BASE"; then
    ok "Modelo $MODELO_OLLAMA_BASE no Ollama"
  else
    aviso "O modelo $MODELO_OLLAMA_BASE não está no Ollama (download de ~5 GB; usado na pré-anotação e no template)."
    perguntar "Baixar com 'ollama pull $MODELO_OLLAMA_BASE'?" || morrer "O modelo base é necessário."
    ollama pull "$MODELO_OLLAMA_BASE"
  fi
}

# ---------------------------------------------------- 3. extração dos textos
extrair_textos() {
  etapa "3. Extraindo o texto dos processos"
  local n_arq; n_arq=$(find "$PROCESSOS" -type f \( "${EXTENSOES[@]}" \) ! -name '.*' | wc -l | tr -d ' ')
  ok "$n_arq arquivos em $PROCESSOS"

  if [[ -f bruto/textos.jsonl ]] && [[ -z "$(find "$PROCESSOS" -type f -newer bruto/textos.jsonl | head -1)" ]]; then
    ok "Textos já extraídos ($(contar_linhas bruto/textos.jsonl) processos). Etapa pulada."
    return
  fi
  "$PY" "$SCRIPTS/extrair_textos.py" "$PROCESSOS" bruto/textos.jsonl | tee logs/extracao.log

  if grep -q "precisam de OCR" logs/extracao.log; then
    aviso "Há PDFs escaneados sem texto. Eles ficam de fora, a menos que passem por OCR."
    if ! command -v ocrmypdf >/dev/null 2>&1; then
      if perguntar "Instalar o ocrmypdf (brew install ocrmypdf tesseract-lang) para ler os escaneados?"; then
        brew install ocrmypdf tesseract-lang
      fi
    fi
    if command -v ocrmypdf >/dev/null 2>&1 && perguntar "Aplicar OCR nos PDFs escaneados agora (os originais ficam preservados como .original.pdf.bak)?"; then
      sed -n '/precisam de OCR/,/^$/p' logs/extracao.log | grep '^  - ' | sed 's/^  - //' | while read -r nome; do
        f="$(find "$PROCESSOS" -type f -name "$nome" | head -1)"
        [[ -n "$f" ]] || continue
        info "OCR: $nome"
        cp "$f" "${f%.pdf}.original.pdf.bak"
        ocrmypdf -l por --skip-text "${f%.pdf}.original.pdf.bak" "$f" >/dev/null 2>&1 || aviso "Falha no OCR de $nome"
      done
      "$PY" "$SCRIPTS/extrair_textos.py" "$PROCESSOS" bruto/textos.jsonl | tee logs/extracao.log
    fi
  fi
}

# ------------------------------------------------------ 4. pré-anotação
pre_anotar() {
  etapa "4. Pré-anotação automática com $MODELO_OLLAMA_BASE"
  local total feitos
  total=$(contar_linhas bruto/textos.jsonl)
  feitos=$(contar_linhas bruto/pre_anotado.jsonl)
  if (( feitos >= total )); then
    ok "Pré-anotação completa ($feitos processos). Etapa pulada."
    return
  fi
  aviso "Faltam $((total - feitos)) processos. Pode levar horas; deixe o Mac na tomada."
  aviso "Se interromper (Ctrl+C), rode o script de novo para continuar."
  caffeinate -i "$PY" "$SCRIPTS/pre_anotar.py" bruto/textos.jsonl bruto/pre_anotado.jsonl 2>&1 | tee -a logs/pre_anotacao.log
}

# ------------------------------------------------------ 5. revisão humana
checar_revisao() {
  etapa "5. Revisão humana"
  "$PY" "$SCRIPTS/separar_revisados.py" bruto/pre_anotado.jsonl bruto/casos_anotados.jsonl
  local rev; rev=$(contar_linhas bruto/casos_anotados.jsonl)

  local instrucoes="
  Abra ${PROJETO}/bruto/pre_anotado.jsonl e, para cada processo:
    • confira e corrija a \"resposta\" (numero_cnj, resultado,
      transitou_em_julgado, data_transito_julgado...);
    • troque nomes de pessoas físicas por PARTE_1, PARTE_2...;
    • mude \"revisado\": false para \"revisado\": true.
  Depois rode este script de novo."

  if (( rev < MIN_REVISADOS )); then
    aviso "Apenas $rev processos revisados (mínimo $MIN_REVISADOS para treinar)."
    info "$instrucoes"
    STATUS="revisao"; exit 0
  fi
  if (( rev < REC_REVISADOS )); then
    aviso "$rev processos revisados. O recomendado é pelo menos $REC_REVISADOS."
    perguntar "Treinar mesmo assim com $rev exemplos?" || { info "$instrucoes"; STATUS="revisao"; exit 0; }
  else
    ok "$rev processos revisados"
  fi
}

# ------------------------------------------------- 6. dataset
preparar_dataset() {
  etapa "6. Gerando treino, validação e teste"
  if [[ -f data/train.jsonl && data/train.jsonl -nt bruto/casos_anotados.jsonl ]]; then
    ok "Dataset já gerado. Etapa pulada."
  else
    "$PY" "$SCRIPTS/preparar_dataset.py" bruto/casos_anotados.jsonl data
  fi
  N_TRAIN=$(contar_linhas data/train.jsonl)
  ok "Treino: $N_TRAIN | Validação: $(contar_linhas data/valid.jsonl) | Teste: $(contar_linhas data/test.jsonl)"
}

# ------------------------------------------------- 7. treino LoRA
treinar() {
  etapa "7. Treinando o LoRA com MLX"
  local camadas=16 contexto=4096
  if (( RAM_GB < 32 )); then camadas=8; contexto=2048; fi
  local iters=$(( N_TRAIN * EPOCAS ))
  (( iters < 100 )) && iters=100

  cat > lora_config.yaml <<EOF
# Gerado por treinar_fine_tuning.sh (RAM ${RAM_GB} GB, ${N_TRAIN} exemplos, ${EPOCAS} épocas)
model: "${MODELO_MLX_TREINO}"
train: true
data: "data"
fine_tune_type: lora
num_layers: ${camadas}
batch_size: 1
iters: ${iters}
learning_rate: 1e-5
max_seq_length: ${contexto}
grad_checkpoint: true
mask_prompt: true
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
EOF
  ok "Configuração: $iters iterações, $camadas camadas, contexto $contexto"

  if [[ -f adapters/adapters.safetensors && adapters/adapters.safetensors -nt data/train.jsonl ]]; then
    perguntar "Já existe um adapter treinado com este dataset. Treinar de novo?" || { ok "Usando o adapter existente."; return; }
  fi
  aviso "O primeiro treino baixa $MODELO_MLX_TREINO (~4,5 GB) do Hugging Face."
  aviso "Acompanhe o 'Val loss': deve cair e se estabilizar. O log fica em logs/treino.log."
  caffeinate -i "$VENV/bin/mlx_lm.lora" -c lora_config.yaml 2>&1 | tee logs/treino.log
  [[ -f adapters/adapters.safetensors ]] || morrer "O treino não gerou adapters/adapters.safetensors. Veja logs/treino.log."

  etapa "8. Teste rápido do adapter no conjunto de teste"
  "$VENV/bin/mlx_lm.lora" --model "$MODELO_MLX_TREINO" --adapter-path adapters --data data \
    --test --batch-size 1 --max-seq-length "$contexto" 2>&1 | tee logs/teste_adapter.log || aviso "Teste do adapter falhou; veja logs/teste_adapter.log."
}

# ------------------------------------------------- 9. exportar para o Ollama
exportar() {
  etapa "9. Exportando para o Ollama"
  local gguf_q="gguf/qwen3-8b-juridico-Q4_K_M.gguf"
  if [[ -f "$gguf_q" && "$gguf_q" -nt adapters/adapters.safetensors ]]; then
    ok "GGUF já gerado para este adapter. Fusão e conversão puladas."
  else
    rm -rf fused
    if (( RAM_GB >= 32 )); then
      aviso "Fundindo no modelo base completo $MODELO_HF_BASE (download de ~16 GB na primeira vez)."
      "$VENV/bin/mlx_lm.fuse" --model "$MODELO_HF_BASE" --adapter-path adapters --save-path fused 2>&1 | tee logs/fusao.log
    else
      aviso "Memória de ${RAM_GB} GB: fundindo no modelo 4-bit e desquantizando."
      "$VENV/bin/mlx_lm.fuse" --model "$MODELO_MLX_TREINO" --adapter-path adapters --save-path fused --dequantize 2>&1 | tee logs/fusao.log
    fi
    mkdir -p gguf
    "$PY" "$LLAMA_CPP_DIR/convert_hf_to_gguf.py" fused --outfile gguf/qwen3-8b-juridico-f16.gguf --outtype f16 2>&1 | tee logs/conversao.log
    llama-quantize gguf/qwen3-8b-juridico-f16.gguf "$gguf_q" Q4_K_M 2>&1 | tee logs/quantizacao.log
    [[ -f "$gguf_q" ]] || morrer "Falha ao gerar $gguf_q. Veja logs/conversao.log e logs/quantizacao.log."
    if perguntar "Apagar os arquivos intermediários (fused/ e GGUF f16, ~32 GB) para liberar espaço?"; then
      rm -rf fused gguf/qwen3-8b-juridico-f16.gguf
    fi
  fi

  ollama show "$MODELO_OLLAMA_BASE" --template > template.txt
  "$PY" - "$SCRIPTS" "$gguf_q" > Modelfile <<'PYEOF'
import sys
sys.path.insert(0, sys.argv[1])
from preparar_dataset import SYSTEM
template = open("template.txt", encoding="utf-8").read().rstrip("\n")
print(f"FROM ./{sys.argv[2]}")
print(f'TEMPLATE """{template}"""')
print("PARAMETER temperature 0.1")
print("PARAMETER top_p 0.9")
print("PARAMETER num_ctx 8192")
print('PARAMETER stop "<|im_start|>"')
print('PARAMETER stop "<|im_end|>"')
print(f'SYSTEM """{SYSTEM}"""')
PYEOF
  ok "Modelfile gerado com o template oficial do Qwen3"
  ollama create "$MODELO_FINAL" -f Modelfile
  ok "Modelo '$MODELO_FINAL' criado no Ollama"
}

# ------------------------------------------------- 10. avaliação
avaliar() {
  etapa "10. Comparando $MODELO_FINAL com $MODELO_OLLAMA_BASE no conjunto de teste"
  "$PY" "$SCRIPTS/avaliar.py" data/test.jsonl "$MODELO_FINAL" "$MODELO_OLLAMA_BASE" 2>&1 | tee logs/avaliacao.log
}

# ============================================================== execução
echo "${NEGRITO}Fine-tuning Qwen3 8B — processos transitados em julgado${FIM}"

definir_pastas
iniciar_log_completo
verificar_sistema
verificar_ferramentas

cd "$PROJETO"
mkdir -p bruto data logs relatorios

extrair_textos
pre_anotar
checar_revisao
preparar_dataset
treinar
exportar
avaliar

etapa "Concluído"
ok "Modelo pronto: ollama run $MODELO_FINAL --think=false"
info "Resultado da avaliação: $PROJETO/logs/avaliacao.log"
info "Antes de usar em casos reais, peça a um advogado que revise uma amostra das respostas."
STATUS="concluido"
