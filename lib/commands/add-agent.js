import { existsSync, readFileSync, writeFileSync, readdirSync } from 'fs';
import { join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { Writer } from '../installer/writer.js';
import { loadManifest, saveManifest, buildManifest } from '../installer/manifest.js';
import { ENGINES } from '../installer/detector.js';
import { applyOrangeTheme, ORANGE_PREFIX } from '../installer/orange-prompts.js';
import { readJsonSafe } from '../utils/json-safe.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..');
const AGENTS_DIR = join(REPO_ROOT, 'agents');

const AGENT_LABELS = {
  'solucao-autonoma':       'Autonomous: runs the full /solucao pipeline without intermediate stops (/solucao-autonoma)',
  'solucao-explorador':            'Scout: reconnaissance',
  'solucao-arqueologo':    'Arqueologo: excavation',
  'solucao-detetive':        'Detective: interpretation',
  'solucao-arquiteto':        'Arquiteto: architectural synthesis',
  'solucao-escritor':           'Writer: spec generation',
  'solucao-avaliador':         'Reviewer: spec review and validation',
  'solucao-visor':            'Visor: UI analysis via screenshots',
  'solucao-data-master':      'Data Master: database analysis',
  'solucao-sistema-design':    'Design System: design tokens and themes',
  'solucao-agents-help':      'Agents Help: explains agents with analogies',
  'solucao-reconstrutor':    'Reconstructor: rebuilds the software from generated specs',
  'solucao-migrar':          'Migrate: orchestrator of the migration team (/solucao-migrar)',
  'solucao-consultor-paradigma': 'Paradigm Advisor: detects paradigm gap between legacy and target stack',
  'solucao-curador':          'Curator: decides what migrates, what gets discarded, what needs human decision',
  'solucao-estrategista':       'Strategist: proposes migration strategies (Strangler, Big Bang, Parallel Run, Branch by Abstraction)',
  'solucao-designer':         'Designer: drafts target architecture, domain model, data model and migration plan',
  'solucao-tradutor-tela': 'Screen Translator: translates legacy screens into executable specs (literal/modernized/hybrid) and emits golden files',
  'solucao-inspetor':        'Inspector: defines parity specs and Gherkin scenarios for behavioral equivalence',
  'solucao-n8n':              'N8N Translator: converts N8N workflows (JSON) to SDD specs (/solucao-n8n)',
  'solucao-perfil-precificacao':  'Pricing Profile: configures the user pricing profile (/solucao-perfil-precificacao)',
  'solucao-fins-precificacao':     'Pricing Size: measures structural size of the active feature (/solucao-fins-precificacao)',
  'solucao-estimativa-preco': 'Pricing Estimate: generates 3 price scenarios (Effort, Value, Market) (/solucao-estimativa-preco)',
  'solucao-depuracao':              'Bug: registers and traces a defect, never fixes (/solucao-depuracao)',
  'solucao-depuracao-resolver':          'Bug Fix: lifecycle orchestrator with root cause, change set and spec verdict (/solucao-depuracao-resolver)',
  'solucao-depuracao-considerar':       'Bug Debate: multi-agent debate (diagnosis/repair/spec) with isolated judge (/solucao-depuracao-considerar)',
  'solucao-inspecao-detalhada': 'Depth Inspection: deep sweep of a problematic feature, diagnosis only (/solucao-inspecao-detalhada)',
  'solucao-depuracao-grafico':        'Bug Graph: regenerates index, sparse matrix, graph and BUG-SPEC traceability views (/solucao-depuracao-grafico)',
  'solucao-extracao-parte-principal': 'Soul Extraction: single synthesis spec (soul.md) of the legacy project (/solucao-extracao-parte-principal)',
  'solucao-qualidade':                'Quality: textual quality audit of requisitos.md before planning (/solucao-qualidade)',
  // Corporate Stack
  'solucao-frontend-angular-atual':       'Angular Scaffold: creates a new corporate Angular frontend (/solucao-frontend-angular-atual)',
  'solucao-frontend-angular-incremental': 'Angular Incremental: adds a feature to an existing Angular frontend (/solucao-frontend-angular-incremental)',
  'solucao-frontend-angular-migracao':    'Angular Migration: upgrades Angular 16.2.0 to the latest stable, one major at a time (/solucao-frontend-angular-migracao)',
  'solucao-criar-pop-ups-funcionalidade': 'Angular Pop-up: item selection pop-up for multiple results (/solucao-criar-pop-ups-funcionalidade)',
  'solucao-implementar-acao-botao-com-redirecionamento': 'Angular Button Redirect: button action that navigates to another screen (/solucao-implementar-acao-botao-com-redirecionamento)',
  'solucao-microservice-quarkus':             'Quarkus Scaffold: creates a new corporate Quarkus microservice (/solucao-microservice-quarkus)',
  'solucao-incremental-quarkus-microservice': 'Quarkus Incremental: adds a feature to an existing Quarkus microservice (/solucao-incremental-quarkus-microservice)',
  'solucao-endpoint-postman':             'Postman: generates the Postman collection from Quarkus resources (/solucao-endpoint-postman)',
  'solucao-endpoint-incremental-postman': 'Postman Incremental: adds new resource endpoints to the collection (/solucao-endpoint-incremental-postman)',
  'solucao-imagem-responsiva-web':        'Image to Web: converts one screenshot into a responsive HTML/CSS/JS ZIP (/solucao-imagem-responsiva-web)',
  'solucao-multi-imagens-responsiva-web': 'Images to Web: converts a screen flow into navigable responsive pages ZIP (/solucao-multi-imagens-responsiva-web)',
  'solucao-auditoria-codigo':             'Code Security Audit: static security audit with PDF report (/solucao-auditoria-codigo)',
  'solucao-auditoria-sql-inject':         'SQL Injection Audit: traces inputs to database sinks and proposes fixes (/solucao-auditoria-sql-inject)',
  'solucao-ajustes-sonar':                'Sonar Fixes: safely fixes SonarQube/SonarLint issues (/solucao-ajustes-sonar)',
  'solucao-auditoria-codigo-completo':    'Code Security Audit (full): high-precision static and contextual security audit (/solucao-auditoria-codigo-completo)',
  'solucao-auditoria-seguranca-software':         'Software Security Audit: evidence-based defensive audit of code, APIs, infrastructure and AI systems (/solucao-auditoria-seguranca-software)',
  'solucao-correcao-seguranca-software': 'Software Security Fixes: fixes audit, SARIF and scanner findings at the root cause, proven by tests (/solucao-correcao-seguranca-software)',
  'solucao-angular-frontend':             'Angular Scaffold (with plan log): creates a corporate Angular frontend (/solucao-angular-frontend)',
  'solucao-angular-incremental-frontend': 'Angular Incremental (with plan log): adds a feature to an existing Angular app (/solucao-angular-incremental-frontend)',
  'solucao-springboot-microservice':             'Spring Boot Scaffold: creates a new corporate Spring Boot microservice (/solucao-springboot-microservice)',
  'solucao-incremental-springboot-microservice': 'Spring Boot Incremental: adds a feature to an existing Spring Boot microservice (/solucao-incremental-springboot-microservice)',
  'solucao-c-sharp-microservice':                'C# Scaffold: creates a new corporate C#/.NET microservice (/solucao-c-sharp-microservice)',
  'solucao-incremental-c-sharp-microservice':    'C# Incremental: adds a feature to an existing C#/.NET microservice (/solucao-incremental-c-sharp-microservice)',
  'solucao-criar-mcp-quarkus':             'MCP Quarkus: creates an MCP server in Java Quarkus (/solucao-criar-mcp-quarkus)',
  'solucao-criar-mcp-incremental-quarkus': 'MCP Quarkus Incremental: adds tools/resources to an existing Quarkus MCP server (/solucao-criar-mcp-incremental-quarkus)',
  'solucao-criar-mcp-springboot':          'MCP Spring Boot: creates an MCP server in Java Spring Boot (/solucao-criar-mcp-springboot)',
  'solucao-criar-mcp-c-sharp':             'MCP C#: creates an MCP server in C#/.NET (/solucao-criar-mcp-c-sharp)',
  // Docs e Forward
  'solucao-cria-wiki-frontend': 'Wiki Frontend: Angular portal to publish SDD documentation (/solucao-cria-wiki-frontend)',
  'solucao-enviar-autonomo':    'Forward Autonomous: implements a queue of features end to end without stopping (/solucao-enviar-autonomo)',
};

export default async function addAgent(args) {
  const { default: chalk } = await import('chalk');
  const { default: inquirer } = await import('inquirer');
  applyOrangeTheme();

  const projectRoot = resolve(process.cwd());

  console.log(chalk.bold('\n  Solucao: Add Agent\n'));

  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    console.log(chalk.yellow('  Solucao is not installed in this directory.'));
    console.log('  Run ' + chalk.bold('npx github:cildefonso/solucao install') + ' to install.\n');
    return;
  }

  const state = existing.state;

  // Validate required fields
  if (!Array.isArray(state.engines) || state.engines.length === 0) {
    console.log(chalk.red('  state.json has no configured engines.'));
    console.log('  Run ' + chalk.bold('npx github:cildefonso/solucao install') + ' or ' + chalk.bold('npx solucao add-engine') + ' first.\n');
    return;
  }

  const installedAgents = new Set(state.agents ?? []);
  const installedEngines = ENGINES.filter(e => state.engines.includes(e.id));

  let availableAgents = [];
  try {
    availableAgents = readdirSync(AGENTS_DIR, { withFileTypes: true })
      .filter(d => d.isDirectory())
      .map(d => d.name)
      .filter(name => !installedAgents.has(name));
  } catch {
    console.log(chalk.red('  Could not read the agents folder.\n'));
    return;
  }

  if (availableAgents.length === 0) {
    console.log(chalk.hex('#2405ed')('  All available agents are already installed.\n'));
    return;
  }

  const choices = availableAgents.map(id => ({
    name: AGENT_LABELS[id] ?? id,
    value: id,
    checked: true,
  }));

  const { selected } = await inquirer.prompt([{
    prefix: ORANGE_PREFIX,
    type: 'checkbox',
    name: 'selected',
    message: '\nSelect agents to add:\n\n',
    choices,
    validate: (v) => v.length > 0 || 'Select at least one agent.',
  }]);

  const writer = new Writer(projectRoot);

  for (const agent of selected) {
    for (const engine of installedEngines) {
      await writer.installSkill(agent, engine.skillsDir);
      if (engine.universalSkillsDir && engine.universalSkillsDir !== engine.skillsDir) {
        await writer.installSkill(agent, engine.universalSkillsDir);
      }
    }
    console.log(chalk.hex('#2405ed')(`  ✓  ${AGENT_LABELS[agent] ?? agent}`));
  }

  // Atualizar state.json
  const statePath = join(projectRoot, '.solucao', 'state.json');
  const s = readJsonSafe(statePath);
  s.agents = [...new Set([...(s.agents ?? []), ...selected])];
  writeFileSync(statePath, JSON.stringify(s, null, 2), 'utf8');

  writer.saveCreatedFiles();

  // Atualizar manifest com caminhos relativos
  const existingManifest = loadManifest(projectRoot);
  const newManifest = buildManifest(projectRoot, writer.manifestPaths, writer.knownHashes);
  saveManifest(projectRoot, { ...existingManifest, ...newManifest });

  console.log(chalk.bold(`\n  ${selected.length} agent(s) added successfully.\n`));
}
