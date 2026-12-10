# Saídas geradas

Tudo que o Solucao produz vai para a pasta `_solucao_sdd/` (ou o nome que você configurar em `config.toml`). O projeto legado nunca é tocado.

O conjunto de artefatos gerados depende do **nível de documentação** escolhido no início da análise:

| Legenda | Nível |
|---------|-------|
| *(todos)* | Gerado nos 3 níveis |
| *(completo+)* | Apenas nos níveis `completo` e `detalhado` |
| *(detalhado)* | Apenas no nível `detalhado` |

---

## Estrutura completa

```
_solucao_sdd/
├── inventario.md              # Inventário do projeto — todos
├── dependencias.md           # Dependências com versões — todos
├── analise-codigo.md          # Análise técnica por módulo — todos
├── dicionario-dados.md        # Dicionário completo de dados — completo+
├── dominio.md                 # Glossário e regras de negócio — todos
├── maquina-estado.md         # Máquinas de estado em Mermaid — completo+
├── permissions.md            # Matriz de permissões — completo+
├── arquitetura.md           # Visão arquitetural geral — todos
├── c4-contexto.md             # Diagrama C4: Contexto — todos
├── c4-conteineres.md          # Diagrama C4: Containers — completo+
├── c4-componentes.md          # Diagrama C4: Componentes — completo+
├── erd-complete.md           # ERD completo em Mermaid — completo+
├── deployment.md             # Diagrama de infraestrutura — detalhado
├── relatorio-confianca.md      # Relatório de confiança 🟢🟡🔴 — todos
├── lacunas.md                   # Lacunas sem resposta — completo+
├── duvidas.md              # Perguntas para validação humana — todos
├── sdd/                      # Specs por componente — todos
│   └── [componente].md
│
├── openapi/                  # Specs de API — completo+
│   └── [api].yaml
│
├── user-stories/             # User stories — completo+
│   └── [fluxo].md
│
├── adrs/                     # Decisões arquiteturais retroativas — completo+
│   └── [numero]-[titulo].md
│
├── flowcharts/               # Fluxogramas em Mermaid — completo+
│   └── [modulo].md
│
├── ui/                       # Specs de interface (Visor)
│   ├── inventario.md
│   ├── flow.md
│   └── screens/
│       └── [tela].md
│
├── database/                 # Specs de banco de dados (Data Master)
│   ├── erd.md
│   ├── dicionario-dados.md
│   ├── relationships.md
│   ├── business-rules.md
│   └── procedures.md
│
├── sistema-design/            # Tokens de design (Design System)
│   ├── color-palette.md
│   ├── typography.md
│   ├── spacing.md
│   ├── tokens.md
│   └── sistema-design.md
│
└── traceability/
    ├── spec-impact-matrix.md # Qual spec impacta qual — completo+
    └── code-spec-matrix.md   # Arquivo de código → spec correspondente — completo+
```

---

## Rastreabilidade

Dois arquivos conectam tudo:

**`traceability/code-spec-matrix.md`:** mapeia cada arquivo de código para a spec correspondente, com o nível de cobertura. Você sabe o que está coberto e o que não está.

**`traceability/spec-impact-matrix.md`:** mapeia qual componente impacta qual. Antes de mexer em alguma coisa, você sabe o raio de blast da mudança.

---

## Não commitando o que não precisa

Sugestão de `.gitignore` para não versionar as saídas do Solucao junto com o código (a não ser que você queira):

```gitignore
# Saídas do Solucao (opcional: remova se quiser versionar as specs)
_solucao_sdd/

# Configuração pessoal do Solucao (nunca commitar)
.solucao/config.user.toml
```

---

## Próximo passo

Specs em mãos? Veja [Desenvolvendo com as specs](../desenvolvendo-com-specs.md) para a ordem recomendada de construção do sistema.
