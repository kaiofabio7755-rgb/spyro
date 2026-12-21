import test from 'node:test';
import assert from 'node:assert/strict';
import { isBrand } from '../lib/brands.js';
import { createStore } from '../lib/store.js';

const b = (pageName, domain = '') => isBrand({ pageName, domain });

test('reconhece marcas por nome e por site', () => {
  for (const a of [['Shopee', 'shopee.com.br'], ['O Boticário', 'x.com.br'], ['SHEIN HOME', 'm.shein.com'], ['C6 Bank', 'itunes.apple.com'], ['Ton', 'rendaextra.ton.com.br'], ['Qualquer', 'emprestimo.c6bank.com.br'], ['Google', 'gemini.google.com']]) assert.ok(b(...a), a[0]);
});
test('não esconde infoprodutos, afiliados nem aplicativos comuns', () => {
  for (const a of [['Achadinhos da Loe', 's.shopee.com.br'], ['PDF Reader', 'play.google.com'], ['Tony Cursos', 'tony.com.br'], ['Naturalmente Leve', 'leve.com'], ['On Fire Treinos', 'fire.com'], ['Mateus', 'falsashopee.com.br'], ['Sem link', '']]) assert.ok(!b(...a), a[0]);
});
test('marca é sinalizada na lista e não gasta conferência de total', () => {
  const s = createStore(':memory:');
  const ad = (id, pageId, pageName, domain) => ({ id, active: true, copies: 6, start: 1, pageId, pageName, domain });
  s.record([ad('1', 'p1', 'Shopee', 'shopee.com.br'), ad('2', 'p2', 'Moldes', 'moldes.com')], 'BR');
  assert.deepEqual(s.scaled('BR', 5).offers.map((o) => [o.domain, o.brand]).sort(), [['moldes.com', false], ['shopee.com.br', true]]);
  assert.deepEqual(s.unconfirmed('BR', 10).map((p) => p.id), ['p2']);
  s.close();
});
