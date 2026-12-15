import { existsSync, readFileSync, readdirSync, statSync } from 'fs';
import { join, resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { checkExistingInstallation } from '../installer/validator.js';
import { ENGINES } from '../installer/detector.js';
import { ALL_TEAMS, NOT_INSTALLED_AGENTS } from '../installer/prompts.js';
import { Writer } from '../installer/writer.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const AGENTS_DIR = resolve(__dirname, '..', '..', 'agents');

const TEAM_LABELS = {
  discovery: 'Solucao Agents Core',
  bugs: 'Bug Agents',
  migration: 'Migration Agents',
  forward: 'Code Forward Agents',
  newproject: 'Code New Project Agents',
  translators: 'Translators N8N->Specs->Python',
  pricing: 'Pricing and Size Agents',
  docs: 'Documentation Agents',
  corporate: 'Corporate Stack',
};

// Lê o frontmatter de um SKILL.md sem depender de parser YAML.
// Retorna { name, hasDescription } ou { error }.
function readFrontmatter(skillFile) {
  let text;
  try {
    text = readFileSync(skillFile, 'utf8').replace(/^﻿/, '');
  } catch (err) {
    return { error: `não foi possível ler (${err.code || err.message})` };
  }
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return { error: 'frontmatter ausente ou sem fechamento "---"' };
  const fm = m[1];
  const name = fm.match(/^name:\s*(.+?)\s*$/m)?.[1]?.replace(/^["']|["']$/g, '');
  const desc = fm.match(/^description:\s*(.*)$/m);
  let hasDescription = false;
  if (desc) {
    const inline = desc[1].trim();
    if (inline && !/^[>|][-+]?$/.test(inline)) {
      hasDescription = true;
    } else {
      // bloco dobrado/literal: precisa de ao menos uma linha indentada depois
      const after = fm.slice(fm.indexOf(desc[0]) + desc[0].length);
      hasDescription = /^\s+\S/m.test(after.split(/\r?\n/).slice(1, 2).join('\n'));
    }
  }
  return { name, hasDescription };
}

function checkSkill(dir, agentId) {
  if (!existsSync(dir)) return { status: 'ausente' };
  if (!statSync(dir).isDirectory()) return { status: 'invalida', detail: 'existe, mas não é uma pasta' };
  const skillFile = join(dir, 'SKILL.md');
  if (!existsSync(skillFile)) return { status: 'invalida', detail: 'pasta sem SKILL.md' };
  const fm = readFrontmatter(skillFile);
  if (fm.error) return { status: 'invalida', detail: fm.error };
  if (!fm.name) return { status: 'invalida', detail: 'frontmatter sem "name"' };
  if (fm.name !== agentId) return { status: 'invalida', detail: `name "${fm.name}" difere do nome da pasta` };
  if (!fm.hasDescription) return { status: 'invalida', detail: 'frontmatter sem "description"' };
  return { status: 'ok' };
}

function packageAgents() {
  return readdirSync(AGENTS_DIR).filter(d => {
    const p = join(AGENTS_DIR, d);
    return statSync(p).isDirectory() && existsSync(join(p, 'SKILL.md'));
  });
}

function teamsOf(agentId) {
  return Object.entries(ALL_TEAMS).filter(([, ids]) => ids.includes(agentId)).map(([t]) => t);
}

export default async function doctor(args = []) {
  const { default: chalk } = await import('chalk');
  const fix = args.includes('--fix');
  const verbose = args.includes('--verbose') || args.includes('-v');
  const projectRoot = resolve(process.cwd());

  const ok = chalk.hex('#2405ed')('✓');
  const bad = chalk.red('✗');
  const warn = chalk.yellow('!');

  console.log(chalk.bold('\n  Solucao: Doctor\n'));
  console.log(chalk.gray(`  Projeto: ${projectRoot}\n`));

  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    console.log(`  ${bad} Solucao não está instalada neste diretório (falta .solucao/state.json).`);
    console.log(chalk.gray('    Rode o comando na RAIZ do seu projeto, a mesma pasta onde executou o install.'));
    console.log('    Para instalar: ' + chalk.bold('npx solucao@latest install') + '\n');
    process.exitCode = 1;
    return;
  }

  const state = existing.state;
  const pkgAgents = packageAgents();
  const installable = pkgAgents.filter(a => !(a in NOT_INSTALLED_AGENTS));

  console.log(`  Versão instalada:  ${chalk.cyan(existing.version)}`);

  // Engines: as registradas no state; sem registro, as que têm pasta de skills no disco.
  let engineIds = Array.isArray(state.engines) ? state.engines : [];
  if (engineIds.length === 0) {
    engineIds = ENGINES.filter(e => existsSync(join(projectRoot, e.skillsDir))).map(e => e.id);
  }
  const engines = ENGINES.filter(e => engineIds.includes(e.id));
  if (engines.length === 0) {
    console.log(`\n  ${bad} Nenhuma engine registrada e nenhuma pasta de skills encontrada.`);
    console.log('    Rode ' + chalk.bold('npx solucao@latest install') + '.\n');
    process.exitCode = 1;
    return;
  }
  console.log(`  Engines:           ${chalk.cyan(engines.map(e => e.name).join(', '))}`);

  // Skills esperadas: as que o install registrou; sem registro, nenhuma suposição.
  const expected = Array.isArray(state.agents) && state.agents.length > 0 ? state.agents : null;
  if (!expected) {
    console.log(`\n  ${warn} state.json não lista os agentes instalados; só é possível comparar com o pacote.`);
  }
  const toCheck = expected ?? installable;
  console.log(`  Skills esperadas:  ${chalk.cyan(toCheck.length)}\n`);

  let problems = 0;
  const missing = []; // { agent, dir }

  for (const engine of engines) {
    const dirs = [engine.skillsDir];
    if (engine.universalSkillsDir && engine.universalSkillsDir !== engine.skillsDir) {
      dirs.push(engine.universalSkillsDir);
    }
    for (const skillsDir of dirs) {
      const absBase = join(projectRoot, skillsDir);
      const results = toCheck.map(a => ({ agent: a, ...checkSkill(join(absBase, a), a) }));
      const okCount = results.filter(r => r.status === 'ok').length;
      const failed = results.filter(r => r.status !== 'ok');
      const line = `${skillsDir}  (${engine.name})`;
      if (failed.length === 0) {
        console.log(`  ${ok} ${line}: ${okCount}/${toCheck.length} skills ok`);
      } else {
        console.log(`  ${bad} ${line}: ${okCount}/${toCheck.length} skills ok`);
        for (const r of failed) {
          problems++;
          const why = r.status === 'ausente' ? 'ausente' : `inválida: ${r.detail}`;
          console.log(`      ${chalk.red('-')} ${r.agent} ${chalk.gray(`(${why})`)}`);
          missing.push({ agent: r.agent, skillsDir, status: r.status });
        }
      }
    }
  }

  // Skills do pacote que nunca foram selecionadas no install.
  const notSelected = expected ? installable.filter(a => !expected.includes(a)) : [];
  const expectedNotInPackage = toCheck.filter(a => !pkgAgents.includes(a));

  if (expectedNotInPackage.length > 0) {
    console.log(`\n  ${warn} Registradas no projeto, mas inexistentes nesta versão do pacote:`);
    for (const a of expectedNotInPackage) console.log(`      ${chalk.yellow('-')} ${a}`);
    console.log(chalk.gray('      Podem ter sido renomeadas; rode "npx solucao@latest update".'));
  }

  if (notSelected.length > 0) {
    const byTeam = new Map();
    for (const a of notSelected) {
      const t = teamsOf(a)[0] ?? 'outras';
      if (!byTeam.has(t)) byTeam.set(t, []);
      byTeam.get(t).push(a);
    }
    console.log(`\n  ${warn} ${notSelected.length} skill(s) do pacote não foram selecionadas no install:`);
    for (const [team, list] of byTeam) {
      console.log(`      ${chalk.yellow(TEAM_LABELS[team] ?? team)}: ${list.length} skill(s)`);
      if (verbose || list.length <= 5) {
        for (const a of list) console.log(`        ${chalk.gray('·')} ${a}`);
      }
    }
    if (!verbose) console.log(chalk.gray('      Use --verbose para listar todas.'));
    console.log(chalk.gray('      Para adicionar: npx solucao add-agent   ou rode o install de novo marcando a equipe.'));
  }

  const excluded = pkgAgents.filter(a => a in NOT_INSTALLED_AGENTS);
  if (excluded.length > 0 && verbose) {
    console.log(`\n  ${chalk.gray('Fora do installer de propósito:')}`);
    for (const a of excluded) console.log(chalk.gray(`      · ${a}: ${NOT_INSTALLED_AGENTS[a]}`));
  }

  // --fix: reinstala apenas as ausentes que existem no pacote.
  if (fix && missing.length > 0) {
    const writer = new Writer(projectRoot);
    let fixed = 0;
    const stillBroken = [];
    for (const m of missing) {
      if (m.status !== 'ausente' || !pkgAgents.includes(m.agent)) {
        stillBroken.push(m);
        continue;
      }
      await writer.installSkill(m.agent, m.skillsDir);
      fixed++;
    }
    console.log(`\n  ${ok} --fix: ${fixed} skill(s) ausente(s) reinstalada(s).`);
    if (stillBroken.length > 0) {
      console.log(`  ${warn} ${stillBroken.length} skill(s) inválida(s) ou fora do pacote não foram alteradas.`);
      console.log(chalk.gray('      Remova a pasta da skill e rode doctor --fix de novo, ou use "npx solucao@latest update".'));
    }
    problems = stillBroken.length;
  } else if (problems > 0 && !fix) {
    console.log(`\n  ${chalk.cyan('→')} Rode ${chalk.bold('npx solucao doctor --fix')} para reinstalar as skills ausentes.`);
  }

  console.log('');
  if (problems === 0) {
    console.log(`  ${ok} Tudo certo: as skills registradas estão instaladas e válidas.`);
    console.log(chalk.gray('  Se uma skill não aparece ao digitar "/", reinicie a sessão do Claude Code (feche e abra de novo na raiz do projeto).'));
  } else {
    process.exitCode = 1;
  }
  console.log('');
}
