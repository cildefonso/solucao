// Executa fn sobre os itens com no máximo `limit` operações simultâneas.
// Retorna os resultados na ordem dos itens; o primeiro erro interrompe.
export async function mapLimit(items, fn, limit = 32) {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}
