import {
  existsSync, mkdirSync, writeFileSync,
  readFileSync, cpSync, appendFileSync,
  readdirSync, statSync,
} from 'fs';
import { copyFile, readdir, readFile } from 'fs/promises';
import { join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { askMergeStrategy } from './prompts.js';
import { readJsonSafe } from '../utils/json-safe.js';
import { getWritableFolders, renderPolicyBlock } from './policy.js';
import { loadManifest, sha256 } from './manifest.js';
import { mapLimit } from '../utils/map-limit.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..');
const AGENTS_DIR = join(REPO_ROOT, 'agents');
const TEMPLATES_DIR = join(REPO_ROOT, 'templates');
// Restos locais que não fazem parte das skills (só existem no repositório de desenvolvimento)
const IGNORED_ENTRIES = new Set(['node_modules', '.angular', '.git', '.DS_Store']);

export class Writer {
  constructor(projectRoot) {
    this.projectRoot = projectRoot;
    this.createdFiles = [];   // dirs + files — used by uninstall via state.json
    this.manifestPaths = [];  // files only — used to build SHA-256 manifest
    this.knownHashes = {};    // hashes já calculados na cópia, para não reler os arquivos
    this._skillSources = new Map();
  }

  // Normalises an absolute path to project-relative
  _rel(absPath) {
    return absPath
      .replace(this.projectRoot + '\\', '')
      .replace(this.projectRoot + '/', '');
  }

  // Registers a path for uninstall tracking (dirs or files)
  _register(absPath) {
    const rel = this._rel(absPath);
    if (!this.createdFiles.includes(rel)) this.createdFiles.push(rel);
    // If it is a regular file, also track for manifest
    try {
      if (!statSync(absPath).isDirectory()) {
        if (!this.manifestPaths.includes(rel)) this.manifestPaths.push(rel);
      }
    } catch { /* ignore */ }
  }

  // Cria diretório de forma segura
  _mkdir(dir) {
    mkdirSync(dir, { recursive: true });
  }

  // Escreve arquivo apenas se não existir
  _writeNew(filePath, content) {
    if (existsSync(filePath)) return false;
    this._mkdir(dirname(filePath));
    writeFileSync(filePath, content, 'utf8');
    this._register(filePath);
    return true;
  }

  // Lista os arquivos de uma skill do pacote, com hash. Cada arquivo é lido uma
  // única vez, mesmo que a skill vá para várias pastas de motores.
  _skillSource(agentId) {
    if (!this._skillSources.has(agentId)) {
      this._skillSources.set(agentId, (async () => {
        const root = join(AGENTS_DIR, agentId);
        if (!existsSync(root)) return null;
        const files = [];
        const walk = async (dir, relDir) => {
          for (const entry of await readdir(dir, { withFileTypes: true })) {
            if (IGNORED_ENTRIES.has(entry.name)) continue;
            const path = join(dir, entry.name);
            const rel = join(relDir, entry.name);
            if (entry.isDirectory()) await walk(path, rel);
            else files.push({ path, rel, hash: sha256(await readFile(path)) });
          }
        };
        await walk(root, '');
        return files;
      })());
    }
    return this._skillSources.get(agentId);
  }

  // Instala o skill de um agente para uma engine
  async installSkill(agentId, skillsDir) {
    await this.installSkills([{ agentId, skillsDir }]);
  }

  // Instala vários skills em paralelo. Pastas que já existem são mantidas.
  async installSkills(targets) {
    const unique = [...new Map(targets.map(t => [join(t.skillsDir, t.agentId), t])).values()]
      .filter(t => !existsSync(join(this.projectRoot, t.skillsDir, t.agentId)));
    const missing = new Set();
    const copies = [];

    const sources = await mapLimit(unique, t => this._skillSource(t.agentId));
    unique.forEach((t, i) => {
      if (!sources[i]) {
        missing.add(t.agentId);
        return;
      }
      const dest = join(this.projectRoot, t.skillsDir, t.agentId);
      const dirs = new Set([dest]);
      for (const file of sources[i]) {
        const to = join(dest, file.rel);
        dirs.add(dirname(to));
        copies.push({ from: file.path, to });
        const rel = this._rel(to);
        if (!this.manifestPaths.includes(rel)) this.manifestPaths.push(rel);
        this.knownHashes[rel] = file.hash;
      }
      for (const dir of dirs) this._mkdir(dir);
      this._register(dest);            // directory → uninstall tracking
    });
    for (const agentId of missing) console.warn(`  Agente não encontrado: ${agentId}`);

    await mapLimit(copies, c => copyFile(c.from, c.to));
  }

  // true se a skill instalada já é idêntica à do pacote (nada a regravar).
  // intactHashes: Map de caminho relativo com "/" → hash, só dos arquivos intactos.
  async isSkillUpToDate(agentId, skillsDir, intactHashes) {
    const source = await this._skillSource(agentId);
    if (!source) return false;
    const base = join(skillsDir, agentId).replace(/\\/g, '/') + '/';
    const installed = [...intactHashes.keys()].filter(p => p.startsWith(base));
    return installed.length === source.length &&
      source.every(f => intactHashes.get(base + f.rel.replace(/\\/g, '/')) === f.hash);
  }

  // Instala o arquivo de entrada de uma engine (CLAUDE.md, AGENTS.md, etc.)
  // force=true: sobrescreve silenciosamente (usado pelo update em arquivos intactos)
  async installEntryFile(engine, { force = false, outputFolder, forwardFolder, mergeStrategy } = {}) {
    if (!engine.entryFile || !engine.entryTemplate) return;

    const templatePath = join(TEMPLATES_DIR, 'engines', engine.entryTemplate);
    const destPath = join(this.projectRoot, engine.entryFile);

    if (!existsSync(templatePath)) return;

    const content = readFileSync(templatePath, 'utf8')
      .replace('{{SOLUCAO_POLICY}}', () => renderPolicyBlock({ outputFolder, forwardFolder }));

    if (!existsSync(destPath)) {
      this._mkdir(dirname(destPath));
      writeFileSync(destPath, content, 'utf8');
      this._register(destPath);
      return;
    }

    if (force) {
      this._mkdir(dirname(destPath));
      writeFileSync(destPath, content, 'utf8');
      this._register(destPath);
      return;
    }

    // Arquivo já existe — perguntar ao usuário (apenas merge ou skip),
    // a menos que a janela de instalação já tenha perguntado
    const strategy = mergeStrategy ?? await askMergeStrategy(engine.entryFile);

    if (strategy === 'merge') {
      appendFileSync(destPath, '\n\n---\n\n' + content, 'utf8');
      // Não registra em createdFiles — arquivo pré-existente
    }
    // 'skip' → não faz nada
  }

  // Cria a estrutura interna .solucao/
  createSolucaoDir(answers, version) {
    const solucaoDir = join(this.projectRoot, '.solucao');
    const configDir = join(solucaoDir, '_config');

    this._mkdir(solucaoDir);
    this._mkdir(configDir);
    this._mkdir(join(solucaoDir, 'contexto'));
    this._createOutputFolder(answers.output_folder);

    // Estrutura forward (templates de corpo, scripts, hooks, setup)
    this._installForwardAssets(solucaoDir, answers, version);
    this._installDocumentationAssets();

    // state.json
    const stateTemplate = readFileSync(join(TEMPLATES_DIR, 'state.json'), 'utf8');
    const state = JSON.parse(stateTemplate.replace('{{VERSION}}', version));
    state.project = answers.project_name;
    state.user_name = answers.user_name;
    state.chat_language = answers.chat_language;
    state.doc_language = answers.doc_language;
    state.answer_mode = answers.answer_mode;
    state.git_strategy = answers.git_strategy;
    state.output_folder = answers.output_folder;
    state.engines = answers.engines;
    state.agents = answers.agents;

    const statePath = join(solucaoDir, 'state.json');
    this._writeNew(statePath, JSON.stringify(state, null, 2));

    // config.toml — rendered with actual selections
    const configTemplate = readFileSync(join(TEMPLATES_DIR, 'config.toml'), 'utf8');
    const agentsList = answers.agents.map(a => `  "${a}"`).join(',\n');
    const enginesList = answers.engines.map(e => `  "${e}"`).join(',\n');
    const config = configTemplate
      .replace('name = ""', `name = "${answers.project_name}"`)
      .replace('name = ""', `name = "${answers.user_name}"`)
      .replace('chat_language = "pt-br"', `chat_language = "${answers.chat_language}"`)
      .replace('doc_language = "pt-br"', `doc_language = "${answers.doc_language}"`)
      .replace('folder = "_solucao_sdd"', `folder = "${answers.output_folder}"`)
      .replace(
        /\[agents\]\r?\ninstalled = \[[\s\S]*?\]/,
        `[agents]\ninstalled = [\n${agentsList}\n]`
      )
      .replace('installed = []', `installed = [\n${enginesList}\n]`)
      .replace('answer_mode = "chat"', `answer_mode = "${answers.answer_mode}"`);

    this._writeNew(join(solucaoDir, 'config.toml'), config);
    this._writeNew(join(solucaoDir, 'config.user.toml'),
      readFileSync(join(TEMPLATES_DIR, 'config.user.toml'), 'utf8'));

    // plano.md
    const planTemplate = readFileSync(join(TEMPLATES_DIR, 'plano.md'), 'utf8');
    const plano = planTemplate
      .replace('{{PROJECT}}', answers.project_name)
      .replace('{{DATE}}', new Date().toISOString().split('T')[0])
      .replaceAll('_solucao_sdd', () => answers.output_folder);

    this._writeNew(join(solucaoDir, 'plano.md'), plano);

    // version
    this._writeNew(join(solucaoDir, 'version'), version);

    // manifest.yaml
    this._writeNew(join(configDir, 'manifest.yaml'),
      `installation:\n  version: ${version}\n  installDate: ${new Date().toISOString()}\n  lastUpdated: ${new Date().toISOString()}\n\nengines:\n${answers.engines.map(e => `  - ${e}`).join('\n')}\n\nagents:\n${answers.agents.map(a => `  - ${a}`).join('\n')}\n`
    );
  }

  // Cria a pasta de especificações na raiz do projeto. De propósito, não é registrada
  // em createdFiles: o uninstall pergunta antes de remover as especificações.
  _createOutputFolder(outputFolder) {
    if (outputFolder) this._mkdir(join(this.projectRoot, outputFolder));
  }

  // Copia body templates, scripts, hooks.yml e setup.json forward para .solucao/
  // Não sobrescreve arquivos pré-existentes (preserva edits do usuário em refresh)
  _installForwardAssets(solucaoDir, answers, version) {
    const forwardSrc = join(TEMPLATES_DIR, 'forward');
    if (!existsSync(forwardSrc)) return;

    // Body templates → .solucao/templates/
    const bodySrc = join(forwardSrc, 'body');
    const bodyDest = join(solucaoDir, 'templates');
    if (existsSync(bodySrc)) {
      this._mkdir(bodyDest);
      for (const file of readdirSync(bodySrc)) {
        const srcFile = join(bodySrc, file);
        const destFile = join(bodyDest, file);
        if (statSync(srcFile).isFile() && !existsSync(destFile)) {
          writeFileSync(destFile, readFileSync(srcFile, 'utf8'), 'utf8');
          this._register(destFile);
        }
      }
    }

    // Scripts sh + ps → .solucao/scripts/{sh,ps}/
    for (const flavor of ['sh', 'ps']) {
      const scriptSrc = join(forwardSrc, 'scripts', flavor);
      const scriptDest = join(solucaoDir, 'scripts', flavor);
      if (!existsSync(scriptSrc)) continue;
      this._mkdir(scriptDest);
      for (const file of readdirSync(scriptSrc)) {
        const srcFile = join(scriptSrc, file);
        const destFile = join(scriptDest, file);
        if (statSync(srcFile).isFile() && !existsSync(destFile)) {
          writeFileSync(destFile, readFileSync(srcFile, 'utf8'), 'utf8');
          this._register(destFile);
        }
      }
    }

    // hooks.yml → .solucao/hooks.yml
    const hooksSrc = join(forwardSrc, 'hooks.yml');
    const hooksDest = join(solucaoDir, 'hooks.yml');
    if (existsSync(hooksSrc) && !existsSync(hooksDest)) {
      writeFileSync(hooksDest, readFileSync(hooksSrc, 'utf8'), 'utf8');
      this._register(hooksDest);
    }

    // setup.json → .solucao/setup.json (com placeholders)
    const setupSrc = join(forwardSrc, 'setup.json');
    const setupDest = join(solucaoDir, 'setup.json');
    if (existsSync(setupSrc) && !existsSync(setupDest)) {
      const rendered = readFileSync(setupSrc, 'utf8')
        .replace('{{VERSION}}', version)
        .replace('{{INSTALLED_AT}}', new Date().toISOString())
        .replace('{{PROJECT_NAME}}', answers.project_name ?? '')
        .replace('"sdd-dir": "_solucao_sdd"', () => `"sdd-dir": "${answers.output_folder}"`);
      writeFileSync(setupDest, rendered, 'utf8');
      this._register(setupDest);
    }
  }

  // Refresca body templates, scripts e hooks.yml em .solucao/ a partir do pacote npm,
  // pulando arquivos que o usuário modificou. setup.json é sempre preservado por carregar
  // dados específicos do projeto (project-name, installed-at, prefix-format do usuário).
  //
  // modifiedSet: Set<string> com paths relativos ao projectRoot que NÃO devem ser sobrescritos.
  refreshForwardAssets(modifiedSet) {
    this._installDocumentationAssets(modifiedSet);

    const forwardSrc = join(TEMPLATES_DIR, 'forward');
    if (!existsSync(forwardSrc)) return;

    const solucaoDir = join(this.projectRoot, '.solucao');

    // Body templates → .solucao/templates/
    const bodySrc = join(forwardSrc, 'body');
    const bodyDest = join(solucaoDir, 'templates');
    if (existsSync(bodySrc)) {
      this._mkdir(bodyDest);
      for (const file of readdirSync(bodySrc)) {
        const srcFile = join(bodySrc, file);
        if (!statSync(srcFile).isFile()) continue;
        const destFile = join(bodyDest, file);
        const rel = this._rel(destFile).replace(/\\/g, '/');
        if (modifiedSet.has(rel)) continue;
        writeFileSync(destFile, readFileSync(srcFile, 'utf8'), 'utf8');
        this._register(destFile);
      }
    }

    // Scripts sh + ps → .solucao/scripts/{sh,ps}/
    for (const flavor of ['sh', 'ps']) {
      const scriptSrc = join(forwardSrc, 'scripts', flavor);
      const scriptDest = join(solucaoDir, 'scripts', flavor);
      if (!existsSync(scriptSrc)) continue;
      this._mkdir(scriptDest);
      for (const file of readdirSync(scriptSrc)) {
        const srcFile = join(scriptSrc, file);
        if (!statSync(srcFile).isFile()) continue;
        const destFile = join(scriptDest, file);
        const rel = this._rel(destFile).replace(/\\/g, '/');
        if (modifiedSet.has(rel)) continue;
        writeFileSync(destFile, readFileSync(srcFile, 'utf8'), 'utf8');
        this._register(destFile);
      }
    }

    // hooks.yml → .solucao/hooks.yml
    const hooksSrc = join(forwardSrc, 'hooks.yml');
    const hooksDest = join(solucaoDir, 'hooks.yml');
    const hooksRel = this._rel(hooksDest).replace(/\\/g, '/');
    if (existsSync(hooksSrc) && !modifiedSet.has(hooksRel)) {
      writeFileSync(hooksDest, readFileSync(hooksSrc, 'utf8'), 'utf8');
      this._register(hooksDest);
    }
    // setup.json é proposital sem refresh: carrega dados do projeto.
  }

  // Copia os templates do Time Solucao Docs para .solucao/templates/documentation/.
  // Sem modifiedSet (instalação), preserva arquivos existentes; com ele (update),
  // sobrescreve tudo que o usuário não modificou.
  _installDocumentationAssets(modifiedSet, src = join(TEMPLATES_DIR, 'documentation'),
    dest = join(this.projectRoot, '.solucao', 'templates', 'documentation')) {
    if (!existsSync(src)) return;
    this._mkdir(dest);
    for (const entry of readdirSync(src, { withFileTypes: true })) {
      if (entry.name === '.DS_Store' || entry.name === '__pycache__') continue;
      const from = join(src, entry.name);
      const to = join(dest, entry.name);
      if (entry.isDirectory()) {
        this._installDocumentationAssets(modifiedSet, from, to);
        continue;
      }
      const rel = this._rel(to).replace(/\\/g, '/');
      if (modifiedSet ? modifiedSet.has(rel) : existsSync(to)) continue;
      cpSync(from, to);
      this._register(to);
    }
  }

  // Inclui no .gitignore tudo o que o Solucao instala ou gera no projeto. Só acrescenta
  // o que falta, então pode ser repetido. Retorna quantas linhas incluiu.
  // Arquivo de entrada que já era do usuário (CLAUDE.md, por exemplo) fica de fora.
  updateGitignore(engines, { outputFolder, forwardFolder } = {}) {
    const path = join(this.projectRoot, '.gitignore');
    const manifest = loadManifest(this.projectRoot);
    const created = new Set(this.createdFiles.map(f => f.replace(/\\/g, '/')));
    const skillsDirs = engines.flatMap(e => [e.skillsDir, e.universalSkillsDir]).filter(Boolean);
    const entryFiles = engines.map(e => e.entryFile).filter(f => f && (created.has(f) || f in manifest));
    const entries = [...new Set([
      ...skillsDirs.map(dir => `/${dir}/solucao*/`),
      ...entryFiles.map(file => `/${file}`),
      // n8n_json_workflows/ guarda arquivos do usuário, não do Solucao
      ...getWritableFolders({ outputFolder, forwardFolder })
        .filter(folder => folder !== 'n8n_json_workflows/')
        .map(folder => `/${folder.replace(/\[/g, '\\[')}`),
    ])];

    const exists = existsSync(path);
    const current = exists ? readFileSync(path, 'utf8') : '';
    const bare = (line) => line.trim().replace(/^\/|\/$/g, '');
    const present = new Set(current.split('\n').map(bare));
    const missing = entries.filter(entry => !present.has(bare(entry)));
    if (missing.length === 0) return 0;

    const eol = current.includes('\r\n') ? '\r\n' : '\n';
    const added = missing.join(eol) + eol;
    const header = /^# Solucao[ \t]*\r?\n/m;
    let next;
    if (header.test(current)) {
      // Logo após o título, para as exceções (!) do usuário continuarem valendo
      next = current.replace(header, (line) => line + added);
    } else {
      const gap = current === '' ? '' : current.endsWith('\n') ? eol : eol + eol;
      next = `${current}${gap}# Solucao${eol}${added}`;
    }
    // Só registra o arquivo se ele for do Solucao e o usuário não o tiver editado:
    // o uninstall apaga o que está registrado
    const own = !exists || manifest['.gitignore'] === sha256(readFileSync(path));
    writeFileSync(path, next, 'utf8');
    if (own) this._register(path);
    return missing.length;
  }

  // Salva a lista de arquivos criados em state.json
  saveCreatedFiles() {
    const statePath = join(this.projectRoot, '.solucao', 'state.json');
    if (!existsSync(statePath)) return;
    const state = readJsonSafe(statePath);
    state.created_files = [...new Set([...(state.created_files ?? []), ...this.createdFiles])];
    writeFileSync(statePath, JSON.stringify(state, null, 2), 'utf8');
  }
}
