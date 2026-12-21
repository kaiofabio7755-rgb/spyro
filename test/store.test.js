import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, groupOffers } from '../lib/store.js';

const ad = (id, d = {}) => ({ id, active: true, copies: 1, start: 100, pageId: 'p1', domain: 'oferta.com', ...d });

test('agrupa por domínio, somando cópias e páginas', () => {
  const [g] = groupOffers([ad('1', { copies: 3 }), ad('2', { pageId: 'p2', start: 50 })]);
  assert.deepEqual([g.ads, g.creatives, g.pages, g.oldest, g.top.id], [4, 2, 2, 50, '1']);
});
test('cópias do mesmo criativo contam uma vez e o total do anunciante é o teto', () => {
  const same = [ad('1', { group: 'g', copies: 4 }), ad('2', { group: 'g', copies: 4 }), ad('3')];
  assert.deepEqual(groupOffers(same).map((g) => [g.ads, g.creatives]), [[5, 2]]);
  assert.equal(groupOffers(same, new Map([['p1', 3]]))[0].score, 3);
});
test('domínio compartilhado separa por anunciante', () => {
  assert.equal(groupOffers([ad('1', { domain: 'api.whatsapp.com' }), ad('2', { domain: 'api.whatsapp.com', pageId: 'p2' })]).length, 2);
});
test('recoletar não duplica, respeita país e mínimo, e descarta antigos', () => {
  const s = createStore(':memory:');
  s.record([ad('velho', { domain: 'velha.com', copies: 9 })], 'BR', 0);
  const now = 8 * 86_400_000;
  s.record([ad('1', { copies: 5 })], 'BR', now);
  s.record([ad('1', { copies: 6 }), ad('2', { domain: 'x.com' })], 'BR', now);
  const r = s.scaled('BR', 5, now);
  assert.deepEqual(r.offers.map((o) => [o.domain, o.ads]), [['oferta.com', 6]]);
  assert.equal(r.total, 2);
  assert.equal(s.scaled('PT', 1, now).total, 0);
  s.close();
});
test('palavras: sem repetição por maiúsculas e removíveis', () => {
  const s = createStore(':memory:');
  s.addWord('fichas'); s.addWord('Fichas');
  assert.deepEqual(s.addWord('atlas'), ['fichas', 'atlas']);
  assert.deepEqual(s.removeWord('fichas'), ['atlas']);
  s.close();
});
