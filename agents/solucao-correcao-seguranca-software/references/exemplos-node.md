# Exemplos: Node.js, TypeScript e frontend

Índice: fail closed · SQL e ORM · processo · caminho · SSRF · redirect · comparação e webhook · protótipo · Next.js · NestJS · React, Angular e Vue.

## Fail closed e JWT (EXC-01, TOK-01, TOK-02)

```js
import { createRemoteJWKSet, jwtVerify } from 'jose';

const jwks = createRemoteJWKSet(new URL(process.env.OIDC_JWKS));

export async function autenticar(req, res, next) {
  const [tipo, token] = (req.headers.authorization ?? '').split(' ');
  if (tipo?.toLowerCase() !== 'bearer' || !token) return res.sendStatus(401);
  try {
    const { payload } = await jwtVerify(token, jwks, {
      issuer: process.env.OIDC_ISSUER, audience: process.env.API_AUDIENCE,
      algorithms: ['RS256'], clockTolerance: 30, requiredClaims: ['exp', 'sub'],
    });
    req.usuario = { id: payload.sub };
  } catch {
    return res.sendStatus(401);
  }
  return next(); // fora do try: erro da rota não vira 401
}
```

## SQL e ORM (INJ-01, INJ-02)

```js
const COLUNAS = new Map([['nome', 'nome'], ['preco', 'preco_centavos']]);
export function buscar(pool, termo, ordem) {
  const coluna = COLUNAS.get(ordem);
  if (!coluna) throw new RangeError('ordenação inválida');
  return pool.query(`SELECT id, nome FROM produtos WHERE nome = $1 ORDER BY ${coluna}`, [termo]);
}
```

Prisma: `$queryRaw` com template marcado parametriza; `$queryRawUnsafe` com texto montado não. Valide que o valor é `string` antes de filtros Prisma ou Mongo, pois um objeto vira operador.

## Processo externo (INJ-04)

```js
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const rodar = promisify(execFile);
export const contar = (arquivo) =>
  rodar('/usr/bin/wc', ['-l', '--', arquivo], { timeout: 10_000, maxBuffer: 1e6, env: { LC_ALL: 'C' } });
```

## Caminho confinado (ARQ-06)

```js
import { realpath } from 'node:fs/promises';
import path from 'node:path';

export async function caminhoSeguro(base, nome) {
  const raiz = await realpath(base);
  const alvo = await realpath(path.resolve(raiz, nome));
  const rel = path.relative(raiz, alvo);
  if (!rel || rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel)) throw new Error('caminho negado');
  return alvo;
}
```

## SSRF com IP fixado (ARQ-01, ARQ-02)

```js
import https from 'node:https';
import dns from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

const bloqueio = new BlockList();
for (const [rede, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]]) bloqueio.addSubnet(rede, bits, 'ipv4');
const ipv6Publico = new BlockList();
ipv6Publico.addSubnet('2000::', 3, 'ipv6');
const ipv6Especial = new BlockList();
for (const [rede, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]]) ipv6Especial.addSubnet(rede, bits, 'ipv6');

export function ipPublico(ip) {
  const v = isIP(ip);
  if (v === 4) return !bloqueio.check(ip, 'ipv4');
  return v === 6 && ipv6Publico.check(ip, 'ipv6') && !ipv6Especial.check(ip, 'ipv6');
}

export async function baixar(texto, hosts, limite = 5_000_000) {
  const u = new URL(texto);
  if (u.protocol !== 'https:' || u.username || u.password || u.port || !hosts.has(u.hostname)) throw new Error('destino não permitido');
  const ips = await dns.lookup(u.hostname, { all: true });
  if (!ips.length || !ips.every((x) => ipPublico(x.address))) throw new Error('endereço não permitido');
  const { address, family } = ips[0];
  return new Promise((ok, erro) => {
    const req = https.get(u, {
      agent: false, signal: AbortSignal.timeout(10_000),
      lookup: (_h, op, cb) => (op.all ? cb(null, [{ address, family }]) : cb(null, address, family)),
    }, (res) => {
      if (res.statusCode !== 200) { res.resume(); return erro(new Error('resposta inesperada')); } // redirect não é seguido
      const partes = []; let total = 0;
      res.on('data', (p) => { total += p.length; if (total > limite) req.destroy(new Error('resposta grande demais')); else partes.push(p); });
      res.on('end', () => ok(Buffer.concat(partes)));
      res.on('error', erro);
    });
    req.on('error', erro);
  });
}
```

`lookup` não é chamado quando o host já é um IP; por isso a validação ocorre antes. `fetch` nativo não aceita `lookup`.

## Redirect interno (WEB-04)

```js
export function destinoInterno(valor, origem) {
  try {
    const u = new URL(String(valor), origem);
    if (u.origin === new URL(origem).origin) {
      const caminho = u.pathname + u.search + u.hash;
      if (!caminho.startsWith('//')) return caminho;
    }
  } catch { /* URL inválida cai no padrão */ }
  return '/';
}
```

## Comparação constante e webhook (CRI-08, API-07)

```js
import { createHmac, timingSafeEqual } from 'node:crypto';
export function assinaturaValida(corpoBruto, horario, assinatura, chave, janela = 300) {
  if (!/^\d{1,12}$/.test(horario) || Math.abs(Date.now() / 1000 - Number(horario)) > janela) return false;
  if (!/^[0-9a-f]{64}$/i.test(assinatura)) return false;
  const esperado = createHmac('sha256', chave).update(`${horario}.`).update(corpoBruto).digest();
  return timingSafeEqual(esperado, Buffer.from(assinatura, 'hex'));
}
```

No Express, registre `express.raw({ type: 'application/json' })` nessa rota **antes** do `express.json()` global.

## Entrada fechada e protótipo (OBJ-03, INJ-10, INJ-12)

```ts
const Entrada = z.strictObject({ nome: z.string().trim().min(1).max(120) });
const dados = Entrada.parse(req.body);          // campo extra é recusado
await prisma.usuario.update({ where: { id: req.usuario.id }, data: { nome: dados.nome } });
```

## Next.js (AUTZ-01, OBJ-04)

```ts
'use server';
export async function excluirPedido(entrada: unknown) {
  const usuario = await exigirUsuario();                      // toda Server Action é endpoint público
  const { id } = z.strictObject({ id: z.uuid() }).parse(entrada);
  const r = await prisma.pedido.deleteMany({ where: { id, donoId: usuario.id } });
  if (r.count !== 1) throw new Error('Não encontrado');
}
```

Autorize na camada de dados (`import 'server-only'`), não só em middleware ou proxy. Passe a Client Components somente os campos exibidos.

## NestJS

```ts
app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
// em providers do módulo raiz: guard global, com @Publico() explícito para exceções
{ provide: APP_GUARD, useClass: AutenticacaoGuard }
```

## Frontend (WEB-01, WEB-08, TOK-07)

- **React:** `{texto}` já escapa. Se precisa de HTML: `dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html) }}`. Para `href`, aceite só `https:` e relativo após `new URL`.
- **Angular:** interpolação ou `[innerHTML]` com o sanitizador padrão; retire `bypassSecurityTrust*`.
- **Vue:** `{{ }}`; `v-html` só com DOMPurify.
- **postMessage:** `if (e.origin !== ORIGEM || e.source !== janela) return;` e depois valide o formato.
- **Sessão:** cookie `__Host-sessao` com `HttpOnly; Secure; SameSite=Lax; Path=/` e token CSRF.
