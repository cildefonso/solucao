import { existsSync, readFileSync, writeFileSync } from 'fs';
import { join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { skillTargets, detectEngines, ENGINES } from '../installer/detector.js';
import { Writer } from '../installer/writer.js';
import { loadManifest, saveManifest, buildManifest } from '../installer/manifest.js';
import { runListGui, showGuiNotice } from '../installer/gui.js';
import { applyOrangeTheme, ORANGE_PREFIX } from '../installer/orange-prompts.js';
import { readJsonSafe } from '../utils/json-safe.js';

export default async function addEngine(args) {
  const { default: chalk } = await import('chalk');
  const { default: inquirer } = await import('inquirer');
  applyOrangeTheme();

  const projectRoot = resolve(process.cwd());
  const useGui = args?.includes('--gui');

  console.log(chalk.bold('\n  Solucao: Adicionar motor\n'));

  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    console.log(chalk.yellow('  Solucao não está instalada neste diretório.'));
    console.log('  Execute ' + chalk.bold('npx github:cildefonso/solucao install') + ' para instalar.\n');
    return;
  }

  const state = existing.state;

  // Validate required fields
  if (!Array.isArray(state.agents) || state.agents.length === 0) {
    console.log(chalk.red('  O state.json não tem agentes registrados.'));
    console.log('  Execute antes ' + chalk.bold('npx github:cildefonso/solucao install') + '.\n');
    return;
  }

  const installedEngineIds = new Set(state.engines ?? []);
  const installedAgents = state.agents;

  const allEngines = detectEngines(projectRoot);
  const notInstalled = allEngines.filter(e => !installedEngineIds.has(e.id));

  if (notInstalled.length === 0) {
    console.log(chalk.hex('#2405ed')('  Todos os motores disponíveis já estão configurados.\n'));
    if (useGui) await showGuiNotice('Adicionar motores', projectRoot, ['Todos os motores disponíveis já estão configurados.'], chalk);
    return;
  }

  const choices = notInstalled.map(e => ({
    name: `${e.name}${e.star ? ' ⭐' : ''}${e.detected ? chalk.gray(' (detectado)') : ''}`,
    value: e.id,
    checked: e.detected,
  }));

  // Arquivo de entrada que o próprio Solucao criou não precisa de nova mesclagem
  const ownFiles = new Set(Object.keys(loadManifest(projectRoot)).map(f => f.replace(/\\/g, '/')));
  const gui = useGui ? await runListGui({
    heading: 'Adicionar motores',
    projectRoot,
    listTitle: 'Motores que este projeto ainda não tem',
    items: notInstalled.map(e => ({
      value: e.id,
      name: `${e.name}${e.detected ? ' (detectado)' : ''}`,
      checked: e.detected,
      mergeFile: e.entryFile && !ownFiles.has(e.entryFile) && existsSync(join(projectRoot, e.entryFile)) ? e.entryFile : '',
    })),
    confirm: 'Adicionar',
    needSelection: 'Selecione pelo menos um motor.',
  }, chalk) : null;
  if (gui?.cancelled) {
    console.log(chalk.gray('  Nenhum motor adicionado.\n'));
    return;
  }

  const { selected } = gui ?? await inquirer.prompt([{
    prefix: ORANGE_PREFIX,
    type: 'checkbox',
    name: 'selected',
    message: '\nSelecione os motores para adicionar:\n\n',
    choices,
    validate: (v) => v.length > 0 || 'Selecione pelo menos um motor.',
  }]);

  const selectedEngines = ENGINES.filter(e => selected.includes(e.id));
  const writer = new Writer(projectRoot);

  const seenEntryFiles = new Set();
  for (const engine of selectedEngines) {
    if (engine.entryFile && !seenEntryFiles.has(engine.entryFile)) {
      seenEntryFiles.add(engine.entryFile);
      await writer.installEntryFile(engine, {
        outputFolder: state.output_folder,
        forwardFolder: state.forward_folder,
        mergeStrategy: gui ? (ownFiles.has(engine.entryFile) ? 'skip' : gui.merge_strategy) : undefined,
      });
    }
    await writer.installSkills(skillTargets(installedAgents, [engine]));
    console.log(chalk.hex('#2405ed')(`  ✓  ${engine.name}`));
  }
  
  // Atualizar state.json
  const statePath = join(projectRoot, '.solucao', 'state.json');
  const s = readJsonSafe(statePath);
  s.engines = [...new Set([...(s.engines ?? []), ...selected])];
  writeFileSync(statePath, JSON.stringify(s, null, 2), 'utf8');

  if (s.git_strategy === 'gitignore') {
    const added = writer.updateGitignore(selectedEngines, { outputFolder: s.output_folder, forwardFolder: s.forward_folder });
    if (added > 0) console.log(chalk.gray(`  ${added} item(ns) incluído(s) no .gitignore`));
  }

  writer.saveCreatedFiles();

  // Atualizar manifest com caminhos relativos
  const existingManifest = loadManifest(projectRoot);
  const newManifest = buildManifest(projectRoot, writer.manifestPaths, writer.knownHashes);
  saveManifest(projectRoot, { ...existingManifest, ...newManifest });

  console.log(chalk.bold(`\n  ${selected.length} motor(es) adicionado(s) com sucesso.\n`));
}
