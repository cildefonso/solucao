import { spawn } from 'child_process';
import { randomBytes } from 'crypto';
import { readFileSync } from 'fs';
import { createServer } from 'http';
import { join } from 'path';

const PAGE = new URL('./install-page.html', import.meta.url);
const MAX_BODY = 64 * 1024;

// Abre o navegador padrão do sistema (Mac e Windows)
export function openInBrowser(url, platform = process.platform) {
  const [command, args] = platform === 'win32'
    ? [join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'rundll32.exe'), ['url.dll,FileProtocolHandler', url]]
    : ['/usr/bin/open', [url]];
  if (process.env.SSH_CONNECTION) return Promise.reject(new Error('o acesso é remoto (SSH)'));
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'ignore' });
    child.on('error', reject);
    child.on('close', (code) => (code === 0
      ? resolve()
      : reject(new Error(`o comando que abre o navegador terminou com o código ${code}`))));
  });
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error('resposta grande demais'));
        req.destroy();
      } else chunks.push(chunk);
    });
    req.on('error', reject);
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (err) {
        reject(err);
      }
    });
  });
}

// Mostra a página de instalação e espera a resposta. Só atende este computador (127.0.0.1)
// e só quem tem o endereço com o código sorteado.
// validate(answers) retorna null ou { field, message }, exibido na própria página.
export function askInBrowser(data, { validate, openUrl, onUrl, openTimeout = 60_000, closeGrace = 5_000 }) {
  const base = `/${randomBytes(24).toString('hex')}/`;
  const nonce = randomBytes(16).toString('base64');
  const values = { NONCE: nonce, DATA: JSON.stringify(data).replace(/</g, '\\u003c') };
  const page = readFileSync(PAGE, 'utf8').replace(/\{\{(NONCE|DATA)\}\}/g, (_, key) => values[key]);

  return new Promise((resolve, reject) => {
    let host;
    let timer;
    let viewers = 0;
    let done = false;

    const finish = (settle, value) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      server.close();
      server.closeAllConnections();
      settle(value);
    };

    const server = createServer(async (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      const reply = (status, body) => {
        res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(body));
      };
      // O Host confere que o acesso não veio de outro site apontado para 127.0.0.1
      if (req.headers.host !== host || !req.url.startsWith(base)) return reply(404, {});
      const route = `${req.method} ${req.url.slice(base.length)}`;

      if (route === 'GET ') {
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
        });
        return res.end(page);
      }

      if (route === 'GET viva') {
        viewers++;
        clearTimeout(timer);
        res.writeHead(200, { 'Content-Type': 'text/event-stream' });
        res.write('retry: 1000\n\n');
        res.on('close', () => {
          viewers--;
          // Recarregar a página reconecta logo; fechar a aba equivale a cancelar
          if (viewers === 0 && !done) timer = setTimeout(() => finish(resolve, { cancelled: true }), closeGrace);
        });
        return undefined;
      }

      if (route === 'POST respostas') {
        if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) return reply(415, {});
        let body;
        try {
          body = await readJson(req);
        } catch {
          return res.destroyed ? undefined : reply(400, { message: 'Resposta inválida.' });
        }
        const problem = body?.cancelled ? null : validate(body?.answers);
        if (problem) return reply(400, problem);
        clearTimeout(timer);
        res.on('close', () => finish(resolve, body.cancelled ? { cancelled: true } : { answers: body.answers }));
        res.setHeader('Connection', 'close');
        return reply(200, {});
      }

      return reply(404, {});
    });

    server.on('error', (err) => finish(reject, err));
    server.listen(0, '127.0.0.1', () => {
      host = `127.0.0.1:${server.address().port}`;
      const url = `http://${host}${base}`;
      timer = setTimeout(() => finish(reject, new Error('a página não foi aberta a tempo')), openTimeout);
      onUrl?.(url);
      openUrl(url).catch((err) => finish(reject, err));
    });
  });
}
