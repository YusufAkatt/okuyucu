'use strict';
/* Okuma arkadaşı: suluboya gül (görsel ve animasyon).
   Durumu yalnızca window.okuyucuGul.getState() -> { buyume: 0..1, soluk: 0..1 } verir.
   Harici kütüphane yok: her şey SVG + CSS. */
(function () {
  const VW = 390, VH = 720, CARD_Y = 150, CARD_H = 230;
  const BX = 112, BY = 316;                       // saksı üstü (toprak seviyesi)
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const f = n => Math.round(n * 10) / 10;
  const f2 = n => Math.round(n * 100) / 100;
  const smooth = t => t * t * (3 - 2 * t);
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const mix = (a, b, t) => { const x = hex(a), y = hex(b); return 'rgb(' + x.map((v, i) => Math.round(lerp(v, y[i], t))).join(',') + ')'; };
  const palette = wk => ({
    l1: mix('#c3e3a3', '#ddd09a', wk), l2: mix('#74b068', '#b9a45c', wk), l3: mix('#2c6b43', '#76622f', wk),
    s1: mix('#82a863', '#a8985f', wk), s2: mix('#3f6338', '#6d5c35', wk),
    r1: mix('#ffe3ea', '#dcc6ca', wk), r2: mix('#ff8dab', '#bb929c', wk), r3: mix('#bf1f4b', '#715059', wk)
  });
  let CUR = { P: palette(0), U: '' };
  let XT = 0;                                      // taşma: tam büyüme sonrası sınırsız ek büyüme

  /* ---------- geometri ---------- */
  const bez = (p0, p1, p2, p3, t) => { const u = 1 - t; return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]; };
  const SP = [[BX, BY], [BX - 14, BY - 92], [BX + 34, BY - 172], [BX - 4, BY - 262]];
  const stemPt = (t, wk) => { const p = bez(SP[0], SP[1], SP[2], SP[3], t); return [p[0] + wk * 58 * t * t, p[1] + wk * 54 * t * t * t]; };
  const stemAng = (t, wk) => { const a = stemPt(Math.max(0, t - .02), wk), b = stemPt(Math.min(1, t + .02), wk); return Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; };
  function droop(a, wk, side) {
    let d = 90 - a; while (d > 180) d -= 360; while (d < -180) d += 360;
    if (Math.abs(d) > 165) d = 180 * side;
    return a + d * .5 * wk;
  }
  function crSample(pts, per) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let k = 0; k < per; k++) {
        const t = k / per, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map(c => 0.5 * ((2 * p1[c]) + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3)));
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  /* ---------- suluboya parçalar ---------- */
  function defs() {
    const P = CUR.P, U = CUR.U;
    return '<defs>' +
      `<radialGradient id="gl${U}" cx=".42" cy=".5" r=".7"><stop offset="0" stop-color="${P.l1}"/><stop offset=".55" stop-color="${P.l2}"/><stop offset="1" stop-color="${P.l3}"/></radialGradient>` +
      `<radialGradient id="rg${U}" cx=".5" cy=".62" r=".72"><stop offset="0" stop-color="${P.r1}"/><stop offset=".55" stop-color="${P.r2}"/><stop offset="1" stop-color="${P.r3}"/></radialGradient>` +
      `<linearGradient id="sg${U}" x1="0" x2="1"><stop offset="0" stop-color="${P.s1}"/><stop offset="1" stop-color="${P.s2}"/></linearGradient>` +
      `<linearGradient id="pg${U}" x1="0" x2="1"><stop offset="0" stop-color="#f0a77a"/><stop offset=".5" stop-color="#d27a4c"/><stop offset="1" stop-color="#a24f2d"/></linearGradient>` +
      '</defs>';
  }
  function leaflet(id, len, wid) {
    const P = CUR.P, U = CUR.U, R = rng(id), j = () => 1 + (R() - .5) * .18;
    const a = wid * j(), b = wid * j(), c = wid * j(), d = wid * j();
    const dd = `M0,0C${f(len * .2)},${f(-a * 1.15)} ${f(len * .62)},${f(-b * 1.05)} ${f(len)},0C${f(len * .62)},${f(c * 1.05)} ${f(len * .2)},${f(d * 1.15)} 0,0Z`;
    const hi = `M${f(len * .08)},0C${f(len * .3)},${f(-a * .55)} ${f(len * .6)},${f(-b * .45)} ${f(len * .82)},0C${f(len * .6)},${f(c * .4)} ${f(len * .3)},${f(d * .5)} ${f(len * .08)},0Z`;
    let s = `<path d="${dd}" fill="url(#gl${U})"/>` +
      `<path d="${hi}" fill="${P.l1}" opacity=".4" transform="translate(${f(len * .03)} ${f((R() - .5) * 1.6)})"/>` +
      `<path d="${dd}" fill="none" stroke="${P.l3}" stroke-opacity=".5" stroke-width=".9" transform="translate(.6 .5)"/>` +
      `<path d="M0,0Q${f(len * .5)},${f((R() - .5) * 2)} ${f(len * .92)},0" stroke="${P.l1}" stroke-opacity=".75" stroke-width=".7" fill="none"/>`;
    for (let i = 0; i < 3; i++) s += `<circle cx="${f(len * (.2 + R() * .6))}" cy="${f((R() - .5) * wid * 1.1)}" r="${f2(.5 + R() * .9)}" fill="${P.l3}" opacity=".13"/>`;
    return s;
  }
  function cleaf(id, x, y, ang, size, sc, sway) {
    if (sc <= .03) return '';
    const P = CUR.P, R = rng(id * 31 + 7);
    const inner = `<path d="M0,0L${f(size * .8)},0" stroke="${P.s2}" stroke-width="1.1" opacity=".8"/>` +
      `<g transform="translate(${f(size * .78)} 0)">${leaflet(id + 1, size * .72, size * .3)}</g>` +
      [1, -1].map((sd, i) => `<g transform="translate(${f(size * .32)} 0) rotate(${58 * sd})">${leaflet(id + 2 + i, size * .52, size * .22)}</g>` +
        `<g transform="translate(${f(size * .56)} 0) rotate(${48 * sd})">${leaflet(id + 4 + i, size * .58, size * .24)}</g>`).join('');
    const body = `<g transform="scale(${f2(sc)})">${inner}</g>`;
    return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang)})">` + (sway ? `<g class="sw" style="animation-duration:${(5 + R() * 3).toFixed(1)}s;animation-delay:-${(R() * 6).toFixed(1)}s">${body}</g>` : body) + '</g>';
  }
  function blob(rx, ry, R) {
    const j = () => 1 + (R() - .5) * .16, k = .56;
    const a = rx * j(), b = ry * j(), c = rx * j(), d = ry * j();
    return `M0,${f(-d)}C${f(k * a)},${f(-d)} ${f(a)},${f(-k * b)} ${f(a)},0C${f(a)},${f(k * b)} ${f(k * c)},${f(d)} 0,${f(d)}C${f(-k * c)},${f(d)} ${f(-c)},${f(k * b)} ${f(-c)},0C${f(-c)},${f(-k * b)} ${f(-k * a)},${f(-d)} 0,${f(-d)}Z`;
  }
  function petal(x, y, rx, ry, rot, R) {
    const P = CUR.P, U = CUR.U, d = blob(rx, ry, R);
    return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><path d="${d}" fill="url(#rg${U})"/>` +
      `<path d="${d}" fill="none" stroke="${P.r3}" stroke-opacity=".42" stroke-width=".8"/>` +
      `<path d="M${f(-rx * .5)},${f(-ry * .35)}Q0,${f(-ry * .8)} ${f(rx * .5)},${f(-ry * .3)}" stroke="#fff" stroke-opacity=".38" stroke-width="${f2(Math.max(.6, rx * .08))}" fill="none"/></g>`;
  }
  /* o: 0 tomurcuk … 1 tam açık */
  function rose(id, x, y, r, o, wk, tilt, sway) {
    const P = CUR.P, U = CUR.U, R = rng(id * 53 + 11);
    let s = '';
    const sepal = (rot, l) => `<g transform="translate(0 ${f(r * .55)}) rotate(${rot})">${leaflet(id + 90 + rot, l, l * .2)}</g>`;
    // çanak yaprakları (altta)
    let body = sepal(125, r * 1.0) + sepal(55, r * 1.0) + sepal(90, r * .9);
    const ob = clampN(1 - o / .32, 0, 1);       // tomurcuk görünürlüğü
    const oo = clampN(o / .22, 0, 1);            // açık gül görünürlüğü
    if (ob > 0.01) {
      const d = `M0,${f(r * .85)}C${f(-r * .85)},${f(r * .5)} ${f(-r * .7)},${f(-r * .9)} 0,${f(-r * 1.35)}C${f(r * .7)},${f(-r * .9)} ${f(r * .85)},${f(r * .5)} 0,${f(r * .85)}Z`;
      body += `<g opacity="${f2(ob)}"><path d="${d}" fill="url(#rg${U})"/><path d="${d}" fill="none" stroke="${P.r3}" stroke-opacity=".45" stroke-width=".9"/>` +
        `<path d="M${f(-r * .1)},${f(-r * 1.25)}C${f(r * .55)},${f(-r * .6)} ${f(r * .5)},${f(r * .3)} ${f(-r * .25)},${f(r * .7)}" stroke="${P.r3}" stroke-opacity=".5" fill="none" stroke-width=".8"/>` +
        `<path d="M${f(-r * .45)},${f(-r * .3)}Q${f(-r * .3)},${f(-r * .9)} ${f(-r * .05)},${f(-r * 1.1)}" stroke="#fff" stroke-opacity=".4" fill="none" stroke-width="1.2"/></g>`;
    }
    if (oo > 0.01) {
      const m = .45 + .55 * o;
      let g = '';
      for (let i = 0; i < 5; i++) { const k = i - 2; g += petal(k * r * .46 * m, -r * .05 + Math.abs(k) * r * .1 * o, r * (.5 + .25 * o), r * (.62 + .2 * o), k * (18 + 14 * o), R); }
      for (let i = 0; i < 4; i++) { const k = i - 1.5; g += petal(k * r * .36 * m, r * .08 - Math.abs(k) * r * .02, r * .5, r * .58, k * 14, R); }
      g += petal(-r * .28, r * .22, r * .5, r * .55, 14, R) + petal(r * .28, r * .22, r * .5, r * .55, -14, R) + petal(0, r * .32, r * .62, r * .45, 0, R);
      g += `<path d="M${f(-r * .1)},${f(-r * .05)}C${f(r * .2)},${f(-r * .35)} ${f(r * .32)},${f(r * .05)} ${f(-r * .02)},${f(r * .12)}C${f(-r * .26)},${f(r * .17)} ${f(-r * .18)},${f(-r * .2)} ${f(r * .05)},${f(-r * .15)}" stroke="${P.r3}" stroke-opacity=".6" stroke-width=".9" fill="none"/>`;
      body += `<g opacity="${f2(oo)}">${g}</g>`;
    }
    const inner = `<g transform="rotate(${f(tilt)})">${body}</g>`;
    ROSES.push([x, y, r, o]);
    return `<g transform="translate(${f(x)} ${f(y)})">` + (sway ? `<g class="sw" style="animation-duration:${(6 + R() * 2).toFixed(1)}s;animation-delay:-${(R() * 5).toFixed(1)}s">${inner}</g>` : inner) + '</g>';
  }
  let ROSES = [];

  function vine(pts, frac, id, o) {
    o = o || {};
    const P = CUR.P, wk = o.wk || 0;
    if (frac <= 0.01) return '';
    const sm = crSample(pts, 10);
    const cum = [0]; for (let i = 1; i < sm.length; i++) cum.push(cum[i - 1] + Math.hypot(sm[i][0] - sm[i - 1][0], sm[i][1] - sm[i - 1][1]));
    const total = cum[cum.length - 1], take = total * frac;
    const at = d => { let i = 1; while (i < cum.length - 1 && cum[i] < d) i++; const u = (d - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1); const a = sm[i - 1], b = sm[i]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI]; };
    const sag = (p, d) => [p[0], p[1] + wk * 26 * (d / total), p[2]];
    let path = '';
    for (let d = 0; d <= take; d += 6) { const p = sag(at(d), d); path += (d ? 'L' : 'M') + f(p[0]) + ',' + f(p[1]); }
    const tp = sag(at(take), take); path += 'L' + f(tp[0]) + ',' + f(tp[1]);
    let s = `<path d="${path}" fill="none" stroke="${P.s2}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="${path}" fill="none" stroke="${P.s1}" stroke-width="1.1" stroke-opacity=".6" stroke-linecap="round" transform="translate(-.5 -.6)"/>`;
    let k = 0;
    for (let d = 26; d < take; d += o.gap || 40, k++) {
      const p = sag(at(d), d), sd = k % 2 ? 1 : -1, sc = clampN((take - d) / 46, 0, 1) * (o.sc || 1);
      const ang = droop(p[2] + sd * 55, wk, sd);
      s += cleaf(id * 100 + k * 8, p[0], p[1], ang, 17 + (k % 3) * 2, smooth(sc), false);
      if (k % 2 === 0 && sc > .5) { // diken
        const th = p[2] - sd * 70; s += `<path d="M${f(p[0])},${f(p[1])}l${f(Math.cos(th * Math.PI / 180) * 5)},${f(Math.sin(th * Math.PI / 180) * 5)}l${f(Math.cos((th + 60) * Math.PI / 180) * 3)},${f(Math.sin((th + 60) * Math.PI / 180) * 3)}Z" fill="${P.s2}" opacity=".8"/>`; }
    }
    for (const rr of (o.roses || [])) {
      const d = rr.u * total; if (d > take - 8) continue;
      const p = sag(at(d), d), grow = clampN((take - d) / 30, 0, 1);
      s += rose(id * 100 + 60 + Math.round(rr.u * 10), p[0], p[1] - rr.r * .4, rr.r * (.7 + .3 * grow), rr.o * grow, wk, wk * 40 + rr.t, false);
    }
    return s;
  }

  /* Tam büyümeden sonra her okunan dakika gülü daha çok taşırır: sınırsız.
     v büyüdükçe sarmaşıklar çoğalır, uzar ve gül açar (çizim sayısı sınırlı, uzunluk/boyut sınırsız büyür). */
  function overflow(x, wk) {
    if (x <= 0.0005) return '';
    const v = x * 9, stretch = 1 + .45 * Math.log(1 + v), K = Math.min(12, Math.ceil(v * 1.4));
    let out = '';
    for (let i = 0; i < K; i++) {
      const R = rng(7000 + i * 17), th = i * 0.35;
      const fr = smooth(clampN((v - i / 1.4) / .8, 0, 1));
      if (fr <= .01) continue;
      const t0 = .16 + R() * .6, p0 = stemPt(t0, wk);
      const dir = i % 2 ? 1 : -1;
      let ang = (dir > 0 ? -25 : -155) + (R() - .5) * 50 + th * 8, px = p0[0], py = p0[1];
      const pts = [[px, py]];
      for (let k = 0; k < 5; k++) {
        const step = (46 + R() * 34) * stretch;
        ang += dir * (18 + R() * 24);                      // dışa doğru kıvrıl
        px += Math.cos(ang * Math.PI / 180) * step; py += Math.sin(ang * Math.PI / 180) * step + 10 * k;
        pts.push([px, py]);
      }
      const roses = [{ u: .45 + R() * .15, r: 8 + 2 * Math.log(1 + v), o: 1, t: (R() - .5) * 30 }, { u: .9, r: 7 + 2 * Math.log(1 + v), o: .9, t: (R() - .5) * 30 }]
        .map(r => ({ u: r.u, r: r.r, t: r.t, o: clampN((v - i / 1.4 - .3) / .5, 0, 1) * r.o })).filter(r => r.o > .05);
      out += vine(pts, fr, 60 + i * 3, { wk, roses, gap: 36, sc: 1 });
    }
    return out;
  }

  /* ---------- ana çizim ---------- */
  function mainSVG(s, wk) {
    ROSES = [];
    const P = CUR.P, U = CUR.U;
    const tmax = lerp(.16, 1, 1 - Math.pow(1 - s, 1.7));
    let out = defs();
    out += `<ellipse cx="${BX}" cy="${CARD_Y + CARD_H - 2}" rx="52" ry="6" fill="#000" opacity=".12"/>`;
    // saksı gövdesi
    out += `<path d="M${BX - 36},${BY + 12}L${BX + 36},${BY + 12}L${BX + 26},${BY + 60}Q${BX},${BY + 66} ${BX - 26},${BY + 60}Z" fill="url(#pg${U})"/>` +
      `<path d="M${BX - 36},${BY + 12}L${BX + 36},${BY + 12}L${BX + 26},${BY + 60}Q${BX},${BY + 66} ${BX - 26},${BY + 60}Z" fill="none" stroke="#7a3a1f" stroke-opacity=".35" stroke-width="1"/>` +
      `<path d="M${BX - 22},${BY + 18}L${BX - 15},${BY + 56}" stroke="#fff" stroke-opacity=".3" stroke-width="5" stroke-linecap="round"/>` +
      `<ellipse cx="${BX}" cy="${BY + 2}" rx="38" ry="7" fill="#4a2b1b"/>`;
    const vs = [
      { st: .26, span: .5, pts: [[BX + 30, BY + 4], [BX + 80, BY + 32], [BX + 140, BY + 52], [BX + 205, BY + 72], [BX + 245, BY + 112], [BX + 232, BY + 168], [BX + 190, BY + 208], [BX + 205, BY + 262], [BX + 240, BY + 302]], roses: [{ u: .5, r: 9, o: 1, t: 8, at: .72 }, { u: .93, r: 8, o: .8, t: -10, at: .9 }] },
      { st: .46, span: .45, pts: [stemPt(.42, wk), [70, 232], [30, 272], [22, 332], [40, 402], [26, 470], [34, 540], [70, 592]], roses: [{ u: .45, r: 8, o: .9, t: -8, at: .78 }] },
      { st: .6, span: .4, pts: [stemPt(.72, wk), [170, 140], [230, 100], [290, 72], [340, 42], [380, 14]], roses: [{ u: .6, r: 8, o: 1, t: 6, at: .85 }] }
    ];
    out += '<g class="breath">';
    out += overflow(XT, wk);
    for (const v of vs) {
      const fr = smooth(clampN((s - v.st) / v.span, 0, 1));
      const rs = v.roses.filter(r => s > r.at).map(r => ({ u: r.u, r: r.r, o: clampN((s - r.at) / .12, 0, 1) * r.o, t: r.t }));
      out += vine(v.pts, fr, 1 + vs.indexOf(v) * 3, { wk, roses: rs });
    }
    // dallar
    const BR = [
      { t: .34, dir: 1, len: 70, up: .85, at: .22, rose: null },
      { t: .52, dir: -1, len: 62, up: .8, at: .34, rose: { at: .6, r: 12 } },
      { t: .66, dir: 1, len: 66, up: .85, at: .46, rose: { at: .68, r: 13 } },
      { t: .78, dir: -1, len: 54, up: .7, at: .58, rose: { at: .8, r: 11 } }
    ];
    let tips = '', bi = 0;
    for (const b of BR) {
      bi++;
      const gb = smooth(clampN((s - b.at) / .22, 0, 1)) * (tmax > b.t ? 1 : 0);
      if (gb <= .02) continue;
      const sp = stemPt(b.t, wk), len = b.len * gb;
      const ex = sp[0] + b.dir * len, ey = sp[1] - len * b.up * .8 + wk * 46 * gb;
      const cx = sp[0] + b.dir * len * .55, cy = sp[1] - len * .35;
      out += `<path d="M${f(sp[0])},${f(sp[1])}Q${f(cx)},${f(cy)} ${f(ex)},${f(ey)}" fill="none" stroke="${P.s2}" stroke-width="2.6" stroke-linecap="round"/>` +
        `<path d="M${f(sp[0])},${f(sp[1])}Q${f(cx)},${f(cy)} ${f(ex)},${f(ey)}" fill="none" stroke="${P.s1}" stroke-width="1" stroke-opacity=".6" stroke-linecap="round" transform="translate(-.5 -.5)"/>`;
      for (const u of [.4, .72]) {
        const px = (1 - u) * (1 - u) * sp[0] + 2 * u * (1 - u) * cx + u * u * ex, py = (1 - u) * (1 - u) * sp[1] + 2 * u * (1 - u) * cy + u * u * ey;
        const sd = u < .5 ? -b.dir : b.dir, base = b.dir > 0 ? -30 : -150;
        out += cleaf(200 + bi * 20 + Math.round(u * 10), px, py, droop(base + sd * 40 * b.dir, wk, b.dir), 19 * gb, smooth(clampN(gb * 1.4, 0, 1)), true);
      }
      if (b.rose && s > b.rose.at - .12) {
        const o = clampN((s - b.rose.at) / .22, 0, 1);
        tips += rose(300 + bi, ex, ey - b.rose.r * .5, b.rose.r * (.55 + .45 * smooth(clampN((s - b.rose.at + .12) / .3, 0, 1))), o, wk, wk * 38 + (b.dir * 6), true);
      } else out += cleaf(260 + bi, ex, ey, droop(b.dir > 0 ? -50 : -130, wk, b.dir), 12 * gb, gb, true);
    }
    // gövde
    const N = 16, L = [], Rr = [];
    for (let i = 0; i <= N; i++) {
      const t = tmax * i / N, p = stemPt(t, wk), a = (stemAng(t, wk) + 90) * Math.PI / 180, w = lerp(5.4, 2, t) / 2;
      L.push([p[0] + Math.cos(a) * w, p[1] + Math.sin(a) * w]); Rr.push([p[0] - Math.cos(a) * w, p[1] - Math.sin(a) * w]);
    }
    out += `<path d="M${L.map(p => f(p[0]) + ',' + f(p[1])).join('L')}L${Rr.reverse().map(p => f(p[0]) + ',' + f(p[1])).join('L')}Z" fill="url(#sg${U})" stroke="${P.s2}" stroke-opacity=".4" stroke-width=".8" stroke-linejoin="round"/>`;
    // dikenler
    [.22, .32, .43, .54, .65, .76].forEach((t, i) => {
      if (t > tmax - .03) return;
      const p = stemPt(t, wk), a = stemAng(t, wk) + (i % 2 ? 72 : -72) + 0, rad = a * Math.PI / 180;
      out += `<path d="M${f(p[0])},${f(p[1])}l${f(Math.cos(rad) * 6)},${f(Math.sin(rad) * 6)}l${f(Math.cos(rad + 1) * 3.4)},${f(Math.sin(rad + 1) * 3.4)}Z" fill="${P.s2}" opacity=".85"/>`;
    });
    // yapraklar
    for (let i = 0; i < 9; i++) {
      const t = .18 + i * .085, g = smooth(clampN((tmax - t) / .15, 0, 1));
      if (g <= .02) continue;
      const sd = i % 2 ? 1 : -1, p = stemPt(t, wk), ang = droop(stemAng(t, wk) + sd * 52, wk, sd);
      out += cleaf(400 + i * 12, p[0], p[1], ang, (31 - 9 * t) * 1, g, true);
    }
    // uç
    const tp = stemPt(tmax, wk), ta = stemAng(tmax, wk);
    if (s > .36) {
      const o = clampN((s - .46) / .3, 0, 1), r = lerp(7, 17, smooth(clampN((s - .36) / .5, 0, 1)));
      tips += rose(500, tp[0], tp[1] - r * .55, r, o, wk, wk * 42, true);
    } else {
      out += cleaf(520, tp[0], tp[1], droop(ta, wk, 1), 14, 1, true) + cleaf(530, tp[0], tp[1], droop(ta - 38, wk, -1), 10, 1, true) + cleaf(540, tp[0], tp[1], droop(ta + 38, wk, 1), 10, 1, true);
    }
    out += tips + '</g>';
    // saksı kenarı (önde)
    out += `<path d="M${BX - 42},${BY + 4}Q${BX},${BY + 22} ${BX + 42},${BY + 4}L${BX + 40},${BY + 16}L${BX - 40},${BY + 16}Z" fill="url(#pg${U})"/>` +
      `<path d="M${BX - 42},${BY + 4}Q${BX},${BY + 22} ${BX + 42},${BY + 4}" fill="none" stroke="#7a3a1f" stroke-opacity=".35"/>` +
      `<path d="M${BX - 34},${BY + 6}Q${BX},${BY + 17} ${BX + 34},${BY + 6}" stroke="#fff" stroke-opacity=".28" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
    // dökülmüş yapraklar / taç yaprakları
    if (wk > .45) {
      const R = rng(77);
      for (let i = 0; i < 5; i++) out += `<g transform="translate(${f(BX - 60 + R() * 120)} ${f(BY + 66 + R() * 6)}) rotate(${f(R() * 360)}) scale(.55)">${leaflet(900 + i, 20, 7)}</g>`;
      if (s > .5) for (let i = 0; i < 3; i++) out += `<g transform="translate(${f(BX - 40 + R() * 90)} ${f(BY + 68 + R() * 4)}) rotate(${f(R() * 360)})"><path d="${blob(7, 5, R)}" fill="${P.r2}" opacity=".7"/></g>`;
    }
    // ışık parçacıkları (sağlıklıyken)
    if (wk < .3) for (let i = 0; i < 6; i++) { const R = rng(i + 301); out += `<circle class="mote" cx="${f(40 + R() * 150)}" cy="${f(190 + R() * 130)}" r="${f2(1.2 + R() * 1.6)}" fill="#fff6c9" style="animation-delay:-${(R() * 9).toFixed(1)}s;animation-duration:${(7 + R() * 5).toFixed(1)}s"/>`; }
    return out;
  }
  function topSVG(s, wk) {
    ROSES = [];
    const fr = smooth(clampN((s - .7) / .25, 0, 1));
    if (fr <= .01) return '';
    let out = defs();
    const rs = s > .82 ? [{ u: .5, r: 10, o: clampN((s - .82) / .12, 0, 1), t: 8 }, { u: .85, r: 8, o: clampN((s - .88) / .12, 0, 1), t: -6 }] : [];
    out += vine([[408, -6], [350, 18], [290, 54], [226, 48], [176, 80], [118, 70]], fr, 40, { wk, roses: rs, gap: 34, sc: 1.1 });
    if (s > .86) out += vine([[-8, -4], [30, 24], [66, 60], [44, 104]], smooth(clampN((s - .86) / .12, 0, 1)), 44, { wk, gap: 34 });
    return out;
  }

  /* ---------- sahne / DOM ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  const STAGES = [[0, 'Minik filiz'], [.1, 'Genç fide'], [.26, 'Yapraklanıyor'], [.42, 'Tomurcuk veriyor'], [.58, 'İlk gül açtı'], [.76, 'Gül çalısı'], [.92, 'Gül bahçesi']];
  const stageOf = s => { let n = STAGES[0][1]; for (const [t, l] of STAGES) if (s >= t) n = l; return n; };
  const LINES = {
    ok: ['Bugün hangi kitaptayız?', 'Birlikte okuyalım mı?', 'Yapraklarım seni bekliyordu.', 'Sayfa çevirirken ben de büyüyorum.', 'Güzel bir gün, güzel bir kitap.'],
    wilt: ['Biraz susadım… bir sayfa?', 'Seni özledim, bugün okur muyuz?', 'Yapraklarım düştü, bir sayfa iyi gelir.']
  };
  const hideEl = (e, b) => { if (b) e.setAttribute('hidden', ''); else e.removeAttribute('hidden'); };
  let el = null, over = null, svg = null, top = null, topSvg = null, bubble = null, txt = null;
  let drawn = null, seen = null, tweenId = 0, bubbleT = 0, pokeT = 0, lastKey = '';

  function build() {
    const box = document.getElementById('plantCard');
    if (!box || box._built) return !!box;
    box._built = true;
    el = box;
    el.append(h('div', { class: 'pbg' }));
    txt = h('div', { class: 'ptxt' });
    bubble = h('div', { class: 'pbub', hidden: '' });
    el.append(txt);
    over = document.getElementById('plantOver');
    over.append(bubble);
    svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + VW + ' ' + VH); svg.setAttribute('aria-hidden', 'true');
    over.append(svg);
    top = document.getElementById('plantTop');
    topSvg = top;
    el.addEventListener('click', poke);
    window.addEventListener('resize', layout);
    return true;
  }
  function layout() {
    if (!el || el.hidden) return;
    const body = document.getElementById('libBody');
    const w = Math.min(el.offsetWidth, 520) + 32, sc = w / VW;   // geniş ekranda kart uzar, gül büyümez
    svg.style.width = w + 'px'; svg.style.height = (VH * sc) + 'px';
    svg.style.left = (el.offsetLeft - 16) + 'px';
    svg.style.top = (el.offsetTop - CARD_Y * sc) + 'px';
    bubble.style.top = (el.offsetTop + el.offsetHeight - 76) + 'px';
  }
  function draw(s, wk, tw, x) {
    XT = x || 0;
    const P = palette(wk);
    CUR = { P, U: '' };
    svg.innerHTML = mainSVG(s, wk);
    svg.classList.toggle('tw', !!tw);
    svg.classList.toggle('sad', wk > .45);
    CUR = { P, U: 't' };
    const ts = topSVG(s, wk);
    topSvg.innerHTML = ts; hideEl(topSvg, !ts);
    topSvg.classList.toggle('tw', !!tw);
  }
  function fmtDk(d) { d = Math.max(0, Math.round(d || 0)); return d >= 60 ? Math.floor(d / 60) + ' sa ' + (d % 60) + ' dk' : d + ' dk'; }
  function setText(s, wk, x, dk) {
    const pct = Math.round(s * 100);
    txt.textContent = '';
    txt.append(h('div', { class: 'pk' }, 'OKUMA ARKADAŞIN'),
      h('div', { class: 'pn' }, x > 0.0005 ? 'Taşan gül bahçesi' : stageOf(s)),
      h('div', { class: 'ps' }, wk > .3 ? 'Susadı. Bugün biraz oku, canlansın.' : (s < .05 ? 'Okudukça büyür, dokununca selam verir.' : x > 0.0005 ? 'Toplam ' + fmtDk(dk) + ' okudun. Okudukça taşıyor, sınırı yok.' : 'Okudukça büyüyor, her gün su ister.')),
      h('div', { class: 'pb' }, h('i', { style: 'width:' + Math.max(2, pct) + '%' })));
    el.classList.toggle('wilted', wk > .3);
  }
  function say(t, ms) {
    bubble.textContent = t; bubble.hidden = false; bubble.classList.remove('in'); void bubble.offsetWidth; bubble.classList.add('in');
    clearTimeout(bubbleT); bubbleT = setTimeout(() => { bubble.hidden = true; }, ms || 2800);
  }
  function fx(kind) {
    // taç yaprağı / ışıltı: gül varsa gülden, yoksa gövdeden
    const src = ROSES.length ? ROSES : [[BX, BY - 80, 10, 0]];
    const g = document.createElementNS(NS, 'g'); svg.append(g);
    const n = kind === 'spark' ? 14 : 9, R = Math.random;
    for (let i = 0; i < n; i++) {
      const p = src[Math.floor(R() * src.length)], e = document.createElementNS(NS, kind === 'spark' ? 'circle' : 'path');
      const dx = (R() - .5) * 90, dy = 60 + R() * 110, rot = (R() - .5) * 420, dl = R() * .5;
      if (kind === 'spark') { e.setAttribute('r', f2(1.5 + R() * 2.2)); e.setAttribute('fill', '#fff2a8'); e.setAttribute('cx', f(p[0] + (R() - .5) * 60)); e.setAttribute('cy', f(p[1] - R() * 50)); e.setAttribute('class', 'fxs'); }
      else { e.setAttribute('d', blob(5.5, 3.8, R)); e.setAttribute('fill', CUR.P.r2); e.setAttribute('class', 'fxp'); }
      e.style.cssText = `--dx:${f(dx)}px;--dy:${f(dy)}px;--rot:${f(rot)}deg;animation-delay:${dl.toFixed(2)}s`;
      if (kind === 'spark') g.append(e);
      else { const o = document.createElementNS(NS, 'g'); o.setAttribute('transform', `translate(${f(p[0])} ${f(p[1])})`); o.append(e); g.append(o); }
    }
    setTimeout(() => g.remove(), 3200);
  }
  function poke() {
    if (!svg) return;
    const st = window.okuyucuGul.getState();
    svg.classList.remove('poke'); void svg.getBoundingClientRect(); svg.classList.add('poke');
    topSvg.classList.add('poke');
    clearTimeout(pokeT); pokeT = setTimeout(() => { svg.classList.remove('poke'); topSvg.classList.remove('poke'); }, 1800);
    el.classList.remove('boing'); void el.offsetWidth; el.classList.add('boing');
    showQuote().then(ok => { if (!ok) { const L = st.soluk > .3 ? LINES.wilt : LINES.ok; say(L[Math.floor(Math.random() * L.length)]); } });
    if (st.soluk < .3) fx(st.buyume > .45 ? 'petal' : 'spark'); else fx('spark');
  }
  /* ---------- dokununca vurgulanmış bir cümle ---------- */
  let quote = null, lastHl = '';
  function pageName(b, page) {
    if (typeof S !== 'undefined' && S.cur && S.cur.id === b.id && typeof labelOf === 'function') return labelOf(page);
    if (b.lab && b.lab.t === 'off') { const v = page + 1 - b.lab.d; if (v >= 1) return String(v); }
    return String(page + 1);
  }
  async function allHighlights() {
    const out = [];
    if (typeof DB === 'undefined' || !DB.db || typeof activeBooks !== 'function') return out;
    for (const b of activeBooks()) {
      let ms = []; try { ms = await DB.byBook('bookmarks', b.id); } catch (e) {}
      for (const m of ms) for (const x of (m.hl || [])) if (x.text && x.text.trim()) out.push({ b, m, x });
    }
    return out;
  }
  function hideQuote() {
    if (!quote || quote.hidden) return;
    quote.classList.remove('in'); quote.classList.add('out');
    setTimeout(() => { if (quote.classList.contains('out')) { quote.hidden = true; quote.classList.remove('out'); layout(); } }, 260);
  }
  async function showQuote() {
    const all = await allHighlights();
    if (!quote) {
      quote = h('div', { class: 'gquote', hidden: '', role: 'button', tabindex: '0' });
      el.after(quote);
    }
    quote.textContent = ''; quote.classList.remove('out', 'empty');
    if (!all.length) {
      quote.classList.add('empty');
      quote.append(h('div', { class: 'gq' }, 'Henüz vurguladığın bir cümle yok.'),
        h('div', { class: 'gsrc' }, 'Bir sayfaya yer imi ekle, sonra Yer imleri\'nden o sayfayı açıp beğendiğin cümleye uzun basarak vurgula. Bana dokununca onları sana hatırlatırım.'));
      quote.onclick = hideQuote;
    } else {
      const pool = all.length > 1 ? all.filter(q => q.x.id !== lastHl) : all;
      const q = pool[Math.floor(Math.random() * pool.length)]; lastHl = q.x.id;
      const t = q.x.text.length > 280 ? q.x.text.slice(0, 278).replace(/\s+\S*$/, '') + '…' : q.x.text;
      quote.append(h('div', { class: 'gq' }, '“' + t + '”'),
        h('div', { class: 'gsrc' }, h('span', { class: 'gbook' }, q.b.name), ' · s. ' + pageName(q.b, q.m.page)),
        h('div', { class: 'ggo' }, 'Sayfayı aç ›'));
      quote.onclick = () => { if (typeof openPreview === 'function') openPreview(q.b.id, q.m.id); };
    }
    const x = h('button', { class: 'gx', 'aria-label': 'Kapat' }, '×');
    x.addEventListener('click', e => { e.stopPropagation(); hideQuote(); });
    quote.append(x);
    quote.hidden = false; quote.classList.remove('in'); void quote.offsetWidth; quote.classList.add('in');
    layout();
    return all.length > 0 ? (say(['Senin için bir cümle seçtim.', 'Bunu hatırlıyor musun?', 'Altını çizdiğin bir satır.'][Math.floor(Math.random() * 3)], 2400), true) : false;
  }
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function backOut(t) { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  function tween(from, to) {
    const id = ++tweenId, t0 = performance.now(), dur = (to.soluk < from.soluk ? 1900 : to.buyume + to.tasma > from.buyume + from.tasma ? 2600 : 2200);
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { draw(to.buyume, to.soluk, false, to.tasma); drawn = to; return; }
    const revive = to.soluk < from.soluk - .05, grow = to.buyume + to.tasma > from.buyume + from.tasma + .003;
    if (revive) setTimeout(() => { say('Beni kurtardın, teşekkürler!', 3200); fx('spark'); }, dur * .55);
    else if (grow) setTimeout(() => { say('Büyüdüm! Okumaya devam.', 3000); fx('spark'); }, dur * .6);
    else if (to.soluk > from.soluk + .05) say('Susadım…', 3000);
    let last = 0;
    const step = now => {
      if (id !== tweenId) return;
      const u = clampN((now - t0) / dur, 0, 1);
      if (now - last > 30 || u >= 1) {
        last = now;
        const e = ease(u), eb = to.soluk < from.soluk ? backOut(u) : e;
        draw(lerp(from.buyume, to.buyume, e), clampN(lerp(from.soluk, to.soluk, eb), 0, 1), u < 1, lerp(from.tasma || 0, to.tasma || 0, e));
      }
      if (u < 1) requestAnimationFrame(step); else drawn = to;
    };
    requestAnimationFrame(step);
  }
  function visible() { const v = document.getElementById('libView'); return v && !v.hidden && !document.hidden; }
  function render() {
    if (!build()) return;
    const on = typeof activeBooks === 'function' && activeBooks().length > 0;
    el.hidden = !on; if (over) over.hidden = !on;
    if (!on) { hideEl(topSvg, true); if (quote) quote.hidden = true; return; }
    if (!visible()) return;
    const st = window.okuyucuGul.getState();
    layout();
    setText(st.buyume, st.soluk, st.tasma, st.dk);
    const key = f2(st.buyume * 1000) + '|' + f2(st.soluk * 100) + '|' + f2(st.tasma * 1000);
    if (key === lastKey && svg.firstChild) return;
    lastKey = key;
    let saved = null; try { saved = JSON.parse(localStorage.getItem('gulGorulen')); } catch (e) {}
    const from = drawn || saved;
    try { localStorage.setItem('gulGorulen', JSON.stringify(st)); } catch (e) {}
    if (from && (Math.abs(from.buyume - st.buyume) + Math.abs((from.tasma || 0) - st.tasma) > .003 || Math.abs(from.soluk - st.soluk) > .05)) {
      draw(from.buyume, from.soluk, false, from.tasma); tween(from, st);
    } else { ++tweenId; draw(st.buyume, st.soluk, false, st.tasma); drawn = st; }
  }
  window.gulRender = render;
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(render, 50); });
  if (window.okuyucuGul) window.okuyucuGul.onChange(() => { try { render(); } catch (e) {} });
  window.gulDraw = (s, wk, x, dk) => { build(); el.hidden = false; over.hidden = false; layout(); setText(s, wk, x || 0, dk || 0); draw(s, wk, false, x || 0); };   // sadece deneme için
})();
