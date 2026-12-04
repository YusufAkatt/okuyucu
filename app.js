'use strict';
/* Kitap Okuyucu – PWA. Tüm veri telefonda (IndexedDB) saklanır. */
pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';

/* ---------- yardımcılar ---------- */
const $ = s => document.querySelector(s);
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const k in (props || {})) {
    if (k === 'class') e.className = props[k];
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), props[k]);
    else e.setAttribute(k, props[k]);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
const ICON = {
  back: '<path d="M15 5l-7 7 7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  mark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  marks: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  zin: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M11 8v6M8 11h6"/>',
  zout: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M8 11h6"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
};
function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.innerHTML = ICON[name];
  return s;
}
function setIcon(el, name) { el.textContent = ''; el.append(icon(name)); }
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const tick = () => new Promise(r => setTimeout(r, 0));

function fmtDur(sec) {
  sec = Math.round(sec);
  if (sec < 60) return sec + ' sn';
  const m = Math.floor(sec / 60);
  if (m < 60) return m + ' dk';
  return Math.floor(m / 60) + ' sa ' + (m % 60) + ' dk';
}
function fmtClock(ms) {
  const s = Math.floor(ms / 1000), hh = Math.floor(s / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60;
  const p = n => String(n).padStart(2, '0');
  return (hh ? hh + ':' : '') + p(mm) + ':' + p(ss);
}
function fmtAgo(t) {
  if (!t) return 'Henüz okunmadı';
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const days = Math.round((d0 - new Date(new Date(t).setHours(0, 0, 0, 0))) / 864e5);
  if (days <= 0) return 'Bugün';
  if (days === 1) return 'Dün';
  if (days < 7) return days + ' gün önce';
  return new Date(t).toLocaleDateString('tr-TR');
}
let toastT;
function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, ms);
}
function loading(msg) { $('#loadingText').textContent = msg || ''; $('#loading').hidden = !msg; }

function modal({ title, text, input, buttons }) {
  return new Promise(res => {
    const ov = h('div', { class: 'overlay' });
    const box = h('div', { class: 'modalbox' });
    let inp = null;
    if (title) box.append(h('h3', {}, title));
    if (text) box.append(h('p', {}, text));
    if (input) { inp = h('input', Object.assign({ autocomplete: 'off' }, input)); box.append(inp); }
    const row = h('div', { class: 'row' });
    (buttons || [{ id: 'ok', label: 'Tamam', primary: true }]).forEach(b => {
      row.append(h('button', {
        class: 'btn' + (b.primary ? ' primary' : '') + (b.danger ? ' danger' : ''),
        onclick: () => { ov.remove(); res({ id: b.id, value: inp ? inp.value : null }); }
      }, b.label));
    });
    box.append(row); ov.append(box);
    ov.addEventListener('click', e => { if (e.target === ov) { ov.remove(); res({ id: 'cancel', value: null }); } });
    document.body.append(ov);
    if (inp) setTimeout(() => inp.focus(), 50);
  });
}
function sheet(title, onClose) {
  const el = h('div', { class: 'sheet' });
  const back = h('button', { class: 'ib', 'aria-label': 'Geri' });
  setIcon(back, 'back');
  const close = () => { el.remove(); if (onClose) onClose(); };
  back.addEventListener('click', close);
  el.append(h('header', { class: 'bar' }, back, h('h1', {}, title)));
  const body = h('div', { class: 'body' });
  el.append(body); document.body.append(el);
  return { el, body, close };
}

/* ---------- veritabanı ---------- */
const DB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('kitap-okuyucu', 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        d.createObjectStore('books', { keyPath: 'id' });
        d.createObjectStore('files', { keyPath: 'id' });
        d.createObjectStore('bookmarks', { keyPath: 'id', autoIncrement: true }).createIndex('bookId', 'bookId');
        d.createObjectStore('sessions', { keyPath: 'id', autoIncrement: true }).createIndex('bookId', 'bookId');
      };
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  req(store, mode, fn) {
    return new Promise((res, rej) => {
      const t = this.db.transaction(store, mode);
      const rq = fn(t.objectStore(store));
      t.oncomplete = () => res(rq && rq.result);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  },
  get(s, k) { return this.req(s, 'readonly', o => o.get(k)); },
  put(s, v) { return this.req(s, 'readwrite', o => o.put(v)); },
  del(s, k) { return this.req(s, 'readwrite', o => o.delete(k)); },
  all(s) { return this.req(s, 'readonly', o => o.getAll()); },
  byBook(s, id) { return this.req(s, 'readonly', o => o.index('bookId').getAll(id)); },
};

/* ---------- durum ---------- */
const S = {
  books: [], cur: null, pdf: null, n: 0,
  sizes: [], tops: [], hs: [], ws: [], pageEls: [],
  zoom: lsGet('zoom', 1), pos: 0, atEnd: false,
  texts: null, wc: null, textsDone: false, textP: null, textProg: 0,
  bookmarks: [], askedEnd: false, token: 0,
};
const rendered = new Map();
let IO = null;

function applyTheme() {
  document.documentElement.dataset.theme = lsGet('theme', 'mavi');
}

/* ---------- KİTAPLIK ---------- */
async function loadBooks() { S.books = await DB.all('books'); }
function activeBooks() {
  return S.books.filter(b => !b.deletedAt).sort((a, b) => (b.lastRead || b.addedAt) - (a.lastRead || a.addedAt));
}
function pct(b) { return Math.round((b.finished ? 1 : (b.progress || 0)) * 100); }

function renderLibrary() {
  const grid = $('#grid'); grid.textContent = '';
  const list = activeBooks();
  $('#empty').hidden = list.length > 0;
  for (const b of list) {
    const card = h('div', { class: 'card', role: 'button', tabindex: '0', onclick: () => openBook(b.id) });
    card.append(h('img', { class: 'cover', src: b.cover || '', alt: '' }));
    if (b.finished) card.append(h('span', { class: 'badge' }, '✓ Bitti'));
    const more = h('button', { class: 'more', 'aria-label': 'Seçenekler', onclick: e => { e.stopPropagation(); bookMenu(b); } }, '⋯');
    card.append(more);
    const page = Math.min(b.pages, Math.floor(b.pos || 0) + 1);
    card.append(h('div', { class: 'info' },
      h('div', { class: 't' }, b.name),
      h('div', { class: 'prog' }, h('i', { style: 'width:' + pct(b) + '%' })),
      h('div', { class: 's' }, '%' + pct(b) + ' · ' + page + '/' + b.pages + ' sayfa'),
      h('div', { class: 's' }, 'Son okuma: ' + fmtAgo(b.lastRead)),
      h('div', { class: 's' }, 'Toplam süre: ' + (b.seconds ? fmtDur(b.seconds) : '—'))
    ));
    grid.append(card);
  }
}

async function bookMenu(b) {
  const r = await modal({
    title: b.name,
    buttons: [
      { id: 'fin', label: b.finished ? 'Bitti işaretini kaldır' : 'Bitti olarak işaretle' },
      { id: 'del', label: 'Sil (Silinenler\'e taşı)', danger: true },
      { id: 'cancel', label: 'Vazgeç' },
    ]
  });
  if (r.id === 'fin') { b.finished = !b.finished; await DB.put('books', b); renderLibrary(); }
  if (r.id === 'del') {
    b.deletedAt = Date.now(); await DB.put('books', b); renderLibrary();
    toast('Silinenler klasörüne taşındı');
  }
}

/* PDF ekleme */
async function makeCover(pdf) {
  const page = await pdf.getPage(1);
  const v1 = page.getViewport({ scale: 1 });
  const vp = page.getViewport({ scale: 300 / v1.width });
  const cv = document.createElement('canvas');
  cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  const url = cv.toDataURL('image/jpeg', 0.72);
  cv.width = 0;
  return url;
}
async function addFiles(files) {
  let added = 0;
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const name = f.name.replace(/\.pdf$/i, '');
    const dup = S.books.find(b => b.name === name && b.size === f.size);
    if (dup) {
      await modal({ title: 'Bu kitap zaten var', text: '"' + name + '" ' + (dup.deletedAt ? 'Silinenler klasöründe duruyor. Oradan geri alabilirsin.' : 'kitaplığında mevcut.') });
      continue;
    }
    loading('Ekleniyor ' + (i + 1) + '/' + files.length + '…');
    try {
      const data = new Uint8Array(await f.arrayBuffer());
      const pdf = await pdfjsLib.getDocument({ data: data.slice() }).promise;
      const cover = await makeCover(pdf);
      const book = {
        id: uid(), name, size: f.size, pages: pdf.numPages, addedAt: Date.now(), lastRead: 0,
        pos: 0, progress: 0, seconds: 0, finished: false, deletedAt: null, cover, wc: null,
      };
      await DB.put('files', { id: book.id, blob: new Blob([data], { type: 'application/pdf' }) });
      await DB.put('books', book);
      S.books.push(book); added++;
      pdf.destroy();
    } catch (e) {
      console.error(e);
      loading('');
      await modal({ title: 'Eklenemedi', text: '"' + name + '" açılamadı. Dosya bozuk ya da şifreli olabilir.' });
    }
  }
  loading('');
  renderLibrary();
  if (added) toast(added + ' kitap eklendi');
}

/* ---------- OKUYUCU ---------- */
const sc = () => $('#scroller');
let barTimer = null;
function showBars(autoHide) {
  $('#topbar').classList.remove('hide'); $('#botbar').classList.remove('hide');
  clearTimeout(barTimer);
  if (autoHide) barTimer = setTimeout(hideBars, 3000);
}
function hideBars() { $('#topbar').classList.add('hide'); $('#botbar').classList.add('hide'); }
function toggleBars() { $('#topbar').classList.contains('hide') ? showBars(false) : hideBars(); }

async function openBook(id) {
  const book = S.books.find(b => b.id === id);
  if (!book) return;
  loading('Kitap açılıyor…');
  try {
    if (T && T.bookId !== id) await finishTimer({ silent: true });
    const f = await DB.get('files', id);
    if (!f) throw new Error('dosya yok');
    const data = new Uint8Array(await f.blob.arrayBuffer());
    const pdf = await pdfjsLib.getDocument({ data }).promise;

    $('#libView').hidden = true; $('#readerView').hidden = false;
    S.token++;
    const token = S.token;
    S.cur = book; S.pdf = pdf; S.n = pdf.numPages;
    S.texts = null; S.wc = book.wc || null; S.textsDone = false; S.textP = null; S.textProg = 0;
    S.askedEnd = false; S.atEnd = false;
    S.bookmarks = await DB.byBook('bookmarks', id);
    $('#rTitle').textContent = book.name;

    // sayfa boyutları
    S.sizes = new Array(S.n);
    for (let i = 0; i < S.n; i += 40) {
      const batch = [];
      for (let j = i; j < Math.min(S.n, i + 40); j++) {
        batch.push(pdf.getPage(j + 1).then(p => { const v = p.getViewport({ scale: 1 }); S.sizes[j] = { w: v.width, h: v.height }; }));
      }
      await Promise.all(batch);
      loading('Kitap açılıyor… %' + Math.round(Math.min(S.n, i + 40) / S.n * 100));
    }
    if (token !== S.token) return;
    buildPages();
    $('#slider').max = S.n; $('#slider').value = 1;

    // konumu geri yükle (senkron yedek daha yeniyse onu kullan)
    let pos = book.pos || 0;
    const bak = lsGet('pos_' + id, null);
    if (bak && bak.t >= (book.lastRead || 0) && typeof bak.pos === 'number') pos = bak.pos;
    S.pos = clamp(pos, 0, S.n - 0.0001);
    scrollToPos(S.pos);
    book.lastRead = Date.now(); DB.put('books', book);
    updateUI();
    showBars(true);
    updateFab();
    wake();
    setTimeout(() => { if (token === S.token) ensureText(); }, 1500);
    if (T && T.bookId === id && T.since) { /* devam eden kronometre */ }
  } catch (e) {
    console.error(e);
    $('#readerView').hidden = true; $('#libView').hidden = false;
    S.cur = null;
    await modal({ title: 'Kitap açılamadı', text: String(e && e.message || e) });
  } finally { loading(''); }
}

function buildPages() {
  const box = $('#pages'); box.textContent = '';
  rendered.clear();
  if (IO) IO.disconnect();
  IO = new IntersectionObserver(es => {
    for (const e of es) {
      const i = +e.target.dataset.i;
      if (e.isIntersecting) renderPage(i); else unrenderPage(i);
    }
  }, { root: sc(), rootMargin: '150% 0px 150% 0px' });
  S.pageEls = [];
  for (let i = 0; i < S.n; i++) {
    const d = h('div', { class: 'page', 'data-i': String(i) });
    S.pageEls.push(d); box.append(d);
  }
  layout();
}
function layout() {
  const cw = sc().clientWidth;
  const base = (cw - 16) * S.zoom;
  let y = 8;
  for (let i = 0; i < S.n; i++) {
    const w = base, hh = base * S.sizes[i].h / S.sizes[i].w;
    const d = S.pageEls[i];
    d.style.width = w + 'px'; d.style.height = hh + 'px';
    S.tops[i] = y; S.hs[i] = hh; S.ws[i] = w;
    y += hh + 8;
  }
  rendered.forEach((_, i) => unrenderPage(i));
  IO.disconnect();
  S.pageEls.forEach(d => IO.observe(d));
}
function relayout() {
  if (!S.cur) return;
  const p = S.pos;
  layout();
  scrollToPos(p);
}

async function renderPage(i) {
  if (rendered.has(i)) return;
  const ent = { cancelled: false, task: null, cv: null };
  rendered.set(i, ent);
  try {
    const page = await S.pdf.getPage(i + 1);
    if (ent.cancelled) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let scale = S.ws[i] / S.sizes[i].w * dpr;
    const px = S.sizes[i].w * S.sizes[i].h * scale * scale;
    if (px > 9e6) scale *= Math.sqrt(9e6 / px);
    const vp = page.getViewport({ scale });
    const cv = document.createElement('canvas');
    cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
    ent.cv = cv;
    ent.task = page.render({ canvasContext: cv.getContext('2d'), viewport: vp });
    await ent.task.promise;
    if (ent.cancelled) { cv.width = 0; return; }
    S.pageEls[i].append(cv);
  } catch (e) { /* iptal edilmiş olabilir */ }
}
function unrenderPage(i) {
  const ent = rendered.get(i);
  if (!ent) return;
  ent.cancelled = true;
  try { ent.task && ent.task.cancel(); } catch (e) {}
  if (ent.cv) { ent.cv.width = 0; ent.cv.remove(); }
  rendered.delete(i);
}

function getPos() {
  const t = sc().scrollTop;
  let lo = 0, hi = S.n - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (S.tops[m] <= t) lo = m; else hi = m - 1; }
  return lo + clamp((t - S.tops[lo]) / S.hs[lo], 0, 1);
}
function scrollToPos(p) {
  const i = clamp(Math.floor(p), 0, S.n - 1), f = p - i;
  sc().scrollTop = S.tops[i] + f * S.hs[i];
}
function reachedEnd() {
  const e = sc();
  return e.scrollTop + e.clientHeight >= e.scrollHeight - 70;
}
function progressNow() {
  if (S.atEnd) return 1;
  return S.n > 1 ? clamp(S.pos / (S.n - 1), 0, 1) : 0;
}

let raf = 0, saveT = 0;
sc().addEventListener('scroll', () => {
  if (raf) return;
  raf = requestAnimationFrame(() => { raf = 0; onScroll(); });
}, { passive: true });

function onScroll() {
  if (!S.cur) return;
  S.pos = getPos();
  S.atEnd = reachedEnd();
  updateUI();
  lsSet('pos_' + S.cur.id, { pos: S.pos, t: Date.now() });
  clearTimeout(saveT); saveT = setTimeout(savePos, 600);
  trackTimerPos();
  // bitirme sorusu
  if (S.atEnd && !S.cur.finished && !S.askedEnd) {
    S.askedEnd = true; askFinished();
  } else if (S.pos < S.n - 2) S.askedEnd = false;
}
async function askFinished() {
  const b = S.cur;
  const r = await modal({ title: 'Kitabı bitirdin mi?', text: '"' + b.name + '" son sayfasına geldin.', buttons: [
    { id: 'yes', label: 'Evet, bitirdim', primary: true }, { id: 'no', label: 'Hayır, devam ediyorum' } ] });
  if (r.id === 'yes') { b.finished = true; await DB.put('books', b); toast('Kitap "Bitti" olarak işaretlendi'); }
}
function savePos() {
  const b = S.cur; if (!b) return;
  b.pos = S.pos; b.progress = progressNow(); b.lastRead = Date.now();
  DB.put('books', b).catch(() => {});
}
function updateUI() {
  const page = S.atEnd ? S.n : Math.floor(S.pos) + 1;
  $('#btnGoto').textContent = page + ' / ' + S.n;
  $('#slider').value = page;
  const marked = S.bookmarks.some(m => m.page === Math.floor(S.pos));
  $('#btnMark').classList.toggle('on', marked);
}

async function closeBook() {
  if (!S.cur) return;
  clearTimeout(saveT);
  if (T && T.since) pauseTimer();
  savePos();
  S.token++; // arka plan işlerini iptal et
  rendered.forEach((_, i) => unrenderPage(i));
  if (IO) IO.disconnect();
  try { S.pdf.destroy(); } catch (e) {}
  S.cur = null; S.pdf = null;
  releaseWake();
  $('#timerPanel').hidden = true;
  $('#pages').textContent = '';
  $('#readerView').hidden = true; $('#libView').hidden = false;
  renderLibrary();
}

function gotoPage(i, jump = true) { // i: 0 tabanlı
  i = clamp(i, 0, S.n - 1);
  if (jump) timerJump(i);
  scrollToPos(i);
}

/* zoom */
function setZoom(z) {
  z = clamp(Math.round(z * 100) / 100, 1, 4);
  if (z === S.zoom) return;
  S.zoom = z; lsSet('zoom', z);
  relayout();
  toast('Yakınlaştırma: %' + Math.round(z * 100), 900);
}
(function pinch() {
  let d0 = 0, z0 = 1, live = 0;
  const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  const el = sc();
  el.addEventListener('touchstart', e => { if (e.touches.length === 2) { d0 = dist(e.touches); z0 = S.zoom; live = 0; } }, { passive: true });
  el.addEventListener('touchmove', e => {
    if (e.touches.length === 2 && d0) { e.preventDefault(); live = dist(e.touches) / d0; }
  }, { passive: false });
  el.addEventListener('touchend', e => {
    if (e.touches.length === 0 && d0) { const r = live; d0 = 0; live = 0; if (r) setZoom(z0 * r); }
  }, { passive: true });
  document.addEventListener('gesturestart', e => e.preventDefault());
})();

/* dokununca çubuk aç/kapat */
sc().addEventListener('click', () => toggleBars());

/* ---------- metin / kelime sayımı ---------- */
function ensureText() {
  if (S.textP) return S.textP;
  const pdf = S.pdf, book = S.cur, token = S.token, n = S.n;
  S.textP = (async () => {
    const texts = new Array(n), wc = new Array(n);
    for (let i = 0; i < n; i++) {
      if (token !== S.token) return;
      const page = await pdf.getPage(i + 1);
      const tc = await page.getTextContent();
      const txt = tc.items.map(x => x.str).join(' ');
      texts[i] = txt;
      const m = txt.match(/\S+/g);
      wc[i] = m ? m.length : 0;
      page.cleanup();
      S.textProg = (i + 1) / n;
      if (i % 15 === 0) await tick();
    }
    if (token !== S.token) return;
    S.texts = texts; S.wc = wc; S.textsDone = true;
    book.wc = wc; DB.put('books', book).catch(() => {});
  })().catch(e => { console.error(e); S.textP = null; });
  return S.textP;
}
function wordsBetween(wc, a, b) {
  let w = 0;
  for (let i = Math.floor(a); i <= Math.min(wc.length - 1, Math.floor(b)); i++) {
    const ov = Math.min(b, i + 1) - Math.max(a, i);
    if (ov > 0) w += wc[i] * ov;
  }
  return w;
}

/* ---------- KRONOMETRE ---------- */
let T = lsGet('timer', null);   // {bookId, acc, since, startPos, maxPos, segs:[[a,b]]}
let tInt = null;
const persistT = () => lsSet('timer', T);
const elapsed = () => T ? T.acc + (T.since ? Date.now() - T.since : 0) : 0;

function effPos() { return S.atEnd ? S.n : S.pos; }
function startTimer() {
  const p = effPos();
  if (!T) T = { bookId: S.cur.id, acc: 0, since: Date.now(), startPos: p, maxPos: p, segs: [] };
  else { T.since = Date.now(); T.startPos = p; T.maxPos = p; }
  persistT(); updateFab(); startTick();
}
function pauseTimer() {
  if (!T || !T.since) return;
  T.acc += Date.now() - T.since; T.since = null;
  T.segs.push([T.startPos, T.maxPos]);
  T.startPos = T.maxPos = effPos();
  persistT(); updateFab();
}
function trackTimerPos() {
  if (!T || !T.since || !S.cur || T.bookId !== S.cur.id) return;
  const p = effPos();
  if (p > T.maxPos) T.maxPos = p;
  else if (p < T.maxPos - 3) { // geriye büyük atlama
    T.segs.push([T.startPos, T.maxPos]); T.startPos = T.maxPos = p;
  }
  persistT();
}
function timerJump(newIdx) {
  if (!T || !T.since) return;
  T.segs.push([T.startPos, T.maxPos]); T.startPos = T.maxPos = newIdx;
  persistT();
}
function startTick() {
  clearInterval(tInt);
  tInt = setInterval(() => { updateFab(); if (!$('#timerPanel').hidden) renderPanel(); }, 1000);
}
function updateFab() {
  const f = $('#fab');
  const mine = T && S.cur && T.bookId === S.cur.id;
  if (mine) {
    f.textContent = fmtClock(elapsed());
    f.classList.toggle('paused', !T.since);
  } else { setIcon(f, 'timer'); f.classList.remove('paused'); }
}
function estWords() {
  if (!T || !S.wc) return null;
  const segs = T.segs.concat(T.since ? [[T.startPos, T.maxPos]] : []);
  return Math.round(segs.reduce((s, [a, b]) => s + wordsBetween(S.wc, a, b), 0));
}
function renderPanel() {
  const mine = T && S.cur && T.bookId === S.cur.id;
  $('#tpTime').textContent = fmtClock(mine ? elapsed() : 0);
  const w = mine ? estWords() : null;
  $('#tpInfo').textContent = !mine ? 'Okumaya başlayınca bas' : (w == null ? 'Kelime sayılıyor…' : '≈ ' + w + ' kelime');
  const b = $('#tpBtns'); b.textContent = '';
  if (!mine) b.append(h('button', { class: 'btn primary', onclick: () => { startTimer(); renderPanel(); } }, 'Başlat'));
  else {
    if (T.since) b.append(h('button', { class: 'btn', onclick: () => { pauseTimer(); renderPanel(); } }, 'Duraklat'));
    else b.append(h('button', { class: 'btn primary', onclick: () => { startTimer(); renderPanel(); } }, 'Devam'));
    b.append(h('button', { class: 'btn danger', onclick: () => { $('#timerPanel').hidden = true; finishTimer({}); } }, 'Bitir'));
  }
}
$('#fab').addEventListener('click', e => {
  e.stopPropagation();
  const p = $('#timerPanel'); p.hidden = !p.hidden;
  if (!p.hidden) renderPanel();
});

async function finishTimer({ silent }) {
  if (!T) return;
  pauseTimer();
  const t = T; T = null; persistT(); clearInterval(tInt); updateFab();
  const seconds = Math.round(t.acc / 1000);
  let book = S.books.find(b => b.id === t.bookId);
  if (seconds < 10) { if (!silent) toast('Süre çok kısa, kaydedilmedi'); return; }
  let wc = book && book.wc;
  if (!wc && S.cur && S.cur.id === t.bookId) {
    loading('Kelimeler sayılıyor…');
    await ensureText(); loading('');
    wc = S.wc;
  }
  let words = null;
  if (wc) words = Math.round(t.segs.reduce((s, [a, b]) => s + wordsBetween(wc, a, b), 0));
  const wpm = words != null ? Math.round(words / (seconds / 60)) : null;
  const rec = { bookId: t.bookId, bookName: book ? book.name : '?', bookSize: book ? book.size : 0, date: Date.now(), seconds, words, wpm };
  await DB.put('sessions', rec);
  if (book) { book.seconds = (book.seconds || 0) + seconds; await DB.put('books', book); }
  if (!silent) {
    await modal({
      title: 'Okuma bitti',
      text: 'Süre: ' + fmtDur(seconds) + '\nKelime: ' + (words != null ? words : 'hesaplanamadı') +
        '\nHız: ' + (wpm != null ? wpm + ' kelime/dk' : '—') +
        (words === 0 ? '\n\nBu PDF\'de metin bulunamadı (taranmış olabilir).' : '')
    });
  }
}

/* ekran açık kalsın */
let wl = null;
async function wake() {
  try {
    if (!lsGet('wake', true) || !S.cur || document.visibilityState !== 'visible' || wl) return;
    if ('wakeLock' in navigator) { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => { wl = null; }); }
  } catch (e) { wl = null; }
}
function releaseWake() { try { wl && wl.release(); } catch (e) {} wl = null; }
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    if (S.cur) { clearTimeout(saveT); savePos(); }
    if (T && T.since) { pauseTimer(); lsSet('timerNote', true); }
  } else {
    wake();
    if (lsGet('timerNote', false)) { lsSet('timerNote', false); if (S.cur) toast('Kronometre duraklatıldı'); }
  }
});
window.addEventListener('pagehide', () => { if (S.cur) savePos(); });
let rz;
window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(relayout, 200); });

/* ---------- yer imi ---------- */
async function toggleMark() {
  const page = Math.floor(S.pos);
  const ex = S.bookmarks.find(m => m.page === page);
  if (ex) { await DB.del('bookmarks', ex.id); S.bookmarks = S.bookmarks.filter(m => m !== ex); toast('Yer imi kaldırıldı', 1200); }
  else {
    const m = { bookId: S.cur.id, page, date: Date.now() };
    m.id = await DB.put('bookmarks', m); S.bookmarks.push(m);
    toast('Sayfa ' + (page + 1) + ' işaretlendi', 1200);
  }
  updateUI();
}
function showMarks() {
  const sh = sheet('Yer imleri');
  const draw = () => {
    sh.body.textContent = '';
    const list = h('div', { class: 'list' });
    const arr = S.bookmarks.slice().sort((a, b) => a.page - b.page);
    if (!arr.length) sh.body.append(h('p', { class: 'muted' }, 'Henüz yer imi yok. Üstteki yer imi simgesine dokun.'));
    arr.forEach(m => {
      list.append(h('div', { class: 'item' },
        h('button', { class: 'grow', style: 'text-align:left', onclick: () => { sh.close(); gotoPage(m.page); } },
          h('div', { class: 'l1' }, 'Sayfa ' + (m.page + 1)),
          h('div', { class: 'l2' }, new Date(m.date).toLocaleDateString('tr-TR'))),
        h('button', { class: 'btn danger', onclick: async () => { await DB.del('bookmarks', m.id); S.bookmarks = S.bookmarks.filter(x => x !== m); draw(); updateUI(); } }, 'Sil')));
    });
    sh.body.append(list);
  };
  draw();
}

/* ---------- arama ---------- */
function showSearch() {
  const sh = sheet('Kitapta ara');
  const inp = h('input', { type: 'search', placeholder: 'Kelime ya da ifade', autocomplete: 'off' });
  const btn = h('button', { class: 'btn primary' }, 'Ara');
  const res = h('div', { class: 'list' });
  const info = h('p', { class: 'muted' });
  sh.body.append(h('div', { class: 'searchbox' }, inp, btn), info, res);
  const lower = s => s.toLocaleLowerCase('tr');
  async function run() {
    const q = lower(inp.value.trim());
    res.textContent = ''; info.textContent = '';
    if (q.length < 2) { info.textContent = 'En az 2 harf yaz.'; return; }
    if (!S.textsDone) {
      const p = ensureText();
      const iv = setInterval(() => { info.textContent = 'Metin hazırlanıyor… %' + Math.round(S.textProg * 100); }, 300);
      await p; clearInterval(iv); info.textContent = '';
      if (!S.textsDone) { info.textContent = 'Metin okunamadı.'; return; }
    }
    let count = 0;
    for (let i = 0; i < S.n && count < 150; i++) {
      const orig = S.texts[i], low = lower(orig);
      let from = 0, idx;
      while ((idx = low.indexOf(q, from)) !== -1 && count < 150) {
        const a = Math.max(0, idx - 35), b = Math.min(orig.length, idx + q.length + 45);
        const snip = h('div', { class: 'l2' }, (a > 0 ? '…' : ''), orig.slice(a, idx), h('mark', {}, orig.slice(idx, idx + q.length)), orig.slice(idx + q.length, b), (b < orig.length ? '…' : ''));
        const pg = i;
        res.append(h('button', { class: 'item', onclick: () => { sh.close(); gotoPage(pg); } }, h('div', { class: 'grow' }, h('div', { class: 'l1' }, 'Sayfa ' + (i + 1)), snip)));
        count++; from = idx + q.length;
        if (count % 40 === 0) await tick();
      }
    }
    info.textContent = count ? count + (count >= 150 ? '+' : '') + ' sonuç' : 'Sonuç yok. (Taranmış PDF\'lerde aranamaz.)';
  }
  btn.addEventListener('click', run);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
  setTimeout(() => inp.focus(), 100);
}

/* ---------- ayarlar ---------- */
function showSettings() {
  const sh = sheet('Ayarlar');
  const b = sh.body;
  b.append(h('h4', { class: 'sec' }, 'Tema'));
  const themes = [['mavi', 'Koyu mavi', '#1f3f7a'], ['kahve', 'Kahve / krem', '#8a5a2b'], ['siyah', 'Siyah-beyaz', '#111']];
  const tw = h('div', { class: 'themes' });
  const drawT = () => {
    tw.textContent = '';
    themes.forEach(([k, label, col]) => tw.append(h('button', { class: lsGet('theme', 'mavi') === k ? 'sel' : '', onclick: () => { lsSet('theme', k); applyTheme(); drawT(); } },
      h('i', { style: 'background:' + col }), label)));
  };
  drawT(); b.append(tw);
  b.append(h('p', { class: 'muted' }, 'Karanlık mod iPhone ayarını takip eder.'));

  b.append(h('h4', { class: 'sec' }, 'Okuma'));
  const sw = h('div', { class: 'switch' + (lsGet('wake', true) ? ' on' : '') }, h('i'));
  const wrow = h('button', { class: 'item', onclick: () => { const v = !lsGet('wake', true); lsSet('wake', v); sw.classList.toggle('on', v); if (!v) releaseWake(); } },
    h('div', { class: 'grow' }, h('div', { class: 'l1' }, 'Ekran açık kalsın')), sw);
  b.append(wrow);

  b.append(h('h4', { class: 'sec' }, 'Kayıtlar'));
  const list = h('div', { class: 'list' });
  list.append(h('button', { class: 'item', onclick: showHistory }, h('div', { class: 'grow l1' }, 'Okuma geçmişi ve ortalama'), '›'));
  list.append(h('button', { class: 'item', onclick: showTrash }, h('div', { class: 'grow l1' }, 'Silinenler'), '›'));
  b.append(list);

  b.append(h('h4', { class: 'sec' }, 'Yedek'));
  const l2 = h('div', { class: 'list' });
  l2.append(h('button', { class: 'item', onclick: doBackup }, h('div', { class: 'grow' }, h('div', { class: 'l1' }, 'Yedekle'), h('div', { class: 'l2' }, 'Sayfa konumları, yer imleri ve okuma geçmişi. PDF\'ler dahil değil. Paylaş menüsünden Drive\'a kaydedebilirsin.'))));
  l2.append(h('button', { class: 'item', onclick: () => $('#restoreInput').click() }, h('div', { class: 'grow' }, h('div', { class: 'l1' }, 'Yedeği geri yükle'), h('div', { class: 'l2' }, 'Önce PDF\'leri tekrar ekle, sonra yedeği yükle. Eşleşme dosya adı ve boyutuna göre yapılır.'))));
  b.append(l2);
}

async function showHistory() {
  const sh = sheet('Okuma geçmişi');
  const ses = (await DB.all('sessions')).sort((a, b) => b.date - a.date);
  const withW = ses.filter(s => s.words != null && s.words > 0);
  const tw = withW.reduce((s, x) => s + x.words, 0), tsec = withW.reduce((s, x) => s + x.seconds, 0);
  const avg = tsec ? Math.round(tw / (tsec / 60)) : null;
  sh.body.append(h('div', { class: 'stat' },
    h('b', {}, avg != null ? avg : '—'), ' kelime/dk (genel ortalama)', h('br'),
    ses.length + ' okuma · toplam ' + fmtDur(ses.reduce((s, x) => s + x.seconds, 0))));
  const list = h('div', { class: 'list', style: 'margin-top:12px' });
  if (!ses.length) list.append(h('p', { class: 'muted' }, 'Henüz kayıt yok. Okurken yuvarlak kronometre butonunu kullan.'));
  ses.forEach(s => list.append(h('div', { class: 'item' }, h('div', { class: 'grow' },
    h('div', { class: 'l1' }, s.bookName),
    h('div', { class: 'l2' }, new Date(s.date).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }) + ' · ' + fmtDur(s.seconds) + ' · ' + (s.words != null ? s.words + ' kelime' : 'kelime yok') + (s.wpm != null ? ' · ' + s.wpm + ' kelime/dk' : ''))),
    h('button', { class: 'btn danger', onclick: async e => { await DB.del('sessions', s.id); sh.close(); showHistory(); } }, 'Sil'))));
  sh.body.append(list);
}

function showTrash() {
  const sh = sheet('Silinenler');
  const draw = () => {
    sh.body.textContent = '';
    const arr = S.books.filter(b => b.deletedAt).sort((a, b) => b.deletedAt - a.deletedAt);
    if (!arr.length) sh.body.append(h('p', { class: 'muted' }, 'Silinen kitap yok.'));
    const list = h('div', { class: 'list' });
    arr.forEach(bk => list.append(h('div', { class: 'item' },
      h('div', { class: 'grow' }, h('div', { class: 'l1' }, bk.name), h('div', { class: 'l2' }, 'Silindi: ' + fmtAgo(bk.deletedAt))),
      h('button', { class: 'btn', onclick: async () => { bk.deletedAt = null; await DB.put('books', bk); renderLibrary(); draw(); } }, 'Geri al'),
      h('button', { class: 'btn danger', onclick: async () => {
        const r = await modal({ title: 'Kalıcı olarak silinsin mi?', text: '"' + bk.name + '" ve yer imleri tamamen silinir. Bu geri alınamaz.', buttons: [{ id: 'y', label: 'Kalıcı sil', danger: true }, { id: 'n', label: 'Vazgeç' }] });
        if (r.id !== 'y') return;
        await DB.del('books', bk.id); await DB.del('files', bk.id);
        for (const m of await DB.byBook('bookmarks', bk.id)) await DB.del('bookmarks', m.id);
        S.books = S.books.filter(x => x !== bk); draw();
      } }, 'Sil'))));
    sh.body.append(list);
  };
  draw();
}

/* yedek */
async function doBackup() {
  const books = [];
  for (const b of S.books) {
    const bm = await DB.byBook('bookmarks', b.id);
    books.push({ name: b.name, size: b.size, pages: b.pages, pos: b.pos, progress: b.progress, lastRead: b.lastRead, seconds: b.seconds, finished: b.finished, deleted: !!b.deletedAt, bookmarks: bm.map(m => ({ page: m.page, date: m.date })) });
  }
  const sessions = (await DB.all('sessions')).map(s => ({ bookName: s.bookName, bookSize: s.bookSize, date: s.date, seconds: s.seconds, words: s.words, wpm: s.wpm }));
  const json = JSON.stringify({ app: 'kitap-okuyucu', version: 1, date: Date.now(), books, sessions });
  const fname = 'okuyucu-yedek-' + new Date().toISOString().slice(0, 10) + '.json';
  const file = new File([json], fname, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: fname }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = h('a', { href: URL.createObjectURL(file), download: fname });
  document.body.append(a); a.click(); a.remove();
}
async function doRestore(file) {
  try {
    const data = JSON.parse(await file.text());
    if (data.app !== 'kitap-okuyucu') throw new Error('Bu bir Okuyucu yedeği değil.');
    let matched = 0, missing = 0;
    for (const bb of data.books) {
      const b = S.books.find(x => x.name === bb.name && x.size === bb.size);
      if (!b) { missing++; continue; }
      b.pos = bb.pos; b.progress = bb.progress; b.lastRead = bb.lastRead; b.seconds = Math.max(b.seconds || 0, bb.seconds || 0); b.finished = bb.finished;
      await DB.put('books', b);
      for (const m of await DB.byBook('bookmarks', b.id)) await DB.del('bookmarks', m.id);
      for (const m of bb.bookmarks) await DB.put('bookmarks', { bookId: b.id, page: m.page, date: m.date });
      matched++;
    }
    const have = new Set((await DB.all('sessions')).map(s => s.date + '|' + s.bookName));
    let ns = 0;
    for (const s of data.sessions || []) {
      if (have.has(s.date + '|' + s.bookName)) continue;
      const b = S.books.find(x => x.name === s.bookName && x.size === s.bookSize);
      await DB.put('sessions', Object.assign({}, s, { bookId: b ? b.id : null })); ns++;
    }
    renderLibrary();
    await modal({ title: 'Yedek yüklendi', text: matched + ' kitap eşleşti, ' + ns + ' okuma kaydı eklendi.' + (missing ? '\n' + missing + ' kitap kitaplıkta yok. O PDF\'leri ekleyip yedeği tekrar yükle.' : '') });
  } catch (e) { await modal({ title: 'Yedek yüklenemedi', text: String(e.message || e) }); }
}

/* ---------- bağlantılar ---------- */
function wire() {
  setIcon($('#btnAdd'), 'plus'); setIcon($('#btnSettings'), 'gear');
  setIcon($('#btnBack'), 'back'); setIcon($('#btnSearch'), 'search'); setIcon($('#btnMark'), 'mark');
  setIcon($('#btnMarks'), 'marks'); setIcon($('#btnZoomOut'), 'zout'); setIcon($('#btnZoomIn'), 'zin');
  setIcon($('#fab'), 'timer');
  const pick = () => $('#fileInput').click();
  $('#btnAdd').addEventListener('click', pick);
  $('#btnAdd2').addEventListener('click', pick);
  $('#btnSettings').addEventListener('click', showSettings);
  $('#fileInput').addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) addFiles(f); });
  $('#restoreInput').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) doRestore(f); });
  $('#btnBack').addEventListener('click', closeBook);
  $('#btnSearch').addEventListener('click', showSearch);
  $('#btnMark').addEventListener('click', toggleMark);
  $('#btnMarks').addEventListener('click', showMarks);
  $('#btnZoomIn').addEventListener('click', () => setZoom(S.zoom + 0.25));
  $('#btnZoomOut').addEventListener('click', () => setZoom(S.zoom - 0.25));
  $('#btnGoto').addEventListener('click', async () => {
    const r = await modal({ title: 'Sayfaya git', text: '1 – ' + S.n, input: { type: 'number', inputmode: 'numeric', min: '1', max: String(S.n), placeholder: 'Sayfa numarası' },
      buttons: [{ id: 'go', label: 'Git', primary: true }, { id: 'cancel', label: 'Vazgeç' }] });
    const v = parseInt(r.value, 10);
    if (r.id === 'go' && v >= 1) gotoPage(v - 1);
  });
  const sl = $('#slider');
  sl.addEventListener('input', () => { $('#btnGoto').textContent = sl.value + ' / ' + S.n; clearTimeout(barTimer); });
  sl.addEventListener('change', () => gotoPage(+sl.value - 1));
  document.addEventListener('click', e => {
    const p = $('#timerPanel');
    if (!p.hidden && !p.contains(e.target) && e.target !== $('#fab')) p.hidden = true;
  });
}

async function init() {
  applyTheme();
  wire();
  try { await DB.open(); } catch (e) {
    await modal({ title: 'Depolama açılamadı', text: 'Bu tarayıcı veri saklamayı engelliyor (özel gezinme olabilir).' });
    return;
  }
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
  await loadBooks();
  renderLibrary();
  if (T) { if (T.since) { T.acc += Date.now() - T.since; T.since = null; T.segs.push([T.startPos, T.maxPos]); persistT(); } }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
init();
