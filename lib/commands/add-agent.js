import { existsSync, readFileSync, writeFileSync, readdirSync } from 'fs';
import { join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { Writer } from '../installer/writer.js';
import { loadManifest, saveManifest, buildManifest } from '../installer/manifest.js';
import { ENGINES } from '../installer/detector.js';
import { runListGui, showGuiNotice } from '../installer/gui.js';
import { applyOrangeTheme, ORANGE_PREFIX } from '../installer/orange-prompts.js';
import { readJsonSafe } from '../utils/json-safe.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..');
const AGENTS_DIR = join(REPO_ROOT, 'agents');

export const AGENT_LABELS = {
  'solucao-autonoma':       'Autônoma: executa todo o pipeline /solucao sem paradas intermediárias (/solucao-autonoma)',
  'solucao-explorador':            'Explorador: reconhecimento',
  'solucao-arqueologo':    'Arqueólogo: escavação',
  'solucao-detetive':        'Detetive: interpretação',
  'solucao-arquiteto':        'Arquiteto: síntese arquitetural',
  'solucao-escritor':           'Escritor: geração de specs',
  'solucao-avaliador':         'Avaliador: revisão e validação de specs',
  'solucao-visor':            'Visor: análise de UI por capturas de tela',
  'solucao-data-master':      'Data Master: análise de banco de dados',
  'solucao-sistema-design':    'Design System: design tokens e temas',
  'solucao-agents-help':      'Ajuda dos Agentes: explica os agentes com analogias',
  'solucao-reconstrutor':    'Reconstrutor: reconstrói o software a partir das specs geradas',
  'solucao-migrar':          'Migrar: orquestrador da equipe de migração (/solucao-migrar)',
  'solucao-consultor-paradigma': 'Consultor de Paradigma: detecta a diferença de paradigma entre o legado e a stack de destino',
  'solucao-curador':          'Curador: decide o que migra, o que é descartado e o que precisa de decisão humana',
  'solucao-estrategista':       'Estrategista: propõe estratégias de migração (Strangler, Big Bang, Parallel Run, Branch by Abstraction)',
  'solucao-designer':         'Designer: elabora a arquitetura de destino, o modelo de domínio, o modelo de dados e o plano de migração',
  'solucao-tradutor-tela': 'Tradutor de Telas: converte telas legadas em specs executáveis (literal/modernizada/híbrida) e gera golden files',
  'solucao-inspetor':        'Inspetor: define specs de paridade e cenários Gherkin para equivalência de comportamento',
  'solucao-n8n':              'Tradutor N8N: converte workflows do N8N (JSON) em specs SDD (/solucao-n8n)',
  'solucao-perfil-precificacao':  'Perfil de Precificação: configura o perfil de precificação do usuário (/solucao-perfil-precificacao)',
  'solucao-fins-precificacao':     'Tamanho para Precificação: mede o tamanho estrutural da feature ativa (/solucao-fins-precificacao)',
  'solucao-estimativa-preco': 'Estimativa de Preço: gera 3 cenários de preço (Esforço, Valor, Mercado) (/solucao-estimativa-preco)',
  'solucao-depuracao':              'Bug: registra e rastreia um defeito, nunca corrige (/solucao-depuracao)',
  'solucao-depuracao-resolver':          'Correção de Bug: orquestra o ciclo de vida com causa raiz, conjunto de mudanças e veredito da spec (/solucao-depuracao-resolver)',
  'solucao-depuracao-considerar':       'Debate de Bug: debate multiagente (diagnóstico/reparo/spec) com juiz isolado (/solucao-depuracao-considerar)',
  'solucao-inspecao-detalhada': 'Inspeção Detalhada: varredura profunda de uma feature problemática, somente diagnóstico (/solucao-inspecao-detalhada)',
  'solucao-depuracao-grafico':        'Grafo de Bugs: regenera o índice, a matriz esparsa, o grafo e as visões de rastreabilidade BUG-SPEC (/solucao-depuracao-grafico)',
  'solucao-extracao-parte-principal': 'Extração da Alma: spec única de síntese (soul.md) do projeto legado (/solucao-extracao-parte-principal)',
  'solucao-qualidade':                'Qualidade: auditoria da qualidade textual do requisitos.md antes do planejamento (/solucao-qualidade)',
  // Corporate Stack
  'solucao-frontend-angular-atual':       'Angular Scaffold: cria um novo frontend Angular corporativo (/solucao-frontend-angular-atual)',
  'solucao-frontend-angular-incremental': 'Angular Incremental: adiciona uma feature a um frontend Angular existente (/solucao-frontend-angular-incremental)',
  'solucao-frontend-angular-migracao':    'Migração Angular: atualiza o Angular 16.2.0 para a versão estável mais recente, uma major por vez (/solucao-frontend-angular-migracao)',
  'solucao-criar-pop-ups-funcionalidade': 'Pop-up Angular: pop-up de seleção de item quando há vários resultados (/solucao-criar-pop-ups-funcionalidade)',
  'solucao-implementar-acao-botao-com-redirecionamento': 'Botão Angular com Redirecionamento: ação de botão que navega para outra tela (/solucao-implementar-acao-botao-com-redirecionamento)',
  'solucao-microservice-quarkus':             'Quarkus Scaffold: cria um novo microsserviço Quarkus corporativo (/solucao-microservice-quarkus)',
  'solucao-incremental-quarkus-microservice': 'Quarkus Incremental: adiciona uma feature a um microsserviço Quarkus existente (/solucao-incremental-quarkus-microservice)',
  'solucao-endpoint-postman':             'Postman: gera a collection do Postman a partir dos resources Quarkus (/solucao-endpoint-postman)',
  'solucao-endpoint-incremental-postman': 'Postman Incremental: adiciona novos endpoints de resources à collection (/solucao-endpoint-incremental-postman)',
  'solucao-imagem-responsiva-web':        'Imagem para Web: converte uma captura de tela em um ZIP HTML/CSS/JS responsivo (/solucao-imagem-responsiva-web)',
  'solucao-multi-imagens-responsiva-web': 'Imagens para Web: converte um fluxo de telas em um ZIP de páginas responsivas navegáveis (/solucao-multi-imagens-responsiva-web)',
  'solucao-auditoria-codigo':             'Auditoria de Segurança de Código: auditoria estática de segurança com relatório PDF (/solucao-auditoria-codigo)',
  'solucao-auditoria-sql-inject':         'Auditoria de SQL Injection: rastreia entradas até os acessos ao banco e propõe correções (/solucao-auditoria-sql-inject)',
  'solucao-ajustes-sonar':                'Ajustes Sonar: corrige com segurança problemas do SonarQube/SonarLint (/solucao-ajustes-sonar)',
  'solucao-auditoria-codigo-completo':    'Auditoria de Segurança de Código (completa): auditoria estática e contextual de alta precisão (/solucao-auditoria-codigo-completo)',
  'solucao-auditoria-seguranca-software':         'Auditoria de Segurança de Software: auditoria defensiva, baseada em evidências, de código, APIs, infraestrutura e sistemas com IA (/solucao-auditoria-seguranca-software)',
  'solucao-correcao-seguranca-software': 'Correção de Segurança de Software: corrige na causa raiz achados de auditoria, SARIF e scanners, com prova por testes (/solucao-correcao-seguranca-software)',
  'solucao-angular-frontend':             'Angular Scaffold (com registro do plano): cria um frontend Angular corporativo (/solucao-angular-frontend)',
  'solucao-angular-incremental-frontend': 'Angular Incremental (com registro do plano): adiciona uma feature a uma aplicação Angular existente (/solucao-angular-incremental-frontend)',
  'solucao-springboot-microservice':             'Spring Boot Scaffold: cria um novo microsserviço Spring Boot corporativo (/solucao-springboot-microservice)',
  'solucao-incremental-springboot-microservice': 'Spring Boot Incremental: adiciona uma feature a um microsserviço Spring Boot existente (/solucao-incremental-springboot-microservice)',
  'solucao-c-sharp-microservice':                'C# Scaffold: cria um novo microsserviço C#/.NET corporativo (/solucao-c-sharp-microservice)',
  'solucao-incremental-c-sharp-microservice':    'C# Incremental: adiciona uma feature a um microsserviço C#/.NET existente (/solucao-incremental-c-sharp-microservice)',
  'solucao-criar-mcp-quarkus':             'MCP Quarkus: cria um servidor MCP em Java Quarkus (/solucao-criar-mcp-quarkus)',
  'solucao-criar-mcp-incremental-quarkus': 'MCP Quarkus Incremental: adiciona tools/resources a um servidor MCP Quarkus existente (/solucao-criar-mcp-incremental-quarkus)',
  'solucao-criar-mcp-springboot':          'MCP Spring Boot: cria um servidor MCP em Java Spring Boot (/solucao-criar-mcp-springboot)',
  'solucao-criar-mcp-c-sharp':             'MCP C#: cria um servidor MCP em C#/.NET (/solucao-criar-mcp-c-sharp)',
  // Docs e Forward
  'solucao-cria-wiki-frontend': 'Wiki Frontend: portal Angular para publicar a documentação SDD (/solucao-cria-wiki-frontend)',
  'solucao-enviar-autonomo':    'Forward Autônomo: implementa uma fila de features de ponta a ponta sem parar (/solucao-enviar-autonomo)',
  'solucao-documentos':                    'Documentação: orquestra a geração do mini-site HTML do projeto (/solucao-documentos)',
  'solucao-documentos-mapeador':           'Documentação - Mapeador: páginas de arquitetura 3D e mapa de módulos do mini-site (/solucao-documentos-mapeador)',
  'solucao-documentos-analista':           'Documentação - Analista: painel de métricas e gráficos do mini-site (/solucao-documentos-analista)',
  'solucao-documentos-contador-historias': 'Documentação - Contador de Histórias: glossário interativo e apresentação do mini-site (/solucao-documentos-contador-historias)',
  'solucao-documentos-editor':             'Documentação - Editor: consolida e publica o mini-site, com funcionamento offline (/solucao-documentos-editor)',
  'solucao-enviar':        'Forward: orquestra a evolução de uma feature, da ideia ao código (/solucao-enviar)',
  'solucao-requisitos':    'Requisitos: converte uma ideia em um requisitos.md ancorado no legado (/solucao-requisitos)',
  'solucao-clarificar':    'Clarificar: resolve dúvidas e lacunas do requisitos.md com até cinco perguntas (/solucao-clarificar)',
  'solucao-plano':         'Plano: transforma os requisitos em proposta técnica, como delta sobre o legado (/solucao-plano)',
  'solucao-pendencia':     'Pendências: decompõe o roadmap em ações atômicas no actions.md (/solucao-pendencia)',
  'solucao-auditoria':     'Auditoria de Specs: verifica a consistência entre requisitos, roadmap e actions, somente leitura (/solucao-auditoria)',
  'solucao-codificacao':   'Codificação: implementa em código as ações do actions.md (/solucao-codificacao)',
  'solucao-sincronizar':   'Sincronizar: registra a feature entregue em um adendo da extração (/solucao-sincronizar)',
  'solucao-resumo':        'Retomar: reativa uma feature pausada sem perda de trabalho (/solucao-resumo)',
  'solucao-principios':    'Princípios: cria e mantém as regras duradouras do projeto (/solucao-principios)',
  // Novo projeto
  'solucao-novo':                'Novo Projeto: conduz um projeto novo, da ideia às specs (/solucao-novo)',
  'solucao-idealizador':         'Idealizador: brainstorming do problema, do valor e das métricas de um novo projeto (/solucao-idealizador)',
  'solucao-pesquisador':         'Pesquisador: transforma o público-alvo em personas com jornadas de uso (/solucao-pesquisador)',
  'solucao-desenhista-tecnico':  'Desenhista Técnico: sintetiza o PRD de um novo projeto (/solucao-desenhista-tecnico)',
  'solucao-spec-sdd':            'Spec SDD: gera uma spec técnica por componente a partir do PRD (/solucao-spec-sdd)',
  // Núcleo e skills compartilhadas
  'solucao':                         'Solucao: orquestrador central da engenharia reversa e da geração de specs (/solucao)',
  'solucao-arquitetura-3d':          'Arquitetura 3D: visualizações 3D interativas da arquitetura com Three.js (/solucao-arquitetura-3d)',
  'solucao-especialista-d3':         'Especialista D3: visualizações 2D interativas de dados com D3.js (/solucao-especialista-d3)',
  'solucao-highcharts-visualizer':   'Highcharts: gráficos interativos em HTML a partir de dados (/solucao-highcharts-visualizer)',
  'solucao-prompt-de-imagem-json':   'Prompt de Imagem: prompts JSON para gerar imagens de produtos (/solucao-prompt-de-imagem-json)',
  'solucao-selo-generativo':         'Selo Generativo: selos visuais únicos e reprodutíveis com p5.js (/solucao-selo-generativo)',
  'solucao-fine-turning-qwen3-8-latest': 'Fine-tuning Qwen3 8B: treino LoRA no Mac com MLX para processos judiciais (/solucao-fine-turning-qwen3-8-latest)',
};

export default async function addAgent(args) {
  const { default: chalk } = await import('chalk');
  const { default: inquirer } = await import('inquirer');
  applyOrangeTheme();

  const projectRoot = resolve(process.cwd());
  const useGui = args?.includes('--gui');

  console.log(chalk.bold('\n  Solucao: Adicionar agente\n'));

  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    console.log(chalk.yellow('  Solucao não está instalada neste diretório.'));
    console.log('  Execute ' + chalk.bold('npx github:cildefonso/solucao install') + ' para instalar.\n');
    return;
  }

  const state = existing.state;

  // Validate required fields
  if (!Array.isArray(state.engines) || state.engines.length === 0) {
    console.log(chalk.red('  O state.json não tem motores configurados.'));
    console.log('  Execute antes ' + chalk.bold('npx github:cildefonso/solucao install') + ' ou ' + chalk.bold('npx solucao add-engine') + '.\n');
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
    console.log(chalk.red('  Não foi possível ler a pasta de agentes.\n'));
    return;
  }

  if (availableAgents.length === 0) {
    console.log(chalk.hex('#2405ed')('  Todos os agentes disponíveis já estão instalados.\n'));
    if (useGui) await showGuiNotice('Adicionar agentes', projectRoot, ['Todos os agentes disponíveis já estão instalados.'], chalk);
    return;
  }

  const choices = availableAgents.map(id => ({
    name: AGENT_LABELS[id] ?? id,
    value: id,
    checked: true,
  }));

  const gui = useGui ? await runListGui({
    heading: 'Adicionar agentes',
    projectRoot,
    listTitle: 'Agentes que este projeto ainda não tem',
    items: choices,
    confirm: 'Adicionar',
    needSelection: 'Selecione pelo menos um agente.',
  }, chalk) : null;
  if (gui?.cancelled) {
    console.log(chalk.gray('  Nenhum agente adicionado.\n'));
    return;
  }

  const { selected } = gui ?? await inquirer.prompt([{
    prefix: ORANGE_PREFIX,
    type: 'checkbox',
    name: 'selected',
    message: '\nSelecione os agentes para adicionar:\n\n',
    choices,
    validate: (v) => v.length > 0 || 'Selecione pelo menos um agente.',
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

  console.log(chalk.bold(`\n  ${selected.length} agente(s) adicionado(s) com sucesso.\n`));
}
