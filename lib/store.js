// Palavras salvas e histórico de anúncios coletados (data/minerador.db).
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { isBrand } from './brands.js';
import { kindOf } from './kind.js';

const NEW_MS = 86_400_000;  // por quanto tempo a oferta fica marcada como nova
const SCALED = 5;           // a partir de quantos anúncios a oferta conta como escalada
const KEEP_MS = 7 * 86_400_000; // depois disso o anúncio pode ter saído do ar e as mídias expiram

// Domínios usados por muitos anunciantes: aqui a oferta é identificada pela página, não pelo domínio.
const SHARED = /(^|\.)(whatsapp\.com|wa\.me|instagram\.com|facebook\.com|fb\.me|fb\.com|m\.me|messenger\.com|t\.me|linktr\.ee|bit\.ly|youtube\.com|youtu\.be|google\.com|apple\.com|hotmart\.com|kiwify\.com\.br|kiwify\.com|eduzz\.com|monetizze\.com\.br)$/;

const HISTORY_DAYS = 180;    // quanto do histórico de crescimento fica guardado
const TREND_DAYS = 30;       // quanto aparece no gráfico
const CLAIM_MS = 5 * 60_000; // uma mineração sem sinal de vida por esse tempo é considerada morta

/** Dia local (AAAA-MM-DD). */
export const dayOf = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dayNumber = (day) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;

/** Crescimento entre a última medição e a de 7 dias antes dela (ou a mais antiga que houver). points: [{ day, total }] em ordem. */
export function growthOf(points) {
  if (!points?.length) return null;
  const last = points.at(-1), end = dayNumber(last.day);
  const base = points.filter((p) => dayNumber(p.day) <= end - 7).at(-1) ?? points[0];
  const days = end - dayNumber(base.day);
  return { since: points[0].day, days, delta: days ? last.total - base.total : null, trend: points.filter((p) => dayNumber(p.day) >= end - TREND_DAYS).map((p) => [dayNumber(p.day), p.total]) };
}

/** totals: anúncios ativos por anunciante, já confirmados na Biblioteca. */
export function groupOffers(ads, totals = new Map()) {
  const groups = new Map();
  for (const ad of ads) {
    const shared = !ad.domain || SHARED.test(ad.domain);
    const key = shared ? `p:${ad.pageId}` : `d:${ad.domain}`;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { key, domain: ad.domain, ads: 0, creatives: new Map(), oldest: null, pages: new Set(), top: ad }));
    // Cópias do mesmo criativo podem vir em buscas diferentes, cada uma com a contagem do conjunto: soma uma vez só.
    const creative = ad.group ?? ad.id;
    g.creatives.set(creative, Math.max(ad.copies, g.creatives.get(creative) ?? 0));
    g.pages.add(ad.pageId);
    if (ad.start && (!g.oldest || ad.start < g.oldest)) g.oldest = ad.start;
    // O criativo de destaque é o mais repetido; no empate, o mais antigo.
    if (ad.copies > g.top.copies || (ad.copies === g.top.copies && (ad.start ?? Infinity) < (g.top.start ?? Infinity))) g.top = ad;
  }
  const older = (a, b) => (a.oldest ?? Infinity) - (b.oldest ?? Infinity);
  const used = new Set();
  for (const g of groups.values()) g.ads = [...g.creatives.values()].reduce((sum, n) => sum + n, 0);
  return [...groups.values()].sort((a, b) => b.ads - a.ads || older(a, b)).map((g) => {
    // O total é do anunciante inteiro: conta só para a oferta mais forte dele, senão todas subiriam juntas.
    const total = used.has(g.top.pageId) ? null : totals.get(g.top.pageId) ?? null;
    used.add(g.top.pageId);
    // Com uma página só, a oferta não pode ter mais anúncios do que o anunciante inteiro.
    const ads = total != null && g.pages.size === 1 ? Math.min(g.ads, total) : g.ads;
    return { ...g, ads, creatives: g.creatives.size, pages: g.pages.size, total, score: Math.max(ads, total ?? 0), brand: isBrand(g.top), kind: kindOf(g.top) };
  }).sort((a, b) => b.score - a.score || older(a, b));
}

export function createStore(dir) {
  if (dir !== ':memory:') fs.mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(dir === ':memory:' ? dir : path.join(dir, 'minerador.db'));
  db.exec('PRAGMA busy_timeout = 5000'); // o Spyro e a tarefa diária podem gravar ao mesmo tempo
  db.exec(`CREATE TABLE IF NOT EXISTS words (word TEXT PRIMARY KEY COLLATE NOCASE, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS ads (id TEXT, country TEXT, seen INTEGER NOT NULL, json TEXT NOT NULL, PRIMARY KEY (id, country));
    CREATE TABLE IF NOT EXISTS totals (page TEXT, country TEXT, total INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (page, country));
    CREATE TABLE IF NOT EXISTS terms (term TEXT, country TEXT, at INTEGER NOT NULL, PRIMARY KEY (term, country));
    CREATE TABLE IF NOT EXISTS listed (key TEXT, country TEXT, first INTEGER NOT NULL, PRIMARY KEY (key, country));
    CREATE TABLE IF NOT EXISTS radar (country TEXT PRIMARY KEY, at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS history (page TEXT, country TEXT, day TEXT, total INTEGER NOT NULL, PRIMARY KEY (page, country, day));
    CREATE TABLE IF NOT EXISTS claim (id INTEGER PRIMARY KEY CHECK (id = 1), owner TEXT NOT NULL, country TEXT NOT NULL, at INTEGER NOT NULL);`);
  const addPoint = db.prepare('INSERT INTO history VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET total = excluded.total');
  // Os totais medidos antes de existir o histórico viram o primeiro ponto.
  if (!db.prepare('SELECT 1 FROM history LIMIT 1').get()) for (const t of db.prepare('SELECT * FROM totals').all()) addPoint.run(t.page, t.country, dayOf(t.at), t.total);
  function historyOf(country) {
    const map = new Map();
    for (const r of db.prepare('SELECT page, day, total FROM history WHERE country = ? ORDER BY day').all(country)) (map.get(r.page) ?? map.set(r.page, []).get(r.page)).push(r);
    return map;
  }
  const upsert = db.prepare('INSERT INTO ads VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET seen = excluded.seen, json = excluded.json');
  const readAds = (country) => db.prepare('SELECT seen, json FROM ads WHERE country = ?').all(country);
  const totalsOf = (country, since) => new Map(db.prepare('SELECT page, total FROM totals WHERE country = ? AND at >= ?').all(country, since).map((r) => [r.page, r.total]));
  const activeOffers = (rows, totals) => groupOffers(rows.map((r) => JSON.parse(r.json)).filter((a) => a.active), totals);
  const lastRadar = (country) => db.prepare('SELECT at FROM radar WHERE country = ?').get(country)?.at ?? null;
  /** Marca as ofertas que escalaram nas últimas 24 h. A primeira lista de um país é a base: nada nela é novidade. */
  function flagNew(offers, country, now) {
    const first = new Map(db.prepare('SELECT key, first FROM listed WHERE country = ?').all(country).map((r) => [r.key, r.first]));
    const at = first.size && lastRadar(country) ? now : 0;
    const add = db.prepare('INSERT OR IGNORE INTO listed VALUES (?, ?, ?)');
    db.exec('BEGIN');
    try {
      for (const o of offers) if (o.score >= SCALED && !first.has(o.key)) { add.run(o.key, country, at); first.set(o.key, at); }
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    return offers.map((o) => ({ ...o, isNew: (first.get(o.key) ?? 0) > now - NEW_MS }));
  }
  const words = () => db.prepare('SELECT word FROM words ORDER BY created, rowid').all().map((r) => r.word);

  return {
    words,
    addWord(word) { db.prepare('INSERT OR IGNORE INTO words VALUES (?, ?)').run(word, Date.now()); return words(); },
    removeWord(word) { db.prepare('DELETE FROM words WHERE word = ?').run(word); return words(); },
    record(ads, country, now = Date.now()) {
      db.exec('BEGIN');
      try { for (const ad of ads) upsert.run(ad.id, country, now, JSON.stringify(ad)); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    scaled(country, min, now = Date.now()) {
      db.prepare('DELETE FROM ads WHERE seen < ?').run(now - KEEP_MS);
      db.prepare('DELETE FROM history WHERE day < ?').run(dayOf(now - HISTORY_DAYS * 86_400_000));
      const rows = readAds(country), history = historyOf(country);
      return { total: rows.length, offers: flagNew(activeOffers(rows, totalsOf(country, now - KEEP_MS)), country, now).filter((g) => g.score >= min).slice(0, 300).map((g) => ({ ...g, growth: g.total == null ? null : growthOf(history.get(g.top.pageId)) })) };
    },
    setTotal(page, country, total, now = Date.now()) {
      db.prepare('INSERT OR REPLACE INTO totals VALUES (?, ?, ?, ?)').run(page, country, total, now);
      addPoint.run(page, country, dayOf(now), total);
    },
    /** Anunciantes sem total confirmado nas últimas 12 h. A maior parte das vagas é de quem já tem histórico, para o crescimento não ter buracos; o resto é de ofertas novas. */
    unconfirmed(country, limit, now = Date.now()) {
      const known = totalsOf(country, now - 12 * 3_600_000), before = totalsOf(country, now - 30 * 86_400_000), pages = new Map();
      for (const g of activeOffers(readAds(country))) if (!g.brand && !known.has(g.top.pageId)) pages.set(g.top.pageId, g.top.pageName);
      const all = [...pages].map(([id, name]) => ({ id, name }));
      const tracked = all.filter((p) => before.has(p.id)).sort((a, b) => before.get(b.id) - before.get(a.id)), fresh = all.filter((p) => !before.has(p.id));
      const first = tracked.slice(0, Math.max(Math.ceil(limit * 0.6), limit - fresh.length));
      return [...first, ...fresh.slice(0, limit - first.length)];
    },
    /** Reserva a mineração: só um processo minera por vez. Chamar de novo renova a reserva. */
    claim(owner, country, now = Date.now()) {
      return db.prepare('INSERT INTO claim VALUES (1, ?, ?, ?) ON CONFLICT DO UPDATE SET owner = excluded.owner, country = excluded.country, at = excluded.at WHERE owner = excluded.owner OR at < ?').run(owner, country, now, now - CLAIM_MS).changes > 0;
    },
    release(owner) { db.prepare('DELETE FROM claim WHERE owner = ?').run(owner); },
    claimedByOther: (owner, now = Date.now()) => db.prepare('SELECT country FROM claim WHERE owner <> ? AND at >= ?').get(owner, now - CLAIM_MS)?.country ?? null,
    markRadar(country, now = Date.now()) { db.prepare('INSERT OR REPLACE INTO radar VALUES (?, ?)').run(country, now); },
    lastRadar,
    useTerm(term, country, now = Date.now()) { db.prepare('INSERT OR REPLACE INTO terms VALUES (?, ?, ?)').run(term, country, now); },
    usedTerms: (country) => new Map(db.prepare('SELECT term, at FROM terms WHERE country = ?').all(country).map((r) => [r.term, r.at])),
    close: () => db.close(),
  };
}
