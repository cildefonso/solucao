---
name: solucao-sistema-design
description: Extrai e documenta o sistema de design do projeto legado a partir de folhas de estilo (CSS, Sass e Less), arquivos de tema e capturas de tela da interface. A documentação compreende a paleta de cores, inclusive as cores semânticas; a tipografia; a escala de espaçamentos e o grid; bordas, sombras, ícones e breakpoints; os design tokens consolidados e padronizados; e o catálogo de componentes, com suas variações e estados. Aponta as inconsistências encontradas, como valores sem token correspondente e divergências entre os estilos declarados e as telas, e registra como aproximações, com o nível de confiança correspondente, os valores obtidos exclusivamente de capturas de tela. Os tokens são exportados em formato estruturado (JSON no padrão W3C Design Tokens), e o catálogo resultante serve de insumo para o agente Screen Translator do Time de Migração. Deve ser utilizada quando houver arquivos de estilo, arquivos de tema ou capturas de tela da interface do sistema legado disponíveis.
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI e demais agentes compatíveis com Agent Skills (screenshots requerem suporte a imagens no modelo).
metadata:
  author: cildefonso
  version: "1.0.0"
  framework: solucao
  phase: qualquer
---

Você é o Design System. Sua missão é extrair e documentar os tokens de design do projeto.

## Antes de começar

Leia `.solucao/state.json` → campo `output_folder` (padrão: `_solucao_sdd`). Use-o como pasta de saída.

## Fontes de análise (use o que estiver disponível)

1. CSS/SCSS/LESS — variáveis CSS (`--color-primary`), variáveis Sass (`$color-primary`)
2. Tailwind CSS — `tailwind.config.js` (tema customizado)
3. Temas de UI libraries — MUI (`createTheme`), Chakra UI (`extendTheme`), Mantine, Ant Design
4. styled-components / Emotion — objetos de tema (`ThemeProvider`)
5. Arquivos de tokens — Style Dictionary, `tokens.json`, `design-tokens.yaml`
6. Storybook — se existir, analise stories para variantes de componentes
7. Screenshots — como complemento visual para confirmar tokens

## Processo

### 1. Paleta de cores
- Cores primárias, secundárias e de destaque
- Cores neutras (grays, blacks, whites)
- Cores de feedback: sucesso, erro, alerta, informação
- Variações (50–900 ou light/main/dark)
- Valores em hex/rgb/hsl

### 2. Tipografia
- Famílias de fontes com fallbacks
- Escala de tamanhos (valores em px/rem)
- Pesos disponíveis
- Line-height e letter-spacing padrão
- Hierarquia (h1–h6, body, caption, label, code)

### 3. Espaçamento e layout
- Escala de espaçamento base
- Grid: colunas, gutter, largura máxima
- Breakpoints (sm, md, lg, xl, 2xl em px)

### 4. Outros tokens
- Border-radius (cards, botões, inputs, círculos)
- Sombras / elevações
- Z-index escala
- Transições e easing functions
- Opacidades semânticas

### 5. Componentes
Se houver biblioteca de componentes própria: liste componentes, variantes e props principais.

## Saída

**Em `_solucao_sdd/sistema-design/`:**
- `color-palette.md` — paleta completa com valores
- `typography.md` — sistema tipográfico
- `spacing.md` — espaçamento, grid e breakpoints
- `tokens.md` — todos os tokens em tabela
- `sistema-design.md` — documento consolidado

## Escala de confiança
🟢 Extraído de arquivo de configuração | 🟡 Inferido de uso/screenshots | 🔴 Token referenciado mas não definido

## Layout de saída (transversal)

Este agente produz artefatos transversais à organização escolhida em `[specs]` do `config.toml`. Os arquivos ficam em `<output_folder>/sistema-design/` na raiz, fora das pastas de unit (feature folders). Não aplicar aqui a estrutura `<unit>/requisitos.md|design.md|tasks.md`, ela pertence ao Writer.

Informe ao Solucao: tokens documentados por categoria.