import { existsSync, readFileSync, writeFileSync } from 'fs';
import { rm } from 'fs/promises';
import { join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { loadManifest, saveManifest, buildManifest, fileStatus, fileStatuses } from '../installer/manifest.js';
import { Writer } from '../installer/writer.js';
import { ENGINES, skillTargets } from '../installer/detector.js';
import { missingAgents } from '../installer/prompts.js';
import { AGENT_LABELS } from './add-agent.js';
import { runListGui, showGuiNotice } from '../installer/gui.js';
import { applyOrangeTheme, ORANGE_PREFIX } from '../installer/orange-prompts.js';
import { readJsonSafe } from '../utils/json-safe.js';
import { mapLimit } from '../utils/map-limit.js';

async function fetchLatestVersion(packageName) {
  try {
    const res = await fetch(`https://registry.npmjs.org/${packageName}/latest`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const data = await res.json();
    return data.version ?? null;
  } catch {
    return null;
  }
}

export default async function update(args) {
  const { default: chalk } = await import('chalk');
  const { default: ora } = await import('ora');
  const { default: semver } = await import('semver');

  const projectRoot = resolve(process.cwd());
  const useGui = args?.includes('--gui');

  console.log(chalk.bold('\n  Solucao: Atualização\n'));

  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    console.log(chalk.yellow('  Solucao não está instalada neste diretório.'));
    console.log('  Execute ' + chalk.bold('npx github:cildefonso/solucao install') + ' para instalar.\n');
    return;
  }

  const installedVersion = existing.version;

  // Validate installed version before comparing
  if (!semver.valid(installedVersion)) {
    console.log(chalk.yellow(`  Versão instalada inválida: "${installedVersion}". Execute npx github:cildefonso/solucao install para corrigir.\n`));
    return;
  }

  // Check version on npm
  const spinner = ora({ text: 'Verificando a versão mais recente...', color: 'cyan' }).start();
  const latestVersion = await fetchLatestVersion('solucao');
  spinner.stop();

  if (latestVersion && semver.valid(latestVersion)) {
    if (!semver.lt(installedVersion, latestVersion)) {
      console.log(chalk.hex('#2405ed')(`  Você já está na versão mais recente (v${installedVersion}).\n`));
      const notInstalled = missingAgents(existing.state.agents ?? []).length;
      if (notInstalled > 0) {
        console.log(`  ${notInstalled} skill(s) disponível(is) não instalada(s) neste projeto.`);
        console.log('  Para adicionar, execute ' + chalk.bold('npx solucao add-agent') + '.\n');
      }
      if (useGui) {
        await showGuiNotice('Atualização', projectRoot, [
          `Você já está na versão mais recente (v${installedVersion}).`,
          ...(notInstalled > 0 ? [`${notInstalled} skill(s) disponível(is) não instalada(s). Para adicionar, execute: npx solucao add-agent --gui`] : []),
        ], chalk);
      }
      return;
    }
    console.log(`  Versão instalada:   ${chalk.yellow('v' + installedVersion)}`);
    console.log(`  Versão disponível:  ${chalk.hex('#2405ed')('v' + latestVersion)}\n`);
  } else {
    console.log(chalk.gray(`  Versão instalada: v${installedVersion}`));
    console.log(chalk.gray('  Não foi possível verificar a versão no npm. Continuando offline.\n'));
  }

  // Carregar manifest e classificar arquivos
  const manifest = loadManifest(projectRoot);
  const state = existing.state;
  const installedAgents = state.agents ?? [];
  const installedEngineIds = state.engines ?? [];
  const installedEngines = ENGINES.filter(e => installedEngineIds.includes(e.id));

  const modified = [];
  const intact = [];
  const missing = [];

  const manifestEntries = Object.entries(manifest);
  const statuses = await fileStatuses(projectRoot, manifestEntries);
  for (const [i, [relPath]] of manifestEntries.entries()) {
    const status = statuses[i];
    if (status === 'modified') modified.push(relPath);
    else if (status === 'missing') missing.push(relPath);
    else intact.push(relPath);
  }

  if (modified.length > 0) {
    console.log(chalk.yellow(`  ${modified.length} arquivo(s) modificado(s) por você, que serão mantidos:`));
    modified.forEach(f => console.log(chalk.gray(`    ✎  ${f}`)));
    console.log('');
  }
  if (missing.length > 0) {
    console.log(chalk.cyan(`  ${missing.length} arquivo(s) ausente(s), que serão restaurados:`));
    missing.forEach(f => console.log(chalk.gray(`    +  ${f}`)));
    console.log('');
  }

  const toUpdate = intact.length + missing.length;
  console.log(`  ${toUpdate} arquivo(s) para atualizar.`);
  if (toUpdate === 0 && !latestVersion) {
    console.log(chalk.gray('  Nenhum arquivo para atualizar.\n'));
    return;
  }

  // Skills que o projeto ainda não tem: o usuário escolhe quais adicionar
  let newAgents = [];
  const available = installedEngines.length > 0 ? missingAgents(installedAgents) : [];

  const shorten = (files) => files.slice(0, 8).join(', ') + (files.length > 8 ? ` e mais ${files.length - 8}` : '');
  const gui = useGui ? await runListGui({
    heading: 'Atualização',
    projectRoot,
    details: [
      latestVersion && semver.valid(latestVersion)
        ? `Versão instalada: v${installedVersion}. Nova versão: v${latestVersion}.`
        : `Versão instalada: v${installedVersion}. Não foi possível verificar a versão no npm.`,
      `${toUpdate} arquivo(s) para atualizar${missing.length > 0 ? `, sendo ${missing.length} ausente(s) que serão restaurados` : ''}.`,
      ...(modified.length > 0 ? [`${modified.length} arquivo(s) modificado(s) por você serão mantidos: ${shorten(modified)}.`] : []),
    ],
    listTitle: 'Skills novas para adicionar (opcional)',
    items: available.map(({ id, checked }) => ({ value: id, name: AGENT_LABELS[id] ?? id, checked })),
    confirm: 'Atualizar',
  }, chalk) : null;
  if (gui?.cancelled) {
    console.log(chalk.gray('  Atualização cancelada.\n'));
    return;
  }

  if (gui) {
    newAgents = gui.selected;
  } else {
    const { default: inquirer } = await import('inquirer');
    applyOrangeTheme();
    const { confirm } = await inquirer.prompt([{
      prefix: ORANGE_PREFIX,
      type: 'confirm',
      name: 'confirm',
      message: '\nConfirma a atualização?',
      default: true,
    }]);
    if (!confirm) {
      console.log(chalk.gray('\n  Atualização cancelada.\n'));
      return;
    }

    if (available.length > 0) {
      ({ newAgents } = await inquirer.prompt([{
        prefix: ORANGE_PREFIX,
        type: 'checkbox',
        name: 'newAgents',
        message: `\nHá ${available.length} skill(s) não instalada(s) neste projeto. Quais deseja adicionar?\n\n`,
        choices: available.map(({ id, checked }) => ({ name: AGENT_LABELS[id] ?? id, value: id, checked })),
        loop: false,
        pageSize: 12,
      }]));
    }
  }

  const writer = new Writer(projectRoot);
  const updateSpinner = ora({ text: 'Atualizando agentes...', color: 'cyan' }).start();

  try {
    // Reinstalar skills (intactos + ausentes; pular modificados)
    const slash = (f) => f.replace(/\\/g, '/');
    const intactHashes = new Map(intact.map(f => [slash(f), manifest[f]]));
    const stale = [];
    for (const target of skillTargets(installedAgents, installedEngines)) {
      const relDir = slash(join(target.skillsDir, target.agentId)) + '/';
      if (modified.some(f => slash(f).startsWith(relDir))) continue;
      if (await writer.isSkillUpToDate(target.agentId, target.skillsDir, intactHashes)) continue;
      stale.push(target);
    }
    await mapLimit(stale, t =>
      rm(join(projectRoot, t.skillsDir, t.agentId), { recursive: true, force: true }));
    await writer.installSkills(stale);
    await writer.installSkills(skillTargets(newAgents, installedEngines));

    updateSpinner.text = 'Atualizando recursos do Forward...';

    // Refrescar body templates, scripts e hooks.yml respeitando modificações do usuário
    const modifiedSet = new Set(modified.map(f => f.replace(/\\/g, '/')));
    writer.refreshForwardAssets(modifiedSet);

    updateSpinner.text = 'Atualizando arquivos de entrada...';

    // Atualizar entry files intactos ou ausentes
    for (const engine of installedEngines) {
      const relEntry = engine.entryFile;
      const hash = manifest[relEntry];
      if (!hash) continue; // não foi instalado pelo Solucao — não tocar
      const status = fileStatus(projectRoot, relEntry, hash);
      if (status === 'intact' || status === 'missing') {
        await writer.installEntryFile(engine, {
          force: true,
          outputFolder: existing.state.output_folder,
          forwardFolder: existing.state.forward_folder,
        });
      }
    }

    updateSpinner.text = 'Atualizando versão...';

    if (latestVersion && semver.valid(latestVersion)) {
      writeFileSync(join(projectRoot, '.solucao', 'version'), latestVersion, 'utf8');
      const statePath = join(projectRoot, '.solucao', 'state.json');
      const s = readJsonSafe(statePath);
      s.version = latestVersion;
      writeFileSync(statePath, JSON.stringify(s, null, 2), 'utf8');
    }

    if (newAgents.length > 0) {
      const statePath = join(projectRoot, '.solucao', 'state.json');
      const s = readJsonSafe(statePath);
      s.agents = [...new Set([...(s.agents ?? []), ...newAgents])];
      writeFileSync(statePath, JSON.stringify(s, null, 2), 'utf8');
    }

    updateSpinner.text = 'Atualizando manifesto...';

    writer.saveCreatedFiles();
    const newManifest = buildManifest(projectRoot, writer.manifestPaths, writer.knownHashes);
    // Mesclar com manifest existente (preservar entradas de arquivos não tocados)
    // Os modificados mantêm o hash original: sem ele, o próximo update não saberia
    // que foram editados pelo usuário e os sobrescreveria.
    const keptEntries = Object.fromEntries(
      [...intact, ...modified].map(r => [r, manifest[r]])
    );
    saveManifest(projectRoot, { ...keptEntries, ...newManifest });

    updateSpinner.succeed(chalk.hex('#2405ed')('Atualização completa!'));
  } catch (err) {
    updateSpinner.fail(chalk.red('Erro durante a atualização.'));
    throw err;
  }

  if (newAgents.length > 0) {
    console.log(chalk.hex('#2405ed')(`\n  ${newAgents.length} skill(s) adicionada(s).`));
  }
  if (modified.length > 0) {
    console.log(chalk.yellow(`\n  ${modified.length} arquivo(s) mantido(s) (modificados por você).`));
  }
  console.log('');
}
