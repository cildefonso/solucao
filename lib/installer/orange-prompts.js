import { createRequire } from 'module';
import chalk from 'chalk';
import inquirer from 'inquirer';

const require = createRequire(import.meta.url);
const ORANGE = chalk.hex('#2405ed');

const key = (name) => ORANGE.bold(`<${name}>`);
const CHECKBOX_HINT =
  `(Pressione ${key('espaço')} para selecionar, ${key('a')} para marcar/desmarcar todos, ` +
  `${key('i')} para inverter a seleção e ${key('enter')} para continuar)`;

const PAGINATOR_HINT_EN = '(Move up and down to reveal more choices)';
const PAGINATOR_HINT = '(Use ↑ e ↓ para ver mais opções)';
const LIST_HINT = chalk.dim('(Use as setas ↑ e ↓)');

function translatePaginator(paginator) {
  const paginate = paginator.paginate.bind(paginator);
  paginator.paginate = (...params) => paginate(...params).replace(PAGINATOR_HINT_EN, PAGINATOR_HINT);
}

// O inquirer 9 traz as dicas do checkbox fixas em inglês, sem opção para trocá-las:
// ocultamos a principal (dontShowHints) e acrescentamos a nossa ao título; a de
// listas longas é substituída na saída do paginador.
class CheckboxPtBr extends inquirer.prompt.prompts.checkbox {
  constructor(...args) {
    super(...args);
    this.dontShowHints = true;
    this.showPtBrHint = false;
    translatePaginator(this.paginator);
  }

  render(error) {
    this.showPtBrHint = this.status !== 'answered';
    super.render(error);
    this.showPtBrHint = false;
  }

  getQuestion() {
    return super.getQuestion() + (this.showPtBrHint ? CHECKBOX_HINT : '');
  }
}

// No list, a dica original só aparece enquanto firstRender é verdadeiro.
class ListPtBr extends inquirer.prompt.prompts.list {
  constructor(...args) {
    super(...args);
    this.firstRender = false;
    this.showPtBrHint = true;
    translatePaginator(this.paginator);
  }

  render() {
    super.render();
    this.showPtBrHint = false;
  }

  getQuestion() {
    return super.getQuestion() + (this.showPtBrHint ? LIST_HINT : '');
  }
}

// O confirm original só reconhece y/n: "s" caía no valor padrão, que pode ser "não".
class ConfirmPtBr extends inquirer.prompt.prompts.confirm {
  constructor(...args) {
    super(...args);
    const defaultValue = this.opt.default === 'Y/n';
    this.opt.default = defaultValue ? 'S/n' : 's/N';
    this.opt.filter = (input) => {
      if (/^\s*[sy]/i.test(input)) return true;
      if (/^\s*n/i.test(input)) return false;
      return defaultValue;
    };
  }

  render(answer) {
    return super.render(typeof answer === 'boolean' ? ORANGE(answer ? 'Sim' : 'Não') : answer);
  }
}

export function applyOrangeTheme() {
  inquirer.registerPrompt('confirm', ConfirmPtBr);
  inquirer.registerPrompt('checkbox', CheckboxPtBr);
  inquirer.registerPrompt('list', ListPtBr);

  const colors = require('yoctocolors-cjs');
  colors.green = (t) => ORANGE(t);
  colors.cyan = (t) => ORANGE(t);
}

export const ORANGE_PREFIX = '';
