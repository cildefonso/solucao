import { createHash } from 'crypto';
import { readFileSync, existsSync, writeFileSync, mkdirSync, statSync } from 'fs';
import { readFile } from 'fs/promises';
import { join, dirname } from 'path';
import { readJsonSafe } from '../utils/json-safe.js';
import { mapLimit } from '../utils/map-limit.js';

export function sha256(data) {
  return createHash('sha256').update(data).digest('hex');
}

export function hashFile(filePath) {
  if (!existsSync(filePath)) return null;
  if (statSync(filePath).isDirectory()) return null;
  return sha256(readFileSync(filePath));
}

// Accepts relative paths; stores them as relative keys in the manifest.
// Always use this signature — never pass absolute paths.
// knownHashes: hashes já calculados na cópia (writer.knownHashes), para não reler o disco.
export function buildManifest(projectRoot, relPaths, knownHashes = {}) {
  const manifest = {};
  for (const relPath of relPaths) {
    const hash = knownHashes[relPath] ?? hashFile(join(projectRoot, relPath));
    if (hash) manifest[relPath] = hash;
  }
  return manifest;
}

export function saveManifest(projectRoot, manifest) {
  const manifestPath = join(projectRoot, '.solucao', '_config', 'files-manifest.json');
  mkdirSync(dirname(manifestPath), { recursive: true });
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
}

export function loadManifest(projectRoot) {
  const manifestPath = join(projectRoot, '.solucao', '_config', 'files-manifest.json');
  if (!existsSync(manifestPath)) return {};
  try {
    return readJsonSafe(manifestPath);
  } catch {
    return {};
  }
}

// Compara ignorando quebras de linha: no Windows, o Git (core.autocrlf) converte
// LF em CRLF no checkout, e isso não é uma edição do usuário.
function matchesHash(raw, originalHash) {
  if (sha256(raw) === originalHash) return true;
  if (raw.includes(0)) return false; // binário: só vale a comparação exata

  // latin1 preserva cada byte, qualquer que seja a codificação do arquivo
  const lf = raw.toString('latin1').replace(/\r\n/g, '\n');
  if (sha256(Buffer.from(lf, 'latin1')) === originalHash) return true;
  return sha256(Buffer.from(lf.replace(/\n/g, '\r\n'), 'latin1')) === originalHash;
}

// Returns 'intact' | 'modified' | 'missing'
export function fileStatus(projectRoot, relPath, originalHash) {
  let raw;
  try {
    raw = readFileSync(join(projectRoot, relPath));
  } catch (err) {
    if (err.code === 'ENOENT' || err.code === 'ENOTDIR' || err.code === 'EISDIR') return 'missing';
    throw err;
  }
  return matchesHash(raw, originalHash) ? 'intact' : 'modified';
}

// Versão em lote, com leituras em paralelo. Retorna os status na ordem das entradas.
export function fileStatuses(projectRoot, entries) {
  return mapLimit(entries, async ([relPath, hash]) => {
    let raw;
    try {
      raw = await readFile(join(projectRoot, relPath));
    } catch (err) {
      if (err.code === 'ENOENT' || err.code === 'ENOTDIR' || err.code === 'EISDIR') return 'missing';
      throw err;
    }
    return matchesHash(raw, hash) ? 'intact' : 'modified';
  });
}

// Kept for compatibility
export function hasFileBeenModified(filePath, originalHash) {
  if (!hashFile(filePath)) return false;
  return !matchesHash(readFileSync(filePath), originalHash);
}
