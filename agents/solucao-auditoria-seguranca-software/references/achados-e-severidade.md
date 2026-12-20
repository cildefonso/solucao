# Achados: validação, severidade e remediação

## 1. Três perguntas independentes

Não misture: elas respondem a coisas diferentes.

| Dimensão | Valores | Pergunta |
|---|---|---|
| Situação da verificação | `PENDENTE`, `EM_ANDAMENTO`, `VERIFICADO`, `NAO_APLICAVEL`, `NAO_VERIFICADO` | Eu avaliei? |
| Resultado (se verificado) | `ATENDE`, `NAO_ATENDE` | O requisito é atendido? |
| Situação do achado | Confirmado, Provável, Potencial, Descartado | Quão comprovada está a falha? |

- **Confirmado:** a violação está demonstrada por código ou configuração no commit. Não exige explorar.
- **Provável:** fluxo demonstrado, mas depende de configuração de runtime não verificável. Diga qual.
- **Potencial:** padrão inseguro sem caminho demonstrado.
- **Descartado:** falso positivo, com o controle que o neutraliza e sua localização. Fica em `descartados`.

Confiança (Alta, Média, Baixa) mede a evidência. Confirmado com confiança Baixa é contradição: rebaixe a situação.

`NAO_ATENDE` exige achado vinculado. Só Confirmado e Provável sustentam `NAO_ATENDE`; com Potencial, use `NAO_VERIFICADO` e descreva o que falta.

## 2. Tentativa de refutação

Antes de registrar, tente derrubar o próprio achado:

1. Reabra o arquivo no commit e releia as linhas citadas.
2. Siga o dado da origem ao sink. Quem controla a origem?
3. Procure o controle: middleware, filtro, classe base, gateway, banco, framework.
4. O código é alcançável em produção, ou é teste, exemplo, morto, atrás de flag?
5. Que pré-condição o atacante precisa? Ela já concede o mesmo poder?
6. Escreva o argumento mais forte contra o achado em `controlesCompensatorios`.

Se sobreviver, registre. Para Crítica e Alta, peça segunda avaliação a um humano. Se o usuário autorizar outro agente, dê a ele somente a evidência, não a conclusão. Sem segundo avaliador, deixe `revisor` vazio e declare a limitação; nunca registre a si mesmo como revisor independente.

## 3. Severidade

1. Use CVSS v4.0 quando houver dados, informando a nomenclatura (CVSS-B, CVSS-BT, CVSS-BE, CVSS-BTE) e o vetor.
2. **Não calcule a nota de cabeça.** Use calculadora oficial ou a biblioteca `cvss` (`pip install cvss` em venv). Se ela estiver instalada, `validar.py` recalcula e acusa divergência.
3. Sem dados, deixe `cvss: null`, justifique e classifique por impacto e facilidade:

| | Remoto sem autenticação | Autenticado comum | Privilegiado ou local |
|---|---|---|---|
| Controle total, dados em massa, dinheiro | Crítica | Alta a Crítica | Média a Alta |
| Dados de outros usuários, alteração relevante | Alta | Alta | Média |
| Informação limitada, efeito restrito | Média | Média a Baixa | Baixa |
| Defesa em profundidade | Hardening | Hardening | Hardening |

Pontos fracos sem violação de requisito vão para `hardening`, sem severidade. Inflar severidade faz o leitor parar de confiar no relatório.

## 4. Prioridade

Prioridade parte da severidade e considera exposição à internet, KEV, EPSS, dados envolvidos, controles e esforço. Referência, não SLA: P1 até 7 dias com mitigação imediata; P2 até 30; P3 até 90; P4 até 180. Se divergir da severidade, preencha `justificativaPrioridade`.

Encadeamento importa: duas falhas Médias que juntas dão tomada de conta merecem prioridade maior. Registre em `relacionados`.

## 5. Registro

Estrutura em `assets/achado-modelo.json`. Regras que o validador cobra:

- `id` `SEC-001`, único; um achado por causa raiz, com vários componentes se preciso.
- Toda evidência tem `arquivo`, `linha` e `trecho` **copiado literalmente** do commit. O validador compara com o arquivo. Para ausência de controle, cite o ponto onde ele deveria existir.
- Segredo ou dado pessoal no trecho vira marcador, e o validador ignora esse pedaço na comparação.
- `titulo` e `resumoPublico` não revelam como explorar. O detalhe fica no relatório restrito.
- Sem payload, exploit ou passo a passo de ataque. "O parâmetro `id` chega à consulta sem filtro de dono" basta para corrigir.
- `correcao.definitiva` ataca a causa e usa a API do framework do projeto. Mostre o código seguro quando ajudar.
- `testeRegressao` falha antes da correção e passa depois; inclua o caso negativo (usuário sem permissão recebe 403 e nada muda).

## 6. Reteste

Use o commit corrigido. Repita a verificação original, procure a mesma causa em outros pontos e confira efeito colateral. Status: Aberto, Em correção, Corrigido, Mitigado, Risco aceito, Reaberto.

- Corrigido exige commit e evidência nova. Segredo só é corrigido com revogação confirmada pelo responsável.
- Risco aceito exige responsável com alçada, justificativa e validade. O auditor não aceita risco.
