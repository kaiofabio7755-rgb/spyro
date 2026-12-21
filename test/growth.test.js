import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, growthOf } from '../lib/store.js';
import { createRadar } from '../lib/radar.js';
import { kindOf } from '../lib/kind.js';

const D = 86_400_000, T = new Date(2026, 11, 1, 12).getTime();
const ad = (id, d = {}) => ({ id, active: true, copies: 1, start: 100, pageId: 'p1', pageName: 'Loja', domain: 'oferta.com', ...d });
const points = (...list) => list.map(([d, total]) => ({ day: `2026-12-${String(d).padStart(2, '0')}`, total }));

test('crescimento: compara com 7 dias antes, ou com o que houver', () => {
  const g = (...l) => { const r = growthOf(points(...l)); return [r.delta, r.days]; };
  assert.equal(growthOf(undefined), null);
  assert.deepEqual(g([1, 50]), [null, 0]);
  assert.deepEqual(g([1, 50], [4, 80]), [30, 3]);
  assert.deepEqual(g([1, 10], [5, 50], [8, 70], [12, 40]), [-10, 7]);
  assert.deepEqual(g([1, 10], [9, 25]), [15, 8]);
});
test('histórico: um ponto por dia, valendo a última medição', () => {
  const s = createStore(':memory:');
  s.record([ad('1', { copies: 5 })], 'BR', T);
  s.setTotal('p1', 'BR', 50, T); s.setTotal('p1', 'BR', 60, T + 1000);
  assert.deepEqual([s.scaled('BR', 1, T).offers[0].growth.delta, s.scaled('BR', 1, T).offers[0].growth.trend.length], [null, 1]);
  s.setTotal('p1', 'BR', 90, T + 2 * D);
  const { growth } = s.scaled('BR', 1, T + 2 * D).offers[0];
  assert.deepEqual([growth.delta, growth.days, growth.trend.map((p) => p[1])], [30, 2, [60, 90]]);
  assert.equal(s.scaled('PT', 1, T).offers.length, 0);
  s.close();
});
test('medição: quem já tem histórico tem vaga garantida, sem barrar ofertas novas', () => {
  const s = createStore(':memory:'), now = T + 2 * D;
  for (let i = 0; i < 20; i++) s.record([ad(`n${i}`, { pageId: `n${i}`, domain: `n${i}.com`, copies: 9 })], 'BR', now);
  for (let i = 0; i < 20; i++) { s.record([ad(`v${i}`, { pageId: `v${i}`, domain: `v${i}.com` })], 'BR', now); s.setTotal(`v${i}`, 'BR', 100 + i, T); }
  const ids = s.unconfirmed('BR', 10, now).map((p) => p.id);
  assert.deepEqual([ids.length, ids.filter((i) => i[0] === 'v').length, ids[0]], [10, 6, 'v19']);
  assert.equal(new Set(s.unconfirmed('BR', 100, now).map((p) => p.id)).size, 40);
  s.close();
});
test('só um processo minera por vez, e reserva abandonada expira', async () => {
  const s = createStore(':memory:');
  assert.equal(s.claim('tarefa', 'BR'), true);
  let calls = 0;
  const r = createRadar({ store: s, pause: 0, search: async () => { calls++; return { count: 1 }; } });
  await r.start('BR');
  assert.deepEqual([calls, r.state('BR').background], [0, 'BR']);
  s.claim('tarefa', 'BR', Date.now() - 600_000);
  await r.start('BR');
  assert.ok(calls > 0); assert.equal(s.claimedByOther('x'), null);
  s.close();
});
test('tipo da oferta', () => {
  const k = (d) => kindOf({ pageCategories: [], ...d });
  assert.equal(k({ domain: 'x.vercel.app', title: 'Atlas Visual em PDF' }), 'info');
  assert.equal(k({ domain: 'wa.me', text: 'Apostila completa com acesso imediato' }), 'info');
  assert.equal(k({ domain: 'play.google.com', title: 'PDF Reader' }), 'app');
  assert.equal(k({ domain: 'tenis.com.br', text: 'Frete grátis, todos os tamanhos', cta: 'Comprar agora' }), 'shop');
  assert.equal(k({ domain: 'fb.me', title: 'Visite a igreja no domingo', pageCategories: ['Organization'] }), 'other');
  assert.equal(k({ domain: '' }), 'other');
});
