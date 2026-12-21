import test from 'node:test';
import assert from 'node:assert/strict';
import { libraryUrl, searchTopic } from '../lib/miner.js';

const signal = new AbortController().signal;
/** Busca falsa: entrega ids próprios de cada parte. */
const fake = (calls, fail = () => false) => async ({ limit, sort, exact }, { onCount, seen }) => {
  const name = exact ? 'exata' : sort ?? 'padrao';
  calls.push([name, limit]);
  if (fail(name)) throw new Error(name);
  onCount(1000);
  const n = name === 'exata' ? Math.min(3, limit) : limit;
  for (let i = 0; i < n; i++) seen.add(name + i);
  return { count: 1000, total: n };
};
test('frase junta padrão, exata e relevância até completar', async () => {
  const calls = [], r = await searchTopic({ q: 'renda extra', limit: 100 }, { signal }, fake(calls));
  assert.deepEqual(calls, [['padrao', 50], ['exata', 40], ['relevance', 47]]); assert.equal(r.total, 100); assert.ok(r.complete);
});
test('palavra única usa padrão e relevância; uma parte pode falhar', async () => {
  const calls = [], r = await searchTopic({ q: 'moldes', limit: 100 }, { signal }, fake(calls, (n) => n === 'relevance'));
  assert.deepEqual(calls, [['padrao', 75], ['relevance', 25]]); assert.equal(r.total, 75); assert.ok(!r.complete);
  await assert.rejects(searchTopic({ q: 'moldes' }, { signal }, fake([], () => true)), /padrao/);
});
test('endereço da frase exata', () => assert.match(libraryUrl({ q: 'a b', exact: true }), /keyword_exact_phrase/));
