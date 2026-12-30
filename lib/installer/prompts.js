import inquirer from 'inquirer';
import chalk from 'chalk';
import { applyOrangeTheme, ORANGE_PREFIX } from './orange-prompts.js';

applyOrangeTheme();

const DISCOVERY_CORE = [
  'solucao',
  'solucao-autonoma',
  'solucao-explorador',
  'solucao-arqueologo',
  'solucao-detetive',
  'solucao-arquiteto',
  'solucao-escritor',
  'solucao-avaliador',
  'solucao-visor',
  'solucao-data-master',
  'solucao-sistema-design',
  'solucao-agents-help',
  'solucao-reconstrutor',
  'solucao-extracao-parte-principal',
];

const MIGRATION_TEAM = [
  'solucao-migrar',
  'solucao-consultor-paradigma',
  'solucao-curador',
  'solucao-estrategista',
  'solucao-designer',
  'solucao-tradutor-tela',
  'solucao-inspetor',
];

const TRANSLATORS = [
  'solucao-n8n',
];

const PRICING_TEAM = [
  'solucao-perfil-precificacao',
  'solucao-fins-precificacao',
  'solucao-estimativa-preco',
];

const FORWARD_TEAM = [
  'solucao-enviar',
  'solucao-requisitos',
  'solucao-clarificar',
  'solucao-plano',
  'solucao-pendencia',
  'solucao-auditoria',
  'solucao-qualidade',
  'solucao-codificacao',
  'solucao-sincronizar',
  'solucao-principios',
  'solucao-resumo',
  'solucao-enviar-autonomo',
];

const DOCS_TEAM = [
  // Orquestrador e 4 agentes especialistas
  'solucao-documentos',
  'solucao-documentos-mapeador',
  'solucao-documentos-analista',
  'solucao-documentos-contador-historias',
  'solucao-documentos-editor',
  // Skills compartilhadas consumidas pelo time
  'solucao-arquitetura-3d',
  'solucao-selo-generativo',
  'solucao-highcharts-visualizer',
  'solucao-especialista-d3',
  'solucao-prompt-de-imagem-json',
  // Portal wiki Angular para publicar a documentação SDD
  'solucao-cria-wiki-frontend',
];

const NEW_PROJECT_TEAM = [
  'solucao-novo',
  'solucao-idealizador',
  'solucao-pesquisador',
  'solucao-desenhista-tecnico',
  'solucao-spec-sdd',
];

const BUGS_TEAM = [
  'solucao-depuracao',
  'solucao-depuracao-resolver',
  'solucao-depuracao-considerar',
  'solucao-inspecao-detalhada',
  'solucao-depuracao-grafico',
];

const CORPORATE_STACK_TEAM = [
  // Frontend Angular
  'solucao-frontend-angular-atual',
  'solucao-frontend-angular-incremental',
  'solucao-frontend-angular-migracao',
  'solucao-criar-pop-ups-funcionalidade',
  'solucao-implementar-acao-botao-com-redirecionamento',
  // Variantes Angular com registro obrigatório no plano
  'solucao-angular-frontend',
  'solucao-angular-incremental-frontend',
  // Backend Java Quarkus
  'solucao-microservice-quarkus',
  'solucao-incremental-quarkus-microservice',
  // Backend Java Spring Boot
  'solucao-springboot-microservice',
  'solucao-incremental-springboot-microservice',
  // Backend C#/.NET
  'solucao-c-sharp-microservice',
  'solucao-incremental-c-sharp-microservice',
  // Servidores MCP
  'solucao-criar-mcp-quarkus',
  'solucao-criar-mcp-incremental-quarkus',
  'solucao-criar-mcp-springboot',
  'solucao-criar-mcp-c-sharp',
  // Contratos de API (Postman)
  'solucao-endpoint-postman',
  'solucao-endpoint-incremental-postman',
  // Telas a partir de imagens
  'solucao-imagem-responsiva-web',
  'solucao-multi-imagens-responsiva-web',
  // Segurança e qualidade de código
  'solucao-auditoria-codigo',
  'solucao-auditoria-codigo-completo',
  'solucao-auditoria-sql-inject',
  'solucao-auditoria-seguranca-software',
  'solucao-correcao-seguranca-software',
  'solucao-ajustes-sonar',
];

// Pastas em agents/ que o installer NÃO instala de propósito.
// Toda pasta de agents/ precisa estar numa equipe acima ou aqui, com o motivo
// (verificado por scripts/verify-team-coverage.mjs).
export const NOT_INSTALLED_AGENTS = {
  'solucao-fine-turning-qwen3-8-latest': 'fora do escopo do Solucao (fine-tuning de LLM para processos judiciais)',
};

export const DISCOVERY_AGENT_IDS = DISCOVERY_CORE;
export const MIGRATION_AGENT_IDS = MIGRATION_TEAM;
export const TRANSLATOR_AGENT_IDS = TRANSLATORS;
export const FORWARD_AGENT_IDS = FORWARD_TEAM;
export const PRICING_AGENT_IDS = PRICING_TEAM;
export const DOCS_AGENT_IDS = DOCS_TEAM;
export const NEW_PROJECT_AGENT_IDS = NEW_PROJECT_TEAM;
export const BUGS_AGENT_IDS = BUGS_TEAM;
export const CORPORATE_STACK_AGENT_IDS = CORPORATE_STACK_TEAM;

// Todas as equipes, inclusive os grupos fixos (Core e Bugs), para verificação de cobertura.
export const ALL_TEAMS = {
  discovery: DISCOVERY_CORE,
  bugs: BUGS_TEAM,
  migration: MIGRATION_TEAM,
  forward: FORWARD_TEAM,
  newproject: NEW_PROJECT_TEAM,
  translators: TRANSLATORS,
  pricing: PRICING_TEAM,
  docs: DOCS_TEAM,
  corporate: CORPORATE_STACK_TEAM,
};

const TEAM_TO_AGENTS = {
  migration: MIGRATION_TEAM,
  forward: FORWARD_TEAM,
  newproject: NEW_PROJECT_TEAM,
  translators: TRANSLATORS,
  pricing: PRICING_TEAM,
  docs: DOCS_TEAM,
  corporate: CORPORATE_STACK_TEAM,
};

// Skills instaláveis que o projeto ainda não tem, na ordem das equipes. `checked` indica
// que a equipe já está no projeto (ou é fixa): a skill é novidade, não uma equipe recusada.
export function missingAgents(installedAgents) {
  const installed = new Set(installedAgents);
  const missing = new Map();
  for (const [team, ids] of Object.entries(ALL_TEAMS)) {
    const checked = team === 'discovery' || team === 'bugs' || ids.some(id => installed.has(id));
    for (const id of ids) {
      if (!installed.has(id)) missing.set(id, { id, checked: checked || !!missing.get(id)?.checked });
    }
  }
  return [...missing.values()];
}

const TEAM_LABELS = {
  migration: 'Agentes de Migração',
  forward: 'Code Forward Agents',
  newproject: 'Code New Project Agents',
  docs: 'Documentation Agents',
  pricing: 'Pricing and Size Agents',
  translators: 'Translators',
  corporate: 'Corporate Stack',
};

// Equipes que o usuário pode marcar, nos menus do terminal e na janela (gui.js)
export const TEAM_OPTIONS = [
  { value: 'migration', name: 'Agentes de Migração', checked: true },
  { value: 'forward', name: 'Code Forward Agents', checked: true },
  { value: 'newproject', name: 'Code New Project Agents', hint: 'requer Code Forward Agents', checked: true },
  { value: 'docs', name: 'Documentation Agents (HTML mini-site)', checked: true },
  { value: 'pricing', name: 'Pricing and Size Agents', checked: true },
  { value: 'corporate', name: 'Corporate Stack', hint: 'Angular, Quarkus, Spring Boot, C#, MCP, Postman, telas e auditoria de código', checked: true },
  { value: 'translators', name: 'Translators N8N->Specs->Python', checked: true },
];

export const TEAM_DEPENDENCIES = {
  newproject: ['forward'],
};

export function resolveTeamDependencies(selectedTeams) {
  const resolved = new Set(selectedTeams);
  for (const team of selectedTeams) {
    const deps = TEAM_DEPENDENCIES[team] || [];
    deps.forEach(d => resolved.add(d));
  }
  return [...resolved];
}

const P = { prefix: ORANGE_PREFIX };
const promptTitle = (number, message, suffix = 'none') => {
  const tail = suffix === 'checkbox' ? '\n\n' : suffix === 'list' ? '\n' : '';
  return `\n${number}. ${message}${tail}`;
};

class PlainSeparator extends inquirer.Separator {
  constructor(line) {
    super();
    this.line = line;
  }
}

export async function runInstallPrompts(detectedEngines) {
  const engineChoices = detectedEngines.map(e => ({
    name: `${e.name}${e.star ? ' (recomendado)' : ''}`,
    value: e.id,
    checked: e.detected,
  }));

  const teamChoices = [
    new PlainSeparator(`${chalk.gray('(*)')} Solucao Agents Core`),
    new PlainSeparator(`${chalk.gray('(*)')} Bug Agents`),
    ...TEAM_OPTIONS.map(({ name, hint, value, checked }) => ({
      name: hint ? `${name} ${chalk.gray(`(${hint})`)}` : name, value, checked,
    })),
  ];

  const answers = await inquirer.prompt([
    {
      ...P,
      type: 'checkbox',
      name: 'engines',
      message: promptTitle(1, 'Suporte para os Motores da Harness', 'checkbox'),
      choices: engineChoices,
      loop: false,
      pageSize: 12,
      validate: (selected) => selected.length > 0 || 'Selecione pelo menos um motor.',
    },
    {
      ...P,
      type: 'checkbox',
      name: 'teams',
      message: promptTitle(2, 'Equipes de agentes para instalação', 'checkbox'),
      choices: teamChoices,
      loop: false,
      pageSize: 10,
    },
    {
      ...P,
      type: 'input',
      name: 'project_name',
      message: promptTitle(3, 'Nome do seu projeto:'),
      default: process.cwd().split(/[\\/]/).pop(),
      validate: (v) => v.trim().length > 0 || 'Nome não pode ser vazio.',
    },
    {
      ...P,
      type: 'input',
      name: 'user_name',
      message: promptTitle(4, 'Como os agentes devem chamar você?'),
      validate: (v) => v.trim().length > 0 || 'Obrigatório informar um nome.',
    },
    {
      ...P,
      type: 'input',
      name: 'chat_language',
      message: promptTitle(5, 'Idioma para interações com agentes:'),
      default: 'pt-br',
    },
    {
      ...P,
      type: 'input',
      name: 'doc_language',
      message: promptTitle(6, 'Idioma para documentos e especificações gerados:'),
      default: 'Português',
    },
    {
      ...P,
      type: 'input',
      name: 'output_folder',
      message: promptTitle(7, 'Nome da pasta que será gravada as especificações:'),
      default: '_solucao_sdd',
      filter: normalizeOutputFolder,
      validate: validateOutputFolder,
    },
    {
      ...P,
      type: 'list',
      name: 'git_strategy',
      message: promptTitle(8, 'Como lidar com artefatos no Git?', 'list'),
      loop: false,
      choices: [
        { name: 'Incluir tudo no .gitignore (não vai para o repositório)', value: 'gitignore' },
        { name: 'Fazer commit no projeto (compartilha com a equipe)', value: 'commit' },
      ],
    },
    {
      ...P,
      type: 'list',
      name: 'answer_mode',
      message: promptTitle(9, 'Como você prefere responder às perguntas dos agentes?', 'list'),
      loop: false,
      choices: [
        { name: 'No chat (mais rápido)', value: 'chat' },
        { name: 'No arquivo duvidas.md (mais organizado)', value: 'file' },
      ],
    },
  ]);

  return expandAnswers(answers);
}

// Troca as equipes escolhidas pela lista de agentes, já com as dependências entre equipes
export function expandAnswers(answers) {
  const originalSelected = answers.teams ?? [];
  const resolvedSelected = resolveTeamDependencies(originalSelected);
  const autoAdded = resolvedSelected.filter(t => !originalSelected.includes(t));

  if (autoAdded.length > 0) {
    for (const team of autoAdded) {
      const dependents = Object.entries(TEAM_DEPENDENCIES)
        .filter(([, deps]) => deps.includes(team))
        .map(([owner]) => TEAM_LABELS[owner] || owner);
      const label = TEAM_LABELS[team] || team;
      const owners = dependents.join(', ');
      console.log(chalk.cyan(`\nℹ  ${label} foi adicionado automaticamente porque é dependência de ${owners}.`));
    }
  }

  const selectedTeams = new Set(resolvedSelected);
  // Discovery e Bugs são grupos fixos: sempre instalados, como o core
  const expandedAgents = [...DISCOVERY_CORE, ...BUGS_TEAM];
  for (const [team, ids] of Object.entries(TEAM_TO_AGENTS)) {
    if (selectedTeams.has(team)) expandedAgents.push(...ids);
  }
  const agents = [...new Set(expandedAgents)];

  return {
    ...answers,
    teams: ['discovery', 'bugs', ...resolvedSelected],
    agents,
  };
}

// "  .\specs\ " → "specs"
export function normalizeOutputFolder(value) {
  return value.trim().replace(/\\/g, '/').replace(/^(\.\/)+/, '').replace(/\/+$/, '');
}

// A pasta é criada dentro do projeto: recusa caminhos externos e nomes inválidos no Windows.
export function validateOutputFolder(value) {
  const valid = value.split('/').every(part =>
    part.trim().length > 0 && !/^\.+$/.test(part) && !/[<>:"|?*]/.test(part));
  return valid || 'Informe um nome de pasta válido, dentro do projeto.';
}

export async function askMergeStrategy(filePath) {
  const { strategy } = await inquirer.prompt([
    {
      ...P,
      type: 'list',
      name: 'strategy',
      message: `\nO arquivo "${filePath}" já existe. O que fazer?\n\n`,
      loop: false,
      choices: [
        { name: 'Mesclar: adicionar o conteúdo de Solucao ao final', value: 'merge' },
        { name: 'Ignorar: manter o arquivo como está', value: 'skip' },
      ],
    },
  ]);
  return strategy;
}
