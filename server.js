import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { search, searchTopic, closeBrowser } from './lib/miner.js';
import { isBrand } from './lib/brands.js';
import { createStore } from './lib/store.js';
import { createRadar } from './lib/radar.js';
import { createSwipe, isFacebookMedia } from './lib/swipe.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3777;
const swipe = createSwipe(path.join(ROOT, 'data'));
const store = createStore(path.join(ROOT, 'data'));
const radar = createRadar({ store, search });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.mp4': 'video/mp4' };

const COUNTRY = /^([A-Z]{2}|ALL)$/;
const fail = (status, message) => Object.assign(new Error(message), { status });
const json = (res, status, body) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };

function parseQuery(p) {
  const q = (p.get('q') ?? '').trim().slice(0, 200);
  const pageId = p.get('pageId') ?? '';
  const country = p.get('country') ?? 'BR';
  const status = p.get('status') ?? 'active';
  if (pageId && !/^\d{1,25}$/.test(pageId)) throw fail(400, 'Anunciante inválido.');
  if (!q && !pageId) throw fail(400, 'Digite uma palavra-chave.');
  if (!COUNTRY.test(country)) throw fail(400, 'País inválido.');
  if (!['active', 'inactive', 'all'].includes(status)) throw fail(400, 'Status inválido.');
  return { q, pageId, country, status, limit: Math.min(1000, Math.max(1, Number(p.get('limit')) || 100)) };
}

async function streamSearch(req, res, params) {
  const query = parseQuery(params);
  const ac = new AbortController();
  res.on('close', () => ac.abort());
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
  const send = (event, data) => { if (!res.writableEnded && !res.destroyed) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); };
  try {
    const result = await (query.pageId ? search : searchTopic)(query, { signal: ac.signal, onCount: (count) => send('count', { count }), onBatch: (ads) => { store.record(ads, query.country); send('ads', ads.map((a) => ({ ...a, brand: isBrand(a) }))); } });
    send('done', result);
  } catch (e) {
    if (!ac.signal.aborted) { console.error(e); send('fail', { message: e.message.split('\n')[0] }); }
  }
  res.end();
}

const counts = new Map(); // anúncios ativos por anunciante, em cache por 30 min
async function pageCount(req, res, params) {
  const query = { ...parseQuery(params), q: '', status: 'active', limit: 1 };
  if (!query.pageId) throw fail(400, 'Anunciante inválido.');
  const key = `${query.pageId}:${query.country}`;
  const hit = counts.get(key);
  if (hit && Date.now() - hit.at < 1_800_000) return json(res, 200, { count: hit.count });
  const ac = new AbortController();
  res.on('close', () => ac.abort());
  const { count } = await search(query, { signal: ac.signal });
  counts.set(key, { count, at: Date.now() });
  if (count != null) store.setTotal(query.pageId, query.country, count);
  json(res, 200, { count });
}

async function readBody(req) {
  let size = 0; const parts = [];
  for await (const c of req) { if ((size += c.length) > 500_000) throw fail(413, 'Anúncio grande demais.'); parts.push(c); }
  try { return JSON.parse(Buffer.concat(parts)); } catch { throw fail(400, 'JSON inválido.'); }
}

async function download(res, params) {
  const url = params.get('url');
  if (!isFacebookMedia(url)) throw fail(400, 'Link de mídia inválido.');
  const up = await fetch(url, { redirect: 'error' });
  if (!up.ok) throw fail(502, 'A mídia expirou. Refaça a busca.');
  const type = up.headers.get('content-type') ?? '';
  const name = `anuncio-${(params.get('id') ?? '').replace(/\D/g, '')}.${type.startsWith('video') ? 'mp4' : 'jpg'}`;
  res.writeHead(200, { 'content-type': type.startsWith('video') ? 'video/mp4' : 'image/jpeg', 'content-disposition': `attachment; filename="${name}"` });
  await pipeline(Readable.fromWeb(up.body), res);
}

function sendFile(req, res, base, name) {
  const file = path.join(base, name);
  if (!file.startsWith(base + path.sep)) throw fail(404, 'Não encontrado.');
  const stat = fs.statSync(file, { throwIfNoEntry: false });
  if (!stat?.isFile()) throw fail(404, 'Não encontrado.');
  const headers = { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' };
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
  let opts = {};
  if (m && Number(m[1]) < stat.size) {
    const start = Number(m[1]), end = Math.min(m[2] ? Number(m[2]) : stat.size - 1, stat.size - 1);
    opts = { start, end };
    res.writeHead(206, { ...headers, 'content-range': `bytes ${start}-${end}/${stat.size}`, 'content-length': end - start + 1 });
  } else res.writeHead(200, { ...headers, 'content-length': stat.size });
  pipeline(fs.createReadStream(file, opts), res).catch(() => {});
}

async function route(req, res) {
  // Só a própria interface pode usar a API: bloqueia outros sites abertos no navegador.
  if (!['localhost', '127.0.0.1'].includes((req.headers.host ?? '').replace(/:\d+$/, ''))) throw fail(403, 'Acesso negado.');
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  if (pathname.startsWith('/api/') && !['same-origin', 'none', undefined].includes(req.headers['sec-fetch-site'])) throw fail(403, 'Acesso negado.');

  const key = `${req.method} ${pathname}`;
  if (key === 'GET /api/search') return streamSearch(req, res, searchParams);
  if (key === 'GET /api/page-count') return pageCount(req, res, searchParams);
  if (key === 'GET /api/download') return download(res, searchParams);
  if (key === 'GET /api/words') return json(res, 200, store.words());
  if (key === 'POST /api/words' || key === 'DELETE /api/words') {
    const word = String((await readBody(req))?.word ?? '').trim().replace(/\s+/g, ' ').slice(0, 200);
    if (!word) throw fail(400, 'Digite uma palavra-chave.');
    return json(res, 200, req.method === 'POST' ? store.addWord(word) : store.removeWord(word));
  }
  if (pathname === '/api/scaled' || pathname === '/api/radar') {
    const country = searchParams.get('country') ?? 'BR';
    if (!COUNTRY.test(country)) throw fail(400, 'País inválido.');
    if (key === 'GET /api/scaled') return json(res, 200, store.scaled(country, Math.max(1, Number(searchParams.get('min')) || 5)));
    if (key === 'POST /api/radar') radar.start(country, searchParams.get('auto') === '1').catch(console.error);
    if (key === 'DELETE /api/radar') radar.stop();
    if (pathname === '/api/radar') return json(res, 200, radar.state(country));
  }
  if (key === 'GET /api/swipe') return json(res, 200, await swipe.list());
  if (key === 'POST /api/swipe') {
    const ad = await readBody(req);
    if (!/^\d+$/.test(ad?.id) || !Array.isArray(ad.media)) throw fail(400, 'Anúncio inválido.');
    return json(res, 200, await swipe.add(ad));
  }
  if (req.method === 'DELETE' && /^\/api\/swipe\/\d+$/.test(pathname)) return json(res, 200, await swipe.remove(pathname.split('/').pop()));
  if (req.method !== 'GET') throw fail(405, 'Método não permitido.');
  const name = decodeURIComponent(pathname);
  if (name.startsWith('/media/')) return sendFile(req, res, swipe.mediaDir, name.slice(7));
  return sendFile(req, res, path.join(ROOT, 'public'), name === '/' ? 'index.html' : name.slice(1));
}

const server = http.createServer((req, res) => {
  route(req, res).catch((e) => {
    if (res.destroyed) return;
    if (!e.status) console.error(e);
    if (res.headersSent) return res.destroy();
    json(res, e.status ?? 500, { message: e.message.split('\n')[0] });
  });
});
server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `A porta ${PORT} já está em uso. O Spyro já está aberto?` : e); process.exit(1); });
server.listen(PORT, '127.0.0.1', () => console.log(`Spyro: http://localhost:${PORT}`));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await closeBrowser(); process.exit(0); });
