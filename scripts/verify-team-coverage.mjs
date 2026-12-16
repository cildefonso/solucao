#!/usr/bin/env node
// Verifica que toda skill em agents/ é instalada por alguma equipe do installer
// (lib/installer/prompts.js) ou está em NOT_INSTALLED_AGENTS com o motivo.
// Também acusa ids nas equipes que não têm pasta em agents/.
//
// Lê prompts.js como texto para não depender de node_modules (inquirer/chalk) no CI.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const src = readFileSync(join(ROOT, 'lib', 'installer', 'prompts.js'), 'utf8');

const block = (re) => (src.match(re)?.[1] ?? '');
const ids = (text) => new Set([...text.matchAll(/'(solucao[a-z0-9-]*)'/g)].map(m => m[1]));

// Equipes: os arrays const XXX = [ ... ];
const teamIds = new Set();
for (const m of src.matchAll(/^const [A-Z_]+ = \[([\s\S]*?)\];/gm)) ids(m[1]).forEach(i => teamIds.add(i));
const excluded = ids(block(/export const NOT_INSTALLED_AGENTS = \{([\s\S]*?)\};/));

const folders = readdirSync(join(ROOT, 'agents'), { withFileTypes: true })
  .filter(d => d.isDirectory() && existsSync(join(ROOT, 'agents', d.name, 'SKILL.md')))
  .map(d => d.name);

const erros = [];
for (const f of folders) {
  if (teamIds.has(f) && excluded.has(f)) erros.push(`${f}: está numa equipe e também em NOT_INSTALLED_AGENTS`);
  else if (!teamIds.has(f) && !excluded.has(f)) erros.push(`${f}: pasta em agents/ fora de qualquer equipe (o installer nunca a instala)`);
}
for (const i of [...teamIds, ...excluded]) {
  if (!folders.includes(i)) erros.push(`${i}: listado em prompts.js mas sem agents/${i}/SKILL.md`);
}

console.log(`\n=== cobertura das equipes do installer`);
console.log(`    ${folders.length} skills · ${folders.length - excluded.size} instaláveis · ${excluded.size} fora de propósito`);
erros.forEach(e => console.error(`      ✗ ${e}`));
console.log(erros.length ? `\nRESULTADO: ✗ ${erros.length} violação(ões)` : '\nRESULTADO: ✓ toda skill tem destino no installer');
process.exit(erros.length ? 1 : 0);
