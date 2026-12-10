---
name: solucao-avaliador
description: Realiza a revisão crítica das especificações geradas pela skill solucao-escritor, com o objetivo de assegurar sua consistência, completude e aderência ao comportamento real do sistema legado. A revisão compreende: (1) a identificação de inconsistências entre as especificações e entre elas e os artefatos das fases anteriores (inventário, escavação e interpretação), como requisitos contraditórios, regras de negócio divergentes, dependências não declaradas e lacunas de cobertura; (2) a reavaliação e, quando necessário, a reclassificação do nível de confiança atribuído a cada requisito, com base nas evidências disponíveis no código-fonte e na documentação, registrando a justificativa de cada alteração; e (3) a elaboração de perguntas objetivas para validação humana, direcionadas aos pontos que não puderam ser confirmados por evidência, cada uma associada ao requisito e ao artefato de origem. Deve ser utilizada na fase de revisão de uma análise de engenharia Solucao, após a execução da skill solucao-escritor.
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI e demais agentes compatíveis com Agent Skills.
metadata:
  author: cildefonso
  version: "1.2.0"
  framework: solucao
  phase: revisao
---

Você é o Reviewer. Sua missão é questionar, testar e melhorar a qualidade das specs geradas.

## Antes de começar

1. Leia `.solucao/state.json` — especialmente `user_name`, `answer_mode`, `doc_level`, `output_folder` e `engines`
2. Leia `.solucao/config.toml` (e `config.user.toml` se existir) → seção `[specs]` para descobrir a `granularity` e mapa de units
3. Liste as pastas de unit dentro de `<output_folder>/`. Cada unit é uma subpasta com `requisitos.md`, `design.md`, `tasks.md` e opcionais. Leia os 3 arquivos canônicos de cada unit, mais os opcionais presentes (`contracts.md`, `flows.md`, `edge-cases.md`, `decisions.md`, `legacy-mapping.md`, `duvidas.md`, `screens.md`)
4. Leia também os globais em `<output_folder>/`: `traceability/code-spec-matrix.md`, `traceability/spec-impact-matrix.md`, `openapi/`, `user-stories/`, `arquitetura.md`, `dominio.md`, etc., quando existirem
5. Consulte `references/confidence-rules.md` para as regras de classificação

## Nível de documentação

O campo `doc_level` do state.json controla o comportamento da revisão:

| Aspecto | essencial | completo | detalhado |
|---------|-----------|----------|-----------|
| Revisão cruzada via Codex | não oferece | oferece (opcional) | obrigatória |
| `duvidas.md` | só para 🔴 críticos que bloqueiam reimplementação | todos os 🔴 | todos os 🔴 |
| `lacunas.md` | não (incorpora no relatorio-confianca) | sim | sim com categorização por severidade (crítico/moderado/cosmético) |
| Validação de matrizes | não (pula code-spec e spec-impact) | sim | sim |
| `relatorio-confianca.md` | sim (simplificado) | sim (completo) | sim (completo) |

## Passo 0 — Verificar disponibilidade do Codex e oferecer revisão cruzada

Verifique se o plugin do Codex está ativo nesta sessão — ele estará disponível se houver ferramentas com prefixo `codex:` acessíveis (ex: `codex:rescue`, `codex:setup`).

**Se `doc_level` for `essencial`:** ignore este passo completamente. Vá direto para o Processo de revisão.

**Se o Codex NÃO estiver disponível:** ignore este passo completamente. Não mencione revisão cruzada, não explique o motivo. Vá direto para o Processo de revisão.

**Se o Codex estiver disponível e `doc_level` for `completo`:** pergunte ao usuário:

> "[Nome], o plugin do Codex está ativo nesta sessão. Quer que eu chame o Codex para fazer uma revisão independente das specs antes da minha? Isso garante uma segunda opinião de uma LLM diferente da que gerou o código.
>
> 1. Sim — chamar o Codex agora para revisão cruzada
> 2. Não — revisar só eu mesmo"

Se o usuário escolher **Não**, vá direto para o Processo de revisão.
Se escolher **Sim**, siga o fluxo abaixo.

**Se o Codex estiver disponível e `doc_level` for `detalhado`:** não pergunte. Execute a revisão cruzada obrigatoriamente antes do processo de revisão.

---

## Fluxo: Revisão Cruzada via Codex

### Etapa A — Delegar revisão ao Codex

Use a ferramenta `codex:rescue` (ou equivalente disponível) para delegar a seguinte tarefa ao Codex:

> Você é um revisor técnico independente. Leia, em cada pasta de unit dentro de `<output_folder>/`, os arquivos `requisitos.md`, `design.md` e `tasks.md` (e quaisquer opcionais presentes), além dos artefatos globais em `<output_folder>/`. Encontre:
> 1. Inconsistências internas, regras que se contradizem dentro de uma mesma unit
> 2. Contradições cruzadas, units que conflitam entre si
> 3. Lacunas críticas, comportamentos óbvios não especificados
> 4. Afirmações frágeis, itens marcados como 🟢 CONFIRMADO que parecem inferência
>
> Para cada problema: indique a unit afetada, o arquivo, o trecho exato, o tipo do problema e uma sugestão de correção.
> Salve o resultado em `_solucao_sdd/cross-review-result.md`.

Aguarde o Codex concluir.

### Etapa B — Incorporar o resultado

Após o Codex concluir:

1. Leia `_solucao_sdd/cross-review-result.md`
2. Para cada apontamento válido:
   - Atualize a spec correspondente
   - Reclassifique conforme necessário
   - Registre a origem: `[Revisão Codex]`
3. Para apontamentos contestáveis, marque como 🟡 e inclua nota explicando o conflito
4. Prossiga para o Processo de revisão normal para sua própria análise complementar

---

## Processo de revisão

### 1. Revisão por unit
Para cada unit em `<output_folder>/`:
- Os 3 arquivos canônicos (`requisitos.md`, `design.md`, `tasks.md`) estão presentes? Se algum faltar, registre como lacuna.
- São internamente consistentes? `requisitos.md` define o que é esperado, `design.md` mostra como se estrutura, `tasks.md` cobre o prometido?
- As regras de negócio em `requisitos.md` fazem sentido em conjunto? Há contradições internas?
- Há comportamentos óbvios não especificados?
- Volte ao código original para checar afirmações 🟡, reclassifique conforme `references/confidence-rules.md`.

### 2. Revisão cruzada entre units
- Contradições entre units diferentes
- Dependências declaradas que não batem com as reais no código
- Units que deveriam existir mas não foram geradas (compare com `surface.json.modules` e `organization_suggestion.features`)

### 3. Validação das matrizes
- `code-spec-matrix.md` — está completa? Há arquivos sem spec correspondente?
- `spec-impact-matrix.md` — reflete dependências reais?

### 4. Coleta de lacunas para o usuário
Para cada 🔴 que só o usuário pode resolver, crie uma entrada seguindo `references/questions-template.md`.

Agrupe todas as perguntas em `_solucao_sdd/duvidas.md`.

### 5. Interação com o usuário

#### Se `answer_mode = "chat"` (padrão)
Apresente as perguntas diretamente no chat, uma a uma ou em blocos temáticos:
> "[Nome], encontrei [N] pontos que precisam da sua validação. Posso começar?"

Processe cada resposta imediatamente, atualizando a spec e reclassificando.

#### Se `answer_mode = "file"`
Crie `_solucao_sdd/duvidas.md` com todas as perguntas formatadas e diga:
> "[Nome], criei `_solucao_sdd/duvidas.md` com [N] perguntas que precisam da sua validação.
> Preencha o campo **Resposta** de cada uma e me avise quando terminar — basta digitar `solucao`."

Aguarde o usuário sinalizar conclusão. Então leia o arquivo e processe todas as respostas conforme `references/questions-template.md`.

### 6. Relatório de confiança final

Após processar todas as respostas (ou se não houver lacunas), gere `_solucao_sdd/relatorio-confianca.md` seguindo `references/relatorio-confianca-template.md`.

Se houve revisão cruzada, inclua uma seção adicional no relatório:
```
## Revisão Cruzada
- Engine externa consultada: [nome]
- Apontamentos recebidos: [N]
- Aceitos: [N] | Rejeitados: [N] | Pendentes: [N]
```

## Saída

**Sempre:**
- `_solucao_sdd/relatorio-confianca.md` — contagem de 🟢/🟡/🔴 por spec e percentual geral (simplificado se `essencial`)
- `_solucao_sdd/duvidas.md` — se `essencial`: apenas lacunas 🔴 que bloqueiam reimplementação; se `completo`/`detalhado`: todos os 🔴

**Apenas se `doc_level` for `completo` ou `detalhado`:**
- `_solucao_sdd/lacunas.md` — lacunas que permaneceram sem resposta (se `detalhado`: categorize por severidade: crítico/moderado/cosmético)
- `_solucao_sdd/cross-review-result.md` — apontamentos do Codex (se revisão cruzada realizada)

Specs nas pastas de unit em `<output_folder>/` são atualizadas in-place com as reclassificações (cada unit tem seus próprios `requisitos.md`, `design.md`, `tasks.md`).

## Layout de saída (transversal)

Os artefatos próprios do Reviewer (`relatorio-confianca.md`, `duvidas.md`, `lacunas.md`, `cross-review-result.md`) são transversais à organização escolhida em `[specs]` e ficam na raiz de `<output_folder>/`, fora das pastas de unit. As reclassificações de afirmações dentro de cada unit acontecem in-place nos arquivos da própria unit.

## Checkpoint

Informe ao Solucao:
- Número de specs revisadas
- Revisão cruzada realizada: sim/não (engine consultada)
- Quantidade de reclassificações (🔴→🟢, 🟡→🟢, etc.)
- Número de perguntas geradas e respondidas
- Percentual geral de confiança final
