import test from 'node:test';
import assert from 'node:assert/strict';
import { activeCount, defaults, destinationOf, formatOf, matches, relevance } from '../public/filters.js';

const DAY = 86400, now = 100 * DAY * 1000;
const ad = (d = {}) => ({ active: true, start: 90 * DAY, end: null, copies: 2, pageId: '1', pageName: 'Loja', domain: 'a.com', text: 'Diagnóstico Rápido', media: [{ type: 'video' }], ...d });
const ok = (f, d) => matches(ad(d), { ...defaults(), ...f }, now);

test('dias mínimo e máximo são inclusivos', () => {
  assert.ok(ok({ minDays: 10, maxDays: 10 }));
  assert.ok(!ok({ minDays: 11 })); assert.ok(!ok({ maxDays: 9 })); assert.ok(!ok({ maxDays: 0 }));
});
test('anúncio inativo conta os dias até sair do ar', () => assert.ok(ok({ maxDays: 2 }, { active: false, end: 92 * DAY })));
test('número de anúncios e status', () => {
  assert.ok(ok({ minCopies: 2 })); assert.ok(!ok({ minCopies: 3 }));
  assert.ok(ok({ status: 'active' })); assert.ok(!ok({ status: 'inactive' }));
});
test('texto ignora acentos e exige todas as palavras', () => {
  assert.ok(ok({ text: 'rapido DIAGNOSTICO' })); assert.ok(!ok({ text: 'diagnostico lento' }));
});
test('destinos e bloqueios', () => {
  assert.deepEqual(['api.whatsapp.com', 'instagram.com', 'play.google.com', '', 'notinstagram.com'].map((domain) => destinationOf({ domain })), ['whats', 'insta', 'app', 'none', 'site']);
  assert.ok(!ok({ blocked: ['none'] }, { domain: '' })); assert.ok(ok({ blocked: ['none'] }));
  assert.ok(!ok({ onlyWhats: true })); assert.ok(ok({ onlyWhats: true }, { domain: 'wa.me' }));
});
test('anunciante oculto, formato e contagem de filtros', () => {
  assert.ok(!ok({ hiddenPages: ['1'] }));
  assert.equal(formatOf(ad({ media: [{}, {}] })), 'carousel'); assert.equal(formatOf(ad({ media: [] })), '');
  assert.equal(activeCount(defaults()), 0);
  assert.equal(activeCount({ ...defaults(), maxDays: 0, blocked: ['app', 'none'] }), 3);
});
test('relevância: a pesquisa precisa aparecer no anúncio', () => {
  const r = (q, d) => relevance(ad({ text: '', ...d }), q);
  assert.equal(r('atividades', { text: 'Kit com 500 ATIVIDADES prontas' }), 2);
  assert.equal(r('atividades', { title: 'Atividade infantil' }), 2);
  assert.equal(r('atividades', { text: `${'x '.repeat(100)}atividades` }), 1);
  assert.equal(r('atividades', { pageName: 'C6 Bank', text: 'Tenha um cartão completo' }), 0);
  assert.equal(r('chá para emagrecer', { text: 'Chás que ajudam a emagrecer' }), 2);
  assert.equal(r('chá', { text: 'A chave do sucesso' }), 0);
  assert.equal(r('renda extra', { text: 'Tenha renda hoje' }), 0);
  assert.equal(r('c++ (', { text: 'nada' }), 0); assert.equal(r('', {}), 2);
});
test('relevância: grande marca só aparece quando foi pesquisada', () => {
  const nike = { brand: true, pageName: 'Shopee', text: 'atividades na Shopee' };
  assert.equal(relevance(ad(nike), 'atividades'), 0); assert.equal(relevance(ad(nike), 'shopee'), 2);
});
