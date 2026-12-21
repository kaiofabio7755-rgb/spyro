// Regras dos filtros, sem depender da tela (testadas em test/filters.test.js).

export const defaults = () => ({ text: '', minDays: 0, maxDays: null, minCopies: 1, status: 'all', onlyWhats: false, blocked: [], hiddenPages: [], format: '' });

export function daysOf(ad, now = Date.now()) {
  if (!ad.start) return null;
  const end = ad.active ? now / 1000 : ad.end ?? ad.start;
  return Math.max(0, Math.floor((end - ad.start) / 86400));
}

const DESTINATIONS = [
  ['whats', /(^|\.)(whatsapp\.com|wa\.me)$/],
  ['insta', /(^|\.)(instagram\.com|ig\.me)$/],
  ['app', /(^|\.)(play\.google\.com|apps\.apple\.com|itunes\.apple\.com|onelink\.me|app\.link|adj\.st|adjust\.com)$/],
];
export function destinationOf(ad) {
  if (!ad.domain) return 'none';
  return DESTINATIONS.find(([, re]) => re.test(ad.domain))?.[0] ?? 'site';
}

export const formatOf = (ad) => (ad.media.length > 1 ? 'carousel' : ad.media[0]?.type ?? '');

const plain = (s) => (s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const STOP = new Set(['apenas', 'so', 'a', 'o', 'e', 'as', 'os', 'de', 'da', 'do', 'das', 'dos', 'em', 'no', 'na', 'nos', 'nas', 'para', 'pra', 'por', 'com', 'um', 'uma', 'the', 'of', 'for', 'and', 'to']);
const PRICE = /r\$\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:[.,](\d{2}))?(?!\d)/g;
/** "R$10,00" também encontra "R$ 10" e "10 reais", mas não "R$ 10,90" nem "R$ 100". */
function priceWord(whole, cents = '00') {
  const n = whole.replace(/\./g, '').replace(/\B(?=(\d{3})+$)/g, '\\.?');
  const value = `${n}${cents === '00' ? '(?:[.,]00)?' : `[.,]${cents}`}(?!\\d|[.,]\\d)`;
  return new RegExp(`r\\$\\s*${value}|(?<![\\d.,])${value}\\s*reais`, 'u');
}
const topicCache = new Map();
/** Uma expressão por palavra da pesquisa. Aceita singular e plural; palavra curta precisa bater inteira ("chá" não é "chave"). */
function topicWords(q) {
  if (topicCache.has(q)) return topicCache.get(q);
  const prices = [], rest = plain(q).replace(PRICE, (_, whole, cents) => { prices.push(priceWord(whole, cents)); return ' '; });
  const all = rest.match(/[\p{L}\p{N}]+/gu) ?? [], main = all.filter((w) => !STOP.has(w));
  const list = (main.length || prices.length ? main : all).map((w) => {
    const root = w.length > 3 ? w.replace(/s$/, '') : w;
    return new RegExp(`(?<![\\p{L}\\p{N}])${root}${root.length > 4 ? '' : 's?(?![\\p{L}\\p{N}])'}`, 'u');
  });
  list.push(...prices);
  topicCache.set(q, list);
  return list;
}
/** 2: a pesquisa aparece em destaque. 1: aparece no resto do anúncio. 0: não aparece no texto (pode estar só na imagem ou no vídeo). */
export function relevance(ad, q) {
  const words = topicWords(q), has = (parts) => { const hay = plain(parts.join(' ')); return words.every((re) => re.test(hay)); };
  if (!words.length) return 2;
  if (has([ad.title, ad.pageName, (ad.text ?? '').slice(0, 150)])) return 2;
  return has([ad.text, ad.title, ad.description, ad.pageName, (ad.domain ?? '').replace(/[.-]/g, ' ')]) ? 1 : 0;
}

/** Grande marca que não foi pesquisada pelo nome. */
export const strayBrand = (ad, q) => !!ad.brand && !topicWords(q).every((re) => re.test(plain(ad.pageName)));

/** Tudo menos o formato, que é aplicado depois para os contadores de cada formato ficarem certos. */
export function matches(ad, f, now) {
  const d = daysOf(ad, now) ?? 0, dest = destinationOf(ad);
  if (d < f.minDays || (f.maxDays != null && d > f.maxDays)) return false;
  if (ad.copies < f.minCopies) return false;
  if (f.status !== 'all' && ad.active !== (f.status === 'active')) return false;
  if (f.onlyWhats ? dest !== 'whats' : f.blocked.includes(dest)) return false;
  if (f.hiddenPages.includes(ad.pageId)) return false;
  const words = plain(f.text).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = plain([ad.text, ad.title, ad.description, ad.pageName, ad.domain].join(' '));
  return words.every((w) => hay.includes(w));
}

/** Um máximo menor que o mínimo esconderia tudo: nesse caso fica sem máximo. */
export const fixRange = (f) => { if (f.maxDays != null && f.maxDays < Math.max(1, f.minDays)) f.maxDays = null; return f; };

export function activeCount(f) {
  return [f.text.trim(), f.minDays > 0, f.maxDays != null, f.minCopies > 1, f.status !== 'all', f.onlyWhats, f.format, f.hiddenPages.length].filter(Boolean).length + f.blocked.length;
}
