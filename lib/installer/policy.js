// Fonte única da regra de não-destrutividade do Solucao: as únicas pastas em
// que o framework pode criar/escrever. Renderiza o texto da regra injetado em
// cada arquivo de entrada de engine no momento do install.
//
// `_solucao_sdd` e `_solucao_forward` são configuráveis pelo usuário
// (state.json: output_folder / forward_folder). `_solucao_documentos` é fixo por
// enquanto; se um dia virar configurável (docs_folder), basta passá-lo aqui.
// `auditoria-seguranca-*` é um padrão, não um caminho: as skills de auditoria criam
// uma pasta por execução, com data e hora (auditoria-seguranca-AAAAMMDD-HHMMSS).

// Exportada também para uso futuro por updateGitignore/uninstall, que hoje
// só conhecem `.solucao/` + output_folder e divergem da regra global.
export function getWritableFolders({
  outputFolder = '_solucao_sdd',
  forwardFolder = '_solucao_forward',
} = {}) {
  return [
    '.solucao/',
    `${outputFolder}/`,
    '_solucao_documentos/',
    `${forwardFolder}/`,
    '_solucao_bugs/',
    '_solucao_n8n/',
    'n8n_json_workflows/',
    'auditoria-seguranca-*/',
  ];
}

export function renderPolicyBlock(opts = {}) {
  const folders = getWritableFolders(opts).map((f) => `\`${f}\``);
  const list = `${folders.slice(0, -1).join(', ')} e ${folders[folders.length - 1]}`;
  const lines = [
    'Nunca apague, modifique ou sobrescreva arquivos pré-existentes do projeto legado.',
    `O Solucao escreve apenas em ${list}.`,
  ];
  // As skills citam `_solucao_sdd/` literalmente: com outro nome, a equivalência
  // precisa estar no arquivo de entrada, que o agente sempre lê.
  const { outputFolder = '_solucao_sdd' } = opts;
  if (outputFolder !== '_solucao_sdd') {
    lines.push(
      '',
      `A pasta de especificações deste projeto é \`${outputFolder}/\`. Sempre que uma skill, um template ou um script citar \`_solucao_sdd/\`, leia e grave em \`${outputFolder}/\`. Nunca crie \`_solucao_sdd/\`.`,
    );
  }
  return lines.join('\n');
}
