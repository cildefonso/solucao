import { readFileSync } from 'fs';
import yaml from 'js-yaml';

// Valida o cabeçalho de um SKILL.md com um parser YAML estrito. O Claude Code
// tolera YAML inválido, mas o GitHub Copilot rejeita a skill e ela some da lista.
// Retorna null se estiver válido, ou a descrição do problema.
export function skillFrontmatterProblem(skillFile, expectedName) {
  let text;
  try {
    text = readFileSync(skillFile, 'utf8').replace(/^﻿/, '');
  } catch (err) {
    return `não foi possível ler (${err.code || err.message})`;
  }
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  if (!m) return 'frontmatter ausente ou sem fechamento "---"';

  let data;
  try {
    data = yaml.load(m[1]);
  } catch (err) {
    // +2: a marca conta do zero e o arquivo tem a linha "---" antes do YAML
    const where = err.mark ? ` na linha ${err.mark.line + 2}, coluna ${err.mark.column + 1}` : '';
    return `YAML inválido${where}: ${err.reason || err.message}`;
  }
  if (!data || typeof data !== 'object') return 'frontmatter vazio';
  if (!data.name) return 'frontmatter sem "name"';
  if (data.name !== expectedName) return `name "${data.name}" difere do nome da pasta`;
  if (typeof data.description !== 'string' || !data.description.trim()) return 'frontmatter sem "description"';
  return null;
}
