// Converte o JSON da Biblioteca de Anúncios em objetos simples para a interface.

export function httpUrl(value) {
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    // Links externos às vezes vêm embrulhados em l.facebook.com/l.php?u=...
    if (/^lm?\.facebook\.com$/.test(u.hostname) && u.searchParams.get('u')) return httpUrl(u.searchParams.get('u'));
    return u.href;
  } catch { return null; }
}

const isTemplate = (t) => /\{\{.+?\}\}/.test(t);
const firstText = (...list) => list.find((t) => typeof t === 'string' && t.trim() && !isTemplate(t))?.trim() ?? '';

function mediaOf(s) {
  const out = [];
  const add = (m) => {
    const video = httpUrl(m.video_hd_url) || httpUrl(m.video_sd_url);
    const image = httpUrl(m.video_preview_image_url) || httpUrl(m.resized_image_url) || httpUrl(m.original_image_url);
    if (video) out.push({ type: 'video', url: video, poster: image });
    else if (image) out.push({ type: 'image', url: httpUrl(m.original_image_url) || image, poster: image });
  };
  for (const key of ['videos', 'images', 'cards', 'extra_videos', 'extra_images']) (s[key] ?? []).forEach(add);
  return out;
}

export function normalizeAd(raw) {
  const s = raw.snapshot ?? {};
  const card = s.cards?.[0] ?? {};
  const link = httpUrl(s.link_url) || (s.cards ?? []).map((c) => httpUrl(c.link_url)).find(Boolean) || null;
  return {
    id: String(raw.ad_archive_id),
    active: raw.is_active !== false,
    start: raw.start_date ?? null,
    end: raw.end_date ?? null,
    copies: raw.collation_count || 1,
    group: raw.collation_id ? String(raw.collation_id) : null, // anúncios com o mesmo criativo dividem este id
    platforms: raw.publisher_platform ?? [],
    pageId: String(raw.page_id ?? s.page_id ?? ''),
    pageName: raw.page_name || s.page_name || 'Anunciante',
    pageUrl: httpUrl(s.page_profile_uri),
    pageAvatar: httpUrl(s.page_profile_picture_url),
    pageLikes: s.page_like_count ?? null,
    pageCategories: s.page_categories ?? [],
    text: firstText(s.body?.text, card.body),
    title: firstText(s.title, card.title),
    description: firstText(s.link_description, card.link_description),
    cta: firstText(s.cta_text, card.cta_text),
    link,
    domain: link ? new URL(link).hostname.replace(/^www\./, '') : '',
    media: mediaOf(s),
  };
}

// Percorre a árvore em vez de depender do caminho exato, que o Facebook muda com frequência.
export function extract(json) {
  const ads = [];
  let count = null;
  const stack = [json];
  while (stack.length) {
    const node = stack.pop();
    if (!node || typeof node !== 'object') continue;
    if (node.ad_archive_id && node.snapshot) { ads.push(normalizeAd(node)); continue; }
    const c = node.search_results_connection?.count;
    if (typeof c === 'number') count = c;
    const children = Object.values(node);
    for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
  }
  return { ads, count };
}

// Respostas GraphQL podem trazer vários JSONs, um por linha.
export function extractText(text) {
  const result = { ads: [], count: null };
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let json;
    try { json = JSON.parse(line.replace(/^for \(;;\);/, '')); } catch { continue; }
    const part = extract(json);
    result.ads.push(...part.ads);
    result.count ??= part.count;
  }
  return result;
}
