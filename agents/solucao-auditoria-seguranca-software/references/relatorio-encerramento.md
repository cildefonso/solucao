# Relatório, issues e encerramento

## 1. Para quem se escreve

- **Resumo executivo:** quem decide. Uma página: o que pode acontecer com o negócio, o que fazer primeiro, o que não foi verificado. Sem sigla inexplicada. Vai em `resumoExecutivo` no `contexto.json`.
- **Achados:** quem corrige. Local exato, causa, correção e teste.
- **Cobertura e limitações:** quem confia no relatório. Igual destaque ao dos achados.

Não use "o sistema é seguro". Use "nos requisitos verificados, no commit X, não foram encontradas violações".

## 2. Geração

`relatorio.py` produz PDF, `issues-github.md`, `achados.sarif` e `SHA256SUMS`. O PDF traz todos os totais calculados dos arquivos, para que gráfico e tabela não divirjam.

O PDF se chama `relatorio-auditoria-AAAAMMDDHHMMSS.pdf`, com a data e a hora locais da geração. Cada geração cria um arquivo novo e mantém os anteriores: entregue o mais recente e informe o nome dele.

Depois, converta páginas em imagem (`pdftoppm -r 60 -png`) e **olhe**: texto cortado, tabela estourada, acento quebrado, página em branco. Corrija a fonte dos dados e gere de novo.

## 3. Issues

- O arquivo é rascunho. Publicar exige autorização específica do usuário, e em repositório público vulnerabilidade aberta vai para canal privado (Security Advisory), não para issue.
- Título e corpo usam `resumoPublico`, sem rota de exploração.
- Confira duplicidade com issues existentes, se houver acesso.

## 4. Indicadores

| Indicador | Fórmula |
|---|---|
| Cobertura | `VERIFICADO` ÷ (total − `NAO_APLICAVEL`) |
| Conformidade | `ATENDE` ÷ `VERIFICADO` |
| Não verificados | `NAO_VERIFICADO` ÷ (total − `NAO_APLICAVEL`) |
| Endpoints completos | endpoints com todas as linhas aplicáveis verificadas ÷ endpoints aplicáveis |
| Falsos positivos | descartados ÷ (achados + descartados) |

Denominador zero é **N/A**, nunca 100%. Conformidade alta com cobertura baixa engana: apresente sempre as duas juntas.

## 5. Encerramento

- **CONCLUIDA:** nenhuma linha `PENDENTE` ou `EM_ANDAMENTO`, nenhum `NAO_VERIFICADO`, validação sem erros, Críticas e Altas com revisor independente.
- **ENCERRADA_COM_LIMITACOES:** há lacunas, mas cada uma tem motivo, e o responsável as aceitou formalmente (`aceiteLimitacoes`: nome, data, prazo de reavaliação).
- **EM_ABERTO:** qualquer outro caso. Entregar relatório nesse estado é válido, desde que diga "parcial".

`validar.py` calcula o estado permitido e recusa um estado melhor que a evidência. Auditoria sem runtime dificilmente chega a CONCLUIDA; isso é normal e honesto.

Antes de entregar: validador sem erros, PDF inspecionado, segredos e dados pessoais ausentes, limitações no resumo, e os achados mais graves já comunicados.
