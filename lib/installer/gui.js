import { spawn } from 'child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { basename, dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { readJsonSafe } from '../utils/json-safe.js';
import { askInBrowser, openOnMac } from './gui/browser.js';
import {
  TEAM_OPTIONS, TEAM_DEPENDENCIES, expandAnswers, normalizeOutputFolder, validateOutputFolder,
} from './prompts.js';

const WINDOW_SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'gui', 'install-window.ps1');

// Textos, opções e valores iniciais, iguais na janela e na página
function formData(engines, { projectRoot, version, existing }) {
  const state = existing.state ?? {};
  return {
    texts: {
      title: `Solucao ${version} - Instalação`,
      Heading: 'Instalação do Solucao',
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
      GitCommit: 'Fazer commit no projeto (recomendado para equipes)',
      GitIgnore: 'Adicionar ao .gitignore (uso pessoal)',
      AnswerTitle: 'Respostas às perguntas dos agentes',
      AnswerChat: 'No chat (mais rápido)',
      AnswerFile: 'No arquivo duvidas.md (mais organizado)',
      MergeTitle: 'Já existe neste projeto: {files}. O que fazer?',
      MergeAppend: 'Mesclar: adicionar o conteúdo do Solucao ao final',
      MergeSkip: 'Manter como está',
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
      // Numa reinstalação, mesclar de novo duplicaria o conteúdo do Solucao no arquivo
      merge_strategy: existing.installed ? 'skip' : 'merge',
    },
  };
}

function openWindow(inputFile, outputFile) {
  const root = process.env.SystemRoot || 'C:\\Windows';
  const powershell = join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  // Herdado do PowerShell 7, o PSModulePath faz o 5.1 carregar módulos incompatíveis
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => key.toLowerCase() !== 'psmodulepath'));

  return new Promise((resolve, reject) => {
    const child = spawn(powershell, [
      '-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-File', WINDOW_SCRIPT,
      '-InputFile', inputFile, '-OutputFile', outputFile,
    ], { env, stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr.trim().split(/\r?\n/)[0].replace(/\.$/, '') || `o PowerShell terminou com o código ${code}`));
    });
  });
}

async function askInWindow(data) {
  const dir = mkdtempSync(join(tmpdir(), 'solucao-gui-'));
  try {
    const inputFile = join(dir, 'entrada.json');
    const outputFile = join(dir, 'saida.json');
    writeFileSync(inputFile, JSON.stringify(data), 'utf8');
    await openWindow(inputFile, outputFile);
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
// Retorna { answers }, { cancelled: true } ou, se ela não puder ser usada,
// { unavailable: motivo } para o chamador seguir pelos menus.
export async function runInstallGui(engines, options, { platform = process.platform, openUrl = openOnMac, onUrl } = {}) {
  try {
    const data = formData(engines, options);
    const validate = (answers) => answersProblem(answers, data);
    let result;
    if (platform === 'win32') result = await askInWindow(data);
    else if (platform === 'darwin') result = await askInBrowser(data, { validate, openUrl, onUrl });
    else return { unavailable: 'ela só está disponível no Windows e no Mac' };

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
