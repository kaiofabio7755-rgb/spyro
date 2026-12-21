import test from 'node:test';
import assert from 'node:assert/strict';
import { createRadar } from '../lib/radar.js';
import { poolFor, termsFor } from '../lib/terms.js';
import { createStore, groupOffers } from '../lib/store.js';

const ad = (id, d = {}) => ({ id, active: true, copies: 1, start: 100, pageId: 'p1', pageName: 'Loja', domain: 'oferta.com', ...d });

test('termos: palavras salvas primeiro, sem repetir, no idioma do país', () => {
  const t = termsFor('BR', ['Ebook', 'meu nicho']);
  assert.deepEqual(t.slice(0, 2).map((x) => x.toLowerCase()), ['ebook', 'meu nicho']);
  assert.equal(t.filter((x) => x.toLowerCase() === 'ebook').length, 1);
  assert.ok(poolFor('MX').includes('recetas')); assert.ok(poolFor('US').includes('templates')); assert.ok(poolFor('ALL').includes('recetas'));
});
test('rotação: rodadas seguidas não repetem termos até a lista acabar', () => {
  const store = createStore(':memory:'), seen = new Set(), size = new Set(poolFor('BR')).size;
  for (let run = 1; run * 20 <= size; run++) {
    for (const t of termsFor('BR', [], store.usedTerms('BR'))) { assert.ok(!seen.has(t), t); seen.add(t); store.useTerm(t, 'BR', run); }
  }
  assert.ok(seen.size >= 100);
  store.close();
});
test('nova: a primeira lista é a base; depois vale por 24 h', () => {
  const store = createStore(':memory:'), H = 3_600_000, now = 100 * 24 * H;
  const news = (t) => store.scaled('BR', 5, t).offers.filter((o) => o.isNew).map((o) => o.key);
  store.record([ad('1', { copies: 6 }), ad('2', { domain: 'cresce.com', copies: 2 })], 'BR', now);
  assert.deepEqual(news(now), []);
  store.markRadar('BR', now);
  assert.deepEqual(news(now), []);
  store.record([ad('2', { domain: 'cresce.com', copies: 9 })], 'BR', now + H);
  assert.deepEqual(news(now + H), ['d:cresce.com']);
  assert.deepEqual(news(now + 20 * H), ['d:cresce.com']);
  assert.deepEqual(news(now + 26 * H), []);
  store.close();
});
test('total do anunciante conta só para a oferta mais forte dele', () => {
  const g = groupOffers([ad('1', { copies: 3 }), ad('2', { domain: 'b.com' })], new Map([['p1', 90]]));
  assert.deepEqual(g.map((o) => [o.domain, o.score, o.total]), [['oferta.com', 90, 90], ['b.com', 1, null]]);
});
test('minera, confirma totais e não recomeça sozinho enquanto recente', async () => {
  const store = createStore(':memory:');
  let calls = 0;
  const radar = createRadar({ store, pause: 0, search: async (q, { onBatch }) => { calls++; onBatch([ad('1', { copies: 6 })]); return { count: q.pageId ? 63 : 1000 }; } });
  await radar.start('BR', true);
  assert.deepEqual(store.scaled('BR', 5).offers.map((o) => o.score), [63]);
  assert.equal(radar.state('BR').running, false);
  const n = calls;
  await radar.start('BR', true); assert.equal(calls, n);
  await radar.start('BR'); assert.ok(calls > n);
  store.close();
});
test('desiste após falhas seguidas e aceita parar', async () => {
  const store = createStore(':memory:');
  let calls = 0;
  const bad = createRadar({ store, pause: 0, search: async () => { calls++; throw new Error('limite'); } });
  await bad.start('BR');
  assert.equal(calls, 2); assert.equal(bad.state('BR').error, 'limite');
  const slow = createRadar({ store, pause: 0, search: (q, { signal }) => new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason))) });
  const p = slow.start('BR'); slow.stop(); await p;
  assert.deepEqual([slow.state('BR').running, slow.state('BR').error], [false, '']);
  store.close();
});
