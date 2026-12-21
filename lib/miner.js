import { chromium } from 'playwright-core';
import { extractText } from './parse.js';

const MAX_PARALLEL = 2;       // poucas páginas por vez para não sobrecarregar o PC nem o Facebook
const PAUSE_MS = 1200;        // intervalo entre páginas de resultados
const IDLE_CLOSE_MS = 90_000;

let browserPromise = null;    // { server, browser }, dividido por todas as buscas
let idleTimer = null;
let running = 0;
const queue = [];

async function launch() {
  for (const channel of ['chrome', 'msedge']) {
    try {
      const server = await chromium.launchServer({ channel, headless: true, host: '127.0.0.1' });
      return { server, browser: await chromium.connect(server.wsEndpoint()) };
    } catch (e) { console.error(`${channel}: ${e.message.split('\n')[0]}`); }
  }
  throw new Error('Não consegui abrir o Chrome nem o Edge neste computador.');
}

async function getBrowser() {
  clearTimeout(idleTimer);
  // Sem await antes de guardar a promessa: buscas simultâneas não podem abrir dois navegadores.
  const mine = (browserPromise ??= launch());
  const current = await mine.catch(() => null);
  if (current?.browser.isConnected()) return current.browser;
  if (browserPromise === mine) browserPromise = launch();
  return (await browserPromise).browser;
}

export async function closeBrowser() {
  const current = browserPromise;
  browserPromise = null;
  // kill() em vez de close(): o Chrome às vezes nunca responde ao pedido de fechar.
  await (await current?.catch(() => null))?.server.kill();
}

function acquire(signal) {
  if (running < MAX_PARALLEL) { running++; return Promise.resolve(); }
  return new Promise((resolve, reject) => {
    const start = () => { signal.removeEventListener('abort', cancel); running++; resolve(); };
    const cancel = () => { queue.splice(queue.indexOf(start), 1); reject(signal.reason); };
    queue.push(start);
    signal.addEventListener('abort', cancel, { once: true });
  });
}

function release() {
  running--;
  queue.shift()?.();
  if (!running) {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(closeBrowser, IDLE_CLOSE_MS);
    idleTimer.unref();
  }
}

export function libraryUrl({ q, pageId, country = 'BR', status = 'active', sort, exact }) {
  const p = new URLSearchParams({ active_status: status, ad_type: 'all', country, media_type: 'all' });
  if (pageId) { p.set('search_type', 'page'); p.set('view_all_page_id', pageId); }
  else { p.set('search_type', exact ? 'keyword_exact_phrase' : 'keyword_unordered'); p.set('q', q); }
  if (sort === 'relevance') { p.set('sort_data[mode]', 'relevancy_monthly_grouped'); p.set('sort_data[direction]', 'desc'); }
  return `https://www.facebook.com/ads/library/?${p}`;
}

/**
 * Junta buscas que se completam: a padrão traz o que roda há mais tempo, misturado com outros assuntos;
 * a frase exata acerta o assunto; a ordem de relevância também acerta, mas só traz anúncios novos.
 */
export async function searchTopic({ limit = 100, ...query }, { signal, onCount = () => {}, onBatch = () => {} }, run = search) {
  const seen = new Set(), phrase = /\S\s+\S/.test(query.q);
  const part = (extra, share, count = () => {}) => run({ ...query, ...extra, limit: share }, { signal, onCount: count, onBatch, seen });
  const main = Math.ceil(limit * (phrase ? 0.5 : 0.75)), side = Math.max(1, Math.floor(limit * (phrase ? 0.4 : 0.25)));
  const results = await Promise.allSettled([part({}, main, onCount), part(phrase ? { exact: true } : { sort: 'relevance' }, side)]);
  signal.throwIfAborted();
  if (results.every((r) => r.status === 'rejected')) throw results[0].reason;
  const count = results[0].value?.count ?? null;
  // O que faltar vem da relevância.
  if (phrase && seen.size < Math.min(limit, count ?? limit)) results.push(...await Promise.allSettled([part({ sort: 'relevance' }, limit - seen.size)]));
  signal.throwIfAborted();
  for (const r of results) if (r.status === 'rejected') console.error(`parte da busca: ${r.reason.message}`);
  return { count, total: seen.size, complete: seen.size >= Math.min(limit, count ?? limit) };
}

/** Busca e chama onBatch(ads) a cada página. Devolve { count, total, complete }. */
export async function search({ limit = 100, ...query }, { signal, onCount = () => {}, onBatch = () => {}, seen = new Set() }) {
  await acquire(signal);
  let page;
  const stop = () => page?.close().catch(() => {});
  try {
    const browser = await getBrowser();
    signal.throwIfAborted();
    page = await browser.newPage({ locale: 'pt-BR', viewport: { width: 1300, height: 900 } });
    signal.addEventListener('abort', stop, { once: true });
    signal.throwIfAborted();
    // Só os dados interessam aqui; as mídias são carregadas pela interface.
    await page.route('**/*', (r) => (['image', 'media', 'font'].includes(r.request().resourceType()) ? r.abort() : r.continue()));

    const emit = (ads) => {
      const fresh = ads.filter((a) => !seen.has(a.id)).slice(0, Math.max(0, limit - sent));
      for (const a of fresh) seen.add(a.id);
      sent += fresh.length;
      if (fresh.length) onBatch(fresh);
    };
    let sent = 0;
    let pages = 0;
    page.on('response', async (res) => {
      if (!res.url().includes('/api/graphql')) return;
      const text = await res.text().catch(() => '');
      if (!text.includes('search_results_connection')) return;
      emit(extractText(text).ads);
      pages++;
    });

    await page.goto(libraryUrl(query), { waitUntil: 'domcontentloaded', timeout: 45_000 });
    const handle = await page.waitForFunction(() => {
      // O HTML chega em partes: só aceita o script quando o JSON já está completo.
      const texts = [...document.querySelectorAll('script[type="application/json"]')].map((x) => x.textContent)
        .filter((t) => /"search_results_connection":\s*\{"count"/.test(t))
        .filter((t) => { try { JSON.parse(t); return true; } catch { return false; } });
      return texts.length ? texts : null;
    }, null, { timeout: 30_000, polling: 250 }).catch((e) => {
      signal.throwIfAborted();
      console.error(e.message.split('\n')[0]);
      throw new Error('O Facebook não devolveu resultados. Pode ser um limite temporário de acesso: aguarde alguns minutos e tente de novo.');
    });

    let count = null;
    for (const text of await handle.jsonValue()) {
      const part = extractText(text);
      count ??= part.count;
      emit(part.ads);
    }
    onCount(count);

    const goal = Math.min(limit, count ?? limit);
    let misses = 0;
    while (sent < goal && misses < 3) {
      const before = pages;
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
      const deadline = Date.now() + 7000;
      while (pages === before && Date.now() < deadline) await page.waitForTimeout(150);
      if (pages === before) {
        misses++;
        await page.evaluate(() => scrollBy(0, -700)); // sobe um pouco para reativar o carregamento
      } else misses = 0;
      await page.waitForTimeout(PAUSE_MS);
    }
    return { count, total: sent, complete: sent >= goal };
  } finally {
    signal.removeEventListener('abort', stop);
    await page?.close().catch(() => {});
    release();
  }
}
