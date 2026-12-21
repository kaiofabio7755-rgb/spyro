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

export function activeCount(f) {
  return [f.text.trim(), f.minDays > 0, f.maxDays != null, f.minCopies > 1, f.status !== 'all', f.onlyWhats, f.format, f.hiddenPages.length].filter(Boolean).length + f.blocked.length;
}
