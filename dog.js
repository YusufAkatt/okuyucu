'use strict';
/* Okuma arkadaşı 2: Kangal köpek (çizgi film tarzı, SVG + CSS).
   Kitaplık ekranının altında gezer. Büyümesi için yalnızca window.okuyucuGul.getState() -> { soluk, dk } okur;
   gül dosyalarına dokunmaz. Havlama sesi Web Audio ile üretilir (Ayarlar > Köpek sesi).
   Dışarı açılan: window.okuyucuDog.goalDone() (günlük hedef tamamlanınca app.js çağırır), .svg(opts) (deneme). */
(function () {
  const STAGES = [{ n: 'Yavru', dk: 0, w: 84, hs: 1.28 }, { n: 'Genç', dk: 30, w: 108, hs: 1.14 }, { n: 'Yetişkin', dk: 150, w: 132, hs: 1.04 }, { n: 'Dev', dk: 600, w: 160, hs: 1 }];
  const VW = 220, VH = 170;
  const C = '#efc982', C2 = '#f9e6bd', CS = '#d9ac62', D = '#4a3629', O = '#2a1b12', PINK = '#ff8fa3';
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const stageOf = dk => { let s = 0; STAGES.forEach((t, i) => { if (dk >= t.dk) s = i; }); return s; };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const wpick = tbl => { let t = 0; tbl.forEach(x => t += x[1]); let r = Math.random() * t; for (const x of tbl) { r -= x[1]; if (r <= 0) return x[0]; } return tbl[0][0]; };

  /* ---------- çizim ----------
     opts: stage 0..3, mood 'happy'|'sad'|'joy', pose 'stand'|'walk'|'run'|'sit'|'lie'|'book'|'yawn'|'sniff'|'jump' */
  function svg(o) {
    const st = STAGES[o.stage || 0], mood = o.mood || 'happy', pose = o.pose || 'stand';
    const sad = mood === 'sad', joy = mood === 'joy';
    const sit = pose === 'sit' || pose === 'book' || pose === 'yawn';
    const lie = pose === 'lie';
    const sw = 4.2;
    const stroke = `stroke="${O}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"`;
    let s = `<svg viewBox="0 0 ${VW} ${VH}" xmlns="http://www.w3.org/2000/svg" class="dsv ${pose} ${mood}">`;
    s += `<ellipse cx="100" cy="161" rx="${lie ? 66 : 58}" ry="6" fill="rgba(0,0,0,.22)"/>`;

    /* kuyruk */
    const tailBase = lie ? [40, 142] : sit ? [46, 130] : [42, 98];
    const tailPath = sad || lie ? 'M0,0 C-14,4 -22,14 -22,24' : sit ? 'M0,0 C-20,-2 -28,-18 -18,-32' : 'M0,0 C-20,-6 -30,-26 -16,-44';
    s += `<g transform="translate(${tailBase[0]} ${tailBase[1]})"><g class="tail">` +
      `<path d="${tailPath}" fill="none" stroke="${O}" stroke-width="17" stroke-linecap="round"/>` +
      `<path d="${tailPath}" fill="none" stroke="${C}" stroke-width="9.5" stroke-linecap="round"/></g></g>`;

    /* gövde ve bacaklar */
    const leg = (x, y, h, cls, far) => `<g class="leg ${cls}"><rect x="${x}" y="${y}" width="19" height="${h}" rx="9" fill="${far ? CS : C}" ${stroke}/>` +
      `<ellipse cx="${x + 9.5}" cy="${y + h - 2}" rx="12" ry="6" fill="${far ? CS : C2}" ${stroke}/></g>`;
    if (lie) {
      s += `<ellipse cx="92" cy="136" rx="56" ry="26" fill="${C}" ${stroke}/>`;
      s += `<ellipse cx="86" cy="146" rx="36" ry="10" fill="${C2}" opacity=".7"/>`;
      s += `<ellipse cx="112" cy="153" rx="26" ry="9" fill="${C2}" ${stroke}/><ellipse cx="150" cy="154" rx="24" ry="8.5" fill="${C}" ${stroke}/>`;
      s += `<ellipse cx="62" cy="144" rx="20" ry="13" fill="${C}" ${stroke}/>`;
    } else if (sit) {
      s += leg(112, 128, 30, 'f1', 0);
      s += `<g transform="rotate(-24 70 150)"><ellipse cx="86" cy="112" rx="48" ry="38" fill="${C}" ${stroke}/>` +
        `<ellipse cx="96" cy="124" rx="28" ry="22" fill="${C2}" opacity=".75"/></g>`;
      s += `<ellipse cx="66" cy="140" rx="24" ry="20" fill="${C}" ${stroke}/><ellipse cx="62" cy="156" rx="22" ry="7" fill="${C2}" ${stroke}/>`;
      s += leg(124, 130, 28, 'f2', 0);
    } else {
      s += leg(100, 134, 24, 'l3', 1) + leg(60, 134, 24, 'l4', 1);
      s += `<ellipse cx="88" cy="112" rx="50" ry="36" fill="${C}" ${stroke}/>`;
      s += `<ellipse cx="92" cy="124" rx="30" ry="20" fill="${C2}" opacity=".75"/>`;
      s += leg(114, 134, 24, 'l1', 0) + leg(72, 134, 24, 'l2', 0);
    }

    /* kafa */
    const hx = lie ? 146 : sit ? 134 : 138, hy = lie ? 112 : sit ? 62 : 74;
    const sniff = pose === 'sniff';
    const hrot = sniff ? 24 : lie ? 6 : sad ? 8 : 0;
    const hyy = sniff ? hy + 22 : hy;
    s += `<g transform="translate(${hx} ${hyy}) rotate(${hrot}) scale(${st.hs})"><g class="head">`;
    /* uzak kulak */
    const earUp = joy ? -8 : sad ? 30 : 0;
    s += `<g transform="translate(18 -30) rotate(${22 + earUp})"><path d="M-4,-2 C6,-4 16,4 16,20 C16,34 6,38 -2,32 C-10,26 -10,6 -4,-2Z" fill="${D}" ${stroke}/></g>`;
    s += `<circle r="38" fill="${C}" ${stroke}/>`;
    /* maske: koyu göz bölgesi */
    s += `<ellipse cx="2" cy="-4" rx="17" ry="17" fill="${D}"/><ellipse cx="27" cy="-6" rx="15" ry="15" fill="${D}"/>`;
    /* ağız burun kısmı */
    s += `<ellipse cx="30" cy="15" rx="23" ry="18" fill="${D}" ${stroke}/>`;
    s += `<ellipse cx="44" cy="6" rx="9" ry="6.5" fill="#0f0905"/><ellipse cx="41" cy="4" rx="3" ry="1.8" fill="#fff" opacity=".7"/>`;
    /* gözler */
    const ey = -5, look = pose === 'book' ? 3 : sniff ? 2 : 0;
    if (pose === 'yawn' || joy || pose === 'sleep') {
      s += `<path d="M-8,${ey + 2} Q2,${ey - 9} 12,${ey + 2}" fill="none" stroke="#fff" stroke-width="4.2" stroke-linecap="round"/>`;
      s += `<path d="M18,${ey} Q28,${ey - 11} 38,${ey}" fill="none" stroke="#fff" stroke-width="4.2" stroke-linecap="round"/>`;
    } else {
      const pr = sad ? 7.4 : 6.4, er = sad ? 11.5 : 10.5;
      [[2, ey, 1], [27, ey - 2, .92]].forEach(([ex, eyy, k]) => {
        s += `<ellipse cx="${ex}" cy="${eyy}" rx="${er * k}" ry="${(sad ? 11.5 : 11.5) * k}" fill="#fff" stroke="${O}" stroke-width="2.4"/>`;
        s += `<circle cx="${ex + 2.5}" cy="${eyy + 1 + look}" r="${pr * k}" fill="#150d08"/>`;
        s += `<circle cx="${ex + 5}" cy="${eyy - 2 + look}" r="${2.6 * k}" fill="#fff"/><circle cx="${ex}" cy="${eyy + 4 + look}" r="${1.3 * k}" fill="#fff" opacity=".85"/>`;
      });
      if (sad) s += `<path d="M-9,${ey + 2} Q2,${ey + 14} 13,${ey + 2}" fill="none" stroke="${D}" stroke-width="3" opacity=".0"/>`;
    }
    /* kaşlar: duygu burada belli olur */
    const br = (d) => `<path d="${d}" fill="none" stroke="${O}" stroke-width="7.4" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#f6dba0" stroke-width="4" stroke-linecap="round"/>`;
    if (sad) { s += br('M-10,-19 L9,-30'); s += br('M16,-31 L36,-23'); }
    else if (joy) { s += br('M-9,-27 Q1,-37 11,-28'); s += br('M17,-29 Q28,-39 38,-29'); }
    else if (pose === 'yawn') { s += br('M-9,-25 Q1,-30 11,-26'); s += br('M17,-27 Q28,-32 38,-26'); }
    else { s += br('M-9,-26 Q1,-33 11,-27'); s += br('M17,-28 Q28,-35 38,-28'); }
    /* ağız */
    if (pose === 'yawn') {
      s += `<path d="M26,17 Q38,46 54,18 Q40,10 26,17Z" fill="#7a2a36" ${stroke}/><ellipse cx="41" cy="31" rx="8" ry="5" fill="${PINK}"/>`;
    } else if (sad) {
      s += `<path d="M28,24 Q38,17 50,23" fill="none" stroke="${O}" stroke-width="3.4" stroke-linecap="round"/>`;
    } else if (joy || pose === 'run' || pose === 'jump' || pose === 'walk' || pose === 'stand') {
      s += `<path d="M27,17 Q40,41 53,17 Q40,11 27,17Z" fill="#8a2f3d" ${stroke}/><path d="M33,24 Q41,40 49,23 Q41,22 33,24Z" fill="${PINK}"/>`;
    } else {
      s += `<path d="M27,19 Q40,33 52,19" fill="none" stroke="${O}" stroke-width="3.4" stroke-linecap="round"/>`;
    }
    if (joy) s += `<ellipse cx="-14" cy="12" rx="6" ry="3.5" fill="#ff8aa0" opacity=".55"/>`;
    /* yakın kulak */
    const nearEar = joy ? -12 : sad ? 18 : 0;
    s += `<g transform="translate(-24 -14) rotate(${12 + nearEar})"><path d="M10,-14 C-6,-14 -22,-2 -20,18 C-18,36 -2,44 8,34 C18,24 20,-6 10,-14Z" fill="${D}" ${stroke}/><path d="M-4,4 C-8,14 -6,26 2,30" fill="none" stroke="#6b5040" stroke-width="3" stroke-linecap="round"/></g>`;
    s += `</g></g>`;
    if (pose === 'book') {
      s += `<g transform="translate(158 132) rotate(-8)"><rect x="-4" y="0" width="38" height="28" rx="4" fill="#d8546a" ${stroke}/><rect x="1" y="3" width="28" height="22" rx="2" fill="#fff8e8"/><path d="M15,3 V25" stroke="${O}" stroke-width="2"/><path d="M5,9h7M5,14h7M19,9h7M19,14h7" stroke="#b9a98a" stroke-width="1.8" stroke-linecap="round"/></g>`;
      s += `<ellipse cx="156" cy="152" rx="9" ry="6" fill="${C2}" ${stroke}/>`;
    }
    s += '</svg>';
    return s;
  }

  /* ---------- ses ---------- */
  let AC = null;
  const soundOn = () => lsGet('dogSound', true) !== false;
  function ac() {
    try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) {}
    return AC;
  }
  ['pointerdown', 'touchend'].forEach(ev => document.addEventListener(ev, () => { if (soundOn()) ac(); }, { passive: true }));
  function bark(stage, count) {
    if (!soundOn()) return;
    const a = ac(); if (!a) return;
    const f0 = [760, 540, 340, 205][stage], dur = [0.09, 0.12, 0.17, 0.24][stage], vol = [0.16, 0.2, 0.26, 0.3][stage];
    const n = count || (stage === 0 ? 3 : 2), gap = [0.16, 0.2, 0.3, 0.4][stage];
    for (let i = 0; i < n; i++) {
      const t = a.currentTime + 0.03 + i * gap, m = a.createGain();
      m.gain.setValueAtTime(0.0001, t); m.gain.exponentialRampToValueAtTime(vol, t + 0.012); m.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
      const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f0 * (stage < 2 ? 2.6 : 3.4); bp.Q.value = 1.1;
      const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = stage < 2 ? 4200 : 2200;
      bp.connect(lp); lp.connect(m); m.connect(a.destination);
      const o = a.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0 * 1.35, t); o.frequency.exponentialRampToValueAtTime(f0 * 0.78, t + dur);
      o.connect(bp); o.start(t); o.stop(t + dur + 0.08);
      const len = Math.floor(a.sampleRate * 0.06), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
      for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / len);
      const ns = a.createBufferSource(); ns.buffer = buf; const ng = a.createGain(); ng.gain.value = 0.5;
      ns.connect(bp); bp.connect(lp); ns.start(t);
    }
  }
  function whine(stage) {
    if (!soundOn()) return;
    const a = ac(); if (!a) return;
    const t = a.currentTime + 0.03, f = [900, 700, 480, 320][stage], o = a.createOscillator(), g = a.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.25, t + 0.18); o.frequency.exponentialRampToValueAtTime(f * 0.7, t + 0.6);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.14, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + 0.7);
  }

  /* ---------- sahne ---------- */
  let card, layer, wrap, dyEl, flipEl, box, bubble, fxLayer, txt, m3 = null, cv = null, dir3 = 0;
  const W3 = 210;
  let st = { stage: 0, sad: false };
  let x = 80, dir = 1, pose = 'stand', mood = 'happy';
  let busy = false, timer = 0, raf = 0, shown = false, pendGoal = false, hopT = 0;
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function injectCSS() {
    const c = document.createElement('style');
    c.textContent = `
#dogCard{position:relative;max-width:520px;height:232px;margin-bottom:16px;border-radius:18px;overflow:hidden;background:radial-gradient(120% 90% at 20% 0%,rgba(255,214,150,.22),transparent 60%),var(--card,#1c1c1e)}
#dogCard[hidden]{display:none}
#dogCard .dgr{position:absolute;left:0;right:0;bottom:0;height:46px;background:linear-gradient(to top,rgba(120,100,70,.28),transparent)}
#dogCard .dtxt{position:absolute;left:16px;top:16px;width:50%;display:flex;flex-direction:column;gap:5px;pointer-events:none}
#dogCard .dpk{font-size:11px;letter-spacing:.12em;font-weight:700;color:var(--muted,#8e8e93)}
#dogCard .dpn{font-size:22px;font-weight:700;line-height:1.15}
#dogCard .dps{font-size:13px;color:var(--muted,#8e8e93)}
#dogCard .dpb{height:6px;border-radius:3px;background:var(--fill,rgba(120,120,128,.22));margin-top:2px}
#dogCard .dpb i{display:block;height:100%;border-radius:3px;background:linear-gradient(90deg,#8bc98a,#f090a8)}
#dogLayer{position:absolute;inset:0;overflow:hidden;pointer-events:none}
#dogLayer[hidden]{display:none}
@media (min-width:900px) and (pointer:fine){#dogCard{max-width:none;height:290px}#dogCard .dtxt{left:28px;top:26px;width:34%}#dogCard .dpn{font-size:28px}}
#dogWrap{position:absolute;left:0;bottom:0;will-change:transform}
#dogDy{transition:transform .9s cubic-bezier(.45,.05,.3,1)}
#dogBox{position:relative;pointer-events:auto;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
#dogFlip{transform-origin:50% 100%}
#dogBox svg{display:block;width:100%;height:auto;overflow:visible}
@media (prefers-color-scheme:dark){#dogBox svg{filter:drop-shadow(0 0 1.4px rgba(255,244,220,.75)) drop-shadow(0 0 5px rgba(255,214,150,.22))}}
.dsv .leg,.dsv .tail,.dsv .head{transform-box:fill-box}
.dsv .leg{transform-origin:50% 6%}
.dsv .tail{transform-origin:100% 100%}
.dsv.walk .l1,.dsv.walk .l4{animation:dgl .42s ease-in-out infinite alternate}
.dsv.walk .l2,.dsv.walk .l3{animation:dgl .42s ease-in-out infinite alternate-reverse}
.dsv.run .l1,.dsv.run .l4{animation:dgl .2s ease-in-out infinite alternate}
.dsv.run .l2,.dsv.run .l3{animation:dgl .2s ease-in-out infinite alternate-reverse}
.dsv.jump .leg{transform:rotate(-26deg)}
@keyframes dgl{from{transform:rotate(-26deg)}to{transform:rotate(26deg)}}
.dsv .tail{animation:dtw 1.3s ease-in-out infinite alternate}
.dsv.joy .tail,.dsv.run .tail{animation-duration:.2s}
.dsv.sad .tail,.dsv.lie .tail{animation:none}
@keyframes dtw{from{transform:rotate(-13deg)}to{transform:rotate(15deg)}}
.dsv .head{transform-origin:50% 80%}
.dsv.walk .head,.dsv.run .head{animation:dnod .42s ease-in-out infinite alternate}
.dsv.run .head{animation-duration:.2s}
@keyframes dnod{from{transform:translateY(-1px) rotate(-1.5deg)}to{transform:translateY(2px) rotate(1.5deg)}}
.dsv.sniff .head{animation:dsn .35s ease-in-out infinite alternate}
@keyframes dsn{from{transform:translateY(0)}to{transform:translateY(4px)}}
.dsv.book .head{animation:dbk 2.4s ease-in-out infinite}
@keyframes dbk{0%,100%{transform:rotate(0)}50%{transform:rotate(3deg)}}
.dsv.yawn .head{animation:dya 2.2s ease-in-out}
@keyframes dya{0%{transform:rotate(0)}40%,70%{transform:rotate(-9deg)}100%{transform:rotate(0)}}
.dsv.sad,.dsv.lie{animation:dbr 3.6s ease-in-out infinite}
@keyframes dbr{0%,100%{transform:translateY(0)}50%{transform:translateY(1.5px)}}
#dogBox.hop #dogFlip{animation:dhop .5s cubic-bezier(.3,.7,.4,1)}
@keyframes dhop{0%{transform:scale(1,1)}25%{transform:translateY(0) scale(1.1,.88)}55%{transform:translateY(-26px) scale(.94,1.08)}80%{transform:translateY(0) scale(1.08,.92)}100%{transform:scale(1,1)}}
#dogBox.party #dogFlip{animation:dpa .55s cubic-bezier(.3,.7,.4,1) 4}
@keyframes dpa{0%{transform:scale(1,1)}20%{transform:scale(1.1,.88)}55%{transform:translateY(-38px) scale(.94,1.08)}80%{transform:translateY(0) scale(1.08,.92)}100%{transform:scale(1,1)}}
#dogLayer .dbub{position:absolute;bottom:100%;left:50%;transform:translateX(-50%);margin-bottom:4px;white-space:nowrap;padding:7px 12px;border-radius:14px;background:var(--glass,rgba(255,255,255,.85));-webkit-backdrop-filter:saturate(180%) blur(14px);backdrop-filter:saturate(180%) blur(14px);box-shadow:0 4px 16px rgba(0,0,0,.2);font-size:13px;font-weight:600;color:var(--fg,inherit);pointer-events:none}
#dogLayer .dfx{position:absolute;pointer-events:none;font-size:20px;line-height:1;animation:dfx 1.6s ease-out forwards;opacity:0}
@keyframes dfx{0%{opacity:0;transform:translate(0,0) scale(.4)}15%{opacity:1}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(1.1) rotate(var(--r))}}
@media (prefers-reduced-motion:reduce){.dsv *,#dogBox #dogFlip{animation:none!important}}`;
    document.head.append(c);
  }

  function build() {
    if (layer) return true;
    const lib = document.getElementById('libView');
    if (!lib) return false;
    injectCSS();
    card = document.getElementById('dogCard'); if (!card) return false;
    layer = document.createElement('div'); layer.id = 'dogLayer'; layer.setAttribute('aria-hidden', 'true');
    const gr = document.createElement('div'); gr.className = 'dgr';
    txt = document.createElement('div'); txt.className = 'dtxt';
    wrap = document.createElement('div'); wrap.id = 'dogWrap';
    dyEl = document.createElement('div'); dyEl.id = 'dogDy';
    box = document.createElement('div'); box.id = 'dogBox';
    flipEl = document.createElement('div'); flipEl.id = 'dogFlip';
    box.append(flipEl); dyEl.append(box); wrap.append(dyEl); layer.append(wrap);
    card.append(gr, txt, layer);
    if (window.okuyucuDog3D) {
      cv = document.createElement('canvas'); cv.style.cssText = 'display:block;width:100%;height:auto;aspect-ratio:1.3;margin-bottom:-6px';
      flipEl.append(cv);
      const fail = () => { if (m3) { try { m3.stop(); } catch (e) {} } m3 = null; if (cv) cv.remove(); cv = null; dir3 = 0; box.style.width = ''; if (layer && shown) draw(); };
      m3 = window.okuyucuDog3D.create(cv, () => { if (shown) draw(); }, fail);
      if (m3) m3.resize(Math.round(W3 * 2), Math.round(W3 * 2 / 1.3)); else { cv.remove(); cv = null; }
    }
    box.addEventListener('click', onTap);
    window.addEventListener('resize', () => { if (shown) { x = clampX(x); place(); } });
    return true;
  }
  const W = () => layer.clientWidth || card.clientWidth || 340;
  const size = () => m3 ? W3 : STAGES[st.stage].w;
  const clampX = v => Math.max(size() / 2 + 6, Math.min(W() - size() / 2 - 6, v));
  function place() {
    wrap.style.transform = 'translate3d(' + Math.round(x - size() / 2) + 'px,0,0)';
    if (m3) { if (dir3 !== dir) { dir3 = dir; m3.set({ dir }); } } else flipEl.style.transform = dir < 0 ? 'scaleX(-1)' : '';
  }
  function draw() {
    box.style.width = size() + 'px';
    if (m3) { dir3 = dir; m3.set({ stage: st.stage, mood, pose, dir }); }
    else flipEl.innerHTML = svg({ stage: st.stage, mood, pose });
    place();
  }
  function setPose(p, m) { pose = p; if (m) mood = m; else mood = st.sad ? 'sad' : 'happy'; draw(); }

  /* ---------- hareket ---------- */
  function moveTo(tx, speed, dyPx) {
    return new Promise(res => {
      tx = clampX(tx); const t0 = performance.now(), x0 = x, dist = Math.abs(tx - x0);
      if (dist < 4) { res(); return; }
      dir = tx > x0 ? 1 : -1; setPose(speed > 110 ? 'run' : 'walk');
      if (dyPx != null) dyEl.style.transform = 'translateY(' + dyPx + 'px)';
      const dur = Math.max(300, dist / speed * 1000);
      cancelAnimationFrame(raf);
      const step = now => {
        const u = Math.min(1, (now - t0) / dur);
        x = x0 + (tx - x0) * u; place();
        if (u < 1 && shown) raf = requestAnimationFrame(step); else res();
      };
      raf = requestAnimationFrame(step);
    });
  }
  const wait = ms => new Promise(r => { timer = setTimeout(r, ms); });
  const stageSpeed = () => [1.25, 1.1, 1, .9][st.stage];

  async function idle() {
    if (!shown || busy) return;
    busy = true;
    try {
      if (st.sad) {
        const a = wpick([['lie', 4], ['sit', 1.5], ['walk', 1.2], ['yawn', 1]]);
        if (a === 'lie') { setPose('lie', 'sad'); await wait(rnd(3500, 6500)); }
        else if (a === 'sit') { setPose('sit', 'sad'); await wait(rnd(2500, 4500)); }
        else if (a === 'walk') { await moveTo(x + rnd(-110, 110), 36 * stageSpeed()); setPose('stand', 'sad'); await wait(rnd(800, 1600)); }
        else { setPose('yawn', 'sad'); await wait(2300); }
      } else {
        const a = wpick([['walk', 2], ['run', 2.4], ['jump', 1.6], ['sit', 1.1], ['wag', 1.4], ['yawn', .8], ['book', 1]]);
        if (a === 'walk') { await moveTo(rnd(30, W() - 30), 62 * stageSpeed()); setPose('stand'); await wait(rnd(500, 1400)); }
        else if (a === 'run') { await moveTo(rnd(30, W() - 30), 170 * stageSpeed()); setPose('stand'); await wait(rnd(300, 900)); }
        else if (a === 'jump') { await hop(); await wait(250); await hop(); await wait(500); }
        else if (a === 'sit') { setPose('sit'); await wait(rnd(2500, 4500)); }
        else if (a === 'wag') { setPose('stand', 'joy'); await wait(rnd(1800, 3000)); }
        else if (a === 'yawn') { setPose('yawn'); await wait(2300); }
        else { setPose('book'); await wait(rnd(5000, 7500)); }
      }
    } catch (e) {}
    busy = false;
    if (shown) { setPose('stand'); timer = setTimeout(idle, rnd(150, 500)); }
  }
  function hop() {
    return new Promise(res => {
      setPose('jump'); box.classList.remove('hop', 'party'); void box.offsetWidth; box.classList.add('hop');
      clearTimeout(hopT); hopT = setTimeout(() => { box.classList.remove('hop'); res(); }, 520);
    });
  }
  function fx(chars, n) {
    const r = box.getBoundingClientRect(), lr = layer.getBoundingClientRect();
    for (let i = 0; i < n; i++) {
      const e = document.createElement('span'); e.className = 'dfx'; e.textContent = pick(chars);
      e.style.left = (r.left - lr.left + r.width * rnd(.25, .8)) + 'px';
      e.style.bottom = (lr.bottom - r.bottom + r.height * rnd(.5, .9)) + 'px';
      e.style.setProperty('--dx', rnd(-60, 60) + 'px'); e.style.setProperty('--dy', -rnd(60, 130) + 'px'); e.style.setProperty('--r', rnd(-40, 40) + 'deg');
      e.style.animationDelay = (i * 0.09) + 's';
      layer.append(e); setTimeout(() => e.remove(), 2400);
    }
  }
  function say(t, ms) {
    if (bubble) bubble.remove();
    bubble = document.createElement('div'); bubble.className = 'dbub'; bubble.textContent = t; box.append(bubble);
    const b = bubble; setTimeout(() => { if (b.parentNode) b.remove(); }, ms || 2600);
  }
  function interrupt() { clearTimeout(timer); cancelAnimationFrame(raf); busy = true; }
  function gulPoint() {
    const c = document.getElementById('plantCard');
    if (!c || c.hidden) return null;
    const r = c.getBoundingClientRect();
    if (r.bottom < 60 || r.top > window.innerHeight) return null;
    return { x: r.left + r.width * (r.width > 560 ? 0.12 : 0.3), y: Math.min(r.bottom - 10, window.innerHeight - 20) };
  }
  async function onTap(ev) {
    if (ev) ev.stopPropagation();
    if (!shown) return;
    interrupt();
    try {
      /* sana döner, kuyruk sallar, havlar */
      if (m3) m3.set({ front: true });
      if (st.sad) { whine(st.stage); setPose('stand', 'sad'); await hop(); } else { setPose('stand', 'joy'); bark(st.stage); await hop(); await wait(900); }
      if (m3) m3.set({ front: false });
      if (!st.sad) fx(['💗'], 2);
      setPose('stand', st.sad ? 'sad' : 'joy'); await wait(900);
    } catch (e) {}
    dyEl.style.transform = '';
    busy = false; setPose('stand'); timer = setTimeout(idle, 300);
  }
  async function celebrate(kind) {
    if (!shown) return;
    interrupt();
    dyEl.style.transform = '';
    try {
      setPose('jump', 'joy');
      say(kind === 'grow' ? 'Büyüdüm! ' + STAGES[st.stage].n + ' oldum!' : 'Hedefi tamamladın!', 3200);
      box.classList.remove('hop'); void box.offsetWidth; box.classList.add('party');
      bark(st.stage, st.stage === 0 ? 4 : 3);
      fx(kind === 'grow' ? ['⭐', '✨', '💛'] : ['💗', '💖', '❤️'], 10);
      await wait(2300);
      box.classList.remove('party');
      fx(['💗', '✨'], 4);
      setPose('stand', 'joy'); await wait(1500);
    } catch (e) {}
    box.classList.remove('party');
    busy = false; setPose('stand'); timer = setTimeout(idle, 300);
  }

  /* ---------- durum ---------- */
  function readState() {
    const s = window.okuyucuGul ? window.okuyucuGul.getState() : { dk: 0, soluk: 0 };
    return { stage: stageOf(s.dk || 0), sad: (s.soluk || 0) > 0.3, dk: s.dk || 0 };
  }
  function refresh() {
    const n = readState(), grew = n.stage > st.stage, changed = n.stage !== st.stage || n.sad !== st.sad;
    st = n;
    const seen = lsGet('dogStage', null);
    if (seen === null) lsSet('dogStage', st.stage);
    if (!shown) return;
    if (changed) { x = clampX(x); mood = st.sad ? 'sad' : 'happy'; if (!busy) setPose(pose === 'lie' && !st.sad ? 'stand' : pose); else draw(); }
    if (st.stage > (lsGet('dogStage', st.stage))) { lsSet('dogStage', st.stage); if (seen !== null) celebrate('grow'); }
    else if (st.stage < lsGet('dogStage', st.stage)) lsSet('dogStage', st.stage);
    if (pendGoal) { pendGoal = false; celebrate('goal'); }
  }
  function fmtDk(d) { d = Math.max(0, Math.round(d || 0)); return d >= 60 ? Math.floor(d / 60) + ' sa ' + (d % 60) + ' dk' : d + ' dk'; }
  function setText() {
    if (!txt) return;
    const cur = STAGES[st.stage], nxt = STAGES[st.stage + 1];
    const pct = nxt ? Math.round(Math.max(0, Math.min(1, (st.dk - cur.dk) / (nxt.dk - cur.dk))) * 100) : 100;
    const line = st.sad ? 'Seni özledi. Biraz oku, neşelensin.' : nxt ? 'Toplam ' + fmtDk(st.dk) + ' okudun. ' + nxt.n + ' olmasına ' + fmtDk(nxt.dk - st.dk) + ' kaldı.' : 'Toplam ' + fmtDk(st.dk) + ' okudun. Tam boyuna ulaştı!';
    const key = st.stage + '|' + st.sad + '|' + pct + '|' + line;
    if (txt._k === key) return; txt._k = key;
    txt.textContent = '';
    const mk = (c, t) => { const d = document.createElement('div'); d.className = c; d.textContent = t; return d; };
    const bar = mk('dpb', ''); const i = document.createElement('i'); i.style.width = Math.max(2, pct) + '%'; bar.append(i);
    txt.append(mk('dpk', 'OKUMA ARKADAŞIN'), mk('dpn', 'Kangal · ' + cur.n), mk('dps', line), bar);
  }
  function visibleNow() {
    const v = document.getElementById('libView');
    if (!v || v.hidden || document.hidden) return false;
    if (v.classList && v.classList.contains('hidden')) return false;
    if (!v.offsetParent && getComputedStyle(v).position !== 'fixed') return false;
    return typeof activeBooks !== 'function' || activeBooks().length > 0;
  }
  function tick() {
    if (!build()) return;
    const on = visibleNow();
    if (on && !shown) {
      shown = true; card.hidden = false; if (m3) m3.start(); st = readState(); mood = st.sad ? 'sad' : 'happy';
      x = clampX(W() * rnd(.25, .75)); dir = Math.random() < .5 ? -1 : 1; pose = st.sad ? 'lie' : 'stand'; busy = false;
      draw(); const seen = lsGet('dogStage', null);
      if (seen === null) lsSet('dogStage', st.stage);
      timer = setTimeout(() => { refresh(); idle(); }, 600);
    } else if (!on && shown) {
      shown = false; card.hidden = true; if (m3) m3.stop(); clearTimeout(timer); cancelAnimationFrame(raf); busy = false;
    } else if (on) refresh();
    if (on) setText();
  }
  function goalDone() {
    const key = new Date().toDateString();
    if (lsGet('dogGoalDay', '') === key) return;
    lsSet('dogGoalDay', key);
    if (shown) celebrate('goal'); else pendGoal = true;
  }

  window.okuyucuDog = { svg, goalDone, bark, stages: STAGES, _celebrate: celebrate };
  setInterval(tick, 800);
  if (window.okuyucuGul) window.okuyucuGul.onChange(() => { try { tick(); } catch (e) {} });
  document.addEventListener('visibilitychange', () => setTimeout(tick, 100));
})();
