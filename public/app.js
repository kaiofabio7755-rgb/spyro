import { activeCount, daysOf as days, defaults, fixRange, formatOf, matches, relevance, strayBrand } from './filters.js';

const $ = (id) => document.getElementById(id);
const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>',
  flame: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-4 2-5 0 2 1 3 2 3 1-3 0-6 2-9z"/>',
  reset: '<path d="M4 4v6h6M4.500 10A8 8 0 1 1 4 13"/>',
  sliders: '<path d="M4 7h9m5 0h2M4 17h2m5 0h9"/><circle cx="15.500" cy="7" r="2.500"/><circle cx="8.500" cy="17" r="2.500"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',
  video: '<rect x="2" y="6" width="13" height="12" rx="2"/><path d="m15 11 6-4v10l-6-4z"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.500"/><path d="m4 18 6-5 4 3 3-2 4 3"/>',
  stack: '<rect x="3" y="7" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/>',
  play: '<path d="M8 5v14l11-7z" fill="currentColor"/>',
  FACEBOOK: '<path d="M14 21v-8h3l.5-4H14V7c0-1.2.5-2 2-2h2V2h-3c-3 0-5 2-5 5v2H7v4h3v8"/>',
  INSTAGRAM: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17 7h.01"/>',
  MESSENGER: '<path d="M12 3c-5 0-9 3.500-9 8.300 0 2.500 1.200 4.700 3 6.200V21l3-1.700c1 .3 2 .4 3 .4 5 0 9-3.600 9-8.400S17 3 12 3zM7 13l4-3 2 2 4-3"/>',
  AUDIENCE_NETWORK: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',
  WHATSAPP: '<path d="m3 21 1.500-5A9 9 0 1 1 8 19.500zM9 8c0 4 3 7 7 7"/>',
  THREADS: '<circle cx="12" cy="12" r="4"/><path d="M16 8v5c0 3 5 3 5-1a9 9 0 1 0-4 7"/>',
};
const PLATFORM = { FACEBOOK: 'Facebook', INSTAGRAM: 'Instagram', MESSENGER: 'Messenger', AUDIENCE_NETWORK: 'Audience Network', WHATSAPP: 'WhatsApp', THREADS: 'Threads' };
const COUNTRIES = { BR: 'Brasil', PT: 'Portugal', US: 'Estados Unidos', MX: 'México', AR: 'Argentina', CO: 'Colômbia', CL: 'Chile', PE: 'Peru', ES: 'Espanha', FR: 'França', IT: 'Itália', DE: 'Alemanha', GB: 'Reino Unido', CA: 'Canadá', AU: 'Austrália', IN: 'Índia', ALL: 'Todos os países' };

// Todo texto de anúncio entra como nó de texto, nunca como HTML.
function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'class') n.className = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat().filter((k) => k != null && k !== false));
  return n;
}
function icon(name) {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
  return t.content.firstChild;
}
document.querySelectorAll('[data-icon]').forEach((n) => n.prepend(icon(n.dataset.icon)));

const store = {
  get(k, d) { try { return JSON.parse(localStorage[k]) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage[k] = JSON.stringify(v); } catch { /* armazenamento bloqueado */ } },
};
const nf = new Intl.NumberFormat('pt-BR');
const plural = (n, one, many) => `${nf.format(n)} ${n === 1 ? one : many}`;
const daysLabel = (ad) => { const d = days(ad); return d == null ? '—' : d === 0 ? 'Hoje' : plural(d, 'dia', 'dias'); };
const newTab = (d) => ({ id: crypto.randomUUID(), q: '', country: 'BR', pageId: '', name: '', status: 'active', ...d, ads: [], count: null, state: 'idle', error: '', source: null });

let toastTimer;
function toast(msg) {
  $('toast').textContent = msg;
  $('toast').classList.add('on');
  // Um dialog aberto fica acima de tudo: o aviso precisa estar dentro dele.
  ($('detail').open ? $('detail') : document.body).append($('toast'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), 2600);
}
const toastNode = $('toast');
async function api(url, opts) {
  const r = await fetch(url, opts);
  const b = await r.json();
  if (!r.ok) throw new Error(b.message);
  return b;
}

let homeStatus = 'active'; // status escolhido na tela inicial, antes de pesquisar
let homeOpen = store.get('homeFilters', false);
let tabs = store.get('tabs', []).map(newTab);
let current = null;
let view = 'discover'; // discover | scaled | swipe
let saved = [];
let words = [];
const persist = () => store.set('tabs', tabs.map(({ q, country, pageId, name, status }) => ({ q, country, pageId, name, status })));

// ---------- busca ----------
function stop(tab) {
  tab.source?.close();
  tab.source = null;
  if (tab.state === 'running') tab.state = 'stopped';
}

function run(tab) {
  if (tabs.filter((t) => t !== tab && t.state === 'running').length >= 4) { render(); toast('Já há 4 buscas em andamento. Pare uma delas.'); return false; }
  stop(tab);
  dropCards(tab.id);
  Object.assign(tab, { ads: [], count: null, state: 'running', error: '' });
  const p = new URLSearchParams({ country: tab.country, status: tab.status, limit: $('limit').value });
  if (tab.pageId) p.set('pageId', tab.pageId); else p.set('q', tab.q);
  const src = (tab.source = new EventSource(`/api/search?${p}`));
  const end = (state, error = '') => {
    src.close();
    if (tab.source !== src) return;
    Object.assign(tab, { source: null, state, error });
    render();
  };
  src.addEventListener('count', (e) => { tab.count = JSON.parse(e.data).count; render(); });
  src.addEventListener('ads', (e) => { tab.ads.push(...JSON.parse(e.data)); render(); });
  src.addEventListener('done', () => end('done'));
  src.addEventListener('fail', (e) => end('error', JSON.parse(e.data).message));
  src.onerror = () => end('error', 'A conexão com o Spyro caiu. Confira se a janela do servidor está aberta.');
  persist();
  render();
  return true;
}

const atHome = () => view === 'discover' && !current;
function openTab(data) {
  if (atHome()) {
    data = { ...data, status: homeStatus };
    Object.assign(filters, { text: '', hiddenPages: [] }); // são da lista anterior e não aparecem na tela inicial
  }
  let tab = tabs.find((t) => t.country === data.country && (data.pageId ? t.pageId === data.pageId : !t.pageId && t.q.toLowerCase() === data.q.toLowerCase()));
  if (!tab) { tab = newTab(data); tabs.push(tab); }
  if (data.status) tab.status = data.status;
  select(tab);
  run(tab);
  scrollTo(0, 0);
}
function select(tab) {
  current = tab;
  view = 'discover';
  $('q').value = tab ? tab.name || tab.q : '';
  if (tab) $('country').value = tab.country;
  render();
}

// ---------- lista ----------
const filters = { ...defaults(), blocked: store.get('blocked', []) }; // os bloqueios valem para as próximas buscas
let onTopic = store.get('inText', false); // só anúncios com a palavra pesquisada no texto
let noBrands = store.get('noBrands', true);
const score = (a) => (view === 'swipe' || !current?.q ? 2 : relevance(a, current.q));
const listAds = () => (view === 'swipe' ? saved : (current?.ads ?? []).filter((a) => (!onTopic || score(a) > 0) && !(noBrands && current.q && strayBrand(a, current.q))));
function setTopic(on) { onTopic = on; store.set('inText', on); render(); }
function setBrands(on) { noBrands = on; store.set('noBrands', on); render(); }
const passing = () => listAds().filter((a) => matches(a, view === 'swipe' ? filters : { ...filters, status: 'all' }));

const wide = matchMedia('(min-width:1001px)');
let sideOpen = wide.matches && store.get('side', true);
function toggleSide(open = !sideOpen) { sideOpen = open; if (wide.matches) store.set('side', open); render(); }

function clearFilters() {
  Object.assign(filters, defaults());
  store.set('blocked', []);
}
function setStatus(value) {
  if (atHome()) { homeStatus = value; return render(); }
  if (view === 'swipe') { filters.status = value; return render(); }
  if (!current || current.status === value) return render();
  const before = current.status;
  current.status = value;
  if (!run(current)) { current.status = before; render(); } // o status muda a própria busca na Biblioteca
}

function visibleAds(pass) {
  const list = listAds();
  const out = pass.filter((a) => !filters.format || formatOf(a) === filters.format);
  const perPage = {};
  for (const a of list) perPage[a.pageId] = (perPage[a.pageId] ?? 0) + 1;
  const by = {
    days: (a, b) => days(b) - days(a),
    new: (a, b) => b.start - a.start,
    copies: (a, b) => b.copies - a.copies,
    page: (a, b) => perPage[b.pageId] - perPage[a.pageId] || a.pageId.localeCompare(b.pageId),
  }[$('sort').value];
  return out.sort(by ?? ((a, b) => score(b) - score(a)));
}

const img = (src, props) => el('img', { src, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onerror: (e) => { e.target.style.visibility = 'hidden'; }, ...props });
const avatar = (ad) => (ad.pageAvatar ? img(ad.pageAvatar, { class: 'avatar' }) : el('span', { class: 'avatar' }));
const plats = (ad) => el('span', { class: 'plats' }, ad.platforms.filter((p) => PLATFORM[p]).map((p) => el('span', { title: PLATFORM[p], role: 'img', 'aria-label': PLATFORM[p] }, icon(p))));
const isSaved = (id) => saved.some((a) => a.id === id);

const big = (value, unit) => el('div', { class: 'big' }, el('b', {}, value), el('small', {}, unit));
function daysParts(ad) {
  const d = days(ad);
  if (d == null) return ['—', 'sem data'];
  return d === 0 ? ['Hoje', 'no ar'] : [nf.format(d), d === 1 ? 'dia no ar' : 'dias no ar'];
}
const mark = () => { const t = document.createElement('template'); t.innerHTML = '<svg class="mark" aria-hidden="true"><use href="#mark"/></svg>'; return t.content.firstChild; };

function card(ad) {
  const m = ad.media[0];
  return el('article', { class: `card ${ad.copies > 1 ? 'multi' : ''}` },
    el('div', { class: 'head' }, avatar(ad), el('div', { class: 'id' }, el('strong', { title: ad.pageName }, ad.pageName), el('span', { class: `live ${ad.active ? 'yes' : ''}` }, ad.active ? 'Ativo' : 'Inativo')),
      el('button', { class: 'save', 'aria-label': 'Salvar no Swipe', onclick: () => toggleSave(ad) }, icon('bookmark'))),
    el('div', { class: 'metric' }, big(...daysParts(ad)), plats(ad)),
    el('button', { class: 'open', onclick: () => detail(ad) },
      el('span', { class: 'txt' }, ad.text || ad.title || 'Anúncio sem texto'),
      el('span', { class: 'more' }, 'Ver detalhes'),
      ad.copies > 1 && el('span', { class: 'copies', title: `${ad.copies} anúncios usam esse criativo e esse texto` }, el('b', {}, `${nf.format(ad.copies)} anúncios`), ' • usam esse criativo e esse texto'),
      el('span', { class: 'thumb' },
        m?.poster ? img(m.poster) : el('span', { class: 'none' }, m ? 'Vídeo' : 'Sem mídia'),
        m?.type === 'video' && el('span', { class: 'play' }, icon('play')))),
    el('div', { class: 'foot' }, el('span', { title: ad.domain }, ad.domain || 'Sem link'), el('span', {}, ad.cta)));
}

const cards = new Map(); // reaproveita os cards para as imagens não piscarem durante a coleta
function dropCards(prefix) { for (const k of cards.keys()) if (k.startsWith(prefix)) cards.delete(k); }
function renderGrid(ads) {
  const scope = view === 'swipe' ? 'swipe' : current?.id;
  const wanted = ads.map((ad) => {
    const key = `${scope}:${ad.id}`;
    if (!cards.has(key)) cards.set(key, card(ad));
    const node = cards.get(key);
    node.querySelector('.save').setAttribute('aria-pressed', String(isSaved(ad.id)));
    return node;
  });
  const grid = $('grid');
  wanted.forEach((n, i) => { if (grid.children[i] !== n) grid.insertBefore(n, grid.children[i] ?? null); });
  while (grid.children.length > wanted.length) grid.lastChild.remove();
}

function renderTabs() {
  $('tabs').replaceChildren(...tabs.map((t) => {
    const on = t === current && view === 'discover', label = t.name || t.q;
    return el('div', { class: `tab ${on ? 'on' : ''}` },
      el('button', { onclick: () => select(t), 'aria-current': on ? 'true' : null },
        el('span', { class: 'cc' }, t.country), el('span', { class: 'name', title: label }, label), el('span', { class: 'num' }, String(t.ads.length)),
        t.state === 'running' && el('span', { class: 'spin', role: 'img', 'aria-label': 'Buscando' })),
      el('button', { 'aria-label': `Fechar aba ${label}`, onclick: () => closeTab(t) }, icon('x')));
  }));
}
function closeTab(t) {
  stop(t);
  dropCards(t.id);
  const i = tabs.indexOf(t);
  tabs.splice(i, 1);
  persist();
  if (t === current) { const keep = view; select(tabs[Math.min(i, tabs.length - 1)] ?? null); view = keep; }
  render();
}

// Com outro texto digitado, o botão volta a buscar (em nova aba) em vez de parar a busca atual.
const canStop = () => view === 'discover' && current?.state === 'running' && $('q').value.trim() === (current.name || current.q);
function renderGo() { $('go').textContent = canStop() ? 'Parar' : 'Pesquisar'; }

const setValue = (id, v) => { if (document.activeElement !== $(id)) $(id).value = v ?? ''; };
let pagesKey = '';
// Os mesmos controles servem à tela inicial e à lateral dos resultados.
function placeFilters(home) {
  if (home === $('homeFilters').contains($('rules'))) return;
  if (home) { $('homeFormat').append($('formats')); $('homeFilters').prepend($('rules')); $('rules').after($('homeFormat')); } else { $('pages').before($('rules')); $('sort').before($('formats')); }
}
function renderSide(pass) {
  const home = atHome();
  placeFilters(home);
  $('options').hidden = !home;
  $('homeFilters').hidden = !home || !homeOpen;
  $('toggleHome').setAttribute('aria-expanded', String(homeOpen));
  const chosen = activeCount({ ...filters, text: '', hiddenPages: [], status: 'all' }) + (homeStatus !== 'active' ? 1 : 0);
  $('homeCount').textContent = chosen || '';
  $('resetHome').disabled = !chosen;
  const noAds = view === 'swipe' && !saved.length, side = sideOpen && !noAds; // sem nada salvo não há o que filtrar
  $('toggleSide').hidden = noAds;
  $('results').classList.toggle('closed', !side);
  $('side').hidden = $('scrim').hidden = !side;
  document.body.classList.toggle('drawer', side && !wide.matches && !$('results').hidden);
  $('applySide').firstChild.textContent = `Ver ${plural(visibleAds(pass).length, 'anúncio', 'anúncios')}`;
  $('toggleSide').setAttribute('aria-expanded', String(sideOpen));
  const n = activeCount({ ...filters, format: '', status: view === 'swipe' ? filters.status : 'all' }) + (view !== 'swipe' && current && current.status !== 'active' ? 1 : 0);
  $('filterCount').textContent = n || '';
  setValue('fText', filters.text);
  setValue('fMin', filters.minDays);
  setValue('fMax', filters.maxDays);
  setValue('fCopies', filters.minCopies);
  $('fStatus').value = view === 'swipe' ? filters.status : current?.status ?? homeStatus;
  $('fWhats').checked = filters.onlyWhats;
  $('fTopic').checked = onTopic;
  $('fBrands').checked = noBrands;
  $('topicBox').hidden = view === 'swipe' || (!home && !current?.q);
  document.querySelectorAll('[data-block]').forEach((b) => {
    const on = filters.blocked.includes(b.dataset.block);
    b.setAttribute('aria-pressed', String(on));
    b.querySelector('small').textContent = on ? 'Bloqueado' : 'Visível';
  });
  document.querySelectorAll('[data-format]').forEach((b) => {
    b.setAttribute('aria-pressed', String(filters.format === b.dataset.format));
    b.querySelector('i').textContent = b.dataset.format ? pass.filter((a) => formatOf(a) === b.dataset.format).length : pass.length;
  });

  const pages = new Map();
  for (const a of listAds()) { const p = pages.get(a.pageId) ?? { id: a.pageId, name: a.pageName, n: 0 }; p.n++; pages.set(a.pageId, p); }
  const rows = [...pages.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  $('pagesCount').textContent = rows.length;
  const key = JSON.stringify([rows, filters.hiddenPages]);
  if (key === pagesKey) return;
  pagesKey = key;
  const focused = document.activeElement?.dataset?.page, top = $('pagelist').scrollTop;
  $('pagelist').replaceChildren(...rows.map((p) => {
    const box = el('input', { type: 'checkbox', 'data-page': p.id, onchange: (e) => {
      filters.hiddenPages = e.target.checked ? filters.hiddenPages.filter((x) => x !== p.id) : [...filters.hiddenPages, p.id];
      render();
    } });
    box.checked = !filters.hiddenPages.includes(p.id);
    return el('label', { title: p.name }, box, el('span', {}, p.name), el('i', {}, String(p.n)));
  }));
  $('pagelist').scrollTop = top;
  if (focused) [...$('pagelist').querySelectorAll('input')].find((x) => x.dataset.page === focused)?.focus({ preventScroll: true });
}

function render() {
  renderTabs();
  const home = atHome();
  document.body.dataset.view = home ? 'home' : view;
  $('finder').hidden = view !== 'discover';
  $('hero').hidden = $('words').hidden = !home;
  $('lead').hidden = !home;
  $('hot').hidden = !home || !hots.length;
  $('scaled').hidden = view !== 'scaled';
  document.title = `Spyro | ${view === 'scaled' ? 'Ofertas Escaladas' : view === 'swipe' ? 'Swipe' : current ? current.name || current.q : 'Descobrir'}`;
  $('results').hidden = view === 'scaled' || home;
  $('tabsrow').hidden = !tabs.length || view !== 'discover';
  document.querySelectorAll('[data-nav]').forEach((b) => b.setAttribute('aria-current', b.dataset.nav === view ? 'page' : 'false'));
  renderWords();
  const showSwipe = view === 'swipe';
  const t = current, pass = view === 'scaled' ? [] : passing(), ads = visibleAds(pass), total = showSwipe ? saved.length : t?.ads.length ?? 0;
  const running = !showSwipe && t?.state === 'running';
  renderGo();
  renderSide(pass);
  $('swipeCount').textContent = saved.length || '';
  $('saveWord').hidden = showSwipe || !t?.q;
  $('saveWord').textContent = hasWord(t?.q) ? 'Palavra salva' : 'Salvar palavra';
  $('saveWord').setAttribute('aria-pressed', String(hasWord(t?.q)));
  document.querySelector('.toolbar').classList.toggle('bare', !total);
  const where = showSwipe ? 'no seu Swipe' : t ? `em "${t.name || t.q}"` : '';
  $('status').replaceChildren(...(total ? [el('strong', {}, plural(ads.length, 'resultado', 'resultados')), ` de ${plural(new Set(ads.map((a) => a.pageId)).size, 'anunciante', 'anunciantes')} ${where}`] : []));
  const sub = [plural(total, 'carregado', 'carregados')];
  if (!showSwipe && t?.count != null) sub.push(`cerca de ${nf.format(t.count)} na Biblioteca`);
  const offTopic = showSwipe ? 0 : total - listAds().length;
  if (offTopic) sub.push(`${plural(offTopic, 'oculto', 'ocultos')} em Assunto`);
  if (running) sub.push('carregando mais');
  if (!showSwipe && t?.error) sub.push(t.error);
  $('substatus').textContent = total && !showSwipe ? sub.join(' · ') : '';
  renderGrid(ads);

  let box = [];
  const msg = (h, p, btn, fn) => [mark(), el('h1', {}, h), el('p', {}, p), btn && el('button', { class: 'primary', onclick: fn }, btn)];
  if (!ads.length && (showSwipe || t)) {
    if (total && offTopic === total) box = running ? [el('p', {}, 'Os primeiros anúncios ficaram ocultos em Assunto. Procurando mais.')] : msg('Nenhum anúncio sobre a pesquisa', 'Os filtros de Assunto esconderam tudo o que veio.', 'Mostrar todos', () => { setBrands(false); setTopic(false); });
    else if (total) box = msg('Nenhum anúncio passa nos filtros', 'Afrouxe os filtros para ver os anúncios coletados.', 'Limpar filtros', () => { clearFilters(); render(); });
    else if (showSwipe) box = msg('Seu Swipe está vazio', 'Use o marcador de um anúncio para guardá-lo aqui, com imagem e vídeo salvos no seu computador.');
    else if (running) box = [el('p', {}, 'Buscando na Biblioteca de Anúncios. Os primeiros levam alguns segundos.'), el('div', { class: 'grid', 'aria-hidden': 'true' }, Array.from({ length: 8 }, () => el('div', { class: 'skel' })))];
    else if (t.state === 'error') box = msg('A busca não funcionou', t.error, 'Tentar de novo', () => run(t));
    else if (t.state === 'done') box = msg('Nenhum anúncio encontrado', 'Tente uma palavra mais curta, outro país ou outro status.');
    else box = msg(t.name || t.q, 'Os resultados de uma aba não ficam guardados quando a página é recarregada.', 'Buscar de novo', () => run(t));
  }
  $('empty').classList.toggle('loading', running && !total);
  $('empty').replaceChildren(...box.filter(Boolean));
}

// ---------- swipe ----------
const saving = new Set();
async function toggleSave(ad) {
  if (saving.has(ad.id)) return;
  saving.add(ad.id);
  try {
    if (isSaved(ad.id)) {
      saved = await api(`/api/swipe/${ad.id}`, { method: 'DELETE' });
      cards.delete(`swipe:${ad.id}`);
      toast('Removido do Swipe');
    } else {
      toast('Salvando anúncio e mídia…');
      saved = await api('/api/swipe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(ad) });
      toast('Salvo no Swipe');
    }
  } catch (e) { toast(`Não foi possível atualizar o Swipe: ${e.message}`); }
  saving.delete(ad.id);
  render();
}

// ---------- palavras salvas ----------
const hasWord = (w) => !!w && words.some((x) => x.toLowerCase() === w.toLowerCase());
let addingWord = false;
async function setWord(word, method) {
  try {
    words = await api('/api/words', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ word }) });
    toast(method === 'POST' ? 'Palavra salva' : 'Palavra removida');
  } catch (e) { toast(e.message); }
  render();
}
let wordsKey = '';
function renderWords() {
  const key = JSON.stringify([words, addingWord]);
  if (key === wordsKey) return; // não apaga o que está sendo digitado
  wordsKey = key;
  const chips = words.map((w) => el('span', { class: 'chip' },
    el('button', { onclick: () => openTab({ q: w, country: $('country').value }) }, w),
    el('button', { 'aria-label': `Remover palavra ${w}`, onclick: () => setWord(w, 'DELETE') }, icon('x'))));
  const adder = addingWord
    ? el('form', { class: 'chip', onsubmit: (e) => {
      e.preventDefault();
      const w = e.target.elements[0].value.trim();
      addingWord = false;
      if (w) setWord(w, 'POST'); else render();
    } }, el('input', { 'aria-label': 'Nova palavra', placeholder: 'Digite e tecle Enter', maxlength: 200, onkeydown: (e) => { if (e.key === 'Escape') { addingWord = false; render(); } } }))
    : el('button', { class: 'chip add', onclick: () => { addingWord = true; render(); } }, '+ Nova palavra');
  $('wordlist').replaceChildren(...chips, adder);
  $('wordlist').querySelector('input')?.focus();
}

// ---------- ofertas escaladas ----------
let scaled = null;
let hiddenOffers = store.get('hiddenOffers', []); // ofertas que o usuário tirou do ranking
function setHidden(list) { hiddenOffers = list; store.set('hiddenOffers', list); renderScaled(); }
let showBrands = store.get('showBrands', false);
let onlyNew = false;
let radar = { running: false };
let radarTimer = null;
let scaledRequest = 0;
async function loadScaled() {
  const id = ++scaledRequest;
  try {
    const data = await api(`/api/scaled?${new URLSearchParams({ country: $('scaledCountry').value, min: $('minAds').value })}`);
    if (id !== scaledRequest) return;
    scaled = data;
    renderScaled();
  } catch (e) { toast(e.message); }
}
const KINDS = { '': 'Todas', info: 'Infoprodutos', shop: 'Produtos físicos', app: 'Aplicativos', other: 'Serviços e outros' };
let kind = store.get('kind', '');
if (!(kind in KINDS)) kind = '';
const shortDay = (day) => day.split('-').reverse().slice(0, 2).join('/');
function sparkline(points) {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const x0 = Math.min(...xs), w = Math.max(...xs) - x0 || 1, y0 = Math.min(...ys), h = Math.max(...ys) - y0;
  const at = points.map(([x, y]) => `${(2 + ((x - x0) / w) * 60).toFixed(1)} ${(h ? 20 - ((y - y0) / h) * 16 : 12).toFixed(1)}`);
  const t = document.createElement('template');
  t.innerHTML = `<svg class="spark" viewBox="0 0 64 24" aria-hidden="true"><path d="M${at.join('L')}"/><circle cx="${at.at(-1).split(' ')[0]}" cy="${at.at(-1).split(' ')[1]}" r="2.500"/></svg>`;
  return t.content.firstChild;
}
function trend(g) {
  if (!g) return null;
  if (g.delta == null) return el('div', { class: 'trend', title: 'O crescimento aparece a partir da próxima medição, em outro dia' }, `Medindo desde ${shortDay(g.since)}`);
  const days = g.days === 1 ? 'em 1 dia' : `em ${g.days} dias`;
  return el('div', { class: `trend ${g.delta > 0 ? 'up' : g.delta < 0 ? 'down' : ''}` },
    el('span', {}, g.delta ? el('b', {}, `${g.delta > 0 ? '+' : '−'}${nf.format(Math.abs(g.delta))}`) : 'Estável', ` ${days}`), sparkline(g.trend));
}
function offerCard(o) {
  const ad = o.top, d = o.oldest == null ? null : Math.max(0, Math.floor((Date.now() / 1000 - o.oldest) / 86400));
  return el('article', { class: 'card' },
    el('div', { class: 'head' }, avatar(ad), el('div', { class: 'id' }, el('strong', { title: ad.pageName }, ad.pageName), el('small', { title: ad.domain }, ad.domain || 'Sem link')),
      el('button', { class: 'save', 'aria-label': `Ocultar ${ad.pageName}`, title: 'Ocultar do ranking', onclick: () => { setHidden([...hiddenOffers, o.key]); toast('Oferta ocultada'); } }, icon('x'))),
    el('div', { class: 'metric', title: o.total == null ? 'Anúncios vistos nas buscas; total do anunciante ainda não conferido' : 'Total de anúncios ativos do anunciante, conferido na Biblioteca' }, big(nf.format(o.score), o.total == null ? 'anúncios vistos' : 'anúncios ativos')),
    trend(o.growth),
    el('button', { class: 'open', onclick: () => detail(ad, $('scaledCountry').value) },
      el('span', { class: 'txt' }, ad.text || ad.title || 'Anúncio sem texto'),
      el('span', { class: 'more' }, 'Ver detalhes'),
      el('span', { class: 'thumb' }, ad.media[0]?.poster ? img(ad.media[0].poster) : el('span', { class: 'none' }, 'Sem mídia'), ad.media[0]?.type === 'video' && el('span', { class: 'play' }, icon('play')), o.isNew && el('span', { class: 'new' }, 'Nova'))),
    el('dl', { class: 'facts' }, el('div', {}, el('dt', {}, 'Nesta oferta'), el('dd', {}, nf.format(o.ads))),
      el('div', {}, el('dt', {}, 'Criativos'), el('dd', {}, nf.format(o.creatives))),
      el('div', {}, el('dt', {}, 'Dias no ar'), el('dd', {}, d == null ? '—' : nf.format(d)))),
    el('div', { class: 'foot' }, el('span', {}, o.pages === 1 ? '1 página anunciando' : `${o.pages} páginas anunciando`)));
}
function renderScaled() {
  if (!scaled) return;
  let offers = scaled.offers.filter((o) => !hiddenOffers.includes(o.key));
  const hidden = scaled.offers.length - offers.length;
  const brands = offers.filter((o) => o.brand).length;
  if (!showBrands) offers = offers.filter((o) => !o.brand);
  $('brands').hidden = !brands;
  $('brands').textContent = showBrands ? 'Ocultar grandes marcas' : `Mostrar grandes marcas (${brands})`;
  $('brands').setAttribute('aria-pressed', String(showBrands));
  $('unhide').hidden = !hidden;
  $('unhide').textContent = `Mostrar ${plural(hidden, 'ocultada', 'ocultadas')}`;
  const amount = Object.groupBy(offers, (o) => o.kind);
  $('kinds').replaceChildren(...Object.entries(KINDS).map(([k, name]) => el('button', { 'aria-pressed': String(k === kind), 'data-kind': k }, name, el('i', {}, nf.format(k ? amount[k]?.length ?? 0 : offers.length)))));
  if (kind) offers = offers.filter((o) => o.kind === kind);
  const fresh = offers.filter((o) => o.isNew);
  $('onlyNew').textContent = `Só novas (${fresh.length})`;
  $('onlyNew').setAttribute('aria-pressed', String(onlyNew));
  if (onlyNew) offers = fresh;
  if ($('scaledSort').value === 'growth') offers.sort((a, b) => (b.growth?.delta ?? -Infinity) - (a.growth?.delta ?? -Infinity) || b.score - a.score);
  if ($('scaledSort').value === 'days') offers.sort((a, b) => (a.oldest ?? Infinity) - (b.oldest ?? Infinity));
  $('offers').replaceChildren(...offers.map(offerCard));
  const waiting = $('scaledSort').value === 'growth' && offers.length && !offers.some((o) => o.growth?.delta != null);
  if (!radar.running && !radar.background) $('scaledStatus').textContent = waiting ? 'O crescimento aparece a partir da segunda medição, em outro dia.' : radar.error ? `A mineração parou. ${radar.error}` : scaled.total ? `${plural(offers.length, 'oferta', 'ofertas')} em ${plural(scaled.total, 'anúncio minerado', 'anúncios minerados')}${radar.last ? ` · atualizado ${when(radar.last)}` : ''}` : '';
  const text = offers.length ? null : onlyNew ? ['Nenhuma oferta nova nas últimas 24 horas', 'Clique em "Atualizar agora" para minerar outros nichos.'] : scaled.total
    ? ['Nenhuma oferta com esses filtros', 'Diminua o mínimo de anúncios ou escolha outro tipo.']
    : radar.running ? ['Procurando ofertas escaladas…', 'As primeiras aparecem em alguns segundos e a lista vai melhorando.']
      : ['Nada minerado neste país ainda', 'Clique em "Atualizar agora" para procurar as ofertas mais escaladas.'];
  $('scaledEmpty').replaceChildren(...(text ? [mark(), el('h1', {}, text[0]), el('p', {}, text[1])] : []));
}
// A mineração roda no servidor: continua mesmo trocando de aba ou recarregando a página.
async function radarCall(method, auto = false) {
  clearTimeout(radarTimer);
  const was = radar;
  try {
    radar = await api(`/api/radar?${new URLSearchParams({ country: $('scaledCountry').value, ...(auto && { auto: 1 }) })}`, { method });
  } catch (e) { radar = { running: false, error: e.message }; }
  $('scan').textContent = radar.running ? 'Parar' : 'Atualizar agora';
  $('scan').disabled = !!radar.background;
  $('scanBar').hidden = !radar.running;
  if (radar.background) { $('scaledStatus').textContent = 'A mineração diária está rodando agora…'; radarTimer = setTimeout(() => radarCall('GET'), 5000); }
  // Os termos ocupam 80% da barra e a conferência dos totais, o resto.
  if (radar.running) { const part = radar.step / (radar.total || 1); $('scanBar').firstChild.style.width = `${radar.phase === 'confirm' ? 80 + part * 20 : part * 80}%`; }
  if (radar.running) {
    const other = radar.country !== $('scaledCountry').value ? ` em ${COUNTRIES[radar.country]}` : '';
    $('scaledStatus').textContent = radar.phase === 'confirm' ? `Conferindo o total de ${radar.label} (${radar.step} de ${radar.total})` : `Minerando "${radar.label}"${other} (${radar.step} de ${radar.total})`;
    radarTimer = setTimeout(() => radarCall('GET'), 2000);
  }
  // Recarrega a lista a cada termo concluído e no fim.
  if (view === 'scaled' && (was.running !== radar.running || was.background !== radar.background || was.step !== radar.step || was.phase !== radar.phase || method === 'POST')) loadScaled();
}
// Destaques da tela inicial: usa só o que já foi minerado, sem iniciar nada.
const when = (ms) => {
  const d = new Date(ms), time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const ago = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(ms).setHours(0, 0, 0, 0)) / 86_400_000);
  return ago === 0 ? `hoje às ${time}` : ago === 1 ? `ontem às ${time}` : `em ${d.toLocaleDateString('pt-BR')}`;
};
let hots = [];
async function loadHots() {
  const country = $('country').value;
  try {
    const { offers } = await api(`/api/scaled?${new URLSearchParams({ country, min: 5 })}`);
    hots = offers.filter((o) => !o.brand && !hiddenOffers.includes(o.key)).slice(0, 6);
  } catch { hots = []; }
  $('hots').replaceChildren(...hots.map((o) => el('button', { class: 'hot', onclick: () => detail(o.top, country) },
    el('span', { class: 'pic' }, o.top.media[0]?.poster && img(o.top.media[0].poster)),
    el('span', { class: 'id' }, el('strong', {}, o.top.pageName), el('small', {}, o.top.title || o.top.text || o.domain)),
    big(nf.format(o.score), 'anúncios'))));
  render();
}
function openScaled() { scaled = null; loadScaled(); radarCall('POST', true); }

// ---------- detalhes ----------
async function copy(text, ok) {
  try { await navigator.clipboard.writeText(text); toast(ok); } catch { toast('O navegador bloqueou a cópia.'); }
}
const ext = (href, cls, ...kids) => el('a', { href, class: cls, target: '_blank', rel: 'noopener noreferrer' }, ...kids);

function modelPrompt(ad) {
  return `Analise o anúncio abaixo e me ajude a criar uma oferta própria e original no mesmo mercado.

1. Identifique público, dor, promessa, mecanismo, formato do produto e chamada para ação.
2. Explique por que o anúncio pode estar funcionando e quais são os pontos fracos.
3. Proponha 3 ofertas diferentes, com nome, promessa verdadeira, entregáveis, bônus e faixa de preço.
4. Para a melhor, escreva 3 textos de anúncio e um roteiro de vídeo de 30 segundos.

Não copie frases, marca nem imagens do anúncio original e não invente depoimentos ou números.

ANÚNCIO
Anunciante: ${ad.pageName}
Tempo no ar: ${daysLabel(ad)}
Criativos iguais: ${ad.copies}
Título: ${ad.title || '—'}
Botão: ${ad.cta || '—'}
Página: ${ad.link || '—'}
Texto:
"""
${ad.text || '—'}
"""`;
}

// Se o link direto falhar, tenta pelo servidor do Spyro; se também falhar, explica o que fazer.
function player(m, ad) {
  let retried = false;
  return el('video', { src: m.url, poster: m.poster, controls: true, autoplay: true, playsinline: true, onerror: (e) => {
    const v = e.target;
    if (!v.isConnected) return;
    if (!retried && !m.url.startsWith('/media/')) { retried = true; v.src = `/api/download?${new URLSearchParams({ url: m.url, id: ad.id })}`; return; }
    v.replaceWith(el('div', { class: 'novideo' }, el('p', {}, 'O link deste vídeo não funciona mais. Refaça a busca ou assista na Biblioteca de Anúncios.'), ext(`https://www.facebook.com/ads/library/?id=${ad.id}`, 'primary offer', 'Ver na Biblioteca')));
  } });
}
let detailRequest = null;
function detail(ad, country = view === 'swipe' ? 'ALL' : current?.country ?? 'BR') {
  const dlg = $('detail');
  let i = 0;
  const stage = el('div', { class: 'stage' });
  const showMedia = () => {
    const m = ad.media[i];
    const view = !m ? el('p', {}, 'Anúncio sem mídia')
      : m.type === 'video' ? player(m, ad)
        : img(m.url, { alt: 'Criativo do anúncio', loading: 'eager' });
    const go = (d) => () => { i = (i + d + ad.media.length) % ad.media.length; showMedia(); };
    stage.replaceChildren(view);
    if (ad.media.length > 1) stage.append(el('nav', {}, el('button', { class: 'ghost', onclick: go(-1) }, 'Anterior'), `${i + 1} de ${ad.media.length}`, el('button', { class: 'ghost', onclick: go(1) }, 'Próximo')));
  };
  showMedia();

  const active = el('div', {}, 'Buscando anúncios ativos…');
  detailRequest?.abort();
  const ac = detailRequest = new AbortController();
  api(`/api/page-count?${new URLSearchParams({ pageId: ad.pageId, country })}`, { signal: ac.signal })
    .then(({ count }) => { active.textContent = count == null ? 'Total de anúncios indisponível' : plural(count, 'anúncio ativo', 'anúncios ativos'); })
    .catch(() => { active.textContent = 'Total de anúncios indisponível'; });

  const saveBtn = el('button', { class: 'ghost', onclick: async () => { await toggleSave(ad); label(); } });
  const label = () => { saveBtn.textContent = isSaved(ad.id) ? 'Remover do Swipe' : 'Salvar no Swipe'; };
  label();
  const download = () => {
    const { url } = ad.media[i];
    el('a', { href: url.startsWith('/media/') ? url : `/api/download?${new URLSearchParams({ url, id: ad.id })}`, download: '' }).click();
  };
  const fact = (k, v) => (v ? [el('dt', {}, k), el('dd', {}, String(v))] : []);

  dlg.replaceChildren(el('div', { class: 'split' }, stage, el('section', { class: 'panel' },
    el('div', { class: 'row' }, el('h2', { id: 'dtitle' }, 'Detalhes do anúncio'), el('button', { class: 'icon', id: 'closeDetail', 'aria-label': 'Fechar', onclick: () => dlg.close() }, icon('x'))),
    ad.link && ext(ad.link, 'primary offer', 'Abrir oferta', el('small', {}, ad.domain)),
    el('button', { class: 'ghost', onclick: () => copy(modelPrompt(ad), 'Prompt copiado. Cole no Claude ou em outra IA.') }, 'Modelar oferta (copiar prompt)'),
    el('div', { class: 'btns' }, saveBtn, ad.media.length > 0 && el('button', { class: 'ghost', onclick: download }, 'Baixar criativo')),
    el('div', { class: 'row' }, avatar(ad), el('div', { class: 'who' }, el('strong', {}, ad.pageName), active,
      ad.pageUrl && ext(ad.pageUrl, '', 'Abrir página'), ext(`https://www.facebook.com/ads/library/?id=${ad.id}`, '', 'Ver na Biblioteca'))),
    el('button', { class: 'ghost', onclick: () => { dlg.close(); openTab({ q: '', pageId: ad.pageId, name: ad.pageName, country }); } }, 'Minerar este anunciante'),
    el('div', { class: 'box' },
      el('div', { class: 'row' }, el('h2', {}, ad.title || 'Texto do anúncio'), el('button', { class: 'ghost', onclick: () => copy([ad.text, ad.title, ad.description].filter(Boolean).join('\n\n'), 'Texto copiado') }, 'Copiar')),
      el('p', {}, ad.text || 'Sem texto'), ad.description && el('p', {}, ad.description)),
    el('dl', {},
      fact('No ar', daysLabel(ad)), fact('Início', ad.start && new Date(ad.start * 1000).toLocaleDateString('pt-BR')),
      fact('Criativos iguais', ad.copies), fact('Botão', ad.cta),
      fact('Onde aparece', ad.platforms.map((p) => PLATFORM[p] ?? p).join(', ')),
      fact('Curtidas da página', ad.pageLikes != null && nf.format(ad.pageLikes)),
      fact('Categoria', ad.pageCategories.join(', ')), fact('Identificação', ad.id)))));
  dlg.showModal();
}
$('detail').addEventListener('close', () => {
  if ($('detail').open) return; // o aviso pode chegar atrasado, com outro anúncio já aberto
  detailRequest?.abort(); document.body.append(toastNode); $('detail').replaceChildren(); });
$('detail').addEventListener('click', (e) => { if (e.target.classList.contains('stage')) $('detail').close(); });

// ---------- controles ----------
for (const id of ['country', 'scaledCountry']) $(id).append(...Object.entries(COUNTRIES).map(([v, n]) => el('option', { value: v }, n)));
$('search').addEventListener('submit', (e) => {
  e.preventDefault();
  if (canStop()) { stop(current); return render(); }
  const q = $('q').value.trim(), country = $('country').value;
  if (!q) return $('q').focus();
  if (current?.pageId && q === current.name) return openTab({ q: '', pageId: current.pageId, name: current.name, country });
  openTab({ q, country });
});
$('q').addEventListener('input', renderGo);
$('newtab').onclick = () => { select(null); $('q').focus(); };
$('clear').onclick = () => { tabs.forEach(stop); tabs = []; persist(); dropCards(''); select(null); };
$('home').onclick = () => { select(null); loadHots(); };
$('kinds').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; kind = b.dataset.kind; store.set('kind', kind); renderScaled(); $('kinds').querySelector('[aria-pressed=true]').focus(); };
$('hotAll').onclick = () => { $('scaledCountry').value = $('country').value; document.querySelector('[data-nav=scaled]').click(); };
$('country').addEventListener('change', loadHots);
$('saveWord').onclick = () => setWord(current.q, hasWord(current.q) ? 'DELETE' : 'POST');
document.querySelectorAll('[data-nav]').forEach((b) => { b.onclick = () => {
  if (b.dataset.nav === 'discover') return select(view === 'discover' ? null : current);
  view = b.dataset.nav;
  if (!wide.matches) sideOpen = false;
  render();
  scrollTo(0, 0);
  if (view === 'scaled') openScaled();
}; });
$('scan').onclick = () => radarCall(radar.running ? 'DELETE' : 'POST');
$('scaledCountry').onchange = openScaled;
$('minAds').onchange = loadScaled;
$('onlyNew').onclick = () => { onlyNew = !onlyNew; renderScaled(); };
$('brands').onclick = () => { showBrands = !showBrands; store.set('showBrands', showBrands); renderScaled(); };
$('unhide').onclick = () => setHidden([]);
$('scaledSort').onchange = renderScaled;
$('theme').onclick = () => {
  const d = document.documentElement.dataset;
  d.theme = d.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.theme = d.theme; } catch { /* armazenamento bloqueado */ }
};
$('sort').onchange = render;

// ---------- painel de filtros ----------
$('toggleSide').onclick = () => toggleSide();
$('closeSide').onclick = $('scrim').onclick = $('applySide').firstChild.onclick = () => { toggleSide(false); $('toggleSide').focus(); };
addEventListener('keydown', (e) => { if (e.key === 'Escape' && sideOpen && !wide.matches && !$('detail').open) $('closeSide').click(); });
wide.addEventListener('change', () => { sideOpen = wide.matches && store.get('side', true); render(); });
$('resetFilters').onclick = () => { clearFilters(); if (view === 'swipe') render(); else setStatus('active'); };
$('resetHome').onclick = () => { clearFilters(); homeStatus = 'active'; render(); $('toggleHome').focus(); };
$('toggleHome').onclick = () => { homeOpen = !homeOpen; store.set('homeFilters', homeOpen); render(); };
$('limit').value = store.get('limit', '100');
$('limit').onchange = () => store.set('limit', $('limit').value);
$('fText').oninput = (e) => { filters.text = e.target.value; render(); };
const NUMBERS = { fMin: ['minDays', 0, 0], fMax: ['maxDays', 1, null], fCopies: ['minCopies', 1, 1] }; // [filtro, menor valor, vazio]
for (const [id, [key, low, empty]] of Object.entries(NUMBERS)) {
  $(id).oninput = () => { const v = parseInt($(id).value, 10); filters[key] = Number.isNaN(v) || v < low ? empty : v; render(); };
  $(id).onblur = () => { fixRange(filters); render(); $(id).value = filters[key] ?? ''; };
}
document.querySelectorAll('[data-step]').forEach((b) => { b.onclick = () => {
  const [key, low, empty] = NUMBERS[b.dataset.for], step = Number(b.dataset.step), v = filters[key];
  // "Sem máximo" começa em 30 dias ao aumentar; abaixo de 1, ou do mínimo, volta a ser sem máximo.
  if (v == null) filters[key] = step > 0 ? Math.max(30, filters.minDays) : null;
  else filters[key] = v + step < low ? empty : v + step;
  fixRange(filters);
  render();
}; });
$('fStatus').onchange = (e) => setStatus(e.target.value);
const setBlocked = (list) => { filters.blocked = list; store.set('blocked', list); };
$('fBrands').onchange = (e) => setBrands(e.target.checked);
$('fTopic').onchange = (e) => setTopic(e.target.checked);
$('fWhats').onchange = (e) => {
  filters.onlyWhats = e.target.checked;
  if (filters.onlyWhats) setBlocked(filters.blocked.filter((x) => x !== 'whats'));
  render();
};
document.querySelectorAll('[data-block]').forEach((b) => { b.onclick = () => {
  const id = b.dataset.block, on = filters.blocked.includes(id);
  setBlocked(on ? filters.blocked.filter((x) => x !== id) : [...filters.blocked, id]);
  if (id === 'whats' && !on) filters.onlyWhats = false;
  render();
}; });
document.querySelectorAll('[data-format]').forEach((b) => { b.onclick = () => { filters.format = b.dataset.format; render(); }; });

// Fundo da tela inicial: um campo de brilhos apagados (o ruído) que a lupa do cursor acende.
{
  const [base, lit] = $('field').children;
  // Nenhum brilho passa por trás de texto.
  const textBoxes = () => {
    const top = $('field').getBoundingClientRect().top;
    return [$('hero'), $('lead'), document.querySelector('.words h2'), document.querySelector('.limit'), $('hotTitle')].map((n) => {
      const range = document.createRange();
      range.selectNodeContents(n);
      const b = range.getBoundingClientRect();
      return { l: b.left - 16, r: b.right + 16, t: b.top - top - 14, b: b.bottom - top + 14 };
    });
  };
  const draw = () => {
    const w = innerWidth, h = 760, gap = w < 760 ? 46 : 58;
    const boxes = textBoxes();
    let seed = 7, out = '';
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let y = gap / 2; y < h; y += gap) for (let x = gap / 2; x < w + gap; x += gap) {
      const px = x + (rnd() - 0.5) * gap * 0.8, py = y + (rnd() - 0.5) * gap * 0.8, s = 3 + rnd() ** 3 * 9;
      if (boxes.some((b) => px > b.l && px < b.r && py > b.t && py < b.b)) continue;
      const p = (dx, dy) => `${(px + dx * s).toFixed(1)} ${(py + dy * s).toFixed(1)}`;
      out += `M${p(0, -1)}C${p(0.2, -0.3)} ${p(0.3, -0.2)} ${p(1, 0)}C${p(0.3, 0.2)} ${p(0.2, 0.3)} ${p(0, 1)}C${p(-0.2, 0.3)} ${p(-0.3, 0.2)} ${p(-1, 0)}C${p(-0.3, -0.2)} ${p(-0.2, -0.3)} ${p(0, -1)}Z`;
    }
    base.innerHTML = lit.innerHTML = `<path d="${out}"/>`;
  };
  const redraw = () => { if (document.body.dataset.view === 'home') draw(); };
  new ResizeObserver(redraw).observe($('finder'));
  document.fonts.ready.then(redraw);
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || document.body.dataset.view !== 'home') return;
    const box = $('field').getBoundingClientRect();
    lit.style.setProperty('--mx', `${e.clientX - box.left}px`);
    lit.style.setProperty('--my', `${e.clientY - box.top}px`);
  }, { passive: true });
}
// Altura real do cabeçalho, para o painel de filtros grudar logo abaixo.
new ResizeObserver(([e]) => document.documentElement.style.setProperty('--head', `${e.target.offsetHeight}px`)).observe(document.querySelector('header'));
select(null);
api('/api/words').then((w) => { words = w; render(); }).catch((e) => toast(e.message));
api('/api/swipe').then((s) => { saved = s; render(); }).catch((e) => toast(e.message));
loadHots();
