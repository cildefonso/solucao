import { accessSync, constants, existsSync, statSync } from 'fs';
import { delimiter, join } from 'path';

export const ENGINES = [
  {
    id: 'claude-code',
    name: 'Claude Code',
    star: true,
    entryFile: 'CLAUDE.md',
    entryTemplate: 'CLAUDE.md',
    skillsDir: '.claude/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'codex',
    name: 'Codex',
    star: true,
    entryFile: 'AGENTS.md',
    entryTemplate: 'AGENTS.md',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'cursor',
    name: 'Cursor',
    star: true,
    entryFile: '.cursorrules',
    entryTemplate: 'cursorrules',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'gemini-cli',
    name: 'Gemini CLI',
    star: false,
    entryFile: 'GEMINI.md',
    entryTemplate: 'GEMINI.md',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'windsurf',
    name: 'Windsurf',
    star: false,
    entryFile: '.windsurfrules',
    entryTemplate: 'windsurf',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'antigravity',
    name: 'Antigravity',
    star: false,
    entryFile: 'AGENTS.md',
    entryTemplate: 'AGENTS.md',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'kiro',
    name: 'Kiro',
    star: false,
    entryFile: null,
    entryTemplate: null,
    skillsDir: '.kiro/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'opencode',
    name: 'Opencode',
    star: false,
    entryFile: 'AGENTS.md',
    entryTemplate: 'AGENTS.md',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'cline',
    name: 'Cline',
    star: false,
    entryFile: '.clinerules',
    entryTemplate: 'clinerules',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'roo-code',
    name: 'Roo Code',
    star: false,
    entryFile: '.roorules',
    entryTemplate: 'roorules',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'github-copilot',
    name: 'GitHub Copilot',
    star: false,
    entryFile: '.github/copilot-instructions.md',
    entryTemplate: 'copilot-instructions',
    skillsDir: '.github/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'aider',
    name: 'Aider',
    star: false,
    entryFile: 'CONVENTIONS.md',
    entryTemplate: 'CONVENTIONS.md',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'amazon-q',
    name: 'Amazon Q Developer',
    star: false,
    entryFile: '.amazonq/rules/solucao.md',
    entryTemplate: 'amazonq',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
];

// Pares (skill, pasta) a instalar: a pasta de cada motor mais a universal, sem repetir.
export function skillTargets(agents, engines) {
  const dirs = [...new Set(engines.flatMap(e => [e.skillsDir, e.universalSkillsDir]).filter(Boolean))];
  return agents.flatMap(agentId => dirs.map(skillsDir => ({ agentId, skillsDir })));
}

// Procura o comando no PATH sem abrir um processo por motor (caro no Windows).
function commandExists(cmd) {
  const win = process.platform === 'win32';
  const exts = win ? (process.env.PATHEXT || '.COM;.EXE;.BAT;.CMD').split(';') : [''];
  return (process.env.PATH || '').split(delimiter).filter(Boolean).some(dir =>
    exts.some(ext => {
      const file = join(dir.replace(/^"|"$/g, ''), cmd + ext);
      try {
        if (!statSync(file).isFile()) return false;
        if (!win) accessSync(file, constants.X_OK);
        return true;
      } catch {
        return false;
      }
    })
  );
}

export function detectEngines(projectRoot) {
  const detectors = {
    'claude-code': (r) => existsSync(join(r, '.claude')) || commandExists('claude'),
    'codex':       (r) => existsSync(join(r, 'AGENTS.md')) || commandExists('codex'),
    'cursor':      (r) => existsSync(join(r, '.cursor')) || existsSync(join(r, '.cursorrules')),
    'gemini-cli':  (r) => existsSync(join(r, 'GEMINI.md')) || commandExists('gemini'),
    'windsurf':    (r) => existsSync(join(r, '.windsurf')) || existsSync(join(r, '.windsurfrules')),
    'antigravity':    (r) => existsSync(join(r, '.antigravity')) || commandExists('agy'),
    'kiro':           (r) => existsSync(join(r, '.kiro')) || commandExists('kiro'),
    'opencode':       (r) => existsSync(join(r, '.opencode')) || commandExists('opencode'),
    'cline':          (r) => existsSync(join(r, '.clinerules')) || existsSync(join(r, '.cline')),
    'roo-code':       (r) => existsSync(join(r, '.roorules')) || existsSync(join(r, '.roo')),
    'github-copilot': (r) => existsSync(join(r, '.github', 'copilot-instructions.md')),
    'aider':          (r) => existsSync(join(r, '.aider.conf.yml')) || commandExists('aider'),
    'amazon-q':       (r) => existsSync(join(r, '.amazonq')) || commandExists('q'),
  };

  return ENGINES.map(engine => ({
    ...engine,
    detected: detectors[engine.id]?.(projectRoot) ?? false,
  }));
}
