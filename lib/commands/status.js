import { existsSync } from 'fs';
import { join } from 'path';
import { readJsonSafe } from '../utils/json-safe.js';

export default async function status(args) {
  const { default: chalk } = await import('chalk');

  const statePath = join(process.cwd(), '.solucao', 'state.json');

  if (!existsSync(statePath)) {
    console.log(chalk.yellow('\n  Solucao não está instalada neste diretório.'));
    console.log('  Execute ' + chalk.bold('npx github:cildefonso/solucao install') + ' para instalar.\n');
    return;
  }

  const state = readJsonSafe(statePath);

  console.log(chalk.bold('\n  Solucao: Status\n'));
  console.log(`  Projeto:          ${chalk.cyan(state.project || '(não definido)')}`);
  console.log(`  Usuário:          ${chalk.cyan(state.user_name || '(não definido)')}`);
  console.log(`  Versão:           ${chalk.cyan(state.version || '?')}`);
  console.log(`  Fase atual:       ${chalk.cyan(state.phase || 'Não iniciada')}`);
  console.log(`  Idioma do chat:   ${chalk.cyan(state.chat_language || 'pt-br')}`);
  console.log(`  Idioma dos docs:  ${chalk.cyan(state.doc_language || 'pt-br')}`);

  if (state.completed?.length > 0) {
    console.log(`\n  Concluídas: ${state.completed.map(f => chalk.hex('#2405ed')('✓ ' + f)).join(', ')}`);
  }
  if (state.pending?.length > 0) {
    console.log(`  Pendentes:  ${state.pending.map(f => chalk.gray('○ ' + f)).join(', ')}`);
  }

  console.log();
}
