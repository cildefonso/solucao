#!/usr/bin/env node
// Smoke test do transporte de marcas pelo installer.
//
// O installer (lib/installer/writer.js) instala cada skill com
// cpSync(src, dest, { recursive: true }). Este teste exercita esse mesmo
// mecanismo numa pasta temporária e confirma que as DUAS marcas do eixo de
// invocação sobrevivem à cópia — a flag disable-model-invocation no SKILL.md
// e o policy.allow_implicit_invocation no agents/openai.yaml.
//
// O teste não depende de quantas skills reais são user-invoked hoje (pode ser
// zero): usa uma skill sintética user-invoked para provar que as marcas
// atravessam, e copia todas as skills reais conferindo que SKILL.md e
// agents/openai.yaml chegam idênticos ao destino.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const AGENTS = join(ROOT, 'agents');

const tmp = mkdtempSync(join(tmpdir(), 'solucao-transport-'));
let failures = 0;
const check = (cond, msg) => { if (!cond) { console.error(`  ✗ ${msg}`); failures++; } else { console.log(`  ✓ ${msg}`); } };

try {
  // 1) Skill sintética user-invoked: as duas marcas precisam atravessar a cópia.
  const fixture = join(tmp, 'src', 'skill-user-invoked');
  mkdirSync(join(fixture, 'agents'), { recursive: true });
  writeFileSync(join(fixture, 'SKILL.md'),
    '---\nname: skill-user-invoked\ndescription: Skill sintética do teste.\ndisable-model-invocation: true\n---\n\nCorpo.\n');
  writeFileSync(join(fixture, 'agents', 'openai.yaml'),
    'interface:\n  display_name: "Skill User Invoked"\n  short_description: "Skill sintética do teste"\npolicy:\n  allow_implicit_invocation: false\n');

  const dest = join(tmp, 'dest', 'skill-user-invoked');
  cpSync(fixture, dest, { recursive: true });

  const skill = readFileSync(join(dest, 'SKILL.md'), 'utf8');
  check(/^disable-model-invocation:\s*true\s*$/m.test(skill),
    'flag disable-model-invocation atravessou para o SKILL.md instalado');

  const yaml = readFileSync(join(dest, 'agents', 'openai.yaml'), 'utf8');
  check(/^\s*allow_implicit_invocation:\s*false\s*$/m.test(yaml),
    'policy.allow_implicit_invocation atravessou no agents/openai.yaml instalado');
  check(/display_name:/.test(yaml),
    'interface.display_name presente no openai.yaml instalado');

  // 2) Skills reais: SKILL.md e agents/openai.yaml chegam byte a byte iguais.
  const skills = readdirSync(AGENTS, { withFileTypes: true })
    .filter(e => e.isDirectory() && existsSync(join(AGENTS, e.name, 'SKILL.md')))
    .map(e => e.name);
  const divergentes = [];
  for (const name of skills) {
    const out = join(tmp, 'real', name);
    cpSync(join(AGENTS, name), out, { recursive: true });
    for (const rel of ['SKILL.md', join('agents', 'openai.yaml')]) {
      const a = join(AGENTS, name, rel);
      if (!existsSync(a)) continue; // ausência é coberta por verify-invocation.py
      const b = join(out, rel);
      if (!existsSync(b) || !readFileSync(a).equals(readFileSync(b))) divergentes.push(`${name}/${rel}`);
    }
  }
  check(skills.length > 0 && divergentes.length === 0,
    `${skills.length} skills reais copiadas com SKILL.md e openai.yaml idênticos` +
    (divergentes.length ? ` (divergentes: ${divergentes.join(', ')})` : ''));
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

console.log(failures ? `\nRESULTADO: ✗ ${failures} falha(s)` : '\nRESULTADO: ✓ transporte íntegro');
process.exit(failures ? 1 : 0);
