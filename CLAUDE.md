# Regras do repositório solucao

## Skills (`agents/<nome>/SKILL.md`)

- A `description` deve ter **no máximo 1024 caracteres**; procure ficar abaixo de 900.
  Acima do limite, o GitHub Copilot não lista a skill.
- Estrutura da `description`: o que a skill faz, o que entrega e, no final,
  "Deve ser utilizada quando...". Passo a passo, validações e listas de campos
  ficam no corpo do `SKILL.md`, não na `description`.
- O campo `name` deve ser igual ao nome da pasta.
- Depois de criar ou alterar uma skill, execute `node scripts/verify-frontmatter.mjs`.
- Se a `description` passar do limite, **não encurte por conta própria**: avise o
  usuário, informe o tamanho atual, mostre a versão curta proposta e peça autorização.
  Só altere o arquivo depois do "sim". Vale também quando o aviso vier do hook de commit.
