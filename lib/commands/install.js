import { join, resolve } from 'path';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { release } from 'os';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { detectEngines, skillTargets, ENGINES } from '../installer/detector.js';
import { checkExistingInstallation } from '../installer/validator.js';
import { runInstallPrompts, MIGRATION_AGENT_IDS, TRANSLATOR_AGENT_IDS, FORWARD_AGENT_IDS, PRICING_AGENT_IDS, DOCS_AGENT_IDS, NEW_PROJECT_AGENT_IDS, BUGS_AGENT_IDS, CORPORATE_STACK_AGENT_IDS } from '../installer/prompts.js';
import { runInstallGui } from '../installer/gui.js';
import { Writer } from '../installer/writer.js';
import { buildManifest, saveManifest, loadManifest } from '../installer/manifest.js';
import { readJsonSafe } from '../utils/json-safe.js';
import { clearTerminalForLogo, renderSolucaoLogo } from '../utils/banner.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..');

function getVersion() {
  try {
    const pkg = readJsonSafe(join(REPO_ROOT, 'package.json'));
    return pkg.version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

export default async function install(args) {
  const { default: chalk } = await import('chalk');
  const { default: ora } = await import('ora');

  const projectRoot = resolve(process.cwd());
  const version = getVersion();

  clearTerminalForLogo();
  console.log(renderSolucaoLogo(chalk));
  console.log('');
  console.log(chalk.gray('Framework de Engenharia Solução Baseado em IA'));
  console.log('');
  console.log(chalk.bold('Instalação de agentes e configuração do projeto'));
  console.log(`Versão do Solucao: ${chalk.cyan(version)}`);
  console.log('');

  // Check existing installation
  const existing = checkExistingInstallation(projectRoot);
  const detectedEngines = detectEngines(projectRoot);

  let answers;
  const guiArg = args?.find(a => a === '--gui' || a.startsWith('--gui='));
  if (guiArg && !['--gui', '--gui=navegador'].includes(guiArg)) {
    console.log(chalk.red(`  Opção inválida: ${guiArg}. Use --gui ou --gui=navegador.\n`));
    process.exitCode = 1;
    return;
  }
  if (guiArg) {
    console.log(chalk.gray('  Abrindo a interface de instalação...\n'));
    const gui = await runInstallGui(detectedEngines, { projectRoot, version, existing }, {
      browser: guiArg === '--gui=navegador',
      onFallback: (reason) => {
        console.log(chalk.yellow(`  Não foi possível abrir a janela: ${reason}.`));
        console.log(chalk.gray(`  (Solucao ${version}, Windows ${release()}, Node ${process.version})`));
        console.log(chalk.yellow('  Abrindo a página de instalação no navegador...\n'));
      },
      onUrl: (url) => console.log(chalk.gray(`  Se a página não abrir, acesse: ${url}\n`)),
    });
    if (gui.cancelled) {
      console.log(chalk.gray('  Instalação cancelada.\n'));
      return;
    }
    if (gui.unavailable) {
      console.log(chalk.yellow(`  Não foi possível usar a interface gráfica: ${gui.unavailable}.`));
      console.log(chalk.yellow('  Continuando pelos menus do terminal.\n'));
    }
    answers = gui.answers;
  }

  if (!answers) {
    if (existing.installed) {
      console.log(chalk.yellow(`  Solucao está instalada (v${existing.version}) neste projeto.\n`));
      const { default: inquirer } = await import('inquirer');
      const { proceed } = await inquirer.prompt([{
        prefix: '',
        type: 'confirm',
        name: 'proceed',
        message: '\nVocê deseja reinstalar / atualizar a configuração?',
        default: false,
      }]);
      if (!proceed) {
        console.log(chalk.gray('\n  Instalação cancelada.\n'));
        return;
      }
    }

    const detected = detectedEngines.filter(e => e.detected).map(e => e.name).join(', ');
    if (detected) {
      console.log(chalk.gray(`Detectada: ${detected}`));
      console.log('');
    }

    try {
      answers = await runInstallPrompts(detectedEngines);
    } catch (err) {
      if (err.isTtyError || err.message?.includes('cancel')) {
        console.log(chalk.gray('\n  Instalação cancelada.\n'));
        return;
      }
      throw err;
    }
  }

  const selectedEngines = ENGINES.filter(e => answers.engines.includes(e.id));
  const writer = new Writer(projectRoot);

  let ignored = null;
  const spinner = ora({ text: 'Instalando agentes...', color: 'cyan' }).start();

  try {
    // Install skills for each agent x engine
    await writer.installSkills(skillTargets(answers.agents, selectedEngines));

    // Stop spinner before possible interactive conflict prompts
    spinner.stop();

    // Instalar entry file de cada engine (deduplica arquivos compartilhados)
    const seenEntryFiles = new Set();
    for (const engine of selectedEngines) {
      if (!engine.entryFile) continue;
      if (seenEntryFiles.has(engine.entryFile)) continue;
      seenEntryFiles.add(engine.entryFile);
      await writer.installEntryFile(engine, {
        outputFolder: answers.output_folder,
        forwardFolder: answers.forward_folder,
        mergeStrategy: answers.merge_strategy,
      });
    }

    spinner.start('Criando .solucao/ estrutura...');

    // Criar estrutura .solucao/
    writer.createSolucaoDir(answers, version);

    // Se reinstall: atualizar engines/agents/config no state.json existente
    if (existing.installed) {
      const statePath = join(projectRoot, '.solucao', 'state.json');
      if (existsSync(statePath)) {
        const s = readJsonSafe(statePath);
        s.engines = answers.engines;
        s.agents = answers.agents;
        s.answer_mode = answers.answer_mode;
        s.git_strategy = answers.git_strategy;
        s.output_folder = answers.output_folder;
        writeFileSync(statePath, JSON.stringify(s, null, 2), 'utf8');
      }
    }

    // .gitignore
    if (answers.git_strategy === 'gitignore') {
      ignored = writer.updateGitignore(selectedEngines, {
        outputFolder: answers.output_folder,
        forwardFolder: answers.forward_folder,
      });
    }

    writer.saveCreatedFiles();

    spinner.text = 'Gerando manifesto...';

    // Manifest com caminhos relativos, apenas arquivos (não diretórios)
    const existingManifest = existing.installed ? loadManifest(projectRoot) : {};
    const newManifest = buildManifest(projectRoot, writer.manifestPaths, writer.knownHashes);
    saveManifest(projectRoot, { ...existingManifest, ...newManifest });

    spinner.succeed(chalk.hex('#2405ed')('Instalação completa!'));
  } catch (err) {
    spinner.fail(chalk.red('Erro durante a instalação.'));
    throw err;
  }

  // Resumo
  const engineNames = selectedEngines.map(e => e.name).join(', ');
  const migrationInstalled = answers.agents.filter(a => MIGRATION_AGENT_IDS.includes(a));
  const translatorsInstalled = answers.agents.filter(a => TRANSLATOR_AGENT_IDS.includes(a));
  const forwardInstalled = answers.agents.filter(a => FORWARD_AGENT_IDS.includes(a));
  const pricingInstalled = answers.agents.filter(a => PRICING_AGENT_IDS.includes(a));
  const docsInstalled = answers.agents.filter(a => DOCS_AGENT_IDS.includes(a));
  const newProjectInstalled = answers.agents.filter(a => NEW_PROJECT_AGENT_IDS.includes(a));
  const bugsInstalled = answers.agents.filter(a => BUGS_AGENT_IDS.includes(a));
  const corporateInstalled = answers.agents.filter(a => CORPORATE_STACK_AGENT_IDS.includes(a));
  const discoveryInstalled = answers.agents.filter(a =>
    !MIGRATION_AGENT_IDS.includes(a) &&
    !TRANSLATOR_AGENT_IDS.includes(a) &&
    !FORWARD_AGENT_IDS.includes(a) &&
    !PRICING_AGENT_IDS.includes(a) &&
    !DOCS_AGENT_IDS.includes(a) &&
    !NEW_PROJECT_AGENT_IDS.includes(a) &&
    !BUGS_AGENT_IDS.includes(a) &&
    !CORPORATE_STACK_AGENT_IDS.includes(a)
  );

  console.log('');
  console.log(chalk.bold('  Resumo:'));
  console.log(`  ${chalk.cyan('Projeto:')}   ${answers.project_name}`);
  console.log(`  ${chalk.cyan('Motores:')}   ${engineNames}`);
  console.log(`  ${chalk.cyan('Versão:')}   ${version}`);
  if (ignored !== null) {
    console.log(`  ${chalk.cyan('Git:')}      ${ignored > 0 ? `${ignored} item(ns) incluído(s) no .gitignore` : 'o .gitignore já estava completo'}`);
  }
  console.log('');
  console.log(chalk.bold('  Agentes instalados:'));
  console.log(`  ${chalk.cyan('Equipe de Descoberta:')}      ${discoveryInstalled.length} agente(s)`);
  if (migrationInstalled.length > 0) {
    console.log(`  ${chalk.cyan('Equipe de Migração:')}      ${migrationInstalled.length} agente(s)`);
  } else {
    console.log(`  ${chalk.gray('Equipe de Migração:       não instalada (execute')} ${chalk.cyan('npx solucao add-agent')}${chalk.gray(' para adicionar mais tarde)')}`);
  }
  if (forwardInstalled.length > 0) {
    console.log(`  ${chalk.cyan('Ciclo de Forward de Código:')}  ${forwardInstalled.length} agente(s)`);
  }
  if (newProjectInstalled.length > 0) {
    console.log(`  ${chalk.cyan('Nova equipe de projeto:')}    ${newProjectInstalled.length} agente(s)`);
  }
  if (docsInstalled.length > 0) {
    console.log(`  ${chalk.cyan('Equipe de Documentação:')}  ${docsInstalled.length} agente(s)`);
  }
  if (bugsInstalled.length > 0) {
    console.log(`  ${chalk.cyan('Equipe de Bugs:')}            ${bugsInstalled.length} agente(s)`);
  }
  if (translatorsInstalled.length > 0) {
    console.log(`  ${chalk.cyan('Tradutores:')}         ${translatorsInstalled.length} agente(s)`);
  }
  if (corporateInstalled.length > 0) {
    console.log(`  ${chalk.cyan('Stack Corporativo:')}     ${corporateInstalled.length} agente(s)`);
  }
  if (pricingInstalled.length > 0) {
    console.log(`  ${chalk.cyan('Preços:')}             ${pricingInstalled.length} agente(s)`);
  }
  console.log('');

  // O Claude Code só lê .claude/skills: sem esse motor, nenhuma skill aparece nele.
  const claudeDetected = detectedEngines.some(e => e.id === 'claude-code' && e.detected);
  if (claudeDetected && !answers.engines.includes('claude-code')) {
    console.log(chalk.yellow('  ⚠  O Claude Code foi detectado, mas não foi selecionado.'));
    console.log(chalk.yellow('     As skills /solucao não vão aparecer nele.'));
    console.log(`     Para adicionar, execute ${chalk.bold('npx solucao add-engine')} e marque Claude Code.`);
    console.log('');
  }

  if (selectedEngines.length > 0) {
    const names = selectedEngines.map(e => e.name);
    const namesStr = names.length > 1
      ? names.slice(0, -1).join(', ') + ' ou ' + names.slice(-1)[0]
      : names[0];
    const hasSlashEngine = selectedEngines.some(e => e.id !== 'codex');
    const hasCodex = selectedEngines.some(e => e.id === 'codex');
    // Codex invoca skills por menção com "$"; os demais motores usam "/".
    const cmd = (name) => (hasSlashEngine ? `/${name}` : `$${name}`);
    const codexHint = hasSlashEngine && hasCodex ? ' (no Codex, use $solucao)' : '';
    console.log(chalk.cyan(`  → Abra ${namesStr} e digite ${cmd('solucao')} no chat para iniciar a descoberta${codexHint}`));
    if (migrationInstalled.length > 0) {
      const migrateCommand = cmd('solucao-migrar');
      console.log(chalk.cyan(`  → Ao concluir a descoberta, execute ${migrateCommand} para planejar a reconstrução`));
    }
    if (docsInstalled.length > 0) {
      const docsCommand = cmd('solucao-documentos');
      console.log(chalk.cyan(`  → Para gerar um mini-site HTML do projeto, execute ${docsCommand} após a descoberta`));
    }
    if (newProjectInstalled.length > 0) {
      const newCommand = cmd('solucao-novo');
      console.log(chalk.cyan(`  → Para um projeto novo, da ideia às especificações, execute ${newCommand}`));
    }
    if (bugsInstalled.length > 0) {
      const bugCommand = cmd('solucao-depuracao');
      const bugFixCommand = cmd('solucao-depuracao-resolver');
      console.log(chalk.cyan(`  → Para registrar um defeito, execute ${bugCommand}; para corrigir um já registrado, execute ${bugFixCommand}`));
    }
    if (translatorsInstalled.includes('solucao-n8n')) {
      const n8nCommand = cmd('solucao-n8n');
      console.log(chalk.cyan(`  → Para analisar workflows do N8N, coloque os JSONs em n8n_json_workflows/ e execute ${n8nCommand}`));
    }
    if (pricingInstalled.length > 0) {
      const profileCommand = cmd('solucao-perfil-precificacao');
      const sizeCommand = cmd('solucao-fins-precificacao');
      const estimateCommand = cmd('solucao-estimativa-preco');
      console.log(chalk.cyan(`  → Para configurar a precificação, execute ${profileCommand} uma vez por projeto, depois ${sizeCommand} após cada ${cmd('solucao-pendencia')} e, por fim, ${estimateCommand} para obter os 3 cenários de preço`));
    }
    if (corporateInstalled.length > 0) {
      const ngCommand = cmd('solucao-frontend-angular-atual');
      const qkCommand = cmd('solucao-microservice-quarkus');
      console.log(chalk.cyan(`  → Para criar um frontend Angular corporativo, execute ${ngCommand}; para um microsserviço Quarkus, execute ${qkCommand}`));
      console.log(chalk.cyan(`  → Para microsserviços Spring Boot ou C#/.NET, execute ${cmd('solucao-springboot-microservice')} ou ${cmd('solucao-c-sharp-microservice')}; para um servidor MCP, execute ${cmd('solucao-criar-mcp-quarkus')}, ${cmd('solucao-criar-mcp-springboot')} ou ${cmd('solucao-criar-mcp-c-sharp')}`));
    }
  }
  console.log('');
}
