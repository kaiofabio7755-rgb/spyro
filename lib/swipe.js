// Anúncios salvos: data/swipe.json + mídias em data/media (os links do Facebook expiram).
import fs from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

export const isFacebookMedia = (value) => {
  try { const u = new URL(value); return u.protocol === 'https:' && !u.port && u.hostname.endsWith('.fbcdn.net'); } catch { return false; }
};

export function createSwipe(dir) {
  const file = path.join(dir, 'swipe.json');
  const mediaDir = path.join(dir, 'media');
  let items = null;
  let chain = Promise.resolve();
  const serial = (fn) => (chain = chain.catch(() => {}).then(fn));

  async function load() {
    if (items) return items;
    try { items = JSON.parse(await fs.readFile(file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; items = []; }
    return items;
  }
  async function save(next) {
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(`${file}.tmp`, JSON.stringify(next, null, 1));
    await fs.rename(`${file}.tmp`, file);
    items = next;
  }
  async function keep(url, name) {
    if (!isFacebookMedia(url)) return url;
    const target = path.join(mediaDir, name);
    try {
      const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await fs.mkdir(mediaDir, { recursive: true });
      await pipeline(Readable.fromWeb(res.body), createWriteStream(target));
      return `/media/${name}`;
    } catch (e) {
      console.error(`mídia não salva (${name}): ${e.message}`);
      await fs.rm(target, { force: true });
      return url;
    }
  }

  return {
    mediaDir,
    list: load,
    add: async (ad) => {
      if ((await load()).some((a) => a.id === ad.id)) return items;
      const media = await Promise.all(ad.media.slice(0, 10).map(async (m, i) => {
        const poster = m.poster && await keep(m.poster, `${ad.id}-${i}.jpg`);
        const url = m.type === 'video' ? await keep(m.url, `${ad.id}-${i}.mp4`) : m.url === m.poster ? poster : await keep(m.url, `${ad.id}-${i}-g.jpg`);
        return { type: m.type, url, poster };
      }));
      const pageAvatar = ad.pageAvatar && await keep(ad.pageAvatar, `${ad.id}-p.jpg`);
      return serial(async () => {
        if (!items.some((a) => a.id === ad.id)) await save([{ ...ad, media, pageAvatar, savedAt: Date.now() }, ...items]);
        return items;
      });
    },
    remove: (id) => serial(async () => {
      await load();
      if (!items.some((a) => a.id === id)) return items;
      await save(items.filter((a) => a.id !== id));
      for (const f of await fs.readdir(mediaDir).catch(() => [])) if (f.startsWith(`${id}-`)) await fs.rm(path.join(mediaDir, f), { force: true });
      return items;
    }),
  };
}
