import { spawn } from 'child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { basename, dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { readJsonSafe } from '../utils/json-safe.js';
import { askInBrowser, openInBrowser } from './gui/browser.js';
import {
  TEAM_OPTIONS, TEAM_DEPENDENCIES, expandAnswers, normalizeOutputFolder, validateOutputFolder,
} from './prompts.js';

const GUI_DIR = join(dirname(fileURLToPath(import.meta.url)), 'gui');
const WINDOW_TIMEOUT = 45_000;
const MERGE_TEXTS = {
  MergeTitle: 'Já existe neste projeto: {files}. O que fazer?',
  MergeAppend: 'Mesclar: adicionar o conteúdo do Solucao ao final',
  MergeSkip: 'Manter como está',
};

// Textos, opções e valores iniciais, iguais na janela e na página
function formData(engines, { projectRoot, version, existing }) {
  const state = existing.state ?? {};
  return {
    texts: {
      title: `Solucao ${version} - Instalação`,
      Heading: `Instalação do Solucao - versão ${version}`,
      Folder: projectRoot,
      Notice: existing.installed
        ? `O Solucao v${existing.version} já está instalado neste projeto. Ao continuar, a configuração é refeita e as skills que já existem são mantidas como estão.`
        : '',
      EnginesTitle: 'Motores',
      TeamsTitle: 'Equipes de agentes',
      ProjectLabel: 'Nome do projeto',
      UserLabel: 'Como os agentes devem chamar você?',
      OutputLabel: 'Pasta das especificações',
      ChatLabel: 'Idioma das conversas',
      DocLabel: 'Idioma dos documentos',
      GitTitle: 'Artefatos no Git',
      GitCommit: 'Fazer commit no projeto (compartilha com a equipe)',
      GitIgnore: 'Incluir tudo no .gitignore (não vai para o repositório)',
      AnswerTitle: 'Respostas às perguntas dos agentes',
      AnswerChat: 'No chat (mais rápido)',
      AnswerFile: 'No arquivo duvidas.md (mais organizado)',
      ...MERGE_TEXTS,
      Cancel: 'Cancelar',
      Install: existing.installed ? 'Reinstalar' : 'Instalar',
      needEngine: 'Selecione pelo menos um motor.',
      needProject: 'Informe o nome do projeto.',
      needUser: 'Informe como os agentes devem chamar você.',
      badFolder: 'Informe um nome de pasta válido, dentro do projeto.',
      sent: 'Respostas enviadas. A instalação continua no terminal; você já pode fechar esta página.',
      cancelled: 'Instalação cancelada. Você já pode fechar esta página.',
      disconnected: 'O instalador não está mais em execução. Volte ao terminal e execute o comando de novo.',
    },
    engines: engines.map(e => ({
      value: e.id,
      name: e.name,
      hint: e.star ? 'Recomendado' : '',
      checked: e.detected || !!state.engines?.includes(e.id),
      entryFile: e.entryFile,
      entryExists: !!e.entryFile && existsSync(join(projectRoot, e.entryFile)),
    })),
    teams: [
      { name: 'Solucao Agents Core (sempre)', checked: true, fixed: true },
      { name: 'Bug Agents (sempre)', checked: true, fixed: true },
      ...TEAM_OPTIONS.map(t => ({ ...t, requires: TEAM_DEPENDENCIES[t.value] ?? [] })),
    ],
    defaults: {
      project_name: state.project || basename(projectRoot),
      user_name: state.user_name || '',
      output_folder: state.output_folder || '_solucao_sdd',
      chat_language: state.chat_language || 'pt-br',
      doc_language: state.doc_language || 'Português',
      answer_mode: state.answer_mode || 'chat',
      git_strategy: state.git_strategy || 'gitignore',
      // Numa reinstalação, mesclar de novo duplicaria o conteúdo do Solucao no arquivo
      merge_strategy: existing.installed ? 'skip' : 'merge',
    },
  };
}

function openWindow(script, inputFile, outputFile) {
  const root = process.env.SystemRoot || 'C:\\Windows';
  const powershell = join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  // Herdado do PowerShell 7, o PSModulePath faz o 5.1 carregar módulos incompatíveis
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => key.toLowerCase() !== 'psmodulepath'));

  return new Promise((resolve, reject) => {
    const child = spawn(powershell, [
      '-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-File', join(GUI_DIR, script),
      '-InputFile', inputFile, '-OutputFile', outputFile,
    ], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    let timedOut = false;
    // O script escreve na saída quando a janela aparece; sem isso, algo a bloqueou
    const timer = setTimeout(() => { timedOut = true; child.kill(); }, WINDOW_TIMEOUT);
    child.stdout.once('data', () => clearTimeout(timer));
    child.stdout.resume();
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', (err) => { clearTimeout(timer); reject(err); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (timedOut) reject(new Error(`a janela não apareceu em ${WINDOW_TIMEOUT / 1000} segundos`));
      else if (code === 0) resolve();
      else reject(new Error(stderr.trim().replace(/\s+/g, ' ').slice(0, 300).replace(/\.$/, '') || `o PowerShell terminou com o código ${code}`));
    });
  });
}

async function askInWindow(script, data) {
  const dir = mkdtempSync(join(tmpdir(), 'solucao-gui-'));
  try {
    const inputFile = join(dir, 'entrada.json');
    const outputFile = join(dir, 'saida.json');
    writeFileSync(inputFile, JSON.stringify(data), 'utf8');
    await openWindow(script, inputFile, outputFile);
    return readJsonSafe(outputFile);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// Retorna null ou { field, message } do primeiro problema
function answersProblem(answers, { texts, engines, teams }) {
  const known = (list, options) => Array.isArray(list) && list.every(v => options.some(o => o.value === v));
  const filled = (v) => typeof v === 'string' && v.trim().length > 0;
  const texto = (v) => typeof v === 'string';
  if (!answers || !known(answers.engines, engines) || !known(answers.teams, teams.filter(t => !t.fixed)) ||
      !texto(answers.chat_language) || !texto(answers.doc_language) ||
      !['commit', 'gitignore'].includes(answers.git_strategy) ||
      !['chat', 'file'].includes(answers.answer_mode) ||
      !['merge', 'skip'].includes(answers.merge_strategy)) return { field: null, message: 'Resposta inválida.' };
  if (answers.engines.length === 0) return { field: 'engines', message: texts.needEngine };
  if (!filled(answers.project_name)) return { field: 'project_name', message: texts.needProject };
  if (!filled(answers.user_name)) return { field: 'user_name', message: texts.needUser };
  if (!texto(answers.output_folder) || validateOutputFolder(normalizeOutputFolder(answers.output_folder)) !== true) {
    return { field: 'output_folder', message: texts.badFolder };
  }
  return null;
}

// Mostra a interface gráfica do sistema: janela no Windows, página no navegador no Mac.
// No Windows, a página também é usada se a janela falhar (onFallback recebe o motivo) ou
// se o usuário a pedir (browser: true).
// Retorna { answers }, { cancelled: true } ou, se ela não puder ser usada,
// { unavailable: motivo } para o chamador seguir pelos menus.
export async function runInstallGui(engines, options, { platform = process.platform, browser = false, openUrl = openInBrowser, onUrl, onFallback } = {}) {
  try {
    const data = formData(engines, options);
    const validate = (answers) => answersProblem(answers, data);
    if (platform !== 'win32' && platform !== 'darwin') {
      return { unavailable: 'ela só está disponível no Windows e no Mac' };
    }
    let result;
    if (platform === 'win32' && !browser) {
      try {
        result = await askInWindow('install-window.ps1', data);
      } catch (err) {
        onFallback?.(err.message);
      }
    }
    result ??= await askInBrowser(data, { validate, openUrl, onUrl });

    if (result.cancelled) return { cancelled: true };
    const problem = validate(result.answers);
    if (problem) return { unavailable: problem.message.replace(/\.$/, '') };
    return {
      answers: expandAnswers({ ...result.answers, output_folder: normalizeOutputFolder(result.answers.output_folder) }),
    };
  } catch (err) {
    return { unavailable: err.message };
  }
}

// Janela com lista para marcar (update, add-agent e add-engine), só no Windows.
// items: [{ value, name, checked, mergeFile? }]; needSelection: erro se nada for marcado.
// Sem `cancel`, vira um aviso com um botão só.
// Retorna { selected, merge_strategy }, { cancelled: true } ou null, já com o aviso no
// terminal, quando a janela não puder ser usada e o chamador deve seguir pelos menus.
export async function runListGui({ heading, projectRoot, details = [], listTitle = '', items = [], confirm, cancel = 'Cancelar', needSelection = '' }, chalk) {
  try {
    if (process.platform !== 'win32') throw new Error('neste comando, ela só está disponível no Windows');
    console.log(chalk.gray('  Abrindo a janela...\n'));
    const result = await askInWindow('list-window.ps1', {
      ...MERGE_TEXTS,
      title: `Solucao - ${heading}`,
      Heading: heading,
      Folder: projectRoot,
      details,
      ListTitle: listTitle,
      items,
      needSelection,
      Confirm: confirm,
      Cancel: cancel,
      All: 'Marcar todos',
      None: 'Desmarcar todos',
    });
    if (result.cancelled) return { cancelled: true };
    return {
      selected: items.map(i => i.value).filter(v => result.selected.includes(v)),
      merge_strategy: result.merge_strategy === 'merge' ? 'merge' : 'skip',
    };
  } catch (err) {
    console.log(chalk.yellow(`  Não foi possível usar a interface gráfica: ${err.message}.`));
    if (cancel) console.log(chalk.yellow('  Continuando pelos menus do terminal.\n'));
    return null;
  }
}

// Repete numa janela um aviso que já saiu no terminal
export async function showGuiNotice(heading, projectRoot, details, chalk) {
  await runListGui({ heading, projectRoot, details, confirm: 'Fechar', cancel: '' }, chalk);
}
