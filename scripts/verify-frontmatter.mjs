// Falha se algum agents/*/SKILL.md tiver cabeçalho inválido.
// Uso: node scripts/verify-frontmatter.mjs [pasta-de-skills]
import { existsSync, readdirSync, statSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { skillFrontmatterProblem } from '../lib/utils/skill-frontmatter.js';

const base = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'agents'));
const skills = readdirSync(base).filter(d => statSync(join(base, d)).isDirectory());
const problems = [];
for (const d of skills) {
  const file = join(base, d, 'SKILL.md');
  const why = existsSync(file) ? skillFrontmatterProblem(file, d) : 'pasta sem SKILL.md';
  if (why) problems.push(`${d}: ${why}`);
}

console.log('\n=== cabeçalho YAML dos SKILL.md');
console.log(`    ${skills.length} skills · ${problems.length} com problema`);
for (const p of problems) console.log(`    ✗ ${p}`);
console.log(`\nRESULTADO: ${problems.length ? '✗ REPROVADO' : '✓ todos os cabeçalhos são válidos'}`);
process.exit(problems.length ? 1 : 0);
