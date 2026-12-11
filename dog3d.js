'use strict';
/* Okuma arkadaşı köpek: 3 boyutlu model (Three.js, three-lite.js içinde). Çizgi film (toon) gölge + kalın kontur.
   Stil sabitleri STYLE içinde: gül de aynı hat kalınlığı, palet ve gölgeleme ile yapılacak (window.okuyucuToon).
   Kullanım: const m = okuyucuDog3D.create(canvas); m.set({stage, mood, pose, dir}); m.start()/m.stop(). */
(function () {
  if (!window.THREE) return;
  const T = window.THREE;
  /* ortak çizgi film stili (köpek + gül) */
  const STYLE = { outline: 0.045, outlineColor: 0x2a1b12, steps: 3, cream: 0xefc982, cream2: 0xf9e6bd, dark: 0x4a3629, pink: 0xff8fa3, light: [0xffffff, 1.05], amb: 0.78 };
  let gradient = null;
  function grad() {
    if (gradient) return gradient;
    const d = new Uint8Array([120, 190, 255]);
    gradient = new T.DataTexture(d, 3, 1, T.RedFormat); gradient.minFilter = gradient.magFilter = T.NearestFilter; gradient.needsUpdate = true;
    return gradient;
  }
  const outlineMat = new T.ShaderMaterial({
    side: T.BackSide, uniforms: { w: { value: STYLE.outline }, c: { value: new T.Color(STYLE.outlineColor) } },
    vertexShader: 'uniform float w;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*w,1.);}',
    fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);}'
  });
  function toon(color) { return new T.MeshToonMaterial({ color, gradientMap: grad() }); }
  /* kontur: ölçekten bağımsız kalınlık için geometriyi dünya ölçeğine göre itiyoruz */
  function mk(geo, color, opt) {
    opt = opt || {};
    const m = new T.Mesh(geo, opt.mat || toon(color));
    if (opt.scale) m.scale.set(opt.scale[0], opt.scale[1], opt.scale[2]);
    if (opt.pos) m.position.set(opt.pos[0], opt.pos[1], opt.pos[2]);
    if (opt.rot) m.rotation.set(opt.rot[0], opt.rot[1], opt.rot[2]);
    if (opt.outline !== false) {
      const o = new T.Mesh(geo, outlineMat);
      const k = opt.scale ? 1 / Math.min(opt.scale[0], opt.scale[1], opt.scale[2]) : 1;
      if (k !== 1) { o.material = outlineMat.clone(); o.material.uniforms = { w: { value: STYLE.outline * k * (opt.ow || 1) }, c: outlineMat.uniforms.c }; }
      m.add(o);
    }
    return m;
  }
  const sph = (r) => new T.SphereGeometry(r, 28, 20);
  const lerp = (a, b, t) => a + (b - a) * t;
  const angLerp = (a, b, t) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * t; };

  const STAGE = [{ s: 0.78, hs: 1.3, leg: 0.8 }, { s: 0.9, hs: 1.17, leg: 0.9 }, { s: 1.0, hs: 1.06, leg: 1 }, { s: 1.1, hs: 1.0, leg: 1.05 }];

  function create(canvas) {
    let renderer;
    try { renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' }); } catch (e) { return null; }
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const scene = new T.Scene();
    const cam = new T.PerspectiveCamera(28, 1.3, 0.1, 50);
    cam.position.set(0, 3.0, 8.6); cam.lookAt(0, 1.45, 0);
    scene.add(new T.HemisphereLight(0xfff4e0, 0x6a5a48, 1.15));
    const sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(2.5, 5, 4); scene.add(sun);

    /* ---- model ---- */
    const root = new T.Group(), model = new T.Group(); root.add(model); scene.add(root);
    const body = new T.Group(); model.add(body);                 // gövde grubu (oturma / yatma için döner)
    const torso = mk(sph(1), STYLE.cream, { scale: [1.1, 0.82, 0.85] }); torso.position.y = 0.95; body.add(torso);
    const belly = mk(sph(1), STYLE.cream2, { scale: [0.7, 0.45, 0.6], outline: false }); belly.position.set(0.12, 0.62, 0); body.add(belly);
    const haunch = mk(sph(0.5), STYLE.cream, { scale: [1, 0.9, 1.1] }); haunch.position.set(-0.55, 0.5, 0); haunch.visible = false; body.add(haunch);

    const legs = [];
    function leg(x, z, far) {
      const g = new T.Group(); g.position.set(x, 0.72, z);
      const l = mk(new T.CapsuleGeometry(0.2, 0.34, 6, 14), STYLE.cream); l.position.y = -0.3; g.add(l);
      const paw = mk(sph(0.25), STYLE.cream2, { scale: [1.25, 0.62, 1.05] }); paw.position.set(0.1, -0.62, 0); g.add(paw);
      body.add(g); legs.push(g); return g;
    }
    const lFR = leg(0.62, 0.42), lFL = leg(0.62, -0.42), lBR = leg(-0.62, 0.42), lBL = leg(-0.62, -0.42);

    /* kuyruk */
    const tailPivot = new T.Group(); tailPivot.position.set(-1.05, 1.05, 0); body.add(tailPivot);
    const tcurve = new T.CatmullRomCurve3([new T.Vector3(0, 0, 0), new T.Vector3(-0.28, 0.12, 0), new T.Vector3(-0.46, 0.4, 0), new T.Vector3(-0.38, 0.75, 0)]);
    const tail = mk(new T.TubeGeometry(tcurve, 14, 0.13, 10, false), STYLE.cream); tailPivot.add(tail);
    const tailTip = mk(sph(0.14), STYLE.cream, { pos: [-0.38, 0.75, 0] }); tailPivot.add(tailTip);

    /* kafa */
    const headPivot = new T.Group(); headPivot.position.set(1.0, 1.55, 0); body.add(headPivot);
    const head = new T.Group(); headPivot.add(head);
    head.add(mk(sph(0.78), STYLE.cream));
    const mask = mk(sph(0.74), STYLE.dark, { scale: [0.8, 0.92, 1.04], pos: [0.3, -0.06, 0], outline: false }); head.add(mask);
    const muzzle = mk(sph(0.46), STYLE.dark, { scale: [1.12, 0.78, 0.98], pos: [0.62, -0.22, 0] }); head.add(muzzle);
    const nose = mk(sph(0.14), 0x0f0905, { scale: [1.1, 0.85, 1.2], pos: [1.07, -0.08, 0], outline: false }); head.add(nose);
    const noseHi = mk(sph(0.04), 0xffffff, { pos: [1.14, -0.02, 0.05], outline: false, mat: new T.MeshBasicMaterial({ color: 0xffffff }) }); head.add(noseHi);
    const mouth = mk(sph(0.2), 0x7a2a36, { scale: [1.3, 0.55, 1.0], pos: [0.78, -0.4, 0], outline: false }); mouth.visible = false; head.add(mouth);
    const tongue = mk(sph(0.14), STYLE.pink, { scale: [1.2, 0.5, 0.9], pos: [0.78, -0.47, 0], outline: false }); head.add(tongue);
    const cheeks = [];
    const eyes = [], pupils = [], brows = [], ears = [], lids = [];
    [1, -1].forEach(z => {
      const eg = new T.Group(); eg.position.set(0.8, 0.14, 0.34 * z); head.add(eg);
      const white = mk(sph(0.27), 0xffffff, { scale: [0.6, 1.08, 0.95], ow: 0.7 }); white.rotation.y = 0; eg.add(white);
      const pup = mk(sph(0.17), 0x120a06, { pos: [0.1, 0, 0.012 * z], scale: [0.55, 1, 1], outline: false }); eg.add(pup);
      const hi = mk(sph(0.045), 0xffffff, { pos: [0.15, 0.08, 0.05 * z], outline: false, mat: new T.MeshBasicMaterial({ color: 0xffffff }) }); eg.add(hi);
      const hi2 = mk(sph(0.022), 0xffffff, { pos: [0.15, -0.07, -0.05 * z], outline: false, mat: new T.MeshBasicMaterial({ color: 0xffffff }) }); eg.add(hi2);
      eyes.push(eg); pupils.push(pup);
      const lid = mk(sph(0.28), STYLE.dark, { scale: [0.64, 1.1, 1], pos: [0.01, 0.0, 0], outline: false }); lid.visible = false; eg.add(lid); lids.push(lid);
      const bw = new T.Group(); bw.position.set(0.72, 0.47, 0.33 * z); head.add(bw);
      bw.add(mk(new T.CapsuleGeometry(0.06, 0.2, 4, 8), 0xf6dba0, { rot: [Math.PI / 2, 0, 0] }));
      brows.push(bw);
      const ear = new T.Group(); ear.position.set(-0.1, 0.5, 0.58 * z); head.add(ear);
      ear.add(mk(sph(0.34), STYLE.dark, { scale: [0.72, 1.35, 0.32], pos: [0, -0.3, 0] }));
      ears.push(ear);
      const ch = mk(sph(0.1), 0xff8aa0, { scale: [0.3, 0.7, 1], pos: [0.72, -0.12, 0.44 * z], outline: false, mat: new T.MeshBasicMaterial({ color: 0xff8aa0, transparent: true, opacity: 0.0 }) }); head.add(ch); cheeks.push(ch);
    });
    /* kitap (kitaplı poz) */
    const book = new T.Group(); book.visible = false; book.position.set(1.55, 0.35, 0); book.rotation.z = -0.15;
    book.add(mk(new T.BoxGeometry(0.34, 0.5, 0.62), 0xd8546a));
    book.add(mk(new T.BoxGeometry(0.3, 0.44, 0.54), 0xfff8e8, { pos: [0.04, 0, 0], outline: false }));
    model.add(book);
    /* yer gölgesi */
    const shadow = new T.Mesh(new T.CylinderGeometry(1.5, 1.5, 0.02, 32), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22 }));
    shadow.scale.set(1, 1, 0.55); shadow.position.y = 0.01; root.add(shadow);

    /* ---- durum ve animasyon ---- */
    let cur = { stage: 0, mood: 'happy', pose: 'stand', dir: 1 };
    const J = { bodyZ: 0, bodyY: 0, headZ: 0, headY: 0, mouth: 0, tongue: 1, tailMode: 0, eyeShut: 0, browA: 0, browLift: 0, earA: 0, legTuck: 0, hind: 0, face: -0.5, cheek: 0, lookY: 0 };
    let tgt = Object.assign({}, J);
    let tNow = 0, run = false, raf = 0, last = 0, phase = 0, rotY = -0.8;
    function targets() {
      const p = cur.pose, m = cur.mood, sad = m === 'sad', joy = m === 'joy';
      const t = { bodyZ: 0, bodyY: 0, headZ: 0, headY: 0, mouth: 0, tongue: 1, tailMode: 0, eyeShut: 0, browA: 0, browLift: 0, earA: 0, legTuck: 0, hind: 0, cheek: 0, lookY: 0 };
      if (p === 'sit' || p === 'book' || p === 'yawn') { t.bodyZ = 0.62; t.bodyY = -0.18; t.headZ = -0.5; t.headY = 0.1; t.hind = 1; }
      if (p === 'lie') { t.bodyY = -0.36; t.headZ = 0.25; t.headY = -0.5; t.hind = 1; t.legTuck = 1; }
      if (p === 'sniff') { t.headZ = -0.5; t.headY = -0.28; }
      if (p === 'jump') { t.legTuck = 0.8; t.bodyZ = 0.12; }
      if (p === 'yawn') { t.mouth = 1; t.eyeShut = 1; t.tongue = 1; t.headZ -= 0.35; }
      if (p === 'book') { t.headZ += 0.55; t.lookY = -1; }
      if (sad) { t.tailMode = 2; t.browA = -1; t.earA = 1; t.tongue = 0; t.headZ += 0.2; t.mouth = Math.max(t.mouth, 0); }
      else if (joy) { t.tailMode = 1; t.browA = 1; t.browLift = 1; t.earA = -0.6; t.mouth = Math.max(t.mouth, 0.7); t.eyeShut = 1; t.cheek = 0.6; }
      else { t.mouth = Math.max(t.mouth, (p === 'sit' || p === 'lie' || p === 'book' || p === 'sniff') ? 0 : 0.5); t.browLift = 0.2; }
      if (p === 'run') t.tailMode = 1;
      if (p === 'lie') t.tailMode = 2;
      if (p === 'book' && !sad) t.mouth = 0;
      if (p === 'sniff') t.mouth = 0;
      return t;
    }
    function applyStage() {
      const s = STAGE[cur.stage];
      model.scale.setScalar(s.s);
      head.scale.setScalar(s.hs / 1.0);
      headPivot.position.x = 0.95 + (s.hs - 1) * 0.35;
      legs.forEach(g => g.scale.y = s.leg);
    }
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; tNow += dt;
      const k = 1 - Math.pow(0.0006, dt);
      for (const key in J) if (key !== 'face') J[key] = lerp(J[key], tgt[key], k);
      const p = cur.pose, moving = p === 'walk' || p === 'run';
      const sp = p === 'run' ? 17 : 9; if (moving) phase += dt * sp;
      const amp = moving ? (p === 'run' ? 0.85 : 0.55) : 0;
      const sw = Math.sin(phase) * amp;
      /* yön: kameraya hafif dönük */
      const want = cur.dir > 0 ? -0.8 : Math.PI + 0.8;
      rotY = angLerp(rotY, want, 1 - Math.pow(0.0001, dt)); model.rotation.y = rotY;
      /* gövde */
      const bounce = moving ? Math.abs(Math.sin(phase)) * (p === 'run' ? 0.16 : 0.07) : Math.sin(tNow * 2) * 0.012;
      body.rotation.z = J.bodyZ + (p === 'run' ? Math.sin(phase * 2) * 0.05 : 0);
      body.position.y = J.bodyY + bounce;
      body.position.x = J.bodyZ * -0.35;
      /* bacaklar */
      const tuck = J.legTuck;
      const lp = (g, a, hind) => { g.rotation.z = a * (1 - tuck) + (hind ? 1.2 : -1.2) * tuck * 0.9; const hs = 1 - 0.55 * tuck; g.scale.y = STAGE[cur.stage].leg * hs; g.visible = !(hind && J.hind > 0.6); };
      lp(lFR, sw); lp(lBL, sw, true); lp(lFL, -sw); lp(lBR, -sw, true);
      haunch.visible = J.hind > 0.6; haunch.position.y = 0.6 - J.bodyY * 0.2;
      /* kuyruk */
      const wag = J.tailMode === 1 ? Math.sin(tNow * 22) * 0.75 : J.tailMode === 2 ? 0 : Math.sin(tNow * 5) * 0.28;
      tailPivot.rotation.y = wag; tailPivot.rotation.z = J.tailMode === 2 ? -1.35 : J.tailMode === 1 ? 0.15 : 0;
      /* kafa */
      headPivot.position.y = 1.55 + J.headY + (moving ? Math.sin(phase * 2) * 0.03 : 0);
      head.rotation.z = J.headZ + (p === 'book' ? Math.sin(tNow * 1.2) * 0.04 : 0);
      head.rotation.y = Math.sin(tNow * 0.9) * 0.08 + (p === 'sniff' ? Math.sin(tNow * 10) * 0.05 : 0);
      mouth.visible = J.mouth > 0.15; mouth.scale.set(1.3, 0.2 + J.mouth * 0.9, 1.0); mouth.position.y = -0.38 - J.mouth * 0.07;
      tongue.visible = J.tongue > 0.3 && J.mouth > 0.15; tongue.position.y = -0.44 - J.mouth * 0.14;
      cheeks.forEach(c => c.material.opacity = J.cheek);
      /* gözler: sevinçte/esnemede kısık ^ , kırpma */
      const blink = (Math.sin(tNow * 1.3) > 0.992 || (tNow % 4.2) > 4.12) ? 1 : 0;
      const shut = Math.max(J.eyeShut, blink);
      eyes.forEach((e, i) => { e.scale.y = 1 - 0.88 * shut; e.position.y = 0.12 - 0.04 * shut; pupils[i].position.y = J.lookY * 0.06; });
      /* kaşlar */
      brows.forEach((b, i) => {
        const z = i === 0 ? 1 : -1;   // üzgün: iç uçlar yukarı; sevinç: kavisli ve yukarıda
        b.position.y = 0.5 + J.browLift * 0.08;
        b.rotation.set(z * (J.browA < 0 ? 0.6 * -J.browA : -0.12 * J.browA), 0, J.browA < 0 ? -0.1 : 0.1 * J.browA);
      });
      ears.forEach((e, i) => { const z = i === 0 ? 1 : -1; e.rotation.x = z * (0.12 + J.earA * 0.5); e.rotation.z = -J.earA * 0.12 + Math.sin(tNow * 3 + i) * (moving ? 0.1 : 0.015) * (p === 'run' ? 3 : 1); });
      book.visible = p === 'book'; book.position.y = 0.35 - J.bodyY * 0.2;
      shadow.scale.x = 1 + J.bodyZ * -0.1; shadow.position.x = -0.1;
      renderer.render(scene, cam);
    }
    function resize(w, h) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    return {
      resize,
      set(o) { Object.assign(cur, o); if (o.stage !== undefined) applyStage(); tgt = targets(); },
      start() { if (run) return; run = true; last = performance.now(); raf = requestAnimationFrame(frame); },
      stop() { run = false; cancelAnimationFrame(raf); },
      still() { frame(performance.now()); cancelAnimationFrame(raf); },
      snap() { Object.keys(tgt).forEach(k => J[k] = tgt[k]); rotY = cur.dir > 0 ? -0.8 : Math.PI + 0.8; },
      renderer, STYLE
    };
  }
  window.okuyucuDog3D = { create, STYLE };
  window.okuyucuToon = { STYLE, mk, toon, grad, outlineMat };   // gül aynı stili kullanacak
})();
