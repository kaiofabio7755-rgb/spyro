import test from 'node:test';
import assert from 'node:assert/strict';
import { extractText, httpUrl, normalizeAd } from '../lib/parse.js';
import { isFacebookMedia } from '../lib/swipe.js';
import { libraryUrl } from '../lib/miner.js';

const raw = (id, snapshot = {}) => ({ ad_archive_id: id, page_id: '9', page_name: 'Loja', start_date: 1, collation_count: 3, publisher_platform: ['FACEBOOK'], snapshot });
const wrap = (ads, count) => JSON.stringify({ data: { search_results_connection: { count, edges: ads.map((a) => ({ node: { collated_results: [a] } })) } } });

test('extrai anúncios em ordem, contagem e ignora linhas inválidas', () => {
  const r = extractText(`${wrap([raw('1'), raw('2')], 42)}\nlixo\n${wrap([raw('3')])}`);
  assert.deepEqual(r.ads.map((a) => a.id), ['1', '2', '3']);
  assert.equal(r.count, 42);
});
test('contagem zero não vira nula', () => assert.equal(extractText(wrap([], 0)).count, 0));
test('usa o cartão quando o texto principal é um modelo dinâmico', () => {
  const a = normalizeAd(raw('1', { body: { text: '{{product.brand}}' }, cards: [{ body: 'Texto', link_url: 'https://www.a.com/x', original_image_url: 'https://x.fbcdn.net/a.jpg' }] }));
  assert.equal(a.text, 'Texto'); assert.equal(a.domain, 'a.com'); assert.equal(a.media[0].type, 'image'); assert.equal(a.copies, 3);
});
test('URLs: desembrulha o Facebook e recusa esquemas perigosos', () => {
  assert.equal(httpUrl('https://l.facebook.com/l.php?u=https%3A%2F%2Fa.com%2F'), 'https://a.com/');
  assert.equal(httpUrl('javascript:alert(1)'), null); assert.equal(httpUrl(null), null);
});
test('mídia: só aceita o CDN do Facebook', () => {
  assert.ok(isFacebookMedia('https://video.x.fbcdn.net/a')); assert.ok(!isFacebookMedia('https://evilfbcdn.net/a')); assert.ok(!isFacebookMedia('http://localhost/'));
});
test('monta a URL por palavra e por anunciante', () => {
  assert.match(libraryUrl({ q: 'a b' }), /q=a\+b/); assert.match(libraryUrl({ pageId: '9' }), /view_all_page_id=9/);
});
