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
  pen: '<path d="M4 20h6M14 4l6 6-9 9H5v-6z"/>',
  marks: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  zin: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M11 8v6M8 11h6"/>',
  zout: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M8 11h6"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
  flame: '<path d="M12 12c2-2.96 0-7-1-8 0 3.04-1.77 4.74-3 6-1.23 1.26-2 3.24-2 5a6 6 0 1012 0c0-1.53-1.06-3.94-2-5-1.79 3-2.79 3-4 2z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
  ask: '<path d="M4 5h16v11H9l-5 4z"/><path d="M12 8.5v.01M12 11.5c0-1 1.5-1.2 1.5-2.4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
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

/* iOS uyarı kutusu (2 düğme) ya da eylem sayfası (3+ düğme, giriş yok) */
function modal({ title, text, input, buttons }) {
  return new Promise(res => {
    const btns = buttons || [{ id: 'ok', label: 'Tamam', primary: true }];
    const ov = h('div', { class: 'overlay' });
    let inp = null;
    const done = (id) => { ov.style.transition = 'opacity .2s'; ov.style.opacity = '0'; setTimeout(() => ov.remove(), 200); res({ id, value: inp ? inp.value : null }); };
    if (!input && btns.length >= 3) {
      ov.classList.add('sheetmode');
      const cancel = btns.find(b => b.id === 'cancel');
      const grp = h('div', { class: 'grp' });
      if (title || text) grp.append(h('div', { class: 'hd' }, [title, text].filter(Boolean).join('\n')));
      btns.filter(b => b !== cancel).forEach(b => grp.append(h('button', { class: b.danger ? 'd' : '', onclick: () => done(b.id) }, b.label)));
      const box = h('div', { class: 'asheet' }, grp);
      if (cancel) box.append(h('button', { class: 'cancel', onclick: () => done('cancel') }, cancel.label));
      ov.append(box);
    } else {
      const box = h('div', { class: 'alert' });
      const body = h('div', { class: 'abody' });
      if (title) body.append(h('h3', {}, title));
      if (text) body.append(h('p', {}, text));
      if (input) { inp = h('input', Object.assign({ autocomplete: 'off' }, input)); body.append(inp); }
      box.append(body);
      const row = h('div', { class: 'abtns' + (btns.length > 2 ? ' col' : '') });
      btns.forEach(b => row.append(h('button', { class: (b.primary ? 'p ' : '') + (b.danger ? 'd' : ''), onclick: () => done(b.id) }, b.label)));
      box.append(row); ov.append(box);
    }
    ov.addEventListener('click', e => { if (e.target === ov && !input) done('cancel'); });
    document.body.append(ov);
    if (inp) setTimeout(() => inp.focus(), 80);
  });
}
/* iOS gibi sağdan giren sayfa: büyük başlık, kaydırınca cam çubukta küçük başlık */
function sheet(title, onClose) {
  const el = h('div', { class: 'sheet' });
  const back = h('button', { class: 'navback', 'aria-label': 'Geri' });
  const bi = h('span'); setIcon(bi, 'back'); back.append(bi, 'Geri');
  const nav = h('header', { class: 'nav' }, back, h('span', { class: 'navtitle' }, title), h('span', { style: 'width:70px' }));
  const scroll = h('div', { class: 'body' });
  const body = h('div');
  scroll.append(h('h1', { class: 'ltitle' }, title), body);
  scroll.addEventListener('scroll', () => nav.classList.toggle('solid', scroll.scrollTop > 28), { passive: true });
  const close = () => { el.classList.add('out'); setTimeout(() => { el.remove(); if (onClose) onClose(); }, 280); };
  back.addEventListener('click', close);
  el.append(scroll, nav); document.body.append(el);
  return { el, body, close };
}

/* ---------- veritabanı ---------- */
const DB = {
  db: null,
  /* Sürüm numarası verilmeden açılır: başka bir sürümün oluşturduğu (örn. sürüm 2) veri tabanı hata vermeden olduğu gibi açılır, veriye dokunulmaz.
     Eksik depo varsa yalnızca onlar eklenir; mevcut depolar ve kayıtlar silinmez. */
  open() {
    const NEED = { books: { keyPath: 'id' }, files: { keyPath: 'id' }, bookmarks: { keyPath: 'id', autoIncrement: true, idx: 'bookId' }, sessions: { keyPath: 'id', autoIncrement: true, idx: 'bookId' } };
    const mk = (d, tx) => {
      for (const n in NEED) {
        const o = NEED[n]; let st;
        if (!d.objectStoreNames.contains(n)) { st = d.createObjectStore(n, o.autoIncrement ? { keyPath: o.keyPath, autoIncrement: true } : { keyPath: o.keyPath }); if (o.idx) st.createIndex(o.idx, o.idx); }
        else if (o.idx && tx) { st = tx.objectStore(n); if (!st.indexNames.contains(o.idx)) st.createIndex(o.idx, o.idx); }
      }
    };
    const go = ver => new Promise((res, rej) => {
      const r = ver ? indexedDB.open('kitap-okuyucu', ver) : indexedDB.open('kitap-okuyucu');
      r.onupgradeneeded = () => mk(r.result, r.transaction);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('blocked'));
    });
    return go().then(async d => {
      if (Object.keys(NEED).every(n => d.objectStoreNames.contains(n))) { this.db = d; return; }
      const v = d.version; d.close();
      this.db = await go(v + 1);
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

/* yer imi/vurgu değişince kitabın "değişim zamanı" güncellenir (cihazlar arası eşitleme için) */
let bmQuiet = false;
const bmTouch = id => { if (id != null && !bmQuiet) lsSet('bmT_' + id, Date.now()); };
{ const _put = DB.put.bind(DB), _del = DB.del.bind(DB);
  DB.put = async (st, v) => { const r = await _put(st, v); if (st === 'bookmarks') bmTouch(v && v.bookId); return r; };
  DB.del = async (st, k) => { let bid = null; if (st === 'bookmarks' && !bmQuiet) { try { const m = await DB.get(st, k); bid = m && m.bookId; } catch (e) {} } const r = await _del(st, k); bmTouch(bid); return r; }; }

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

/* hız / kalan süre */
S.sessions = []; S.libQuery = ''; S.bbox = []; S.fit = null; S.wpm = null;
const trLower = s => s.toLocaleLowerCase('tr');
function wpmOf(arr) {
  const a = arr.filter(s => s.words > 0 && s.seconds > 0 && !s.ex);   // süre ağırlıklı: toplam kelime ÷ toplam dakika; ex = ortalamadan hariç
  const w = a.reduce((x, s) => x + s.words, 0), t = a.reduce((x, s) => x + s.seconds, 0);
  return t ? w / (t / 60) : null;
}
function wpmFor(bookId) { return wpmOf(S.sessions.filter(s => s.bookId === bookId)) || wpmOf(S.sessions); }
function remainingSec(wc, pos, wpm) {
  if (!wc || !wpm) return null;
  const words = wordsBetween(wc, pos, wc.length);
  return words > 0 ? words / wpm * 60 : null;
}
async function loadSessions() { S.sessions = await DB.all('sessions'); S.wpm = S.cur ? wpmFor(S.cur.id) : null; }

/* günlük hedef / seri */
const dayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
let DAILY = lsGet('daily', {});
let dailyDirty = false;
function today() { const k = dayKey(); return DAILY[k] || (DAILY[k] = { sec: 0, pg: 0 }); }
function saveDaily() {
  if (!dailyDirty) return;
  const keys = Object.keys(DAILY).sort();
  while (keys.length > 3000) delete DAILY[keys.shift()];
  lsSet('daily', DAILY); dailyDirty = false;
}
/* ---- seri, başarılar, günlük hedef (isteğe bağlı) ---- */
const MILESTONES = [1, 3, 5, 30, 100, 200, 300];
const dayHas = d => ((DAILY[dayKey(d)] || {}).sec || 0) >= 60;
function weekKey(d) { const m = new Date(d); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return dayKey(m); }
/* Seri: günde en az 1 dk okunan ardışık günler. Haftada bir gün atlama (dondurma) seriyi bozmaz. */
function calcStreak() {
  const keys = Object.keys(DAILY).filter(k => DAILY[k].sec >= 60).sort();
  const used = {};
  if (!keys.length) return { n: 0, used };
  const first = keys[0], d = new Date();
  let n = 0;
  if (!dayHas(d)) d.setDate(d.getDate() - 1);          // bugün henüz okunmadıysa dünden say
  while (dayKey(d) >= first) {
    if (dayHas(d)) n++;
    else { const wk = weekKey(d); if (!used[wk]) used[wk] = true; else break; }
    d.setDate(d.getDate() - 1);
  }
  return { n, used };
}
const getGoal = () => {
  const g = lsGet('goal', null);
  return g && g.on === true ? g : { type: (g && g.type) || 'sure', value: (g && g.value) || 30, on: false };
};
const getAch = () => lsGet('ach', { earned: {}, pending: [] });
function checkAchievements() {
  const { n } = calcStreak();
  if (n > lsGet('bestStreak', 0)) lsSet('bestStreak', n);
  const A = getAch(); let ch = false;
  for (const m of MILESTONES) if (n >= m && !A.earned[m]) { A.earned[m] = Date.now(); A.pending.push(m); ch = true; }
  if (ch) lsSet('ach', A);
  return n;
}
async function setGoalValue(type) {
  const def = type === 'sure' ? 30 : 20;
  const r = await modal({ title: type === 'sure' ? 'Günde kaç dakika?' : 'Günde kaç sayfa?', input: { type: 'number', inputmode: 'numeric', min: '1', value: String(def) },
    buttons: [{ id: 'ok', label: 'Kaydet', primary: true }, { id: 'cancel', label: 'Vazgeç' }] });
  const v = parseInt(r.value, 10);
  if (r.id !== 'ok' || !(v >= 1)) return false;
  lsSet('goal', { type, value: clamp(v, 1, 2000), on: true }); renderGoal(); return true;
}
async function openGoalMenu() {
  const g = getGoal();
  const pickType = async () => {
    const r = await modal({ title: 'Günlük hedef', text: 'Hedefini nasıl koyalım?', buttons: [
      { id: 'sure', label: 'Süre hedefi (dakika)' }, { id: 'sayfa', label: 'Sayfa hedefi' }, { id: 'cancel', label: 'Vazgeç' }] });
    if (r.id === 'sure' || r.id === 'sayfa') await setGoalValue(r.id);
  };
  if (!g.on) { await pickType(); return; }
  const r = await modal({ title: 'Günlük hedef', text: 'Şu an: günde ' + g.value + (g.type === 'sure' ? ' dakika' : ' sayfa'), buttons: [
    { id: 'chg', label: 'Hedefi değiştir' }, { id: 'off', label: 'Hedefi kapat', danger: true }, { id: 'cancel', label: 'Vazgeç' }] });
  if (r.id === 'chg') await pickType();
  if (r.id === 'off') { lsSet('goal', Object.assign({}, g, { on: false })); renderGoal(); toast('Günlük hedef kapatıldı', 1500); }
}
function renderGoal() {
  const box = $('#goalStrip');
  if (!activeBooks().length) { box.hidden = true; return; }
  const st = calcStreak(), n = st.n, best = Math.max(lsGet('bestStreak', 0), n);
  const A = getAch(), nextM = MILESTONES.find(m => m > n), prevM = [0].concat(MILESTONES).filter(m => m <= n).pop();
  box.textContent = '';
  const flame = icon('flame');
  const top = h('button', { class: 'sstop', onclick: showAchievementsPage, 'aria-label': 'Başarılar' },
    h('div', { class: 'ss1' },
      h('div', { class: 'ssn' + (n > 0 ? ' on' : '') }, flame, n > 0 ? n + ' günlük seri' : 'Seriyi başlat'),
      h('div', { class: 'ssb' }, 'En uzun: ' + best + ' gün ›')),
    h('div', { class: 'medrow' }, MILESTONES.map(m => h('span', { class: 'med ' + (A.earned[m] ? 'on' : 'off') }, String(m)))),
    h('div', { class: 'ssx' }, nextM ? (n > 0 ? 'Sıradaki: ' + nextM + ' günlük seri, ' + (nextM - n) + ' gün kaldı' : 'Bugün 1 dk oku, serin başlasın') : 'Tüm başarılar tamam'),
    nextM ? h('div', { class: 'gb s' }, h('i', { style: 'width:' + Math.round(clamp((n - prevM) / (nextM - prevM), 0, 1) * 100) + '%' })) : null);
  box.append(top);
  const g = getGoal();
  if (g.on) {
    const t = today(), cur = g.type === 'sure' ? Math.floor(t.sec / 60) : Math.floor(t.pg), frac = clamp(cur / g.value, 0, 1);
    if (frac >= 1 && window.okuyucuDog) window.okuyucuDog.goalDone();   // köpek sevinir (günde bir kez)
    box.append(h('div', { class: 'ssg' },
      h('div', { class: 'gl' }, h('span', {}, 'Bugün ' + cur + ' / ' + g.value + ' ' + (g.type === 'sure' ? 'dk' : 'sayfa') + (frac >= 1 ? ' ✓' : '')),
        h('button', { class: 'ssedit', onclick: openGoalMenu }, 'Düzenle')),
      h('div', { class: 'gb' }, h('i', { style: 'width:' + Math.round(frac * 100) + '%' }))));
  } else {
    const t = icon('target');
    box.append(h('button', { class: 'ssg add', onclick: openGoalMenu }, h('span', { class: 'sadd' }, t, 'Hedef ekle'), h('span', { class: 'shint' }, 'İstersen günlük hedef koy')));
  }
  box.hidden = false;
}

/* ortalamalar: takvim günü başına ve okuduğun günlerde */
function readingStats() {
  const keys = Object.keys(DAILY).filter(k => DAILY[k].sec > 0 || DAILY[k].pg > 0).sort();
  const todayK = dayKey(), msDay = 864e5;
  const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00') - new Date(a + 'T00:00')) / msDay) + 1;
  const calc = (label, from) => {
    let sec = 0, pg = 0, act = 0;
    for (const k of keys) if (k >= from) { sec += DAILY[k].sec; pg += DAILY[k].pg; if (DAILY[k].sec >= 60) act++; }
    const span = Math.max(1, daysBetween(from, todayK));
    return { label, span, act, min: sec / 60 / span, pg: pg / span, actMin: act ? sec / 60 / act : 0, actPg: act ? pg / act : 0, totalMin: sec / 60 };
  };
  const ago = n => { const d = new Date(); d.setDate(d.getDate() - (n - 1)); return dayKey(d); };
  const first = keys[0] || todayK;
  return [calc('Son 7 gün', ago(7) < first && keys.length ? first : ago(7)), calc('Son 30 gün', ago(30) < first && keys.length ? first : ago(30)), calc('Tüm zaman', first)];
}

function showAchievementsPage() {
  const sh = sheet('Başarılar');
  const st = calcStreak(), n = st.n, best = Math.max(lsGet('bestStreak', 0), n), A = getAch();
  const freeze = st.used[weekKey(new Date())] ? 0 : 1;
  sh.body.append(h('div', { class: 'astats' },
    h('div', {}, h('b', { style: 'color:#ff9500' }, String(n)), h('span', {}, 'Güncel seri')),
    h('div', {}, h('b', {}, String(best)), h('span', {}, 'En uzun seri')),
    h('div', {}, h('b', { style: 'color:var(--green)' }, String(freeze)), h('span', {}, 'Dondurma hakkı'))));
  const rs = readingStats();
  sh.body.append(h('h4', { class: 'sec' }, 'Günlük ortalama'));
  const rows = h('div', { class: 'list' });
  rs.forEach(r => rows.append(h('div', { class: 'item' }, h('div', { class: 'grow' }, h('div', { class: 'l1' }, r.label),
    h('div', { class: 'l2' }, r.act ? 'Okuduğun ' + r.act + ' günde: ' + Math.round(r.actMin) + ' dk, ' + (Math.round(r.actPg * 10) / 10) + ' sayfa' : 'Henüz kayıt yok')),
    h('div', { style: 'text-align:right;font-variant-numeric:tabular-nums' }, h('div', { class: 'l1' }, Math.round(r.min) + ' dk'), h('div', { class: 'l2', style: 'margin:0' }, (Math.round(r.pg * 10) / 10) + ' sayfa')))));
  sh.body.append(rows, h('p', { class: 'muted' }, 'Büyük rakamlar takvim günü başınadır (okumadığın günler dahil). Sayfa sayısı kaydırdığın sayfalardan hesaplanır, yaklaşıktır.'));
  sh.body.append(h('h4', { class: 'sec' }, 'Başarılar'));
  const list = h('div', { class: 'list' });
  MILESTONES.forEach(m => {
    const e = A.earned[m];
    list.append(h('div', { class: 'item' }, h('span', { class: 'med ' + (e ? 'on' : 'off') }, String(m)),
      h('div', { class: 'grow' }, h('div', { class: 'l1' }, m + ' günlük seri')),
      h('span', { class: 'l2', style: 'margin:0' }, e ? new Date(e).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) : (m - n) + ' gün kaldı')));
  });
  sh.body.append(list, h('p', { class: 'muted' }, 'Günde en az 1 dk okuyunca seri artar. Haftada bir gün atlarsan seri bozulmaz (dondurma hakkı).'));
}

/* ---- başarı kartı: dönen madalya, parıltı ve çan sesi ---- */
let AC = null;
function audioUnlock() {
  try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) {}
}
['pointerdown', 'touchend', 'click'].forEach(ev => document.addEventListener(ev, audioUnlock, { passive: true }));
function playChime() {
  if (!lsGet('achSound', true)) return;
  audioUnlock(); if (!AC) return;
  const t0 = AC.currentTime + 0.05;
  [[1046.5, 0], [1568, 0.17], [2093, 0.36]].forEach(([f, dt]) => {
    const t = t0 + dt, master = AC.createGain();
    master.gain.setValueAtTime(0.0001, t);
    master.gain.exponentialRampToValueAtTime(0.2, t + 0.01);
    master.gain.exponentialRampToValueAtTime(0.0001, t + 1.9);
    master.connect(AC.destination);
    [[1, 1], [2.76, 0.32], [5.4, 0.12]].forEach(([mul, g]) => {
      const o = AC.createOscillator(), gg = AC.createGain();
      o.type = 'sine'; o.frequency.value = f * mul; gg.gain.value = g;
      o.connect(gg); gg.connect(master); o.start(t); o.stop(t + 2);
    });
  });
}
function celebrate(m) {
  return new Promise(res => {
    const next = MILESTONES.find(x => x > m);
    const ov = h('div', { class: 'achv' });
    const stage = h('div', { class: 'astage' }, h('div', { class: 'ahalo' }),
      h('div', { class: 'amedal' }, h('div', { class: 'aface' }, icon('flame'), h('span', { class: 'anum' }, String(m))), h('i', { class: 'ashine' })));
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2, r = 70 + Math.random() * 70;
      stage.append(h('i', { class: 'asp', style: '--x:' + Math.round(Math.cos(a) * r) + 'px;--y:' + Math.round(Math.sin(a) * r - 40) + 'px;animation-delay:' + (0.5 + Math.random() * 1.6).toFixed(2) + 's;width:' + (4 + Math.random() * 5).toFixed(1) + 'px;height:' + (4 + Math.random() * 5).toFixed(1) + 'px' }));
    }
    const card = h('div', { class: 'acard' }, stage,
      h('div', { class: 'ak' }, 'Başarı kazanıldı'),
      h('div', { class: 'at' }, m + ' günlük seriyi tamamladın'),
      h('div', { class: 'ax' }, m === 1 ? 'İlk gününü okudun. Yarın da oku, seri büyüsün.' : m + ' gün üst üste okudun. ' + (next ? 'Sıradaki hedef: ' + next + ' günlük seri.' : 'Tüm başarıları tamamladın.')),
      h('button', { class: 'btn primary', onclick: () => { ov.style.transition = 'opacity .3s'; ov.style.opacity = '0'; setTimeout(() => { ov.remove(); res(); }, 300); } }, 'Devam'));
    ov.append(card); document.body.append(ov);
    setTimeout(playChime, 350);
  });
}
let achBusy = false;
async function maybeShowAchievement() {
  if (achBusy || TOUR.active || S.cur) return;
  achBusy = true;
  try {
    for (;;) {
      const A = getAch();
      if (!A.pending.length) break;
      const m = A.pending.shift(); lsSet('ach', A);
      await celebrate(m);
      renderGoal();
    }
  } finally { achBusy = false; }
}

function renderLibrary() {
  const grid = $('#grid'); grid.textContent = '';
  renderGoal();
  if (window.gulRender) gulRender();
  const all = activeBooks();
  const q = trLower(S.libQuery.trim());
  const list = q ? all.filter(b => trLower(b.name).includes(q)) : all;
  $('#empty').hidden = all.length > 0;
  if (all.length && !list.length) grid.append(h('p', { class: 'muted', style: 'grid-column:1/-1;text-align:center;padding:30px 0' }, 'Eşleşen kitap yok.'));
  for (const b of list) {
    const card = h('div', { class: 'card', 'data-id': b.id, role: 'button', tabindex: '0', style: q ? 'animation:none' : 'animation-delay:' + Math.min(list.indexOf(b), 8) * 45 + 'ms', onclick: () => { if (card._lp) { card._lp = false; return; } openBook(b.id); } });
    attachLongPress(card, () => bookMenu(b));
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
      h('div', { class: 's' }, 'Toplam süre: ' + (b.seconds ? fmtDur(b.seconds) : '—')),
      (() => { const r = b.finished ? null : remainingSec(b.wc, b.pos || 0, wpmFor(b.id)); return r ? h('div', { class: 's' }, '~' + fmtDur(r) + ' kaldı') : null; })()
    ));
    grid.append(card);
  }
  upgradeCovers();
}

/* kitap kartına basılı tutma (yarım saniye): menüyü açar, tıklamayı yutar */
function attachLongPress(card, fn) {
  let tm = 0, sx = 0, sy = 0;
  card.addEventListener('pointerdown', e => {
    if (e.target.closest('.more')) return;
    card._lp = false; sx = e.clientX; sy = e.clientY;
    clearTimeout(tm);
    tm = setTimeout(() => { card._lp = true; fn(); }, 520);
  });
  card.addEventListener('pointermove', e => { if (tm && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) { clearTimeout(tm); tm = 0; } });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => card.addEventListener(ev, () => { clearTimeout(tm); tm = 0; }));
  card.addEventListener('contextmenu', e => e.preventDefault());
}
async function renameBook(b) {
  const r = await modal({ title: 'Adı değiştir', text: 'Kitaplıkta görünen adı.', input: { type: 'text', value: b.name, placeholder: 'Kitap adı', maxlength: '120' },
    buttons: [{ id: 'ok', label: 'Kaydet', primary: true }, { id: 'cancel', label: 'Vazgeç' }] });
  const nn = (r.value || '').trim();
  if (r.id !== 'ok' || !nn || nn === b.name) return;
  if (!b.orig) b.orig = b.name;           // yedek eşleşmesi için özgün dosya adı korunur
  b.name = nn;
  await DB.put('books', b);
  for (const ss of S.sessions) if (ss.bookId === b.id) { ss.bookName = nn; await DB.put('sessions', ss); }
  renderLibrary(); toast('Ad değiştirildi', 1500);
}
async function bookMenu(b) {
  const r = await modal({
    title: b.name,
    buttons: [
      { id: 'fin', label: b.finished ? 'Bitti işaretini kaldır' : 'Bitti olarak işaretle' },
      { id: 'ren', label: 'Adı değiştir' },
      { id: 'det', label: 'Detaylar' },
      { id: 'del', label: 'Sil (Silinenler\'e taşı)', danger: true },
      { id: 'cancel', label: 'Vazgeç' },
    ].filter(x => !TOUR.active || x.id === 'det' || x.id === 'cancel')   // turda silme/işaretleme gizli
  });
  if (r.id === 'det') {
    const ses = S.sessions.filter(s => s.bookId === b.id);
    const own = wpmOf(ses), rem = b.finished ? null : remainingSec(b.wc, b.pos || 0, own || wpmOf(S.sessions));
    await modal({ title: 'Detaylar', text: b.name +
      '\n\nSayfa: ' + Math.min(b.pages, Math.floor(b.pos || 0) + 1) + ' / ' + b.pages +
      '\nİlerleme: %' + pct(b) +
      '\nToplam süre: ' + (b.seconds ? fmtDur(b.seconds) : '—') +
      '\nKronometre seansı: ' + ses.length +
      '\nOrtalama hız: ' + (own ? Math.round(own) + ' kelime/dk' : 'henüz kayıt yok') +
      '\nKalan tahmini: ' + (rem ? '~' + fmtDur(rem) : '—') +
      '\nEklenme: ' + new Date(b.addedAt).toLocaleDateString('tr-TR') });
  }
  tourNotify('menu');
  if (r.id === 'fin') { b.finished = !b.finished; await DB.put('books', b); renderLibrary(); toast(b.finished ? 'Bitti olarak işaretlendi' : 'Bitti işareti kaldırıldı', 1500); }
  if (r.id === 'ren') await renameBook(b);
  if (r.id === 'del') {
    b.deletedAt = Date.now(); await DB.put('books', b); renderLibrary();
    toast('Silinenler klasörüne taşındı');
  }
}

/* bilgisayarda eski düşük çözünürlüklü kapakları arka planda yükselt */
let coverUp = false;
async function upgradeCovers() {
  if (coverUp || !deskMQ.matches) return;
  coverUp = true;
  try {
    for (const b of S.books.slice()) {
      if (b.cvq >= 2 || b.deletedAt) continue;
      try {
        const f = await DB.get('files', b.id);
        if (!f) continue;
        const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await f.blob.arrayBuffer()) }).promise;
        const c = await makeCover(pdf, 600); pdf.destroy();
        b.cover = c; b.cvq = 2; await DB.put('books', b);
        const im = document.querySelector('.card[data-id="' + b.id + '"] .cover'); if (im) im.src = c;
      } catch (e) { b.cvq = 2; }
    }
  } finally { coverUp = false; }
}

/* PDF ekleme */
async function makeCover(pdf, w) {
  const page = await pdf.getPage(1);
  const v1 = page.getViewport({ scale: 1 });
  const vp = page.getViewport({ scale: (w || 600) / v1.width });
  const cv = document.createElement('canvas');
  cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  const url = cv.toDataURL('image/jpeg', 0.86);
  cv.width = 0;
  return url;
}
async function addFiles(files) {
  let added = 0;
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const name = f.name.replace(/\.pdf$/i, '');
    const dup = S.books.find(b => (b.orig || b.name) === name && b.size === f.size);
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
        pos: 0, progress: 0, seconds: 0, finished: false, deletedAt: null, cover, cvq: 2, wc: null,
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
  if (added && !lsGet('tourOffered', false)) setTimeout(offerTour, 900);
}

/* ---------- TELEGRAM'DAN GETİR ---------- */
/* Bot şifresi uygulamada yok: Cloudflare Worker'da durur. Burada yalnızca Worker adresi ve uygulama anahtarı saklanır. */
const TG_MAX = 20 * 1024 * 1024; // Bot API'nin indirme sınırı
const tgOk = () => !!(lsGet('tgUrl', '') && lsGet('tgKey', ''));
function tgSetup(code) {
  const [u, k] = String(code).trim().split('|');
  if (!/^https:\/\/[\w.-]+/.test(u || '') || !k || k.length < 16) return false;
  lsSet('tgUrl', u.replace(/\/+$/, '')); lsSet('tgKey', k); return true;
}
async function tgFetch(path, opt) {
  let r;
  try { r = await fetch(lsGet('tgUrl', '') + path, Object.assign({ headers: { authorization: 'Bearer ' + lsGet('tgKey', '') } }, opt)); }
  catch (e) { throw new Error('İnternete ulaşılamadı.'); }
  if (r.status === 401) throw new Error('Bağlantı anahtarı geçersiz. Bağlantıyı kaldırıp yeniden kur.');
  if (!r.ok) {
    let d = ''; try { d = (await r.json()).error || ''; } catch (e) {}
    const er = new Error('Sunucu yanıt vermedi (' + r.status + ').'); er.status = r.status; er.detail = d; throw er;
  }
  return r;
}
const tgList = async () => (await (await tgFetch('/list')).json()).docs;
async function tgDownload(f) {
  const r = await tgFetch('/file/' + encodeURIComponent(f.uid));
  return new File([await r.blob()], f.name, { type: 'application/pdf' });
}
(function () { // kurulum bağlantısı: #tg=adres|anahtar
  const m = /[#&]tg=([^&]+)/.exec(location.hash);
  if (m) { const ok = tgSetup(decodeURIComponent(m[1])); history.replaceState(null, '', location.pathname + location.search); if (ok) setTimeout(() => toast('Telegram bağlandı. + > Telegram\'dan getir'), 1200); }
})();
async function showTelegram() {
  const sh = sheet('Telegram\'dan getir');
  const b = sh.body;
  const draw = async () => {
    if (sh.stop) sh.stop();
    b.textContent = '';
    if (!tgOk()) {
      b.append(h('p', { class: 'muted' }, 'Kendi Telegram botuna PDF gönderirsin, burada listelenir, dokununca kitaplığa eklenir. Kurulumdaki "bağlantı kodunu" aşağıya yapıştır.'));
      const inp = h('input', { type: 'text', placeholder: 'Bağlantı kodu', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', style: 'width:100%;padding:12px;border-radius:12px;border:.5px solid var(--line);background:var(--fill);color:inherit;font-size:16px;box-sizing:border-box' });
      b.append(inp, h('div', { style: 'margin-top:12px' }, h('button', { class: 'btn primary', onclick: async () => {
        if (!tgSetup(inp.value)) return toast('Kod yanlış görünüyor');
        loading('Denetleniyor…');
        try { await tgList(); loading(''); draw(); } catch (e) { loading(''); lsSet('tgUrl', ''); lsSet('tgKey', ''); toast(e.message, 3500); }
      } }, 'Bağlan')));
      return;
    }
    const list = h('div', { class: 'list' });
    const msg = h('p', { class: 'muted' }, 'Yükleniyor…');
    const hint = h('p', { class: 'muted' }, 'PDF eklemek için Telegram\'da PDF\'nin üstüne dokun, "İlet"i seç, listeden botunu seç. Burada kendiliğinden görünür.');
    const q = h('input', { type: 'search', placeholder: 'Kitap adı ara', autocomplete: 'off', style: 'width:100%;padding:10px 12px;border-radius:12px;border:.5px solid var(--line);background:var(--fill);color:inherit;font-size:16px;box-sizing:border-box;margin-bottom:10px' });
    q.hidden = true;
    b.append(h('div', { style: 'display:flex;gap:10px;margin-bottom:10px' },
      h('button', { class: 'btn', onclick: () => draw() }, 'Yenile'),
      h('button', { class: 'btn danger', onclick: async () => {
        const r = await modal({ title: 'Bağlantı kaldırılsın mı?', text: 'Telefondaki bağlantı bilgisi silinir. Telegram\'daki PDF\'ler silinmez.', buttons: [{ id: 'cancel', label: 'Vazgeç' }, { id: 'ok', label: 'Kaldır', danger: true }] });
        if (r.id === 'ok') { lsSet('tgUrl', ''); lsSet('tgKey', ''); draw(); }
      } }, 'Bağlantıyı kaldır')), hint, q, msg, list);
    let files;
    try { files = await tgList(); } catch (e) { msg.textContent = e.message; return; }
    const norm = x => String(x).toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
    const render = () => {
      list.textContent = '';
      q.hidden = files.length < 4 && !q.value;
      hint.hidden = files.length > 0;
      if (!files.length) { msg.textContent = 'Henüz PDF yok. Botuna bir PDF ilet; bu ekran açıkken de kendiliğinden yenilenir.'; return; }
      const nq = norm(q.value.trim());
      const shown = files.filter(f => !nq || norm(f.name).includes(nq));
      msg.textContent = shown.length ? '' : 'Eşleşen kitap yok.';
      shown.slice().reverse().forEach(f => {
        const big = f.size > TG_MAX;
        const mb = f.size ? (f.size / 1048576).toFixed(1) + ' MB' : '';
        list.append(h('button', { class: 'item', onclick: async () => {
          if (big) return modal({ title: 'Dosya çok büyük', text: 'Telegram botları en fazla 20 MB indirebilir. Bu PDF ' + mb + '. Küçültüp tekrar gönder ya da Dosyalar uygulamasından ekle.' });
          loading('İndiriliyor…');
          try {
            const file = await tgDownload(f);
            loading('');
            const n = S.books.length;
            await addFiles([file]);
            if (S.books.length > n) { tgFetch('/doc/' + encodeURIComponent(f.uid), { method: 'DELETE' }).catch(() => {}); sh.close(); }
          } catch (e) { loading(''); toast(e.message, 3500); }
        } }, h('div', { class: 'grow' }, h('div', { class: 'l1' }, f.name.replace(/\.pdf$/i, '')), h('div', { class: 'l2' }, mb + (big ? ' · 20 MB üstü, eklenemez' : ''))), big ? '' : '+'));
      });
    };
    q.addEventListener('input', render);
    render();
    // Ekran açıkken uygulamaya dönülünce ya da 10 sn'de bir listeyi tazele
    const refresh = async () => {
      if (!document.body.contains(sh.el)) { document.removeEventListener('visibilitychange', refresh); return; }
      if (document.hidden) return;
      try { const nf = await tgList(); if (JSON.stringify(nf) !== JSON.stringify(files)) { files = nf; render(); } } catch (e) {}
    };
    const iv = setInterval(() => { if (!document.body.contains(sh.el)) clearInterval(iv); else refresh(); }, 10000);
    document.addEventListener('visibilitychange', refresh);
    sh.stop = () => { clearInterval(iv); document.removeEventListener('visibilitychange', refresh); };
  };
  draw();
}

/* ---------- OKUYUCU ---------- */
const sc = () => $('#scroller');
let barTimer = null;
function showBars(autoHide) {
  $('#topbar').classList.remove('hide'); $('#botbar').classList.remove('hide');
  $('#pageHap').classList.add('gone');
  clearTimeout(barTimer);
  if (autoHide) barTimer = setTimeout(hideBars, 3000);
}
function hideBars() {
  $('#topbar').classList.add('hide'); $('#botbar').classList.add('hide');
  $('#pageHap').classList.remove('gone');
  $('#timerPanel').hidden = true; $('#brightPanel').hidden = true;
}
function toggleBars() {
  if ($('#topbar').classList.contains('hide')) { showBars(false); tourNotify('bars'); } else hideBars();
}

async function openBook(id) {
  const book = S.books.find(b => b.id === id);
  if (!book) return;
  loading('Kitap açılıyor…');
  try {
    if (syncOn()) await Promise.race([syncNow(false), new Promise(r => setTimeout(r, 3000))]);   // başka cihazdaki son konumu al
    if (T && T.bookId !== id) await finishTimer({ silent: true });
    const f = await DB.get('files', id);
    if (!f) throw new Error('dosya yok');
    const data = new Uint8Array(await f.blob.arrayBuffer());
    const pdf = await pdfjsLib.getDocument({ data }).promise;

    $('#libView').hidden = true; $('#readerView').hidden = false;
    S.token++;
    const token = S.token;
    S.cur = book; S.pdf = pdf; S.n = pdf.numPages;
    // konum geri yüklenene kadar kaydetme: yükleme sırasında geri/gizlenme olursa eski S.pos kitabın kaldığı yerin üstüne yazılmasın
    S.posReady = false; S.pos = book.pos || 0;
    S.texts = null; S.wc = book.wc || null; S.textsDone = false; S.textP = null; S.textProg = 0;
    S.askedEnd = false; S.atEnd = false; S.bbox = []; S.fit = null; lastPosD = null; S.openedAt = Date.now();
    S.wpm = wpmFor(id);
    S.labels = null; S.off = null;
    try {
      const pl = await pdf.getPageLabels();
      if (pl && pl.length === pdf.numPages && pl.some((l, i) => l && l !== String(i + 1))) S.labels = pl;
    } catch (e) {}
    if (!S.labels && book.lab && book.lab.t === 'off') S.off = book.lab.d;
    S.bookmarks = await DB.byBook('bookmarks', id);
    $('#rTitle').textContent = book.name;

    // sayfa boyutları
    S.sizes = new Array(S.n); S.tops = []; S.hs = []; S.ws = [];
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
    S.posReady = true;
    book.lastRead = Date.now(); DB.put('books', book);
    updateUI();
    hideBars();
    updateFab();
    wake();
    tourNotify('opened');
    /* tüm kitabın metnini okumak pil yer: kelime sayısı ve sayfa numarası zaten kayıtlıysa açılışta yapma (arama/kronometre gerektiğinde yapar) */
    if (!(book.wc && book.wc.length === S.n && (S.labels || book.lab))) setTimeout(() => { if (token === S.token) ensureText(); }, 1500);
    if (T && T.bookId === id && T.since) { /* devam eden kronometre */ }
  } catch (e) {
    console.error(e);
    $('#readerView').hidden = true; $('#libView').hidden = false;
    S.cur = null; S.posReady = false;
    await modal({ title: 'Kitap açılamadı', text: String(e && e.message || e) });
  } finally { loading(''); }
}

function buildPages() {
  const box = $('#pages'); box.textContent = ''; box.style.transform = ''; S.fitX = 0;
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
/* kaydırma kipi: zoom yokken ya da çift dokunma (metne sığdır) zoomunda sadece dikey; elle yakınlaştırmada eksen kilitli iki yön */
function applyScrollMode() {
  const el = sc(), free = S.zoom > 1.01 && !S.fit;
  el.style.overflowX = free ? 'auto' : 'hidden';
  el.style.touchAction = free ? 'pan-x pan-y' : 'pan-y';
}
/* BİLGİSAYAR görünümü: geniş ekranda fare ile kullanılıyorsa okuma sütunu daraltılır (telefon etkilenmez) */
const deskMQ = window.matchMedia('(min-width:900px) and (pointer:fine)');
const COLW = [['Dar', 600], ['Orta', 760], ['Geniş', 960], ['Tam ekran', 0]];
function colCap() { if (!deskMQ.matches) return Infinity; const w = lsGet('colW', 760); return w > 0 ? w : Infinity; }
function layout() {
  const cw = sc().clientWidth;
  const base = Math.min(cw - 16, colCap()) * S.zoom;
  S.tops.length = S.hs.length = S.ws.length = 0;
  // zoom yokken yatay kayma kapalı (sadece dikey), zoomluyken serbest ama eksen kilidiyle
  applyScrollMode();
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
  S.fit = null; S.fitX = 0; $('#pages').style.transform = '';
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

function getPos(t = sc().scrollTop) {
  let lo = 0, hi = S.n - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (S.tops[m] <= t) lo = m; else hi = m - 1; }
  return lo + clamp((t - S.tops[lo]) / S.hs[lo], 0, 1);
}
function scrollToPos(p) {
  const i = clamp(Math.floor(p), 0, S.n - 1), f = p - i;
  sc().scrollTop = S.tops[i] + f * S.hs[i];
}
/* gerçekten son sayfada mı: hem sayfa konumu hem kaydırma sonu */
function reachedEnd() {
  const e = sc();
  if (!S.n || S.tops.length !== S.n || e.clientHeight < 100) return false;
  const li = S.n - 1, lastBottom = S.tops[li] + S.hs[li];
  // yerleşim tamam, en alta inildi ve son sayfanın en az %60'ı ekranda
  return e.scrollHeight >= lastBottom && e.scrollTop + e.clientHeight >= e.scrollHeight - 70
    && e.scrollTop + e.clientHeight >= S.tops[li] + S.hs[li] * 0.6;
}
/* ekranda en çok görünen sayfa (0 tabanlı). Yer imi ve sayfa etiketi bunu kullanır */
function visiblePage() {
  if (!S.n || S.tops.length !== S.n) return Math.floor(S.pos);
  const e = sc(), top = e.scrollTop, bot = top + e.clientHeight;
  let best = clamp(Math.floor(S.pos), 0, S.n - 1), bestA = -1;
  for (let i = best; i < S.n && S.tops[i] < bot; i++) {
    const a = Math.min(bot, S.tops[i] + S.hs[i]) - Math.max(top, S.tops[i]);
    if (a > bestA) { bestA = a; best = i; }
  }
  return best;
}
/* kitabın basılı sayfa numarası. i: 0 tabanlı PDF sayfası */
function labelOf(i) {
  if (S.labels) return S.labels[i] || String(i + 1);
  if (S.off != null) { const v = i + 1 - S.off; return v >= 1 ? String(v) : 'PDF ' + (i + 1); }
  return String(i + 1);
}
function totalLabel() {
  if (S.labels) return S.labels[S.n - 1] || String(S.n);
  return String(S.off != null ? S.n - S.off : S.n);
}
function labelToIdx(v) {
  if (S.labels) { const k = S.labels.findIndex(l => l && l.toLowerCase() === String(v).toLowerCase()); if (k >= 0) return k; }
  else if (S.off != null) return v - 1 + S.off;
  return v - 1;
}
/* sayfa altı/üstü numaralarından kitap numarası farkını (ofset) bulur. cands[i]: o sayfadaki aday sayılar */
function detectOffset(cands) {
  const votes = new Map(); let withC = 0;
  cands.forEach((arr, i) => {
    if (!arr || !arr.length) return;
    withC++;
    for (const d of new Set(arr.map(v => i + 1 - v))) votes.set(d, (votes.get(d) || 0) + 1);
  });
  let bd = null, bv = 0;
  votes.forEach((v, d) => { if (v > bv) { bv = v; bd = d; } });
  const n = cands.length;
  if (bd === null || bd < 0 || bv < Math.min(3, Math.ceil(n / 2)) || bv < n * 0.1 || bv < withC * 0.4) return null;
  return bd;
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
  if (!S.cur || !S.posReady || S.tops.length !== S.n) return;
  S.pos = getPos();
  S.atEnd = reachedEnd();
  updateUI();
  trackPages(S.pos);
  lsSet('pos_' + S.cur.id, { pos: S.pos, t: Date.now() });
  clearTimeout(saveT); saveT = setTimeout(savePos, 600);
  syncPushSoon();
  trackTimerPos();
  // bitirme sorusu
  if (S.atEnd && !S.cur.finished && !S.askedEnd && Date.now() - (S.openedAt || 0) > 1500) {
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
  const b = S.cur; if (!b || !S.posReady) return;
  b.pos = S.pos; b.progress = progressNow(); b.lastRead = Date.now();
  DB.put('books', b).catch(() => {});
}
function updateUI() {
  const page = S.atEnd ? S.n : visiblePage() + 1;
  S.pageLabel = labelOf(page - 1) + ' / ' + totalLabel();
  $('#btnGoto').textContent = S.pageLabel;
  updatePill();
  $('#slider').value = page;
  const rem = S.wc && S.wpm && !S.cur.finished ? remainingSec(S.wc, S.atEnd ? S.n : S.pos, S.wpm) : null;
  $('#remain').textContent = rem ? '~' + fmtDur(rem) + ' kaldı' : '';
  const marked = S.bookmarks.some(m => m.page === (S.atEnd ? S.n - 1 : visiblePage()));
  $('#btnMark').classList.toggle('on', marked);
  $('#btnHl').hidden = !marked;
}

async function closeBook() {
  if (!S.cur) return;
  clearTimeout(saveT);
  if (T && T.since) pauseTimer();
  savePos();
  S.token++; // arka plan işlerini iptal et
  if (syncPushT) { clearTimeout(syncPushT); syncPushT = 0; syncNow(false); }
  rendered.forEach((_, i) => unrenderPage(i));
  if (IO) IO.disconnect();
  try { S.pdf.destroy(); } catch (e) {}
  S.cur = null; S.pdf = null; S.posReady = false;
  releaseWake();
  $('#timerPanel').hidden = true;
  $('#pages').textContent = '';
  $('#readerView').hidden = true; $('#libView').hidden = false;
  gulCheck();
  renderLibrary();
  tourNotify('back');
  maybeShowAchievement();
  syncNow(false);
}

function gotoPage(i, jump = true) { // i: 0 tabanlı
  i = clamp(i, 0, S.n - 1);
  if (jump) timerJump(i);
  lastPosD = null;
  scrollToPos(i);
}

/* zoom */
const ZMIN = 1, ZMAX = 5;
/* nz: yeni zoom; cx,cy: ekranda sabit kalacak nokta (scroller'a göre) */
function zoomTo(nz, cx, cy) {
  nz = clamp(Math.round(nz * 1000) / 1000, ZMIN, ZMAX);
  const el = sc();
  const pages = $('#pages');
  const shift = S.fitX || 0;                  // metne sığdır kipinde sayfa CSS ile yatay kaydırılmış durumda
  pages.style.transform = ''; pages.style.willChange = '';
  if (nz === S.zoom) { if (S.fit) pages.style.transform = 'translateX(' + (-shift) + 'px)'; return; }
  S.fit = null; S.fitX = 0; lastPosD = null;
  const r = nz / S.zoom;
  const px = el.scrollLeft + cx + shift;
  const posC = getPos(el.scrollTop + cy);
  S.zoom = nz; lsSet('zoom', nz);
  layout();
  const i = clamp(Math.floor(posC), 0, S.n - 1), f = posC - i;
  el.scrollTop = S.tops[i] + f * S.hs[i] - cy;
  el.scrollLeft = px * r - cx;
  tourNotify('zoom');
}
function setZoom(z) {
  const el = sc();
  zoomTo(z, el.clientWidth / 2, el.clientHeight / 2);
  toast('Yakınlaştırma: %' + Math.round(S.zoom * 100), 900);
}
/* iki parmakla canlı yakınlaştırma: parmaklar hareket ederken sayfa anında ölçeklenir,
   parmaklar kalkınca net görüntü yeniden çizilir. */
(function pinch() {
  const el = sc(), pages = $('#pages');
  let d0 = 0, z0 = 1, ratio = 1, c0 = null, px = 0, py = 0, active = false;
  const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  const center = t => {
    const r = el.getBoundingClientRect();
    return { x: (t[0].clientX + t[1].clientX) / 2 - r.left, y: (t[0].clientY + t[1].clientY) / 2 - r.top };
  };
  el.addEventListener('touchstart', e => {
    if (e.touches.length === 2) {
      d0 = dist(e.touches); z0 = S.zoom; ratio = 1; active = true;
      c0 = center(e.touches);
      px = el.scrollLeft + c0.x; py = el.scrollTop + c0.y;
      pages.style.transformOrigin = px + 'px ' + py + 'px';
      pages.style.willChange = 'transform';
    }
  }, { passive: true });
  el.addEventListener('touchmove', e => {
    if (e.touches.length === 2 && active) {
      e.preventDefault();
      ratio = clamp(dist(e.touches) / d0, ZMIN / z0, ZMAX / z0);
      const c = center(e.touches);
      // parmaklar kayarsa sayfa da onlarla kayar
      pages.style.transform = 'translate(' + (c.x - c0.x) + 'px,' + (c.y - c0.y) + 'px) scale(' + ratio + ')';
      lastC = c;
    }
  }, { passive: false });
  let lastC = null;
  const commit = () => {
    if (!active) return;
    active = false;
    const c = lastC || c0;
    // ölçek: ratio; sayfa ekranda (c0 -> c) kadar kaymış durumda. Son merkez c'ye göre sabitle.
    const r = ratio;
    pages.style.transform = ''; pages.style.willChange = '';
    lastC = null;
    if (Math.abs(r - 1) < 0.005) return;
    // c0 altındaki içerik noktası artık c'de görünüyor: zoomTo c0'ı sabitler, sonra c0-c farkını kaydırırız.
    zoomTo(z0 * r, c0.x, c0.y);
    el.scrollTop -= (c.y - c0.y);
    el.scrollLeft -= (c.x - c0.x);
  };
  el.addEventListener('touchend', e => { if (e.touches.length < 2) commit(); }, { passive: true });
  el.addEventListener('touchcancel', commit, { passive: true });
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('gesturechange', e => e.preventDefault());
})();

/* eksen kilidi: zoomluyken parmağın ilk hareketine göre sadece dikey ya da yatay kayar.
   Dikeye eğilimli: yatay sayılması için yatay hareket dikeyin 2 katı olmalı. */
(function axisLock() {
  const el = sc(); let st = null, mom = 0;
  el.addEventListener('touchstart', e => {
    cancelAnimationFrame(mom);
    if (e.touches.length !== 1 || S.zoom <= 1.01 || S.fit) { st = null; return; }   // fit kipinde tarayıcının dikey kaydırması yeter
    const t = e.touches[0];
    st = { x: t.clientX, y: t.clientY, sl: el.scrollLeft, stp: el.scrollTop, axis: null, hist: [] };
  }, { passive: true });
  el.addEventListener('touchmove', e => {
    if (!st) return;
    if (e.touches.length !== 1) { st = null; return; }
    const t = e.touches[0], dx = t.clientX - st.x, dy = t.clientY - st.y;
    if (!st.axis) {
      if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return;
      st.axis = Math.abs(dx) > Math.abs(dy) * 2 ? 'x' : 'y';
    }
    e.preventDefault();
    if (st.axis === 'y') el.scrollTop = st.stp - dy; else el.scrollLeft = st.sl - dx;
    st.hist.push([performance.now(), st.axis === 'y' ? t.clientY : t.clientX]);
    if (st.hist.length > 5) st.hist.shift();
  }, { passive: false });
  const end = () => {
    if (!st || !st.axis) { st = null; return; }
    const hh = st.hist, axis = st.axis; st = null;
    let v = 0;
    if (hh.length >= 2) { const a = hh[0], b = hh[hh.length - 1]; if (b[0] - a[0] > 0) v = (b[1] - a[1]) / (b[0] - a[0]); }
    let vel = -v * 16;                                  // px / kare, parmağın tersi yönünde
    const step = () => {
      if (Math.abs(vel) < 0.3) return;
      if (axis === 'y') el.scrollTop += vel; else el.scrollLeft += vel;
      vel *= 0.95; mom = requestAnimationFrame(step);
    };
    if (Math.abs(vel) >= 1) mom = requestAnimationFrame(step);
  };
  el.addEventListener('touchend', end, { passive: true });
  el.addEventListener('touchcancel', () => { st = null; }, { passive: true });
})();

/* sayfa takibi (günlük sayfa hedefi) */
let lastPosD = null;
function trackPages(p) {
  if (TOUR.active) { lastPosD = null; return; }   // tur sırasında hedef sayılmaz
  if (lastPosD != null) { const d = p - lastPosD; if (d > 0 && d < 3) { today().pg += d; dailyDirty = true; } }
  lastPosD = p;
}

/* otomatik okuma süresi: kitap açık, ekran görünür, son 2,5 dk içinde dokunma/kaydırma var */
let lastAct = Date.now(), dTick = 0;
['scroll', 'touchstart', 'touchmove', 'click'].forEach(ev => sc().addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true }));
setInterval(() => {
  if (!S.cur || document.visibilityState !== 'visible' || TOUR.active) return;
  if (Date.now() - lastAct < 150000 || (T && T.since)) { today().sec += 1; dailyDirty = true; if (today().sec === 60) checkAchievements(); }
  if (++dTick % 10 === 0) saveDaily();
  if (dTick % 60 === 0) gulCheck();   // okurken gül görünmüyor; dakikada bir yeter, kitaplığa dönünce hemen güncellenir
}, 1000);

/* ---- okuma arkadaşı gül: MANTIK (görünüm ayrı) ----
   Yeni kayıt yok: her şey günlük okuma süresi (DAILY) ve en uzun seriden hesaplanır.
   DAILY ve bestStreak zaten yedeğe girdiği için gülün durumu da yedekle geri gelir.
   buyume 0..1: tam çiçeklenmeye kadar büyüme; hiç düşmez, sürekli artar.
   tasma 0..sınırsız: tam büyüdükten sonra da okunan her dakika gülü daha çok taşırır.
   Büyüme günlük sabit eşiğe değil, okunan toplam dakikaya bağlı: 90 dk okuyan gün 20 dk okuyan günden çok daha fazla büyütür.
   soluk 0..1: okumadan geçen güne göre; okuyunca hemen 0'a döner. */
const GUL = { dayMin: 20, growDays: 30, wiltFrom: 2, wiltFull: 7 };   // 1 puan = 20 dk x 30 gün, seri için 30 gün, solma başlangıcı, tam soluk
function gulCompute() {
  let totalSec = 0, last = null;
  for (const k in DAILY) {
    const sec = DAILY[k].sec || 0;
    totalSec += sec;
    if (sec >= 60 && (!last || k > last)) last = k;
  }
  const read = totalSec / 60 / (GUL.dayMin * GUL.growDays);   // sınırsız (eski formülden hiç küçük değil)
  const seri = Math.min(1, Math.max(lsGet('bestStreak', 0), calcStreak().n) / GUL.growDays);
  const puan = 0.7 * read + 0.3 * seri;
  const buyume = Math.round(Math.min(1, puan) * 10000) / 10000;
  const tasma = Math.round(Math.max(0, puan - 1) * 10000) / 10000;
  let soluk = 0;
  if (last) {
    const a = new Date(), b = new Date(last + 'T00:00:00');
    const gap = Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()) - b) / 864e5);
    if (gap >= GUL.wiltFrom) soluk = Math.round(Math.min(1, (gap - GUL.wiltFrom + 1) / (GUL.wiltFull - GUL.wiltFrom + 1)) * 1000) / 1000;
  }
  return { buyume, soluk, tasma, dk: Math.floor(totalSec / 60) };
}
/* arayüz gul-durum.js'te (window.okuyucuGul); burası yalnızca değeri hesaplayıp _set ile iter */
let gulLast = null;
function gulCheck() {
  const st = gulCompute();
  if (gulLast && gulLast.buyume === st.buyume && gulLast.soluk === st.soluk && gulLast.tasma === st.tasma && gulLast.dk === st.dk) return;
  gulLast = st;
  if (window.okuyucuGul && window.okuyucuGul._set) window.okuyucuGul._set(st);
}
gulCheck();
document.addEventListener('visibilitychange', () => { if (!document.hidden) gulCheck(); });

/* parlaklık + sıcak ton */
function applyBright() {
  const b = lsGet('bright', 100), w = lsGet('warm', 0);
  $('#dimmer').style.background = 'rgba(0,0,0,' + ((100 - b) / 100 * 0.85).toFixed(3) + ')';
  const warm = $('#warm');
  warm.style.display = w > 0 ? 'block' : 'none';
  warm.style.background = 'rgb(255,' + Math.round(255 - w * 0.9) + ',' + Math.round(255 - w * 1.7) + ')';
  $('#brightVal').textContent = '%' + b; $('#warmVal').textContent = '%' + w;
  $('#brightSlider').value = b; $('#warmSlider').value = w;
}

/* sayfadaki metnin yatay sınırları (0..1) */
async function pageBBox(i) {
  if (S.bbox[i]) return S.bbox[i];
  let l = 0.05, r = 0.95;
  try {
    const page = await S.pdf.getPage(i + 1);
    const vp = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();
    const L = [], R = [];
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const a = vp.convertToViewportPoint(it.transform[4], it.transform[5])[0];
      const b = vp.convertToViewportPoint(it.transform[4] + it.width, it.transform[5])[0];
      L.push(Math.min(a, b)); R.push(Math.max(a, b));
    }
    if (L.length >= 3) {
      L.sort((x, y) => x - y); R.sort((x, y) => x - y);
      l = L[Math.floor(L.length * 0.03)] / vp.width - 0.015;
      r = R[Math.ceil(R.length * 0.97) - 1] / vp.width + 0.015;
    }
  } catch (e) {}
  l = clamp(l, 0, 1); r = clamp(r, 0, 1);
  if (r - l < 0.3) { l = 0.05; r = 0.95; }
  return (S.bbox[i] = { l, r });
}
/* çift dokunma: metne sığdır / geri dön */
async function fitToggle(cx, cy) {
  const el = sc();
  if (deskMQ.matches) return;   // bilgisayarda okuma sütunu zaten ayarlı genişlikte
  if (S.fit) { const z = S.fit.prev; zoomTo(z, cx, cy); tourNotify('fit'); return; }
  if (S.zoom > 1.06) { zoomTo(1, cx, cy); tourNotify('fit'); return; }
  const i = clamp(Math.floor(getPos(el.scrollTop + cy)), 0, S.n - 1);
  const bb = await pageBBox(i);
  const nz = clamp(1 / ((bb.r - bb.l) * 1.02), 1, ZMAX);
  if (nz < 1.06) { toast('Metin zaten sayfayı dolduruyor', 1500); tourNotify('fit'); return; }
  const prev = S.zoom;
  zoomTo(nz, cx, cy);
  S.fit = { prev };
  applyScrollMode();   // yatay kaydırma tamamen kapanır
  // metni ortalamak için scrollLeft kullanma (iOS dikey kaydırmada sıfırlıyor): sayfayı CSS ile kaydır
  const maxX = Math.max(0, el.scrollWidth - el.clientWidth);
  S.fitX = clamp(8 + (bb.l + bb.r) / 2 * S.ws[i] - el.clientWidth / 2, 0, maxX);
  el.scrollLeft = 0;
  $('#pages').style.transform = 'translateX(' + (-S.fitX) + 'px)';
  tourNotify('fit');
}
/* dokununca çubuk aç/kapat; çift dokununca sığdır */
let lastTap = 0, lastX = 0, lastY = 0, tapT = 0;
sc().addEventListener('click', e => {
  const bp = $('#brightPanel'); if (!bp.hidden) { bp.hidden = true; return; }
  const now = Date.now(), r = sc().getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  if (now - lastTap < 320 && Math.hypot(x - lastX, y - lastY) < 30) {
    clearTimeout(tapT); lastTap = 0; fitToggle(x, y); return;
  }
  lastTap = now; lastX = x; lastY = y;
  clearTimeout(tapT); tapT = setTimeout(toggleBars, 300);
});

/* ---------- metin / kelime sayımı ---------- */
function ensureText() {
  if (S.textP) return S.textP;
  const pdf = S.pdf, book = S.cur, token = S.token, n = S.n;
  S.textP = (async () => {
    const texts = new Array(n), wc = new Array(n), cands = new Array(n);
    for (let i = 0; i < n; i++) {
      if (token !== S.token) return;
      const page = await pdf.getPage(i + 1);
      const tc = await page.getTextContent();
      try {
        const H = S.sizes[i].h, c = [];
        for (const it of tc.items) {
          const t = (it.str || '').trim(), y = it.transform[5];
          if (!t || t.length > 40 || !(y < H * 0.12 || y > H * 0.88)) continue;
          const m = t.match(/^[-–—\s]*(\d{1,4})[-–—\s]*$/) || t.match(/^(\d{1,4})\s+\D/) || t.match(/\D\s+(\d{1,4})$/);
          if (m) c.push(+m[1]);
        }
        cands[i] = c;
      } catch (e) {}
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
    book.wc = wc;
    if (!S.labels) {
      const d = detectOffset(cands);
      book.lab = d ? { t: 'off', d } : { t: 'none' };
      S.off = d || null;
      updateUI();
    }
    DB.put('books', book).catch(() => {});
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

/* ---------- KELİME SEÇİCİ (kronometre başlangıç / bitiş kelimesi) ---------- */
/* Sayfayı gösterir, dokunulan kelimenin yerini döndürür: sayfa + (kelime sırası)/(sayfadaki kelime sayısı).
   Başlangıç için kelimenin başı, bitiş için sonu. Atla: null (eski, ekrana göre tahmin). */
const KW_MODES = [['both', 'Başla + bitir'], ['end', 'Yalnızca bitir'], ['off', 'Kapalı']];
const kwMode = () => lsGet('kwMode', 'both');
function pickWord(title, kind) {
  return new Promise(async resolve => {
    const mode = kwMode();
    if (!S.cur || !S.pdf || TOUR.active || mode === 'off' || (mode === 'end' && kind === 'start')) return resolve(null);
    let pageI = clamp(visiblePage(), 0, S.n - 1), chosen = null, done = false, tok = 0;
    const el = h('div', { class: 'sheet pv' });
    const back = h('button', { class: 'navback', 'aria-label': 'Atla' }); const bi = h('span'); setIcon(bi, 'back'); back.append(bi, 'Atla');
    const ttl = h('span', { class: 'navtitle' }, title);
    const nav = h('header', { class: 'nav solid' }, back, ttl, h('span', { style: 'width:70px' }));
    const scroll = h('div', { class: 'body pvbody' });
    const pg = h('div', { class: 'pvpage' }), cv = document.createElement('canvas');
    const hlL = h('div', { class: 'hlLayer' }), tl = h('div', { class: 'textLayer' });
    pg.append(cv, hlL, tl); scroll.append(pg);
    const info = h('div', { class: 'hlhint', style: 'bottom:calc(var(--sab) + 84px)' }, '');
    const bPrev = h('button', { class: 'btn' }, '‹'), bNext = h('button', { class: 'btn' }, '›'), bOk = h('button', { class: 'btn primary' }, 'Tamam');
    bOk.disabled = true;
    const bar = h('div', { class: 'hlbar glass' }, bPrev, bOk, bNext);
    el.append(scroll, nav, info, bar); document.body.append(el);
    const finish = v => { if (done) return; done = true; el.classList.add('out'); setTimeout(() => el.remove(), 280); resolve(v); };
    back.addEventListener('click', () => finish(null));
    let spans = [], before = [], total = 0;
    async function show(i) {
      const my = ++tok; pageI = i; chosen = null; bOk.disabled = true; hlL.textContent = ''; tl.textContent = '';
      ttl.textContent = title + ' · s. ' + labelOf(i);
      info.textContent = 'Yükleniyor…';
      try {
        const page = await S.pdf.getPage(i + 1);
        const cw = scroll.clientWidth - 32;
        const w0 = page.getViewport({ scale: 1 }).width, scale = Math.max(cw, 200) / w0;
        const vp = page.getViewport({ scale }), dpr = Math.min(window.devicePixelRatio || 1, 2);
        const vpr = page.getViewport({ scale: scale * dpr });
        pg.style.width = vp.width + 'px'; pg.style.height = vp.height + 'px';
        cv.width = Math.floor(vpr.width); cv.height = Math.floor(vpr.height);
        await page.render({ canvasContext: cv.getContext('2d'), viewport: vpr }).promise;
        if (my !== tok) return;
        const tc = await page.getTextContent();
        tl.style.setProperty('--scale-factor', String(vp.scale));
        await pdfjsLib.renderTextLayer({ textContentSource: tc, container: tl, viewport: vp, textDivs: [] }).promise;
        if (my !== tok) return;
        spans = [...tl.querySelectorAll('span')].filter(x => !x.children.length && x.textContent.trim());
        before = []; total = 0;
        for (const sp of spans) { before.push(total); total += (sp.textContent.match(/\S+/g) || []).length; }
        if (!total) { info.textContent = 'Bu sayfada metin yok (taranmış sayfa). Önceki/sonraki sayfayı dene ya da Atla.'; return; }
        info.textContent = kind === 'start' ? 'Okumaya başladığın İLK kelimeye dokun' : 'Okuduğun SON kelimeye dokun';
      } catch (e) { console.error(e); info.textContent = 'Sayfa çizilemedi. Atla\'ya bas.'; }
    }
    tl.addEventListener('click', ev => {
      const sp = ev.target.closest && ev.target.closest('span'); const k = spans.indexOf(sp);
      if (k < 0) return;
      const txt = sp.textContent, r = sp.getBoundingClientRect();
      const off = clamp(Math.floor((ev.clientX - r.left) / Math.max(r.width, 1) * txt.length), 0, txt.length - 1);
      const re = /\S+/g; let m, j = 0, best = null, bd = 1e9;
      while ((m = re.exec(txt))) {
        const d = off < m.index ? m.index - off : off >= m.index + m[0].length ? off - (m.index + m[0].length) + 1 : 0;
        if (d < bd) { bd = d; best = { j, s: m.index, e: m.index + m[0].length }; }
        j++;
      }
      if (!best) return;
      const idx = before[k] + best.j;
      chosen = { page: pageI, idx, n: total };
      bOk.disabled = false;
      hlL.textContent = '';
      try {
        const rg = document.createRange(), node = sp.firstChild;
        rg.setStart(node, best.s); rg.setEnd(node, best.e);
        const wr = rg.getBoundingClientRect(), pr = pg.getBoundingClientRect();
        hlL.append(h('i', { style: `left:${(wr.left - pr.left) / pr.width * 100}%;top:${(wr.top - pr.top) / pr.height * 100}%;width:${wr.width / pr.width * 100}%;height:${wr.height / pr.height * 100}%` }));
      } catch (e) {}
      info.textContent = '“' + txt.slice(best.s, best.e) + '” seçildi. Doğruysa Tamam\'a bas';
    });
    bPrev.addEventListener('click', () => { if (pageI > 0) show(pageI - 1); });
    bNext.addEventListener('click', () => { if (pageI < S.n - 1) show(pageI + 1); });
    bOk.addEventListener('click', () => {
      if (!chosen) return;
      const f = kind === 'start' ? chosen.idx / chosen.n : (chosen.idx + 1) / chosen.n;
      finish(chosen.page + f);
    });
    show(pageI);
  });
}

/* ---------- KRONOMETRE ---------- */
let T = lsGet('timer', null);   // {bookId, acc, since, startPos, maxPos, segs:[[a,b]]}
let tInt = null;
const persistT = () => lsSet('timer', T);
const elapsed = () => T ? T.acc + (T.since ? Date.now() - T.since : 0) : 0;

function effPos() { return S.atEnd ? S.n : S.pos; }
async function startTimer() {
  let p = effPos();
  if (S.cur && !T) { const w = await pickWord('Başladığın kelime', 'start'); if (w != null) p = w; }   // yalnızca ilk Başlat'ta ve moda göre sorar; Devam'da sormaz (Ayarlar > Kronometre)
  if (T && T.since) return;   // seçerken başka yerden başlatıldıysa
  if (!T) T = { bookId: S.cur.id, acc: 0, since: Date.now(), startPos: p, maxPos: p, segs: [] };
  else { T.since = Date.now(); T.startPos = p; T.maxPos = p; }
  persistT(); updateFab(); startTick();
  if (TOUR.active) TOUR.timerTouched = true;
  tourNotify('timerstart');
}
/* endPos: kullanıcının gösterdiği son kelime (yoksa ekrana göre tahmin); at: Duraklat'a basılan an */
function pauseTimer(endPos, at) {
  if (!T || !T.since) return;
  T.acc += (at || Date.now()) - T.since; T.since = null;
  if (endPos != null && endPos >= T.startPos) T.maxPos = endPos;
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
  const f = $('#btnTimer');
  const mine = T && S.cur && T.bookId === S.cur.id;
  f.textContent = ''; f.append(icon('timer'));
  f.classList.toggle('run', !!(mine && T.since));
  if (mine) f.append(h('span', {}, fmtClock(elapsed())));
  updatePill();
}
function updatePill() {
  const mine = T && S.cur && T.bookId === S.cur.id && T.since;
  $('#pageHap').textContent = (S.pageLabel || '') + (mine ? '  ·  ' + fmtClock(elapsed()) : '');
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
  if (!mine) b.append(h('button', { class: 'btn primary', onclick: async () => { await startTimer(); renderPanel(); } }, 'Başlat'));
  else {
    if (T.since) b.append(h('button', { class: 'btn', onclick: () => { pauseTimer(null, Date.now()); renderPanel(); } }, 'Duraklat'));
    else b.append(h('button', { class: 'btn primary', onclick: async () => { await startTimer(); renderPanel(); } }, 'Devam'));
    b.append(h('button', { class: 'btn danger', onclick: async () => { $('#timerPanel').hidden = true; const at = Date.now(), e = T ? await pickWord('Bitirdiğin kelime', 'end') : null; finishTimer({ endPos: e, at }); } }, 'Bitir'));
  }
}
$('#btnTimer').addEventListener('click', e => {
  e.stopPropagation();
  $('#brightPanel').hidden = true;
  const p = $('#timerPanel'); p.hidden = !p.hidden;
  if (!p.hidden) { renderPanel(); tourNotify('timerpanel'); }
});

async function finishTimer({ silent, endPos, at }) {
  if (!T) return;
  if (T.since) pauseTimer(endPos, at);
  else if (endPos != null && T.segs.length) { const sg = T.segs[T.segs.length - 1]; if (endPos >= sg[0]) sg[1] = endPos; }   // ara verilmişse son bölümün bitişi seçilen kelime
  const t = T; T = null; persistT(); clearInterval(tInt); updateFab();
  if (TOUR.active) { toast('Deneme: süre kaydedilmedi', 1800); tourNotify('timerend'); return; }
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
  rec.id = await DB.put('sessions', rec);
  S.sessions.push(rec); if (S.cur) S.wpm = wpmFor(S.cur.id);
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
    saveDaily();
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
  const page = S.atEnd ? S.n - 1 : visiblePage();
  const ex = S.bookmarks.find(m => m.page === page);
  if (ex) {
    if (ex.hl && ex.hl.length) {
      const r = await modal({ title: 'Yer imi kaldırılsın mı?', text: 'Bu sayfadaki ' + ex.hl.length + ' vurgu da silinir.', buttons: [{ id: 'y', label: 'Kaldır', danger: true }, { id: 'n', label: 'Vazgeç' }] });
      if (r.id !== 'y') return;
    }
    await DB.del('bookmarks', ex.id); S.bookmarks = S.bookmarks.filter(m => m !== ex); toast('Yer imi kaldırıldı', 1200); }
  else {
    const m = { bookId: S.cur.id, page, date: Date.now() };
    m.id = await DB.put('bookmarks', m); S.bookmarks.push(m);
    toast('Sayfa ' + labelOf(page) + ' işaretlendi', 1200);
    if (TOUR.active) TOUR.marks.push(m.id);
    tourNotify('mark');
  }
  updateUI();
}
function showMarks() {
  const sh = sheet('Yer imleri');
  const draw = () => {
    sh.body.textContent = '';
    const list = h('div', { class: 'list' });
    const arr = S.bookmarks.slice().sort((a, b) => a.page - b.page);
    if (!arr.length) sh.body.append(h('p', { class: 'muted' }, 'Henüz yer imi yok. Alttaki yer imi simgesine dokun.'));
    arr.forEach(m => {
      list.append(h('div', { class: 'item' },
        h('button', { class: 'grow', style: 'text-align:left', onclick: () => openPreview(S.cur.id, m.id, { onClose: draw }) },
          h('div', { class: 'l1' }, 'Sayfa ' + labelOf(m.page)),
          h('div', { class: 'l2' }, markInfo(m))),
        h('button', { class: 'btn danger', onclick: async () => { if (!(await confirmDelMark(m))) return; await DB.del('bookmarks', m.id); S.bookmarks = S.bookmarks.filter(x => x !== m); draw(); updateUI(); } }, 'Sil')));
    });
    sh.body.append(list);
  };
  draw();
}

/* ---------- yer imi önizleme ve vurgulama ---------- */
function markInfo(m) {
  const n = (m.hl || []).length;
  return new Date(m.date).toLocaleDateString('tr-TR') + (n ? ' · ' + n + ' vurgu' : '');
}
async function confirmDelMark(m) {
  if (!(m.hl && m.hl.length)) return true;
  const r = await modal({ title: 'Yer imi silinsin mi?', text: 'Bu sayfadaki ' + m.hl.length + ' vurgu da silinir.', buttons: [{ id: 'y', label: 'Sil', danger: true }, { id: 'n', label: 'Vazgeç' }] });
  return r.id === 'y';
}
async function showAllMarks() {
  const sh = sheet('Yer imlerim');
  const draw = async () => {
    sh.body.textContent = '';
    const books = S.books.filter(b => !b.deletedAt);
    let any = false;
    for (const b of books) {
      const arr = (await DB.byBook('bookmarks', b.id)).sort((x, y) => x.page - y.page);
      if (!arr.length) continue;
      any = true;
      sh.body.append(h('h4', { class: 'sec' }, b.name));
      const list = h('div', { class: 'list' });
      arr.forEach(m => list.append(h('div', { class: 'item' },
        h('button', { class: 'grow', style: 'text-align:left', onclick: () => openPreview(b.id, m.id, { onClose: draw }) },
          h('div', { class: 'l1' }, 'Sayfa ' + labelOf(m.page)), h('div', { class: 'l2' }, markInfo(m))),
        h('button', { class: 'btn danger', onclick: async () => {
          if (!(await confirmDelMark(m))) return;
          await DB.del('bookmarks', m.id);
          if (S.cur && S.cur.id === b.id) { S.bookmarks = S.bookmarks.filter(x => x.id !== m.id); updateUI(); }
          draw();
        } }, 'Sil'))));
      sh.body.append(list);
    }
    if (!any) sh.body.append(h('p', { class: 'muted' }, 'Henüz yer imi yok. Kitap okurken alttaki yer imi simgesine dokun.'));
  };
  draw();
}

/* Sadece yer imli sayfayı gösterir. Okuma konumuna dokunmaz. */
async function openPreview(bookId, markId, opts = {}) {
  let m = await DB.get('bookmarks', markId);
  if (!m) return;
  let pdf, own = false;
  loading('Sayfa açılıyor…');
  try {
    if (S.cur && S.cur.id === bookId && S.pdf) pdf = S.pdf;
    else {
      const f = await DB.get('files', bookId);
      if (!f) throw new Error('Kitap dosyası bulunamadı');
      pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await f.blob.arrayBuffer()) }).promise; own = true;
    }
  } catch (e) { loading(''); return modal({ title: 'Sayfa açılamadı', text: String(e && e.message || e) }); }
  loading('');

  const el = h('div', { class: 'sheet pv' });
  const back = h('button', { class: 'navback', 'aria-label': 'Kapat' }); const bi = h('span'); setIcon(bi, 'back'); back.append(bi, 'Geri');
  const nav = h('header', { class: 'nav solid' }, back, h('span', { class: 'navtitle' }, 'Sayfa ' + (S.cur && S.cur.id === bookId ? labelOf(m.page) : m.page + 1)), h('span', { style: 'width:70px' }));
  const scroll = h('div', { class: 'body pvbody' });
  const pg = h('div', { class: 'pvpage' });
  const cv = document.createElement('canvas');
  const hlL = h('div', { class: 'hlLayer' });
  const tl = h('div', { class: 'textLayer' });
  pg.append(cv, hlL, tl); scroll.append(pg);
  const bar = h('div', { class: 'hlbar glass', hidden: '' });
  const hint = h('div', { class: 'hlhint' }, 'Vurgulamak için yazıya uzun bas ve seç.');
  const bApply = h('button', { class: 'btn primary' }, 'Vurgula'), bCancel = h('button', { class: 'btn' }, 'Vazgeç');
  bar.append(bCancel, bApply);
  el.append(scroll, nav, hint, bar); document.body.append(el);

  let pending = null, closed = false;
  const drawHl = () => {
    hlL.textContent = '';
    (m.hl || []).forEach(x => x.rects.forEach(([l, t, w, hh]) => hlL.append(h('i', { style: `left:${l * 100}%;top:${t * 100}%;width:${w * 100}%;height:${hh * 100}%` }))));
  };
  const close = () => {
    if (closed) return; closed = true;
    document.removeEventListener('selectionchange', onSel);
    el.classList.add('out');
    setTimeout(() => { el.remove(); if (own) { try { pdf.destroy(); } catch (e) {} } if (opts.onClose) opts.onClose(); }, 280);
  };
  back.addEventListener('click', close);

  const onSel = () => {
    const s = getSelection();
    pending = null;
    if (s && s.rangeCount && !s.isCollapsed && tl.contains(s.anchorNode) && tl.contains(s.focusNode)) {
      const pr = pg.getBoundingClientRect(), rects = [];
      for (const r of s.getRangeAt(0).getClientRects()) {
        if (r.width < 2 || r.height < 2) continue;
        const l = clamp((r.left - pr.left) / pr.width, 0, 1), t = clamp((r.top - pr.top) / pr.height, 0, 1);
        rects.push([l, t, clamp((r.right - pr.left) / pr.width, 0, 1) - l, clamp((r.bottom - pr.top) / pr.height, 0, 1) - t]);
      }
      if (rects.length) pending = { rects, text: s.toString().replace(/\s+/g, ' ').trim().slice(0, 300) };
    }
    bar.hidden = !pending; hint.hidden = !!pending;
  };
  document.addEventListener('selectionchange', onSel);
  bCancel.addEventListener('click', () => { pending = null; getSelection().removeAllRanges(); bar.hidden = true; hint.hidden = false; });
  bApply.addEventListener('click', async () => {
    if (!pending) return;
    m.hl = (m.hl || []).concat([{ id: uid(), rects: pending.rects, text: pending.text }]);
    pending = null; getSelection().removeAllRanges(); bar.hidden = true; hint.hidden = false;
    await DB.put('bookmarks', m);
    if (S.cur && S.cur.id === bookId) { const x = S.bookmarks.find(y => y.id === m.id); if (x) x.hl = m.hl; }
    drawHl(); toast('Vurgulandı', 1000);
  });
  // vurguya dokununca silme
  tl.addEventListener('click', async ev => {
    const s = getSelection(); if (s && !s.isCollapsed) return;
    const pr = pg.getBoundingClientRect(), x = (ev.clientX - pr.left) / pr.width, y = (ev.clientY - pr.top) / pr.height;
    const hit = (m.hl || []).find(hh => hh.rects.some(([l, t, w, hgt]) => x >= l && x <= l + w && y >= t && y <= t + hgt));
    if (!hit) return;
    const r = await modal({ title: 'Vurgu silinsin mi?', text: hit.text ? '"' + hit.text.slice(0, 120) + '"' : '', buttons: [{ id: 'y', label: 'Vurguyu sil', danger: true }, { id: 'n', label: 'Vazgeç' }] });
    if (r.id !== 'y') return;
    m.hl = m.hl.filter(z => z !== hit); await DB.put('bookmarks', m);
    if (S.cur && S.cur.id === bookId) { const z = S.bookmarks.find(y2 => y2.id === m.id); if (z) z.hl = m.hl; }
    drawHl();
  });

  // sayfayı çiz
  try {
    const page = await pdf.getPage(m.page + 1);
    const cw = scroll.clientWidth - 32 - 0;
    const w0 = page.getViewport({ scale: 1 }).width;
    const scale = Math.max(cw, 200) / w0;
    const vp = page.getViewport({ scale });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vpr = page.getViewport({ scale: scale * dpr });
    pg.style.width = vp.width + 'px'; pg.style.height = vp.height + 'px';
    cv.width = Math.floor(vpr.width); cv.height = Math.floor(vpr.height);
    await page.render({ canvasContext: cv.getContext('2d'), viewport: vpr }).promise;
    const tc = await page.getTextContent();
    tl.style.setProperty('--scale-factor', String(vp.scale));
    await pdfjsLib.renderTextLayer({ textContentSource: tc, container: tl, viewport: vp, textDivs: [] }).promise;
    drawHl();
    if (opts.select) toast('Vurgulamak istediğin yazıyı seç', 2200);
    if (!tc.items.length) hint.textContent = 'Bu sayfada seçilebilir yazı yok (taranmış sayfa).';
  } catch (e) { console.error(e); hint.textContent = 'Sayfa çizilemedi.'; }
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
        res.append(h('button', { class: 'item', onclick: () => { sh.close(); gotoPage(pg); } }, h('div', { class: 'grow' }, h('div', { class: 'l1' }, 'Sayfa ' + labelOf(i)), snip)));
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

/* ---------- KİTABA SOR / BÖLÜM ÖZETİ ---------- */
/* Arama ve cümle seçimi cihazda yapılır (sıfır maliyet). Yapay zekâ yalnızca kullanıcı bir düğmeye dokununca,
   seçilmiş kısa parçalarla Worker'ın /ai adresine gider (Cloudflare Workers AI, ücretsiz günlük kota).
   Pil tasarrufu açıksa, bağlantı yoksa ya da kota dolduysa cihazdaki sonuç gösterilir. */
const AI_STOP = new Set();
('bu şu o bir ve ile için ama de da mi mı mu mü ne nasıl neden niçin nerede nerde hangi kim kimdi kimin kime kimi neydi nedir zaman kitap kitapta kitabın ' +
 'anlatmıştı anlattı anlatıyor anlatılıyor geçti geçiyor karakter karakteri kavram kavramı hakkında olan oldu olarak gibi çok daha en her bazı ya ki ' +
 'var yok mu olduğu kişi kişiydi').split(' ').forEach(w => { AI_STOP.add(w); AI_STOP.add(w.slice(0, 5)); });
const trLow = s => s.toLocaleLowerCase('tr');
function aiToks(s) {
  const out = [];
  for (const w of trLow(s).split(/[^\p{L}\p{N}]+/u)) {
    if (w.length < 2 || AI_STOP.has(w)) continue;
    const st = w.length > 5 ? w.slice(0, 5) : w; // Türkçe ekler için basit kök: ilk 5 harf
    if (!AI_STOP.has(st)) out.push(st);
  }
  return out;
}
function aiSents(t) {
  const m = t.replace(/\s+/g, ' ').match(/[^.!?…]+[.!?…]+["”')\]]*|[^.!?…]+$/g) || [];
  const out = [];
  for (let s of m) {
    s = s.trim();
    while (s.length > 600) { out.push(s.slice(0, 400)); s = s.slice(400); }
    if (s.length > 20) out.push(s);
  }
  return out;
}
/* sayfaları ~900 karakterlik arama parçalarına böler */
function aiChunks() {
  if (S.aiCh && S.aiChTok === S.token) return S.aiCh;
  const ch = [];
  for (let p = 0; p < S.n; p++) {
    let cur = '';
    const flush = () => { if (cur.trim()) ch.push({ p, text: cur.trim(), tk: aiToks(cur) }); cur = ''; };
    for (const s of aiSents(S.texts[p] || '')) { if (cur.length + s.length > 900) flush(); cur += s + ' '; }
    flush();
  }
  S.aiCh = ch; S.aiChTok = S.token;
  return ch;
}
function aiRank(chunks, q, k) {
  const qt = [...new Set(aiToks(q))];
  if (!qt.length || !chunks.length) return [];
  const N = chunks.length, avg = chunks.reduce((a, c) => a + c.tk.length, 0) / N || 1;
  const df = {};
  for (const c of chunks) { c.tf = {}; for (const t of c.tk) c.tf[t] = (c.tf[t] || 0) + 1; for (const t of qt) if (c.tf[t]) df[t] = (df[t] || 0) + 1; }
  const scored = chunks.map(c => {
    let sc = 0;
    for (const t of qt) { const f = c.tf[t]; if (!f) continue; sc += Math.log(1 + (N - df[t] + 0.5) / (df[t] + 0.5)) * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * c.tk.length / avg)); }
    return { c, sc };
  }).filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc);
  return scored.slice(0, k).map(x => x.c);
}
/* p0..p1 sayfaları arasından en önemli cümleleri seçer (sık geçen kelimelere göre), sırayı korur. segs: bölüm sayısı, her bölümden eşit pay. */
function aiCondense(p0, p1, maxChars, segs) {
  const all = [];
  for (let p = p0; p <= p1; p++) for (const s of aiSents(S.texts[p] || '')) all.push({ p, s });
  const total = all.reduce((a, x) => a + x.s.length, 0);
  if (total <= maxChars) return all;
  const freq = {};
  for (const x of all) { x.tk = [...new Set(aiToks(x.s))]; for (const t of x.tk) freq[t] = (freq[t] || 0) + 1; }
  for (const x of all) x.sc = x.tk.reduce((a, t) => a + (freq[t] > 1 ? freq[t] : 0), 0) / Math.sqrt(x.tk.length + 3);
  const per = total / segs, out = [];
  let acc = 0, seg = [], segEnd = per;
  const pick = () => {
    let used = 0;
    const sel = new Set();
    for (const x of seg.slice().sort((a, b) => b.sc - a.sc)) { if (used + x.s.length > maxChars / segs) continue; sel.add(x); used += x.s.length; }
    for (const x of seg) if (sel.has(x)) out.push(x);
    seg = [];
  };
  for (const x of all) { seg.push(x); acc += x.s.length; if (acc >= segEnd) { pick(); segEnd += per; } }
  if (seg.length) pick();
  return out;
}
function aiBest(text, q) { // parçadaki soruyla en çok eşleşen cümleler
  const qt = new Set(aiToks(q));
  const ss = aiSents(text).map(x => ({ x, n: new Set(aiToks(x).filter(t => qt.has(t))).size })).sort((a, b) => b.n - a.n).slice(0, 2).map(o => o.x);
  const r = ss.join(' ') || text;
  return r.length > 300 ? r.slice(0, 300) + '…' : r;
}
const aiPageTag = p => 's. ' + labelOf(p);
function aiJoin(items) { // aynı sayfadaki cümleleri birleştirip [s. N] etiketi koyar
  const parts = []; let last = -1;
  for (const x of items) { if (x.p !== last) { parts.push('\n[' + aiPageTag(x.p) + '] '); last = x.p; } parts.push(x.s + ' '); }
  return parts.join('').trim();
}
const AI_SYS = 'Sen bir kitap okuma yardımcısısın. Yalnızca sana verilen kitap parçalarına dayan, dışarıdan bilgi ekleme, uydurma. ' +
  'Türkçe, sade ve kısa yaz. Parçalarda cevap yoksa "Okuduğun kısımda bunu bulamadım." de. Sayfa numaralarını (s. 12) şeklinde belirt.';
let aiQuota = null; // Worker'ın bildirdiği günlük kalan hak
const aiQuotaText = () => aiQuota ? (aiQuota.left > 0 ? 'Bugün yaklaşık ' + aiQuota.left + ' soru hakkın kaldı (günlük ücretsiz hak, gece 03:00\'te yenilenir).' : 'Bugünkü ücretsiz yapay zekâ hakkın doldu (gece 03:00\'te yenilenir).') : '';
/* Yapay zekâ: Worker'a herkes kendi Google girişiyle bağlanır (Worker belirteci Google'a doğrulatır, kota kullanıcı başınadır).
   Telegram kurulumu yapılmış cihazda (sahip) eski uygulama anahtarı kullanılır. */
const AI_URL = 'https://rapid-violet-091b.yusufakat563.workers.dev';
async function aiFetch(path, opt = {}, quiet) {
  let base, headers = { 'content-type': 'application/json' };
  if (tgOk()) { base = lsGet('tgUrl', ''); headers.authorization = 'Bearer ' + lsGet('tgKey', ''); }
  else {
    let tok;
    try { tok = await driveToken(false); } catch (e) { if (quiet) throw e; tok = await driveToken(true); }
    base = AI_URL; headers.authorization = 'Bearer ' + tok; headers['x-auth'] = 'google';
  }
  let r;
  try { r = await fetch(base + path, Object.assign({}, opt, { headers })); }
  catch (e) { throw new Error('İnternete ulaşılamadı.'); }
  if (r.status === 401) { gTok = null; throw new Error('Google oturumu doğrulanamadı. Ayarlar > Google hesabı üzerinden tekrar giriş yap.'); }
  if (!r.ok) {
    let d = ''; try { d = (await r.json()).error || ''; } catch (e) {}
    const er = new Error('Sunucu yanıt vermedi (' + r.status + ').'); er.status = r.status; er.detail = d; throw er;
  }
  return r;
}
async function aiCall(user) {
  if (lowPower()) throw new Error('Pil tasarrufu modu açık, yapay zekâ çağrılmadı.');
  try {
    const r = await aiFetch('/ai', { method: 'POST', body: JSON.stringify({ system: AI_SYS, user }) });
    const j = await r.json();
    if (j.left) aiQuota = j.left;
    if (!j.text) throw new Error('Boş yanıt geldi.');
    return j.text.trim();
  } catch (e) {
    if (e.status === 404) throw new Error('Worker henüz yapay zekâ için güncellenmemiş.');
    if (e.status === 429) { aiQuota = { left: 0 }; throw new Error('Bugünkü ücretsiz yapay zekâ hakkı doldu (gece 03:00\'te yenilenir).'); }
    if (e.status === 501) throw new Error('Worker\'da Workers AI bağlaması yok.');
    if (e.detail) throw new Error('Worker hatası: ' + e.detail);
    throw e;
  }
}
async function aiRefreshQuota() {
  if (lowPower() || !(tgOk() || signedIn())) return;
  try { aiQuota = await (await aiFetch('/ai-left', {}, true)).json(); } catch (e) {}
}
async function showAsk() {
  if (!S.cur || !S.pdf) return;
  const sh = sheet('Kitaba sor');
  const b = sh.body;
  const info = h('p', { class: 'muted' });
  const res = h('div', { class: 'list' });
  const busy = h('p', { class: 'muted' });
  const quota = h('p', { class: 'muted' });
  const showQuota = () => { quota.textContent = aiQuotaText(); };
  const curPage = () => clamp(Math.floor(effPos()), 0, S.n - 1);
  info.textContent = 'Kaldığın yer: sayfa ' + labelOf(curPage()) + '.';
  const spo = lsGet('askSpoiler', true);
  const sw = h('div', { class: 'switch' + (spo ? ' on' : '') }, h('i'));
  const inp = h('input', { type: 'search', placeholder: 'Örn. Ahmet kimdi? / Entropi nerede anlatıldı?', autocomplete: 'off' });
  const askBtn = h('button', { class: 'btn primary' }, 'Sor');
  const bRecent = h('button', { class: 'btn' }, 'Son okuduğum kısmı özetle');
  const bAll = h('button', { class: 'btn' }, 'Baştan buraya kadar özetle');
  b.append(info, h('h4', { class: 'sec' }, 'Hatırlat'),
    h('div', { class: 'searchbox' }, bRecent, bAll),
    h('h4', { class: 'sec' }, 'Soru sor'),
    h('div', { class: 'searchbox' }, inp, askBtn),
    h('div', { class: 'list' }, h('button', { class: 'item', onclick: () => { const v = !lsGet('askSpoiler', true); lsSet('askSpoiler', v); sw.classList.toggle('on', v); } },
      h('div', { class: 'grow' }, h('div', { class: 'l1' }, 'Yalnızca okuduğum kısımda ara'), h('div', { class: 'l2' }, 'Açıkken kitabın devamı (henüz okumadığın yerler) taranmaz, sürpriz bozulmaz.')), sw)),
    busy, quota, res,
    h('p', { class: 'muted' }, 'Arama cihazında yapılır. Yapay zekâ cevabı için yalnızca seçilen kısa metin parçaları (kitabın tamamı değil) Cloudflare\'e gider; Google girişin gerekir, ücretsizdir ve herkesin günlük kotası vardır. Yapay zekâ kullanılamazsa cihazdaki sonuç gösterilir.'));
  showQuota(); aiRefreshQuota().then(showQuota);
  let tok = 0;
  const lock = on => { [askBtn, bRecent, bAll].forEach(x => x.disabled = on); };
  async function ready() {
    if (S.textsDone) return true;
    const p = ensureText();
    const iv = setInterval(() => { busy.textContent = 'Metin hazırlanıyor… %' + Math.round((S.textProg || 0) * 100); }, 300);
    await p; clearInterval(iv); busy.textContent = '';
    if (!S.textsDone) { busy.textContent = 'Metin okunamadı (taranmış PDF olabilir).'; return false; }
    return true;
  }
  const pageBtn = p => h('button', { class: 'btn', style: 'padding:6px 12px;margin:4px 6px 0 0', onclick: () => { sh.close(); gotoPage(p); } }, aiPageTag(p));
  function show(title, text, pages, note) {
    res.textContent = '';
    const card = h('div', { class: 'item', style: 'display:block' });
    card.append(h('div', { class: 'l1' }, title));
    if (note) card.append(h('div', { class: 'l2' }, note));
    for (const para of text.split(/\n+/)) if (para.trim()) card.append(h('div', { style: 'margin-top:8px;line-height:1.45;user-select:text;-webkit-user-select:text' }, para.trim()));
    if (pages && pages.length) { const w = h('div', { style: 'margin-top:8px' }); [...new Set(pages)].slice(0, 8).forEach(p => w.append(pageBtn(p))); card.append(w); }
    res.append(card);
  }
  async function summarize(mode) {
    const my = ++tok; lock(true); res.textContent = '';
    try {
      if (!await ready()) return;
      const end = curPage();
      const p0 = mode === 'recent' ? Math.max(0, end - 7) : 0;
      const label = mode === 'recent' ? 'Son okuduğun kısım (s. ' + labelOf(p0) + '–' + labelOf(end) + ')' : 'Baştan buraya kadar (s. ' + labelOf(0) + '–' + labelOf(end) + ')';
      const segs = mode === 'recent' ? 4 : 10;
      const items = aiCondense(p0, end, mode === 'recent' ? 9000 : 12000, segs);
      if (!items.length) { busy.textContent = 'Bu aralıkta okunabilir yazı yok.'; return; }
      busy.textContent = 'Özet hazırlanıyor…';
      try {
        const txt = await aiCall('Aşağıda kitaptan okuduğum kısımların seçilmiş parçaları var. Bana bu kısmın kısa bir hatırlatma özetini yaz: ana olaylar/fikirler ve önemli kişi ya da kavramlar. En çok 8 kısa madde, her madde "- " ile başlasın, sayfa numarası ekle.\n\n' + aiJoin(items));
        if (my === tok) show(label, txt, items.map(x => x.p), 'Yapay zekâ özeti');
      } catch (e) {
        if (my !== tok) return;
        const small = aiCondense(p0, end, mode === 'recent' ? 1800 : 2600, segs);
        show(label, small.map(x => '(' + aiPageTag(x.p) + ') ' + x.s).join('\n'), small.map(x => x.p), 'Yapay zekâ kullanılamadı: ' + e.message + ' Cihazda seçilen önemli cümleler:');
      }
    } finally { showQuota(); if (my === tok) { busy.textContent = ''; lock(false); } }
  }
  async function ask() {
    const q = inp.value.trim();
    if (q.length < 3) { busy.textContent = 'Sorunu yaz.'; return; }
    const my = ++tok; lock(true); res.textContent = '';
    try {
      if (!await ready()) return;
      const lim = lsGet('askSpoiler', true) ? curPage() : S.n - 1;
      const hits = aiRank(aiChunks().filter(c => c.p <= lim), q, 5);
      if (!hits.length) { busy.textContent = ''; show('Sonuç yok', 'Bu kelimelerle eşleşen bir yer bulamadım. Başka kelimeyle dene' + (lim < S.n - 1 ? ' ya da "Yalnızca okuduğum kısımda ara"yı kapat.' : '.'), [], ''); return; }
      const ordered = hits.slice().sort((a, b) => a.p - b.p);
      busy.textContent = 'Cevap hazırlanıyor…';
      try {
        const txt = await aiCall('Soru: ' + q + '\n\nKitaptan ilgili parçalar:\n' + aiJoin(ordered.map(c => ({ p: c.p, s: c.text }))) + '\n\nSoruyu yalnızca bu parçalara dayanarak kısaca cevapla ve ilgili sayfa numaralarını belirt.');
        if (my === tok) show(q, txt, ordered.map(c => c.p), 'Yapay zekâ cevabı (bulunan yerlere göre; hatalı olabilir, sayfalara bak)');
      } catch (e) {
        if (my !== tok) return;
        show(q, ordered.map(c => '(' + aiPageTag(c.p) + ') ' + aiBest(c.text, q)).join('\n'), ordered.map(c => c.p), 'Yapay zekâ kullanılamadı: ' + e.message + ' Cihazda bulunan en ilgili yerler:');
      }
    } finally { showQuota(); if (my === tok) { busy.textContent = ''; lock(false); } }
  }
  bRecent.addEventListener('click', () => summarize('recent'));
  bAll.addEventListener('click', () => summarize('all'));
  askBtn.addEventListener('click', ask);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') ask(); });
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
  b.append(h('div', { class: 'list' }, wrow));
  b.append(h('h4', { class: 'sec' }, 'Kronometre: kelime sorma'));
  const kws = h('div', { class: 'seg' });
  const drawK = () => {
    kws.textContent = '';
    KW_MODES.forEach(([k, lb]) => kws.append(h('button', { class: kwMode() === k ? 'sel' : '', onclick: () => { lsSet('kwMode', k); drawK(); } }, lb)));
  };
  drawK(); b.append(kws);
  b.append(h('p', { class: 'muted' }, 'Başla + bitir: başladığın ve bıraktığın kelimeye dokunursun, hız en doğru hesaplanır. Yalnızca bitir: sadece bıraktığın kelimeyi sorar. Kapalı: ekrana göre tahmin eder, hız biraz düşük çıkabilir.'));
  if (deskMQ.matches) {
    b.append(h('h4', { class: 'sec' }, 'Okuma genişliği (bilgisayar)'));
    const cs = h('div', { class: 'seg' });
    const drawC = () => {
      cs.textContent = '';
      COLW.forEach(([lb, w]) => cs.append(h('button', { class: lsGet('colW', 760) === w ? 'sel' : '', onclick: () => { lsSet('colW', w); drawC(); relayout(); } }, lb)));
    };
    drawC(); b.append(cs);
    b.append(h('p', { class: 'muted' }, 'Yazılar çok büyük geliyorsa Dar seç. Göz sağa sola daha az gider.'));
  }

  b.append(h('h4', { class: 'sec' }, 'Seri ve hedef'));
  const gstat = h('div', { class: 'l2' });
  const drawGS = () => { const g = getGoal(); gstat.textContent = g.on ? 'Günde ' + g.value + (g.type === 'sure' ? ' dakika' : ' sayfa') : 'Kapalı. İstersen aç.'; };
  drawGS();
  const asw2 = h('div', { class: 'switch' + (lsGet('achSound', true) ? ' on' : '') }, h('i'));
  b.append(h('div', { class: 'list' },
    h('button', { class: 'item', onclick: showAchievementsPage }, h('div', { class: 'grow l1' }, 'Başarılar ve istatistikler'), '›'),
    h('button', { class: 'item', onclick: async () => { await openGoalMenu(); drawGS(); } }, h('div', { class: 'grow' }, h('div', { class: 'l1' }, 'Günlük hedef'), gstat), '›'),
    h('button', { class: 'item', onclick: () => { const v = !lsGet('achSound', true); lsSet('achSound', v); asw2.classList.toggle('on', v); if (v) playChime(); } },
      h('div', { class: 'grow' }, h('div', { class: 'l1' }, 'Başarı sesi'), h('div', { class: 'l2' }, 'iPhone sessiz moddaysa ses çalmaz.')), asw2)));
  b.append(h('p', { class: 'muted' }, 'Kitap açıkken ve ekrana dokunuyorken süre kendiliğinden sayılır. Günde en az 1 dk okuyunca seri artar.'));

  b.append(h('h4', { class: 'sec' }, 'Sürüm'));
  const vl = h('div', { class: 'l2' }, 'Okunuyor…');
  const drawV = async () => { const v = await swVersion(); vl.textContent = v ? 'Sürüm ' + v : 'Sürüm bilinmiyor (çevrimdışı önbellek yok)'; };
  drawV();
  b.append(h('div', { class: 'list' },
    h('button', { class: 'item', onclick: async () => {
      if (!swReg) return toast('Güncelleme bu ortamda kapalı');
      vl.textContent = 'Denetleniyor…';
      try { await swReg.update(); } catch (e) {}
      if (swReg.waiting || swReg.installing) { vl.textContent = 'Yeni sürüm bulundu'; if (swReg.waiting) showUpdateBanner(swReg.waiting); }
      else { await drawV(); toast('Güncel sürümdesin'); }
    } }, h('div', { class: 'grow' }, h('div', { class: 'l1' }, 'Güncellemeyi denetle'), vl), '›')));

  b.append(h('h4', { class: 'sec' }, 'Yardım'));
  b.append(h('div', { class: 'list' },
    h('button', { class: 'item', onclick: () => { document.querySelectorAll('.sheet').forEach(s => s.remove()); tourStart(); } },
      h('div', { class: 'grow' }, h('div', { class: 'l1' }, 'Uygulama tanıtımı'), h('div', { class: 'l2' }, 'Tüm özellikleri adım adım gösteren kısa tur.')), '›')));

  b.append(h('h4', { class: 'sec' }, 'Kayıtlar'));
  const list = h('div', { class: 'list' });
  list.append(h('button', { class: 'item', onclick: showAllMarks }, h('div', { class: 'grow' }, h('div', { class: 'l1' }, 'Yer imlerim'), h('div', { class: 'l2' }, 'Tüm kitaplardaki yer imleri ve vurgular.')), '›'));
  list.append(h('button', { class: 'item', onclick: showHistory }, h('div', { class: 'grow l1' }, 'Okuma geçmişi ve ortalama'), '›'));
  list.append(h('button', { class: 'item', onclick: showTrash }, h('div', { class: 'grow l1' }, 'Silinenler'), '›'));
  b.append(list);

  b.append(h('h4', { class: 'sec' }, 'Yedek'));
  const l2 = h('div', { class: 'list' });
  l2.append(h('button', { class: 'item', onclick: doBackup }, h('div', { class: 'grow' }, h('div', { class: 'l1' }, 'Yedekle'), h('div', { class: 'l2' }, 'Sayfa konumları, yer imleri ve okuma geçmişi. PDF\'ler dahil değil. Paylaş menüsünden Drive\'a kaydedebilirsin.'))));
  l2.append(h('button', { class: 'item', onclick: () => $('#restoreInput').click() }, h('div', { class: 'grow' }, h('div', { class: 'l1' }, 'Yedeği geri yükle'), h('div', { class: 'l2' }, 'Önce PDF\'leri tekrar ekle, sonra yedeği yükle. Eşleşme dosya adı ve boyutuna göre yapılır.'))));
  b.append(l2);

  b.append(h('h4', { class: 'sec' }, 'Yedek hatırlatması'));
  const fseg = h('div', { class: 'seg' });
  const drawF = () => {
    fseg.textContent = '';
    [['hafta', 'Haftalık'], ['ay', 'Aylık'], ['kapali', 'Kapalı']].forEach(([k, l]) => fseg.append(h('button', { class: lsGet('backupFreq', 'hafta') === k ? 'sel' : '', onclick: () => { lsSet('backupFreq', k); drawF(); } }, l)));
  };
  drawF(); b.append(fseg);
  const lb = lsGet('lastBackup', 0);
  b.append(h('p', { class: 'muted' }, 'Son yedek: ' + (lb ? new Date(lb).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }) : 'henüz yok')));

  b.append(h('h4', { class: 'sec' }, 'Google hesabı'));
  const sstat = h('p', { class: 'muted', id: 'syncStat' }, lsGet('syncStatus', ''));
  const acc = h('div', { class: 'list' });
  const drawAcc = () => {
    acc.textContent = '';
    if (signedIn()) {
      acc.append(
        h('button', { class: 'item', onclick: async () => { sstat.textContent = 'Eşitleniyor…'; await syncNow(true); drawAcc(); } },
          h('div', { class: 'grow' }, h('div', { class: 'l1' }, 'Şimdi eşitle'), h('div', { class: 'l2' }, 'Google hesabın bağlı. Kaldığın sayfa, yer imleri, vurgular, ayarlar ve kitaplar (PDF) Drive\'daki "Okuyucu Yedek" klasöründe tüm cihazlarında aynı olur; yedek de bu akışla otomatik alınır.'))),
        h('button', { class: 'item', onclick: async () => {
          const r = await modal({ title: 'Çıkış yapılsın mı?', text: 'Eşitleme ve Drive yedeği durur, yapay zekâ kapanır. Kitapların bu cihazda kalır, Drive\'daki dosyalar silinmez.', buttons: [{ id: 'out', label: 'Çıkış yap', danger: true }, { id: 'cancel', label: 'Vazgeç' }] });
          if (r.id !== 'out') return;
          try { if (gTok && window.google && google.accounts) google.accounts.oauth2.revoke(gTok.t, () => {}); } catch (e) {}
          gTok = null; syncFolder = null; syncFile = null; lsSet('gUser', false); lsSet('syncStatus', ''); sstat.textContent = ''; drawAcc();
        } }, h('div', { class: 'grow' }, h('div', { class: 'l1' }, 'Çıkış yap'), h('div', { class: 'l2' }, 'Bu cihazda Google bağlantısını keser.'))));
    } else {
      acc.append(h('button', { class: 'item', onclick: async () => { sstat.textContent = 'Bağlanılıyor…'; if (await googleLogin()) await syncNow(true); drawAcc(); sstat.textContent = lsGet('syncStatus', ''); } },
        h('div', { class: 'grow' }, h('div', { class: 'l1' }, 'Google ile giriş yap'), h('div', { class: 'l2' }, 'Eşitleme, otomatik yedek ve yapay zekâ (Kitaba sor) için. Ücretsiz.'))));
    }
  };
  drawAcc();
  b.append(acc, sstat);
  const lsw = h('div', { class: 'switch' + (lsGet('lowPower', false) ? ' on' : '') }, h('i'));
  b.append(h('div', { class: 'list' },
    h('button', { class: 'item', onclick: () => { const v = !lsGet('lowPower', false); lsSet('lowPower', v); lsw.classList.toggle('on', v); applyLP(); } },
      h('div', { class: 'grow' }, h('div', { class: 'l1' }, 'Pil tasarrufu modu'), h('div', { class: 'l2' }, 'iPhone\'daki Düşük Güç Modu\'nu uygulama okuyamaz; telefonda pil tasarrufunu açtığında bunu da aç. Açıkken gül hareket etmez, eşitleme ve otomatik yedek durur.')), lsw)));
  b.append(h('p', { class: 'muted' }, 'Yedek ve "Wi-Fi\'de misin?" sorusu kaç günde bir sorulsun?'));
  const iseg = h('div', { class: 'seg' });
  const drawI = () => {
    iseg.textContent = '';
    [[1, 'Her gün'], [3, '3 gün'], [7, '7 gün'], [14, '14 gün'], [30, '30 gün']].forEach(([n, l]) => iseg.append(h('button', { class: driveAskDays() === n ? 'sel' : '', onclick: () => { lsSet('driveAskDays', n); drawI(); } }, l)));
  };
  drawI(); b.append(iseg);
}

/* Kelime seçici (PR 21, 11 Aralık 2026 18:48 UTC) öncesi kronometre sayımları eksik sayıyordu: bir kez sorup siler ya da ortalamadan çıkarır */
const KW_CUTOFF = Date.UTC(2026, 11, 11, 18, 48);
async function maybeOldSessions() {
  if (lsGet('oldSessDone', '') || TOUR.active) return;
  const old = S.sessions.filter(s => s.date < KW_CUTOFF);
  if (!old.length) { lsSet('oldSessDone', 'none'); return; }
  const dt = d => new Date(d).toLocaleDateString('tr-TR', { dateStyle: 'medium' });
  const dates = old.map(s => s.date), tmin = Math.round(old.reduce((x, s) => x + (s.seconds || 0), 0) / 60);
  const allAvg = wpmOf(S.sessions.map(s => Object.assign({}, s, { ex: 0 }))), newAvg = wpmOf(S.sessions.filter(s => s.date >= KW_CUTOFF));
  const fmt = v => v ? Math.round(v) + ' kelime/dk' : 'kayıt yok';
  const r = await modal({ title: 'Eski sayımlar', text: 'Kelime seçici gelmeden önceki ' + old.length + ' kronometre kaydı eksik sayıyor.\n\nTarih: ' + dt(Math.min(...dates)) + ' – ' + dt(Math.max(...dates)) +
    '\nToplam: ' + tmin + ' dk\nOrtalama şimdi: ' + fmt(allAvg) + '\nEskiler çıkınca: ' + fmt(newAvg) + '\n\nSilmek geri alınamaz; önce yedek almanı öneririm.',
    buttons: [{ id: 'bak', label: 'Önce yedek al, sonra sil', primary: true }, { id: 'ex', label: 'Silme, sadece ortalamadan çıkar' }, { id: 'later', label: 'Şimdi değil' }] });
  if (r.id === 'ex') {
    for (const s of old) { s.ex = 1; await DB.put('sessions', s); }
    lsSet('oldSessDone', 'excluded'); S.wpm = S.cur ? wpmFor(S.cur.id) : null; toast('Eski sayımlar ortalamadan çıkarıldı', 2200);
  } else if (r.id === 'bak') {
    await doBackup();
    const c = await modal({ title: 'Kalıcı silinsin mi?', text: old.length + ' eski kayıt bu cihazdan silinecek ve yedekten içe aktarsan da geri gelmeyecek. Yedeği aldığından emin ol.', buttons: [{ id: 'del', label: 'Evet, sil', danger: true }, { id: 'no', label: 'Vazgeç' }] });
    if (c.id === 'del') {
      for (const s of old) await DB.del('sessions', s.id);
      S.sessions = S.sessions.filter(s => s.date >= KW_CUTOFF); S.wpm = S.cur ? wpmFor(S.cur.id) : null;
      lsSet('oldSessDone', 'deleted'); toast(old.length + ' eski kayıt silindi', 2200);
    }
  }
}

async function showHistory() {
  const sh = sheet('Okuma geçmişi');
  const ses = (await DB.all('sessions')).sort((a, b) => b.date - a.date);
  const withW = ses.filter(s => s.words != null && s.words > 0 && !s.ex);
  const tw = withW.reduce((s, x) => s + x.words, 0), tsec = withW.reduce((s, x) => s + x.seconds, 0);
  const avg = tsec ? Math.round(tw / (tsec / 60)) : null;
  sh.body.append(h('div', { class: 'stat' },
    h('b', {}, avg != null ? avg : '—'), ' kelime/dk (genel ortalama)', h('br'), h('span', { class: 'muted' }, 'Toplam kelime ÷ toplam dakika: uzun okuma kısa okumadan çok daha ağır sayılır.'), h('br'),
    ses.length + ' okuma · toplam ' + fmtDur(ses.reduce((s, x) => s + x.seconds, 0))));
  const list = h('div', { class: 'list', style: 'margin-top:12px' });
  if (!ses.length) list.append(h('p', { class: 'muted' }, 'Henüz kayıt yok. Okurken yuvarlak kronometre butonunu kullan.'));
  ses.forEach(s => list.append(h('div', { class: 'item' }, h('div', { class: 'grow' },
    h('div', { class: 'l1' }, s.bookName),
    h('div', { class: 'l2' }, new Date(s.date).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }) + ' · ' + fmtDur(s.seconds) + ' · ' + (s.words != null ? s.words + ' kelime' : 'kelime yok') + (s.wpm != null ? ' · ' + s.wpm + ' kelime/dk' : '') + (s.ex ? ' · ortalamaya katılmıyor' : ''))),
    h('button', { class: 'btn danger', onclick: async e => { await DB.del('sessions', s.id); S.sessions = S.sessions.filter(x => x.id !== s.id); sh.close(); showHistory(); } }, 'Sil'))));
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
async function buildBackup() {
  const books = [];
  for (const b of S.books) {
    const bm = await DB.byBook('bookmarks', b.id);
    books.push({ name: b.orig || b.name, title: b.name, driveId: b.driveId || null, size: b.size, pages: b.pages, pos: b.pos, progress: b.progress, lastRead: b.lastRead, seconds: b.seconds, finished: b.finished, deleted: !!b.deletedAt, deletedAt: b.deletedAt || null, bookmarks: bm.map(m => ({ page: m.page, date: m.date, hl: m.hl && m.hl.length ? m.hl : undefined })) });
  }
  const sessions = (await DB.all('sessions')).map(s => ({ bookName: s.bookName, bookSize: s.bookSize, date: s.date, seconds: s.seconds, words: s.words, wpm: s.wpm, ex: s.ex ? 1 : undefined }));
  saveDaily();
  return JSON.stringify({ app: 'kitap-okuyucu', version: 4, date: Date.now(), books, sessions, daily: DAILY, goal: getGoal(),
    ach: { earned: getAch().earned, pending: getAch().pending || [] }, bestStreak: lsGet('bestStreak', 0),
    prefs: { theme: lsGet('theme', 'mavi'), bright: lsGet('bright', 100), warm: lsGet('warm', 0), achSound: lsGet('achSound', true), dogSound: lsGet('dogSound', true), wake: lsGet('wake', true), backupFreq: lsGet('backupFreq', 'hafta'), zoom: lsGet('zoom', 1), tourDone: lsGet('tourDone', false), tourOffered: lsGet('tourOffered', false), driveAuto: driveAutoOn(), firstRun: lsGet('firstRun', null), driveClientId: lsGet('driveClientId', ''), driveAskDays: driveAskDays() } });
}
async function doBackup() {
  const json = await buildBackup();
  const fname = 'okuyucu-yedek-' + new Date().toISOString().slice(0, 10) + '.json';
  const file = new File([json], fname, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: fname });
      lsSet('lastBackup', Date.now()); return;
    }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = h('a', { href: URL.createObjectURL(file), download: fname });
  document.body.append(a); a.click(); a.remove();
  lsSet('lastBackup', Date.now());
}
/* hatırlatma */
async function maybeBackupReminder() {
  const f = lsGet('backupFreq', 'hafta');
  if (f === 'kapali' || !S.books.length) return;
  const period = (f === 'ay' ? 30 : 7) * 864e5;
  const last = lsGet('lastBackup', 0) || lsGet('firstRun', Date.now());
  if (Date.now() - last < period || Date.now() < lsGet('backupSnooze', 0)) return;
  const r = await modal({ title: 'Yedek zamanı', text: 'Son yedeğinden bu yana ' + Math.floor((Date.now() - last) / 864e5) + ' gün geçti. Yedeği Drive\'a kaydetmek ister misin?',
    buttons: [{ id: 'now', label: 'Şimdi yedekle', primary: true }, { id: 'later', label: 'Yarın hatırlat' }] });
  if (r.id === 'now') doBackup(); else lsSet('backupSnooze', Date.now() + 864e5);
}

/* Google Drive (deneysel) */
const DRIVE_CID = '1057961440597-vpejh576rq30v6opsci46bpadr4k380d.apps.googleusercontent.com';   // herkese açık istemci kimliği (gizli değil)
const driveCid = () => lsGet('driveClientId', '') || DRIVE_CID;
let gsiP = null, gTok = null;
function loadGsi() {
  if (gsiP) return gsiP;
  gsiP = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = res; s.onerror = () => { gsiP = null; rej(new Error('Google giriş betiği yüklenemedi (internet?)')); };
    document.head.append(s);
  });
  return gsiP;
}
/* hata metinlerini sade Türkçeye çevir; e.needTap = giriş penceresi açılamadı (dokunuş gerekir), e.retry = kısa süre sonra kendiliğinden denenebilir */
function friendlyErr(e) {
  const m = String((e && e.message) || e || ''), c = e && e.code;
  if (c === 'popup_failed_to_open') return 'Google giriş penceresi açılamadı. Tekrar dokunup dene.';
  if (c === 'popup_closed') return 'Giriş penceresi kapandı. Yedeklemek için tekrar dene.';
  if (/access_denied/.test(m)) return 'Drive izni verilmedi. Tekrar denerken izni onayla.';
  if (/Failed to fetch|NetworkError|Load failed|network|internet/i.test(m)) return 'İnternet bağlantısı kesildi. Bağlantı gelince tekrar dene.';
  if (/ 401\b/.test(m)) return 'Google oturumu yenilenemedi. Tekrar giriş yapman gerekiyor.';
  if (/ 403\b/.test(m) && /rate|quota/i.test(m)) return 'Google çok sık istek aldı. Birkaç dakika sonra tekrar dene.';
  if (/ 429\b| 5\d\d\b/.test(m)) return 'Google Drive şu an yanıt vermiyor. Biraz sonra tekrar dene.';
  if (/zaman aşımı/i.test(m)) return 'Giriş çok uzun sürdü. Tekrar dene.';
  return m;
}
function driveErr(msg, code) { const e = new Error(msg); e.code = code; e.needTap = code === 'popup_failed_to_open' || code === 'popup_closed' || code === 'interaction_required' || code === 'immediate_failed' || code === 'login_required' || code === 'consent_required'; return e; }
function driveToken(interactive) {
  return new Promise(async (res, rej) => {
    if (gTok && gTok.exp > Date.now() + 60000) return res(gTok.t);
    const cid = driveCid();
    if (!cid) return rej(new Error('İstemci kimliği girilmemiş'));
    try { await loadGsi(); } catch (e) { return rej(e); }
    const to = setTimeout(() => rej(driveErr('Giriş zaman aşımı', 'timeout')), 60000);
    const tc = google.accounts.oauth2.initTokenClient({
      client_id: cid, scope: 'openid https://www.googleapis.com/auth/drive.file',
      callback: r => { clearTimeout(to); if (r.error) rej(driveErr(r.error, r.error)); else { gTok = { t: r.access_token, exp: Date.now() + (r.expires_in || 3600) * 1000 }; lsSet('gUser', true); res(gTok.t); } },
      error_callback: e => { clearTimeout(to); const t = (e && e.type) || 'unknown'; rej(driveErr(t, t)); },
    });
    tc.requestAccessToken({ prompt: interactive ? '' : 'none' });
  });
}
async function googleLogin() {
  try { await driveToken(true); lsSet('gUser', true); return true; }
  catch (e) { toast(friendlyErr(e), 3500); return false; }
}
/* açılışta Google girişi: düğme doğrudan dokunuşta pencere açar (iPhone bunu şart koşar). Atlanırsa günde bir kez tekrar sorulur */
function maybeLoginGate() {
  if (signedIn() || TOUR.active || lsGet('gateDay', '') === dayKey() || document.querySelector('.overlay')) return;
  lsSet('gateDay', dayKey());
  const ov = h('div', { class: 'overlay' });
  const close = () => { ov.style.transition = 'opacity .2s'; ov.style.opacity = '0'; setTimeout(() => ov.remove(), 200); };
  const go = h('button', { class: 'p', onclick: async () => {
    go.textContent = 'Bağlanılıyor…';
    if (await googleLogin()) { close(); toast('Giriş yapıldı'); syncNow(true); } else go.textContent = 'Tekrar dene';
  } }, 'Google ile giriş yap');
  ov.append(h('div', { class: 'alert' },
    h('div', { class: 'abody' },
      h('h3', {}, 'Google ile giriş'),
      h('p', {}, 'Okuyucu\'yu Google hesabınla kullan: kaldığın sayfa, yer imleri ve kitapların Drive\'ında "Okuyucu Yedek" klasörüne yedeklenir ve tüm cihazlarında aynı olur. Yapay zekâ (Kitaba sor) da bu girişle çalışır. Hepsi ücretsiz.'),
      h('p', { class: 'muted', style: 'font-size:12px;margin-top:8px' }, 'Gizlilik: Uygulama yalnızca kendi oluşturduğu dosyaları görür; Drive\'ındaki diğer dosyalara erişemez. Yapay zekâya soru sorduğunda seçilen kısa kitap parçaları işlenmek üzere Cloudflare\'e gönderilir. ',
        h('a', { href: 'privacy.html', target: '_blank', rel: 'noopener' }, 'Gizlilik politikası'))),
    h('div', { class: 'abtns col' }, go, h('button', { onclick: close }, 'Şimdilik atla'))));
  document.body.append(ov);
}
/* Drive: klasör, yükleme, indirme */
const DAPI = 'https://www.googleapis.com/drive/v3/files';
const DAUTH = tok => ({ Authorization: 'Bearer ' + tok });
async function dJson(r, what) {
  if (!r.ok) { let t = ''; try { t = (await r.text()).slice(0, 140); } catch (e) {} if (r.status === 401) gTok = null;   // süresi dolmuş anahtar: bir dahakine yenisi alınsın
    const e = new Error(what + ' hatası ' + r.status + (t ? ' · ' + t : '')); e.retry = r.status === 401 || r.status === 429 || r.status >= 500; throw e; }
  return r.json();
}
async function driveFind(tok, name, parent) {
  const q = "name='" + name.replace(/'/g, "\\'") + "' and trashed=false" + (parent ? " and '" + parent + "' in parents" : '');
  const d = await dJson(await fetch(DAPI + '?q=' + encodeURIComponent(q) + '&fields=files(id,size)', { headers: DAUTH(tok) }), 'Drive arama');
  return (d.files || [])[0] || null;
}
async function driveFolder(tok, create) {
  const q = "name='Okuyucu Yedek' and mimeType='application/vnd.google-apps.folder' and trashed=false";
  const d = await dJson(await fetch(DAPI + '?q=' + encodeURIComponent(q) + '&fields=files(id)', { headers: DAUTH(tok) }), 'Drive klasör arama');
  if (d.files && d.files[0]) return d.files[0].id;
  if (!create) return null;
  const c = await dJson(await fetch(DAPI + '?fields=id', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, DAUTH(tok)),
    body: JSON.stringify({ name: 'Okuyucu Yedek', mimeType: 'application/vnd.google-apps.folder' }) }), 'Drive klasör oluşturma');
  return c.id;
}
/* küçük dosya: tek istek; büyük dosya: devam ettirilebilir yükleme */
async function driveUpload(tok, { name, parent, blob, mime, id }) {
  const meta = id ? { name } : { name, parents: [parent] };
  const base = 'https://www.googleapis.com/upload/drive/v3/files' + (id ? '/' + id : '');
  if (blob.size <= 4 * 1024 * 1024) {
    const bd = 'okuyucu' + uid();
    const body = new Blob(['--' + bd + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) + '\r\n--' + bd + '\r\nContent-Type: ' + mime + '\r\n\r\n', blob, '\r\n--' + bd + '--']);
    return dJson(await fetch(base + '?uploadType=multipart&fields=id,size', { method: id ? 'PATCH' : 'POST', headers: Object.assign({ 'Content-Type': 'multipart/related; boundary=' + bd }, DAUTH(tok)), body }), 'Drive yükleme');
  }
  const init = await fetch(base + '?uploadType=resumable&fields=id,size', { method: id ? 'PATCH' : 'POST',
    headers: Object.assign({ 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(blob.size) }, DAUTH(tok)), body: JSON.stringify(meta) });
  if (!init.ok) throw new Error('Drive yükleme oturumu hatası ' + init.status);
  const loc = init.headers.get('Location');
  if (!loc) throw new Error('Büyük dosya için yükleme adresi alınamadı');
  return dJson(await fetch(loc, { method: 'PUT', headers: { 'Content-Type': mime }, body: blob }), 'Drive yükleme');
}
const fmtNow = t => new Date(t).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });
/* withPdfs: yüklenmemiş PDF'leri de yükle. Sonuç: {ok, up, failed, err} */
let backupNeedTap = false;
async function driveBackup(interactive, withPdfs, showProg) {
  let r = await driveBackupOnce(interactive, withPdfs, showProg);
  /* geçici hata (süresi dolan anahtar, ağ kesintisi, Drive'ın meşgul olması): kullanıcıya göstermeden bir kez daha dene */
  if (!r.ok && r.retry) { await new Promise(res => setTimeout(res, 2500)); r = await driveBackupOnce(interactive, withPdfs, showProg); }
  backupNeedTap = !r.ok && !interactive && !!r.needTap;
  return r;
}
async function driveBackupOnce(interactive, withPdfs, showProg) {
  let up = 0, failed = 0, err = '';
  try {
    const tok = await driveToken(interactive);
    const folder = await driveFolder(tok, true);
    if (withPdfs) {
      const todo = S.books.filter(b => !b.driveId);
      for (let i = 0; i < todo.length; i++) {
        const bk = todo[i];
        if (showProg) loading('PDF yükleniyor ' + (i + 1) + '/' + todo.length + ' · ' + bk.name);
        try {
          const f = await DB.get('files', bk.id);
          if (!f) continue;
          const res = await driveUpload(tok, { name: 'kitap-' + bk.id + '.pdf', parent: folder, blob: f.blob, mime: 'application/pdf' });
          bk.driveId = res.id; await DB.put('books', bk); up++;
        } catch (e) { failed++; err = friendlyErr(e); console.error(e); }
      }
    }
    if (showProg) loading('Bilgiler yükleniyor…');
    const json = await buildBackup();
    const old = await driveFind(tok, 'okuyucu-yedek.json', folder);
    await driveUpload(tok, { name: 'okuyucu-yedek.json', parent: folder, blob: new Blob([json], { type: 'application/json' }), mime: 'application/json', id: old && old.id });
    const now = Date.now();
    lsSet('lastBackup', now); lsSet('lastDrive', now);
    lsSet('driveStatus', 'Son Drive yedeği: ' + fmtNow(now) + (failed ? ' · ' + failed + ' PDF yüklenemedi' : ''));
    return { ok: true, up, failed, err };
  } catch (e) {
    err = friendlyErr(e);
    const net = !e.code && !e.status && /Failed to fetch|NetworkError|Load failed/i.test(e.message || '');
    const retry = !!(e.retry || net || e.code === 'timeout');
    /* sessiz denemede giriş penceresi açılamadıysa hata göstermeyiz; ilk dokunuşta tekrar denenir */
    if (!interactive && e.needTap) lsSet('driveStatus', 'Yedek bekliyor: ekrana dokununca tamamlanacak.');
    else lsSet('driveStatus', 'Drive yedeği başarısız: ' + err);
    console.warn('driveBackup', e);
    return { ok: false, up, failed, err, retry, needTap: !!e.needTap };
  } finally { if (showProg) loading(''); }
}
async function driveBackupUI(withPdfs) {
  const r = await driveBackup(true, withPdfs, true);
  renderLibrary();
  if (r.ok) await modal({ title: 'Drive yedeği tamam', text: 'Konum, yer imi, seri ve okuma hızın yedeklendi.' + (withPdfs ? '\n' + r.up + ' PDF yüklendi' + (r.failed ? ', ' + r.failed + ' PDF yüklenemedi (' + r.err + ')' : '') + '.' : '') });
  else await modal({ title: 'Yedeklenemedi', text: r.err });
  return r;
}
const driveAskDays = () => { const n = Number(lsGet('driveAskDays', 7)); return n >= 1 ? n : 7; };
/* Google hesabı: giriş yapıldıysa eşitleme ve Drive yedeği tek akış olarak hep açık (eski ayarlar buraya taşınır) */
const signedIn = () => { const v = lsGet('gUser', null); return v === null ? !!(lsGet('driveSync', false) || lsGet('driveAuto', false) || lsGet('lastDrive', 0)) : !!v; };
const driveAutoOn = () => signedIn();
/* ayarlanan günde bir (varsayılan 7): PDF yükleme gerekiyorsa Wi-Fi'de misin diye sorar, gerekmiyorsa sessizce küçük yedek alır */
async function maybeDriveDaily() {
  if (lowPower()) return;
  if (!driveAutoOn() || !driveCid() || !S.books.length || TOUR.active) return;
  const day = dayKey();
  const lastAsk = lsGet('driveAskDay', '');
  if (lastAsk === day) return;
  if (lastAsk) {
    const [y, m, d] = lastAsk.split('-').map(Number), [y2, m2, d2] = day.split('-').map(Number);
    const gap = Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y, m - 1, d)) / 864e5);
    if (gap >= 0 && gap < driveAskDays()) return;
  }
  lsSet('driveAskDay', day);
  const pending = S.books.filter(b => !b.driveId).length;
  if (!pending) { driveBackup(false, false, false); return; }
  const r = await modal({ title: 'Günlük yedek', text: 'Konum, seri, okuma hızı ve yer imlerini Drive\'a yedekleyelim mi?\n\n' + pending + ' kitabın PDF\'i de yüklenecek. Dosyalar büyük olabilir, Wi-Fi\'de misin?',
    buttons: [{ id: 'all', label: 'Evet, Wi-Fi\'deyim', primary: true }, { id: 'small', label: 'Sadece küçük bilgiler' }, { id: 'no', label: 'Şimdi değil' }] });
  if (r.id === 'all') await driveBackupUI(true);
  else if (r.id === 'small') await driveBackupUI(false);
}

/* ---------- OKUMA KONUMU OTOMATİK EŞİTLEME (Drive) ----------
   "Okuyucu Yedek" klasöründe küçük bir okuyucu-konum.json dosyası. Kitap başına en yeni okuma kazanır.
   Okurken sayfa değiştikçe (en sık 25 sn'de bir), uygulama arka plana gidince ve kitap kapanınca yüklenir;
   uygulama açılınca, öne gelince ve kitap açılırken indirilip uygulanır. */
/* PİL TASARRUFU: iOS Safari Low Power Mode'u doğrudan okutmaz. Elle anahtar (Ayarlar) + Battery API varsa (Android/Chrome) şarjda değilken %20 ve altı */
let batLow = false;
const lowPower = () => !!lsGet('lowPower', false) || batLow;
function applyLP() { document.documentElement.toggleAttribute('data-lp', lowPower()); }
applyLP();
if (navigator.getBattery) navigator.getBattery().then(bt => { const u = () => { batLow = !bt.charging && bt.level <= 0.2; applyLP(); }; u(); bt.addEventListener('levelchange', u); bt.addEventListener('chargingchange', u); }).catch(() => {});
const syncOn = () => signedIn();
const syncKey = b => (b.orig || b.name) + '|' + b.size;
let syncBusy = null, syncAgain = false, syncPushT = 0, syncLastPush = 0, syncFile = null, syncFolder = null, syncNeedTap = false;
const SYNC_GAP = 1800000;   // okurken en sık 30 dakikada bir yükle (çıkınca/kitabı kapatınca hemen yüklenir)
function syncStatus(t) { lsSet('syncStatus', t); const el = document.getElementById('syncStat'); if (el) el.textContent = t; }
const SYNC_PREFS = ['theme', 'wake', 'achSound', 'kwMode', 'backupFreq'];
async function syncLocal() {
  const out = {};
  for (const b of S.books) {
    if (b.deletedAt) continue;
    let pos = b.pos || 0, lr = b.lastRead || 0;
    if (S.cur && S.cur.id === b.id && S.posReady) { const p = lsGet('pos_' + b.id, null); pos = S.pos; lr = Math.max(lr, p ? p.t : 0); }
    const bm = (await DB.byBook('bookmarks', b.id)).map(m => ({ page: m.page, date: m.date, hl: m.hl && m.hl.length ? m.hl : undefined }));
    const bmT = lsGet('bmT_' + b.id, 0) || bm.reduce((a, m) => Math.max(a, m.date || 0), 0);
    out[syncKey(b)] = { pos, progress: b.progress, lastRead: lr, finished: !!b.finished, pages: b.pages, name: b.orig || b.name, title: b.name, size: b.size, driveId: b.driveId || null, bm, bmT };
  }
  return out;
}
const prefsNow = () => { const o = {}; for (const k of SYNC_PREFS) o[k] = lsGet(k, null); return o; };
async function syncRun(interactive) {
  const tok = await driveToken(interactive);
  const folder = syncFolder || (syncFolder = await driveFolder(tok, true));
  if (!syncFile) { const f = await driveFind(tok, 'okuyucu-konum.json', folder); syncFile = f ? f.id : null; }
  let remote = {}, remotePrefs = null;
  if (syncFile) {
    const r = await fetch(DAPI + '/' + syncFile + '?alt=media', { headers: DAUTH(tok) });
    if (r.status === 404) syncFile = null;
    else if (!r.ok) throw new Error('konum indirilemedi (' + r.status + ')');
    else { try { const d = JSON.parse(await r.text()); remote = (d && d.books) || {}; remotePrefs = (d && d.prefs) || null; } catch (e) { remote = {}; } }
  }
  const mine = await syncLocal(), merged = Object.assign({}, remote);
  let push = !syncFile, pulled = 0, bmPulled = 0, curBmChanged = false;
  for (const k in mine) {
    if (mine[k].lastRead && (!remote[k] || mine[k].lastRead > remote[k].lastRead + 1000)) {
      if (!remote[k] || Math.abs(mine[k].pos - remote[k].pos) > 0.001 || mine[k].finished !== remote[k].finished) { merged[k] = mine[k]; push = true; }
    }
  }
  for (const k in remote) {
    const b = S.books.find(x => !x.deletedAt && syncKey(x) === k), rm = remote[k];
    if (!b || !mine[k] || rm.lastRead <= mine[k].lastRead + 1000) continue;
    if (S.cur && S.cur.id === b.id) {
      if (Math.abs(rm.pos - S.pos) < 1.5) continue;
      const pg = Math.floor(rm.pos) + 1;
      const r = await modal({ title: 'Başka cihazda daha ileri', text: 'Bu kitapta başka cihazda ' + labelOf(Math.floor(rm.pos)) + '. sayfaya kadar okumuşsun. Oraya gidelim mi?', buttons: [{ id: 'go', label: 'Oraya git', primary: true }, { id: 'stay', label: 'Burada kal' }] });
      if (r.id === 'go' && S.cur && S.cur.id === b.id) { scrollToPos(rm.pos); S.pos = rm.pos; }
      else { merged[k] = mine[k]; push = true; continue; }
    }
    b.pos = rm.pos; b.progress = rm.progress; b.lastRead = rm.lastRead; if (rm.finished) b.finished = true;
    lsSet('pos_' + b.id, { pos: b.pos, t: rm.lastRead });
    await DB.put('books', b); pulled++;
  }
  /* yer imleri + vurgular: kitap başına en yeni değişiklik kazanır */
  for (const k in mine) {
    const m = mine[k], rm = remote[k], mt = m.bmT || 0, rt = (rm && rm.bmT) || 0;
    if (mt > rt + 1000) { merged[k] = Object.assign({}, merged[k] || {}, m, { pos: (merged[k] && merged[k].pos != null && merged[k].lastRead > m.lastRead) ? merged[k].pos : m.pos, lastRead: Math.max(m.lastRead || 0, (merged[k] && merged[k].lastRead) || 0) }); push = true; }
    else if (rt > mt + 1000 && Array.isArray(rm.bm)) {
      const b = S.books.find(x => !x.deletedAt && syncKey(x) === k);
      if (!b) continue;
      bmQuiet = true;
      try {
        for (const o of await DB.byBook('bookmarks', b.id)) await DB.del('bookmarks', o.id);
        for (const o of rm.bm) await DB.put('bookmarks', { bookId: b.id, page: o.page, date: o.date, hl: Array.isArray(o.hl) ? o.hl : [] });
      } finally { bmQuiet = false; }
      lsSet('bmT_' + b.id, rt); bmPulled++;
      if (S.cur && S.cur.id === b.id) curBmChanged = true;
    }
  }
  /* kitap bilgisi (PDF'in Drive adresi, başlık) eksikse tamamla */
  for (const k in merged) { if (mine[k] && merged[k] && !merged[k].driveId && mine[k].driveId) { merged[k].driveId = mine[k].driveId; push = true; } if (mine[k] && merged[k] && !merged[k].name) { Object.assign(merged[k], { name: mine[k].name, title: mine[k].title, size: mine[k].size }); push = true; } }
  /* ayarlar (tema, ekranı açık tut, sesler...): en yeni değişiklik kazanır */
  const snap = JSON.stringify(prefsNow());
  if (snap !== lsGet('prefsSnap', '')) { lsSet('prefsSnap', snap); lsSet('prefsT', Date.now()); }
  const pT = lsGet('prefsT', 0);
  let outPrefs = remotePrefs;
  if (remotePrefs && (remotePrefs.t || 0) > pT + 1000) {
    for (const k of SYNC_PREFS) if (remotePrefs.v && remotePrefs.v[k] !== undefined && remotePrefs.v[k] !== null) lsSet(k, remotePrefs.v[k]);
    lsSet('prefsSnap', JSON.stringify(prefsNow())); lsSet('prefsT', remotePrefs.t); applyTheme();
  } else if (!remotePrefs || pT > (remotePrefs.t || 0) + 1000) { outPrefs = { v: prefsNow(), t: pT || Date.now() }; push = true; }
  if (push) {
    const res = await driveUpload(tok, { name: 'okuyucu-konum.json', parent: folder, id: syncFile, mime: 'application/json',
      blob: new Blob([JSON.stringify({ app: 'kitap-okuyucu-konum', updated: Date.now(), books: merged, prefs: outPrefs })], { type: 'application/json' }) });
    syncFile = res.id; syncLastPush = Date.now();
  }
  if (curBmChanged) { S.bookmarks = await DB.byBook('bookmarks', S.cur.id); updateUI(); }
  if (pulled && !S.cur && !$('#libView').hidden) renderLibrary();
  syncNeedTap = false;
  if (!S.cur && !TOUR.active) syncOffers(remote, tok).catch(e => console.warn('offers', e));
  syncStatus('Son eşitleme: ' + fmtNow(Date.now()) + (pulled ? ' · ' + pulled + ' kitabın konumu güncellendi' : '') + (bmPulled ? ' · ' + bmPulled + ' kitabın yer imi/vurgusu güncellendi' : ''));
  return pulled;
}
/* başka cihazdaki yeni kitapları indirmeyi öner; bu cihazdaki yüklenmemiş kitapları yüklemeyi öner (günde en fazla bir kez, Wi-Fi sorulur) */
let offerBusy = false;
async function downloadBooks(tok, list, label) {
  let got = 0, fail = 0;
  for (let i = 0; i < list.length; i++) {
    const bb = list[i];
    loading((label || 'Kitap indiriliyor ') + (i + 1) + '/' + list.length + ' · ' + (bb.title || bb.name));
    try {
      const r = await fetch(DAPI + '/' + bb.driveId + '?alt=media', { headers: DAUTH(tok) });
      if (!r.ok) throw new Error('indirme ' + r.status);
      await addFiles([new File([await r.blob()], bb.name + '.pdf', { type: 'application/pdf' })]);
      got++;
    } catch (e) { fail++; console.error(e); }
  }
  loading('');
  return { got, fail };
}
async function syncOffers(remote, tok) {
  if (offerBusy) return; offerBusy = true;
  try {
    const day = dayKey();
    const miss = [];
    for (const k in remote) { const rm = remote[k]; if (rm && rm.driveId && rm.name && !S.books.find(x => syncKey(x) === k)) miss.push(rm); }
    if (miss.length && lsGet('dlAskDay', '') !== day) {
      lsSet('dlAskDay', day);
      const r = await modal({ title: 'Başka cihazındaki kitaplar', text: 'Diğer cihazında ' + miss.length + ' kitap var, burada yok. İndirelim mi? Dosyalar büyük olabilir, Wi-Fi\'de misin?', buttons: [{ id: 'y', label: 'İndir', primary: true }, { id: 'n', label: 'Şimdi değil' }] });
      if (r.id === 'y') { const t = await driveToken(true); const x = await downloadBooks(t, miss); renderLibrary(); await syncNow(false); toast(x.got + ' kitap indirildi' + (x.fail ? ', ' + x.fail + ' indirilemedi' : ''), 2500); }
      return;
    }
    const pend = S.books.filter(b => !b.deletedAt && !b.driveId);
    if (pend.length && lsGet('upAskDay', '') !== day) {
      lsSet('upAskDay', day);
      const r = await modal({ title: 'Diğer cihazlarında da görünsün mü?', text: pend.length + ' kitabın PDF\'i Drive\'a yüklenirse telefon ve bilgisayarda da açılır. Wi-Fi\'de misin?', buttons: [{ id: 'y', label: 'Yükle', primary: true }, { id: 'n', label: 'Şimdi değil' }] });
      if (r.id === 'y') { await driveBackupUI(true); await syncNow(false); }
    }
  } finally { offerBusy = false; }
}
/* tek seferde bir eşitleme; çalışırken yeni istek gelirse bitince bir kez daha */
async function syncNow(interactive) {
  if (!interactive && lowPower()) return;
  if (!syncOn() || TOUR.active || !S.books.length) return;
  if (syncBusy) { syncAgain = true; return syncBusy; }
  syncBusy = (async () => {
    try { await syncRun(interactive); }
    catch (e) {
      const m = friendlyErr(e);
      syncFolder = null; syncFile = null;   // bir dahakine klasörü/dosyayı baştan bul
      syncNeedTap = !interactive && (!!e.needTap || !!e.retry || !navigator.onLine);
      syncStatus('Eşitlenemedi: ' + m + (syncNeedTap ? ' · ekrana dokununca tekrar denenecek' : ''));
      console.warn('sync', e);
    } finally { syncBusy = null; if (syncAgain) { syncAgain = false; setTimeout(() => syncNow(false), 500); } }
  })();
  return syncBusy;
}
function syncPushSoon() {
  if (!syncOn() || syncPushT) return;
  syncPushT = setTimeout(() => { syncPushT = 0; syncNow(false); }, Math.max(2000, SYNC_GAP - (Date.now() - syncLastPush)));
}
document.addEventListener('visibilitychange', () => { if (syncOn()) { clearTimeout(syncPushT); syncPushT = 0; if (document.hidden) setTimeout(() => syncNow(false), 0); else syncNow(false); } });
window.addEventListener('pagehide', () => { if (syncOn()) syncNow(false); });
window.addEventListener('online', () => syncNow(false));
/* otomatik yenilenemeyen giriş için: ekrana ilk dokunuşta (kullanıcı hareketiyle) tekrar dene */
document.addEventListener('click', () => {
  if (syncNeedTap && !syncBusy) { syncNeedTap = false; syncNow(true); }
  if (backupNeedTap && driveAutoOn()) { backupNeedTap = false; driveBackup(true, false, false).then(r => { if (r.ok) renderLibrary(); }); }
}, { passive: true });
/* Google giriş betiği önceden yüklensin: pencere, dokunuş anında gecikmeden açılabilsin (iPhone bunu şart koşar) */
setTimeout(() => { if (driveCid() && (driveAutoOn() || syncOn())) loadGsi().catch(() => {}); }, 1500);

/* yedeği uygula (dosyadan ya da Drive'dan) */
async function applyBackup(data) {
  if (!data || data.app !== 'kitap-okuyucu') throw new Error('Bu bir Okuyucu yedeği değil.');
  let matched = 0, missing = 0;
  for (const bb of data.books) {
    const b = S.books.find(x => (x.orig || x.name) === bb.name && x.size === bb.size);
    if (!b) { missing++; continue; }
    if (bb.title && bb.title !== b.name) { if (!b.orig) b.orig = b.name; b.name = bb.title; }
    if (bb.driveId && !b.driveId) b.driveId = bb.driveId;
    if (bb.deleted && !b.deletedAt) b.deletedAt = bb.deletedAt || Date.now();
    b.pos = bb.pos; b.progress = bb.progress; b.lastRead = bb.lastRead; b.seconds = Math.max(b.seconds || 0, bb.seconds || 0); b.finished = bb.finished;
    await DB.put('books', b);
    for (const m of await DB.byBook('bookmarks', b.id)) await DB.del('bookmarks', m.id);
    for (const m of bb.bookmarks) await DB.put('bookmarks', { bookId: b.id, page: m.page, date: m.date, hl: Array.isArray(m.hl) ? m.hl : [] });
    lsSet('pos_' + b.id, { pos: b.pos, t: Date.now() });
    matched++;
  }
  const have = new Set((await DB.all('sessions')).map(s => s.date + '|' + s.bookName));
  let ns = 0;
  for (const s of data.sessions || []) {
    if (have.has(s.date + '|' + s.bookName)) continue;
    if (lsGet('oldSessDone', '') === 'deleted' && s.date < KW_CUTOFF) continue;   // silinen eski sayımlar yedekten geri gelmesin
    const b = S.books.find(x => (x.orig || x.name) === s.bookName && x.size === s.bookSize) || S.books.find(x => x.name === s.bookName && x.size === s.bookSize);
    await DB.put('sessions', Object.assign({}, s, { bookId: b ? b.id : null })); ns++;
  }
  for (const k in (data.daily || {})) {
    const d = data.daily[k], c = DAILY[k] || (DAILY[k] = { sec: 0, pg: 0 });
    c.sec = Math.max(c.sec, d.sec || 0); c.pg = Math.max(c.pg, d.pg || 0); dailyDirty = true;
  }
  if (data.goal && data.goal.value) lsSet('goal', data.goal);
  if (data.ach && data.ach.earned) { const A = getAch(); for (const m in data.ach.earned) if (!A.earned[m]) A.earned[m] = data.ach.earned[m]; for (const m of data.ach.pending || []) if (!A.pending.includes(m)) A.pending.push(m); lsSet('ach', A); }
  if (data.bestStreak > lsGet('bestStreak', 0)) lsSet('bestStreak', data.bestStreak);
  if (data.prefs && data.prefs.firstRun) { const f0 = lsGet('firstRun', 0); if (!f0 || data.prefs.firstRun < f0) lsSet('firstRun', data.prefs.firstRun); }
  if (data.prefs && data.prefs.driveClientId && !lsGet('driveClientId', '')) lsSet('driveClientId', data.prefs.driveClientId);
  if (data.prefs) { for (const k of ['theme', 'bright', 'warm', 'achSound', 'dogSound', 'wake', 'backupFreq', 'zoom', 'tourDone', 'tourOffered', 'driveAuto', 'driveAskDays']) if (data.prefs[k] !== undefined) lsSet(k, data.prefs[k]); S.zoom = lsGet('zoom', 1); applyTheme(); applyBright(); }
  saveDaily(); await loadSessions(); gulCheck();
  renderLibrary();
  return { matched, missing, ns };
}
async function doRestore(file) {
  try {
    const r = await applyBackup(JSON.parse(await file.text()));
    await modal({ title: 'Yedek yüklendi', text: r.matched + ' kitap eşleşti, ' + r.ns + ' okuma kaydı eklendi.' + (r.missing ? '\n' + r.missing + ' kitap kitaplıkta yok. O PDF\'leri ekleyip yedeği tekrar yükle.' : '') });
  } catch (e) { await modal({ title: 'Yedek yüklenemedi', text: String(e.message || e) }); }
}
/* Drive'dan tam geri yükleme: eksik kitapların PDF'lerini indirir, sonra konum, seri, hız vb. uygular */
async function driveRestore() {
  try {
    loading('Drive\'a bağlanılıyor…');
    const tok = await driveToken(true);
    const folder = await driveFolder(tok, false);
    let f = folder ? await driveFind(tok, 'okuyucu-yedek.json', folder) : null;
    if (!f) f = await driveFind(tok, 'okuyucu-yedek.json', null);   // eski sürüm yedeği
    if (!f) { loading(''); await modal({ title: 'Yedek bulunamadı', text: 'Drive\'da Okuyucu yedeği yok. Daha önce yedek aldığın Google hesabıyla bağlandığından emin ol.' }); return; }
    loading('Yedek okunuyor…');
    const rr = await fetch(DAPI + '/' + f.id + '?alt=media', { headers: DAUTH(tok) });
    if (!rr.ok) throw new Error('Yedek indirilemedi (' + rr.status + ')');
    const data = JSON.parse(await rr.text());
    if (data.app !== 'kitap-okuyucu') throw new Error('Bu bir Okuyucu yedeği değil.');
    const need = data.books.filter(bb => bb.driveId && !S.books.find(x => (x.orig || x.name) === bb.name && x.size === bb.size));
    lsSet('tourOffered', true);
    let got = 0, fail = 0;
    for (let i = 0; i < need.length; i++) {
      const bb = need[i];
      loading('Kitap indiriliyor ' + (i + 1) + '/' + need.length + ' · ' + (bb.title || bb.name));
      try {
        const r = await fetch(DAPI + '/' + bb.driveId + '?alt=media', { headers: DAUTH(tok) });
        if (!r.ok) throw new Error('indirme ' + r.status);
        const blob = await r.blob();
        await addFiles([new File([blob], bb.name + '.pdf', { type: 'application/pdf' })]);
        got++;
      } catch (e) { fail++; console.error(e); }
    }
    loading('Bilgiler uygulanıyor…');
    const r = await applyBackup(data);
    loading('');
    await modal({ title: 'Drive\'dan geri yüklendi', text: got + ' kitap indirildi' + (fail ? ', ' + fail + ' kitap indirilemedi' : '') + '.\n' + r.matched + ' kitabın konumu ve yer imleri geri geldi, ' + r.ns + ' okuma kaydı eklendi.' + (r.missing ? '\n' + r.missing + ' kitabın PDF\'i Drive\'da yoktu.' : '') });
    lsSet('driveAuto', true);
  } catch (e) {
    loading('');
    await modal({ title: 'Geri yüklenemedi', text: String(e.message || e) });
  }
}

/* ---------- bağlantılar ---------- */
function wire() {
  setIcon($('#btnAdd'), 'plus'); setIcon($('#btnSettings'), 'gear');
  setIcon($('#btnSearch'), 'search'); setIcon($('#btnAsk'), 'ask'); setIcon($('#btnMark'), 'mark');
  setIcon($('#btnMarks'), 'marks'); setIcon($('#btnBright'), 'sun'); setIcon($('#btnLibSearch'), 'search');
  $('#backIcon').append(icon('back')); updateFab();
  $('#btnLibSearch').addEventListener('click', () => { $('#libScroll').scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(() => $('#libSearch').focus(), 250); });
  $('#libSearch').addEventListener('input', e => { S.libQuery = e.target.value; renderLibrary(); if (e.target.value.length >= 1) tourNotify('libsearch'); });
  $('#libScroll').addEventListener('scroll', e => $('#libNav').classList.toggle('solid', e.target.scrollTop > 40), { passive: true });
  $('#btnBright').addEventListener('click', e => { e.stopPropagation(); $('#timerPanel').hidden = true; const p = $('#brightPanel'); p.hidden = !p.hidden; clearTimeout(barTimer); if (!p.hidden) tourNotify('bright'); });
  $('#brightSlider').addEventListener('input', e => { lsSet('bright', +e.target.value); applyBright(); });
  $('#warmSlider').addEventListener('input', e => { lsSet('warm', +e.target.value); applyBright(); });
  const pick = () => $('#fileInput').click();
  const addMenu = async () => {
    const r = await modal({ title: 'PDF ekle', buttons: [{ id: 'files', label: 'Dosyalar uygulamasından' }, { id: 'tg', label: 'Telegram\'dan getir' }, { id: 'cancel', label: 'Vazgeç' }] });
    if (r.id === 'files') pick(); else if (r.id === 'tg') showTelegram();
  };
  $('#btnAdd').addEventListener('click', addMenu);
  $('#btnAdd2').addEventListener('click', pick);
  $('#btnAddTg').addEventListener('click', showTelegram);
  $('#btnRestoreDrive').addEventListener('click', driveRestore);
  $('#btnSettings').addEventListener('click', showSettings);
  $('#fileInput').addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) addFiles(f); });
  $('#restoreInput').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) doRestore(f); });
  $('#btnBack').addEventListener('click', closeBook);
  $('#btnSearch').addEventListener('click', showSearch);
  $('#btnAsk').addEventListener('click', showAsk);
  $('#btnMark').addEventListener('click', toggleMark);
  $('#btnMarks').addEventListener('click', showMarks);
  setIcon($('#btnHl'), 'pen');
  $('#btnHl').addEventListener('click', () => {
    const page = S.atEnd ? S.n - 1 : visiblePage(), m = S.bookmarks.find(x => x.page === page);
    if (m) openPreview(S.cur.id, m.id, { select: true });
  });
  $('#btnGoto').addEventListener('click', async () => {
    const r = await modal({ title: 'Sayfaya git', text: (S.labels || S.off != null ? 'Kitap sayfası: ' : '') + '1 – ' + totalLabel(), input: { type: S.labels ? 'text' : 'number', inputmode: S.labels ? 'text' : 'numeric', min: '1', max: String(S.n), placeholder: 'Sayfa numarası' },
      buttons: [{ id: 'go', label: 'Git', primary: true }, { id: 'cancel', label: 'Vazgeç' }] });
    const v = S.labels ? String(r.value || '').trim() : parseInt(r.value, 10);
    if (r.id === 'go' && (S.labels ? v : v >= 1)) gotoPage(labelToIdx(v));
  });
  const sl = $('#slider');
  sl.addEventListener('input', () => { $('#btnGoto').textContent = labelOf(+sl.value - 1) + ' / ' + totalLabel(); clearTimeout(barTimer); });
  sl.addEventListener('change', () => { gotoPage(+sl.value - 1); tourNotify('slider'); });
  document.addEventListener('click', e => {
    const p = $('#timerPanel');
    if (!p.hidden && e.target.isConnected && !p.contains(e.target) && !$('#btnTimer').contains(e.target)) p.hidden = true;
  });
}

/* ---------- TANITIM TURU ---------- */
const TOUR = { active: false, i: 0, bookId: null, orig: null, marks: [], timerTouched: false, notifyT: 0, placeT: 0 };
let tourEl = null;
function tourNotify(kind) {
  if (!TOUR.active) return;
  const st = TOUR_STEPS[TOUR.i];
  if (st && st.wait === kind) {
    clearTimeout(TOUR.notifyT);
    const at = TOUR.i;
    TOUR.notifyT = setTimeout(() => { if (TOUR.active && TOUR.i === at) tourGo(at + 1); }, 700);
  }
}
const centerRect = () => ({ left: 22, top: window.innerHeight * 0.2, width: window.innerWidth - 44, height: window.innerHeight * 0.42 });
const TOUR_STEPS = [
  { view: 'lib', title: 'Hoş geldin', text: 'Kısa bir turla bütün özellikleri birlikte deneyelim. Her adımda İleri\'ye basabilir ya da gösterileni gerçekten deneyebilirsin.', tip: 'İstediğin an sağ üstten Geç diyebilirsin.' },
  { view: 'lib', target: () => $('.card'), title: 'Kitaplığın', text: 'Eklediğin kitaplar burada. Kartta ilerleme, son okuma ve kalan süre görünür.', tip: 'Aşağı kaydırdıkça üstteki başlık küçülür.' },
  { view: 'lib', target: () => $('.card .more'), wait: 'menu', title: 'Kitap menüsü', text: '⋯ düğmesine dokun. Detaylar\'da ortalama okuma hızını görürsün.', tip: 'Normalde buradan kitabı silebilir ya da "Bitti" işaretleyebilirsin. Turda gizli.' },
  { view: 'lib', target: () => $('#libSearchRow'), wait: 'libsearch', exit: () => { S.libQuery = ''; $('#libSearch').value = ''; renderLibrary(); }, title: 'Kitap arama', text: 'Kitap adından arayabilirsin. Birkaç harf yaz.', tip: 'Üstteki büyüteç simgesi seni buraya getirir.' },
  { view: 'lib', target: () => $('#btnAdd'), title: 'Kitap ekle', text: '+ düğmesiyle Dosyalar uygulamasından yeni PDF seçersin.', tip: 'Aynı anda birden fazla PDF seçebilirsin.' },
  { view: 'lib', target: () => $('#goalStrip'), title: 'Seri ve başarılar', text: 'Kaç gündür arka arkaya okuduğun ve kazandığın madalyalar burada.', tip: 'Şeride dokununca Başarılar sayfası açılır. İstersen oradan günlük hedef de ekleyebilirsin.' },
  { view: 'lib', target: () => $('#btnSettings'), title: 'Ayarlar', text: 'Tema, ekran, günlük hedef, yedek ve bu tanıtım burada.', tip: 'Yedeği ara sıra Drive\'a kaydetmeyi unutma.' },
  { view: 'lib', target: () => $('.card'), wait: 'opened', title: 'Kitabı aç', text: 'Kitaba dokun. Kaldığın sayfadan devam eder.', tip: 'Kapatınca konumun kendiliğinden kaydedilir.' },
  { view: 'reader', bars: false, target: () => $('#pageHap'), title: 'Sayfa göstergesi', text: 'Okurken ekranda sadece bu küçük gösterge durur.', tip: 'Kronometre çalışırken süre de yanında görünür.' },
  { view: 'reader', bars: false, target: centerRect, wait: 'bars', title: 'Araçları aç', text: 'Sayfaya bir kez dokun, çubuklar açılsın.', tip: 'Tekrar dokununca gizlenir.' },
  { view: 'reader', bars: true, target: () => $('#botbar .row'), wait: 'slider', title: 'Sayfaya atla', text: 'Kaydırıcıyı sürükle.', tip: 'Soldaki sayıya dokunursan sayfa numarası yazarsın.' },
  { view: 'reader', bars: false, target: centerRect, wait: 'zoom', title: 'Yakınlaştır', text: 'İki parmağınla sayfayı aç ya da kapa. Parmakların hareket ederken sayfa büyür.', tip: 'Yakınlaşınca tek parmakla yana kaydırabilirsin.' },
  { view: 'reader', bars: false, target: centerRect, wait: 'fit', title: 'Çift dokunma', text: 'Sayfaya hızlıca iki kez dokun: metne sığar. Tekrar dokununca geri döner.', tip: 'Kenar boşlukları kırpılır, yazı büyür. Bu kipte sayfa sadece yukarı aşağı kayar.' },
  { view: 'reader', bars: true, target: () => $('#btnBright'), wait: 'bright', title: 'Parlaklık ve sıcak ton', text: 'Güneş simgesine dokun. Gece için parlaklığı azalt, sıcak ton ekle.', tip: 'Sadece sayfayı etkiler, telefonun ayarına dokunmaz.' },
  { view: 'reader', bars: true, target: () => $('#btnMark'), wait: 'mark', title: 'Yer imi', text: 'Bulunduğun sayfaya yer imi koy.', tip: 'Tur bitince bu deneme yer imi silinir.' },
  { view: 'reader', bars: true, target: () => $('#btnMarks'), title: 'Yer imleri', text: 'Tüm yer imlerini listeler. Birine dokununca sadece o sayfayı görürsün, okuduğun yer değişmez. Yer imli sayfada yanında bir kalem belirir: yazıyı seçip fosforlu kalemle vurgulayabilirsin.' },
  { view: 'reader', bars: true, target: () => $('#btnSearch'), title: 'Kitapta arama', text: 'Kitap içinde kelime ara. Sonuca dokununca o sayfaya gidersin.', tip: 'Taranmış (fotoğraf) PDF\'lerde çalışmaz.' },
  { view: 'reader', bars: true, target: () => $('#btnTimer'), wait: 'timerpanel', title: 'Kronometre', text: 'Saat simgesine dokun.', tip: 'Okurken ekran kapanmaz.' },
  { view: 'reader', bars: true, target: () => $('#timerPanel'), wait: 'timerstart', pre: () => { renderPanel(); $('#timerPanel').hidden = false; }, title: 'Başlat', text: 'Başlat\'a basıp okumaya başlarsın.', tip: 'Uygulamadan çıkınca kendiliğinden duraklar.' },
  { view: 'reader', bars: true, target: () => $('#timerPanel'), wait: 'timerend', pre: () => { renderPanel(); $('#timerPanel').hidden = false; }, title: 'Duraklat ya da bitir', text: 'Bitir\'e basınca süren, okuduğun kelime ve dakikadaki hızın hesaplanır.', tip: 'Turda bu deneme kaydedilmez.' },
  { view: 'reader', bars: true, target: () => $('#remain'), pre: () => { tourClearTimer(); }, title: 'Kalan süre', text: () => S.wpm ? 'Hızına göre kitabı bitirmene kalan süre burada görünür.' : 'Kronometreyle hızını ölçünce, kitabı bitirmene kalan süre burada görünür.', tip: 'Kitap kartında da aynı tahmin vardır.' },
  { view: 'reader', bars: true, target: () => $('#btnBack'), wait: 'back', title: 'Kitaplığa dön', text: 'Kitaplık\'a dokun.', tip: 'Konumun zaten kayıtlı.' },
  { view: 'lib', end: true, title: 'Hepsi bu', text: 'Artık hazırsın. Bu turu Ayarlar > Uygulama tanıtımı bölümünden istediğin zaman tekrar izleyebilirsin.' },
];

async function offerTour() {
  if (TOUR.active || lsGet('tourOffered', false)) return;
  lsSet('tourOffered', true);
  const r = await modal({ title: 'Uygulamayı tanıtalım mı?', text: 'Kısa bir turla tüm özellikleri gösterelim. İstediğin an Geç diyebilirsin. Ayarlar\'dan tekrar izleyebilirsin.',
    buttons: [{ id: 'go', label: 'Başlat', primary: true }, { id: 'no', label: 'Şimdi değil' }] });
  if (r.id === 'go') tourStart();
}
async function tourStart() {
  if (TOUR.active) return;
  const bk = activeBooks()[0];
  if (!bk) { await modal({ title: 'Önce bir kitap ekle', text: 'Tur, eklediğin bir kitap üzerinde yapılır. + ile bir PDF ekle, sonra tekrar dene.' }); return; }
  if (S.cur) await closeBook();
  Object.assign(TOUR, { active: true, i: -1, bookId: bk.id, marks: [], timerTouched: false,
    orig: { pos: bk.pos || 0, progress: bk.progress || 0, lastRead: bk.lastRead || 0, zoom: S.zoom, bright: lsGet('bright', 100), warm: lsGet('warm', 0) } });
  tourEl = h('div', { id: 'tour' });
  tourEl.addEventListener('click', e => e.stopPropagation());
  document.body.append(tourEl);
  tourGo(0);
}
function tourClearTimer() {
  if (TOUR.timerTouched && T) { T = null; persistT(); clearInterval(tInt); updateFab(); }
  TOUR.timerTouched = false;
  $('#timerPanel').hidden = true;
}
async function tourGo(i) {
  if (!TOUR.active) return;
  clearTimeout(TOUR.notifyT); clearTimeout(TOUR.placeT);
  const prev = TOUR_STEPS[TOUR.i];
  if (prev && prev.exit) prev.exit();
  if (i < 0) i = 0;
  if (i >= TOUR_STEPS.length) { tourEnd(); return; }
  const st = TOUR_STEPS[i];
  TOUR.i = i;
  tourRender(st, false);   // kartı hemen göster, çerçeveyi sonra yerleştir
  if (st.view === 'reader' && !S.cur) await openBook(TOUR.bookId);
  if (st.view === 'lib' && S.cur) await closeBook();
  if (!TOUR.active || TOUR.i !== i) return;
  if (st.view === 'reader') { if (st.bars === true) showBars(false); else if (st.bars === false) hideBars(); }
  if (st.view === 'lib') $('#libScroll').scrollTop = 0;
  if (!st.pre) { $('#timerPanel').hidden = true; if (!(st.target && st.wait === 'bright')) $('#brightPanel').hidden = true; }
  if (st.pre) st.pre();
  TOUR.placeT = setTimeout(() => tourPlace(st), 520);
}
function tourRender(st, placed) {
  const n = TOUR_STEPS.length, last = TOUR.i === n - 1;
  tourEl.textContent = '';
  const hole = h('div', { class: 'th' });
  const bls = [0, 1, 2, 3, 4].map(() => h('div', { class: 'bl' }));
  const card = h('div', { class: 'tc' },
    h('div', { class: 'tn' }, h('span', {}, st.end ? '' : (TOUR.i + 1) + ' / ' + (n - 1)), last ? null : h('button', { class: 'tskip', onclick: () => tourEnd() }, 'Geç')),
    h('div', { class: 'tt' }, st.title),
    h('div', { class: 'tx' }, typeof st.text === 'function' ? st.text() : st.text),
    st.tip ? h('div', { class: 'ti' }, 'İpucu: ' + st.tip) : null,
    st.wait ? h('div', { class: 'td' }, 'Dene, ya da İleri\'ye bas') : null,
    h('div', { class: 'tb' },
      TOUR.i > 0 && !last ? h('button', { class: 'btn', onclick: () => tourGo(TOUR.i - 1) }, 'Geri') : null,
      h('button', { class: 'btn primary', onclick: () => last ? tourEnd() : tourGo(TOUR.i + 1) }, last ? 'Bitir' : 'İleri')));
  tourEl.append(...bls, hole, card);
  tourEl._hole = hole; tourEl._bls = bls; tourEl._card = card;
  // başlangıçta çerçeve yok: tüm ekran kararır
  hole.style.cssText = 'display:none';
  bls[0].style.cssText = 'left:0;top:0;right:0;bottom:0;background:rgba(0,0,0,.66)';
  card.style.cssText = 'top:50%;margin-top:-120px';
}
function tourPlace(st) {
  if (!TOUR.active || !tourEl || TOUR_STEPS[TOUR.i] !== st) return;
  const hole = tourEl._hole, bls = tourEl._bls, card = tourEl._card;
  const W = window.innerWidth, H = window.innerHeight;
  let r = null;
  if (st.target) {
    const el = st.target();
    if (el) { r = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : el; if (!r.width && !r.height) r = null; }
  }
  bls.forEach(b => { b.style.cssText = ''; });
  if (!r) {
    hole.style.cssText = 'display:none';
    bls[0].style.cssText = 'left:0;top:0;right:0;bottom:0;background:rgba(0,0,0,.66)';
    card.style.cssText = 'top:50%;margin-top:-120px';
    return;
  }
  const pad = st.target && r.left === 22 && r.width === W - 44 ? 0 : 7;
  const x0 = Math.max(0, r.left - pad), y0 = Math.max(0, r.top - pad), x1 = Math.min(W, r.left + r.width + pad), y1 = Math.min(H, r.top + r.height + pad);
  hole.style.cssText = 'left:' + x0 + 'px;top:' + y0 + 'px;width:' + (x1 - x0) + 'px;height:' + (y1 - y0) + 'px';
  // dört engel: delik dışı tıklamaları yutar; etkileşimli adımda delik açık kalır
  bls[0].style.cssText = 'left:0;top:0;right:0;height:' + y0 + 'px';
  bls[1].style.cssText = 'left:0;top:' + y1 + 'px;right:0;bottom:0';
  bls[2].style.cssText = 'left:0;top:' + y0 + 'px;width:' + x0 + 'px;height:' + (y1 - y0) + 'px';
  bls[3].style.cssText = 'left:' + x1 + 'px;top:' + y0 + 'px;right:0;height:' + (y1 - y0) + 'px';
  if (!st.wait) bls[4].style.cssText = 'left:' + x0 + 'px;top:' + y0 + 'px;width:' + (x1 - x0) + 'px;height:' + (y1 - y0) + 'px';
  const mid = (y0 + y1) / 2;
  card.style.cssText = mid > H / 2 ? 'top:calc(env(safe-area-inset-top) + 12px)' : 'bottom:calc(env(safe-area-inset-bottom) + 12px)';
}
window.addEventListener('resize', () => { if (TOUR.active) { const st = TOUR_STEPS[TOUR.i]; setTimeout(() => tourPlace(st), 300); } });
function tourEnd() {
  if (!TOUR.active) return;
  clearTimeout(TOUR.notifyT); clearTimeout(TOUR.placeT);
  const prev = TOUR_STEPS[TOUR.i]; if (prev && prev.exit) prev.exit();
  const o = TOUR.orig, id = TOUR.bookId;
  TOUR.active = false;
  tourClearTimer();
  // denemeleri geri al: yer imi, zoom, parlaklık, konum
  (async () => {
    for (const mid of TOUR.marks) { try { await DB.del('bookmarks', mid); } catch (e) {} }
    if (S.cur) S.bookmarks = S.bookmarks.filter(m => !TOUR.marks.includes(m.id));
    TOUR.marks = [];
    lsSet('bright', o.bright); lsSet('warm', o.warm); applyBright();
    if (S.cur) { const el = sc(); zoomTo(o.zoom, el.clientWidth / 2, el.clientHeight / 2); } else { S.zoom = o.zoom; lsSet('zoom', o.zoom); }
    S.fit = null;
    const bk = S.books.find(b => b.id === id);
    if (bk) {
      bk.pos = o.pos; bk.progress = o.progress; bk.lastRead = o.lastRead;
      lsSet('pos_' + id, { pos: o.pos, t: Date.now() });
      await DB.put('books', bk);
      if (S.cur && S.cur.id === id) { scrollToPos(o.pos); S.pos = o.pos; updateUI(); }
    }
    S.libQuery = ''; $('#libSearch').value = '';
    if (!S.cur) renderLibrary(); else updateUI();
    if (S.cur) updateFab();
  })();
  lsSet('tourDone', true);
  if (tourEl) { const el = tourEl; tourEl = null; el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }
}

async function init() {
  applyTheme();
  wire();
  try { await DB.open(); } catch (e) {
    console.error(e);
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) setupUpdates();   // hata olsa da güncelleme alınabilsin
    await modal({ title: 'Depolama açılamadı', text: 'Kitaplar silinmedi. Uygulamayı kapatıp açmayı dene; olmazsa güncellemeyi denetle. (' + String(e && e.message || e) + ')' });
    return;
  }
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
  await loadBooks();
  await loadSessions();
  setTimeout(maybeOldSessions, 2500);
  if (!lsGet('firstRun', 0)) lsSet('firstRun', Date.now());
  applyBright();
  renderLibrary();
  checkAchievements();
  setTimeout(maybeShowAchievement, 900);
  setTimeout(() => syncNow(false), 1200);
  setTimeout(maybeLoginGate, 1500);
  setTimeout(() => { if (achBusy) return; if (driveAutoOn()) maybeDriveDaily(); else maybeBackupReminder(); }, 1800);
  if (T) { if (T.since) { T.acc += Date.now() - T.since; T.since = null; T.segs.push([T.startPos, T.maxPos]); persistT(); } }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    setupUpdates();
  }
}

/* ---------- güncelleme akışı ---------- */
let swReg = null, updateShown = false, userWantsUpdate = false;
function swVersion() {
  return new Promise(res => {
    const sw = navigator.serviceWorker.controller || (swReg && swReg.active);
    if (!sw) return res(null);
    const ch = new MessageChannel();
    ch.port1.onmessage = e => res(e.data);
    sw.postMessage({ type: 'GET_VERSION' }, [ch.port2]);
    setTimeout(() => res(null), 1500);
  });
}
function showUpdateBanner(worker) {
  if (updateShown) return;
  updateShown = true;
  const bar = h('div', { id: 'updateBar' }, h('span', {}, 'Yeni sürüm hazır'),
    h('button', { onclick: () => { userWantsUpdate = true; bar.querySelector('button').disabled = true; worker.postMessage({ type: 'SKIP_WAITING' }); } }, 'Yenile'),
    h('button', { class: 'x', 'aria-label': 'Sonra', onclick: () => { bar.remove(); updateShown = false; } }, '×'));
  document.body.append(bar);
}
function setupUpdates() {
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // İlk kurulumda yeniden yükleme yok; sadece güncellemede.
    if (!(hadController || userWantsUpdate) || reloading) return;
    reloading = true; location.reload();
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    swReg = reg;
    const watch = w => w && w.addEventListener('statechange', () => {
      if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdateBanner(w);
    });
    if (reg.waiting && navigator.serviceWorker.controller) showUpdateBanner(reg.waiting);
    watch(reg.installing);
    reg.addEventListener('updatefound', () => watch(reg.installing));
    // iPhone'da ana ekran uygulaması arka plandan dönünce sayfa yenilenmez; elle güncelleme denetle.
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    window.addEventListener('focus', check);
    window.addEventListener('online', check);
    setInterval(check, 30 * 60 * 1000);
    check();
  }).catch(() => {});
}
init();
