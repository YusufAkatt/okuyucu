'use strict';
/* Okuma arkadaşı köpek: gerçekçi 3B model (dog.glb, Three.js: three-full.js).
   Model: "Animated Dog, Shiba Inu" – quander, Sketchfab, CC BY 4.0 (https://sketchfab.com/3d-models/animated-dog-shiba-inu-9abfce885a834399b2c3ccaed51cd474).
   Kangal rengine boyanır (kum sarısı gövde, koyu maske ve kulaklar), iskelet kemikleri kodla oynatılır.
   Kullanım: const m = okuyucuDog3D.create(canvas, onReady, onFail); m.set({stage, mood, pose, dir}); m.start()/m.stop(). */
(function () {
  if (!window.THREE) return;
  const T = window.THREE;
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const angLerp = (a, b, t) => { const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * t; };
  /* büyüme aşamaları: yavru, genç, yetişkin, dev */
  const STAGE = [{ s: 0.66, head: 1.38, leg: 0.8, body: 1.08 }, { s: 0.8, head: 1.2, leg: 0.9, body: 1.04 }, { s: 0.94, head: 1.06, leg: 1, body: 1 }, { s: 1.1, head: 1, leg: 1.04, body: 1 }];
  /* Kangal boyası */
  const PAL = { sandDark: [0.87, 0.70, 0.45], cream: [0.95, 0.83, 0.60], mask: [0.16, 0.11, 0.08] };

  function create(canvas, onReady, onFail) {
    let renderer;
    try { renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' }); } catch (e) { setTimeout(() => onFail && onFail(), 0); return null; }
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = T.SRGBColorSpace;
    const scene = new T.Scene();
    const cam = new T.PerspectiveCamera(28, 1.3, 0.1, 80);
    cam.position.set(0, 1.6, 6.0); cam.lookAt(0, 1.12, 0);
    /* sıcak yan ışık (koyu temada tüyler parlar) */
    scene.add(new T.HemisphereLight(0xfff1dc, 0x7a6650, 1.7));
    const sun = new T.DirectionalLight(0xffe2b8, 2.8); sun.position.set(3.2, 4.5, 3.5); scene.add(sun);
    const rim = new T.DirectionalLight(0xbcd2ff, 0.7); rim.position.set(-3, 2, -3); scene.add(rim);
    const fill = new T.DirectionalLight(0xfff0dd, 0.9); fill.position.set(0, 1.5, 6); scene.add(fill);
    const root = new T.Group(); scene.add(root);
    const yaw = new T.Group(); root.add(yaw);
    /* köpeğin kendi minderi */
    const BED = 0.16;
    const bed = new T.Group(); root.add(bed);
    const cushion = new T.Mesh(new T.CylinderGeometry(1.5, 1.56, BED, 48), new T.MeshStandardMaterial({ color: 0x4e3f36, roughness: 1 }));
    cushion.position.y = BED / 2; bed.add(cushion);
    const rimM = new T.Mesh(new T.TorusGeometry(1.45, 0.2, 16, 64), new T.MeshStandardMaterial({ color: 0x6b5647, roughness: 1 }));
    rimM.rotation.x = Math.PI / 2; rimM.position.y = BED + 0.06; bed.add(rimM);
    const dip = new T.Mesh(new T.CylinderGeometry(1.3, 1.3, 0.01, 48), new T.MeshStandardMaterial({ color: 0x5c4a3e, roughness: 1 }));
    dip.position.y = BED + 0.005; bed.add(dip);
    const shadow = new T.Mesh(new T.CircleGeometry(1.7, 40), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3 }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.005; shadow.scale.set(1.15, 0.55, 1); shadow.position.z = 0.1; root.add(shadow);

    const api = { renderer, ready: false };
    let model = null, mixer = null, clips = {}, acts = {}, curClip = '', B = null;
    let cur = { stage: 0, mood: 'happy', pose: 'stand', dir: 1 };
    const J = { jaw: 0, earA: 0, browA: 0, lidShut: 0, tailMode: 0, headPitch: 0, lookDown: 0 };
    let tgt = Object.assign({}, J);
    let ov = null, run = false, raf = 0, last = 0, tNow = 0, phase = 0, rotY = 0.1, lastDraw = 0, footBones = [], baseScale = 1, baseY = 0;
    const tmp = new T.Vector3(), qa = new T.Quaternion(), ea = new T.Euler(), baseP = new Map(), baseQ = new Map();

    function findBones(skel) {
      const g = re => skel.bones.filter(b => re.test(b.name));
      const one = re => g(re)[0] || null;
      B = {
        head: one(/^head_jnt/), jaw: one(/^jaw_jnt/), neck: [one(/^neck_base_jnt/), one(/^neck_mid_jnt/)].filter(Boolean),
        tail: [1, 2, 3, 4, 5, 6, 7].map(i => one(new RegExp('^tail_' + i + '_jnt(?!.*end)'))).filter(Boolean),
        earR: one(/^R_ear_base_jnt/), earL: one(/^L_ear_base_jnt/), earRt: one(/^R_ear_tip_jnt(?!.*end)/), earLt: one(/^L_ear_tip_jnt(?!.*end)/),
        browR: [1, 2, 3, 4, 5].map(i => one(new RegExp('^R_brow_' + i + '_jnt(?!.*end)'))), browL: [1, 2, 3, 4, 5].map(i => one(new RegExp('^L_brow_' + i + '_jnt(?!.*end)'))),
        lidR: one(/^R_upper_lid_jnt(?!.*(end|base))/), lidL: one(/^L_upper_lid_jnt(?!.*(end|base))/),
        hipR: one(/^R_hip_jnt/), hipL: one(/^L_hip_jnt/), kneeR: one(/^R_knee_jnt/), kneeL: one(/^L_knee_jnt/),
        shR: one(/^R_shoulder_jnt/), shL: one(/^L_shoulder_jnt/), elbR: one(/^R_elbow_jnt/), elbL: one(/^L_elbow_jnt/),
        spine: one(/^spine_1_jnt/),
        toes: [/^RB_toes_jnt/, /^LB_toes_jnt/, /^RF_toes_jnt/, /^LF_toes_jnt/].map(r => one(r)).filter(Boolean)
      };
      footBones = B.toes;
    }

    /* Kangal boyası: tüy dokusunun parlaklığını kum/krem tonlarına çevirir, yüz ve kulakları koyulaştırır */
    function paint(mesh) {
      const geo = mesh.geometry, sk = mesh.skeleton, n = geo.attributes.position.count;
      const bi = sk.bones.map(b => b.name);
      const idxOf = re => { const s = new Set(); bi.forEach((nm, i) => { if (re.test(nm)) s.add(i); }); return s; };
      const faceSet = idxOf(/^(jaw_jnt|tongue|[RL]_lower_lip|[RL]_upperlip|nose_jnt|[RL]_nostril|[RL]_whisker|[RL]_mouth_corner)/);
      const earSet = idxOf(/^[RL]_ear/);
      const headI = bi.findIndex(nm => /^head_jnt/.test(nm));
      const inv = sk.boneInverses[headI];
      const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, pos = geo.attributes.position;
      const mask = new Float32Array(n), v = new T.Vector3();
      for (let i = 0; i < n; i++) {
        let f = 0, e = 0, h = 0;
        for (let k = 0; k < 4; k++) {
          const w = sw.getComponent(i, k), j = si.getComponent(i, k);
          if (faceSet.has(j)) f += w; else if (earSet.has(j)) e += w; else if (j === headI) h += w;
        }
        let m = Math.max(f, e);
        if (h > 0.05) { v.fromBufferAttribute(pos, i).applyMatrix4(inv); const front = clampN((v.z - 12) / 4, 0, 1), low = clampN((2.5 - v.y) / 3.5, 0, 1), snout = clampN((v.z - 18) / 3, 0, 1); m = Math.max(m, h * Math.max(front * low, snout)); }
        mask[i] = clampN(m, 0, 1);
      }
      geo.setAttribute('kmask', new T.BufferAttribute(mask, 1));
      const mat = mesh.material;
      mat.onBeforeCompile = sh => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float kmask;\nvarying float vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = kmask;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vK;')
          .replace('#include <map_fragment>', `#include <map_fragment>
          {
            vec3 c = diffuseColor.rgb;
            float L = dot(c, vec3(0.299, 0.587, 0.114));
            float t = smoothstep(0.4, 0.82, L);
            vec3 base = mix(vec3(${PAL.sandDark.join(',')}), vec3(${PAL.cream.join(',')}), t);
            float detail = clamp(L / mix(0.5, 0.92, t), 0.7, 1.3);
            vec3 col = base * detail;
            col = mix(c, col, smoothstep(0.16, 0.3, L));
            col = mix(col, vec3(${PAL.mask.join(',')}) * (0.6 + 0.8 * L), smoothstep(0.25, 0.7, vK));
            diffuseColor.rgb = col;
          }`);
      };
      mat.needsUpdate = true; mat.side = T.FrontSide; mat.roughness = 0.9;
    }

    function setup(gltf) {
      model = gltf.scene;
      let skin = null;
      model.traverse(o => { if (o.isSkinnedMesh) { skin = o; o.frustumCulled = false; } });
      if (!skin) throw new Error('mesh yok');
      paint(skin);
      findBones(skin.skeleton);
      gltf.animations.forEach(a => { clips[a.name.replace(/^0\|/, '').replace(/_0$/, '')] = a; });
      mixer = new T.AnimationMixer(model);
      yaw.add(model);
      acts.standing = mixer.clipAction(clips.standing); acts.standing.play(); mixer.setTime(0); model.updateMatrixWorld(true);
      const bb = new T.Box3().setFromObject(model); const hgt = bb.max.y - bb.min.y;
      baseScale = 2.3 / hgt; model.scale.setScalar(baseScale); baseY = -bb.min.y * baseScale; model.position.y = baseY;
      model.updateMatrixWorld(true);
      skin.skeleton.bones.forEach(b => { baseP.set(b, b.position.clone()); baseQ.set(b, b.quaternion.clone()); });
      ['sitting', 'rollover', 'shake', 'play_dead'].forEach(n => { if (clips[n]) acts[n] = mixer.clipAction(clips[n]); });
      curClip = 'standing'; applyStage(); tgt = targets();
      api.ready = true; onReady && onReady();
    }
    new T.GLTFLoader().load(window.DOG_GLB || 'dog.glb', gl => { try { setup(gl); } catch (e) { onFail && onFail(); } }, undefined, () => onFail && onFail());

    /* küçük hareketler: tilt (kafa eğme), yawn (esneme), flick (kulak), sigh (iç çekme) */
    function act(name) {
      if (!api.ready) return;
      const dur = { tilt: 1.8, yawn: 2.4, flick: 0.9, sigh: 2.0 }[name] || 1.5;
      ov = { name, t: 0, dur };
    }
    function playClip(name) {
      if (name === curClip || !acts[name]) return;
      /* sabit duruş: diğer klipleri durdur, seçili karede dondur (geçiş yok, kafa dönmez) */
      for (const k in acts) if (k !== name) acts[k].stop();
      const a = acts[name];
      a.reset(); a.enabled = true; a.setEffectiveWeight(1); a.setEffectiveTimeScale(1); a.setLoop(T.LoopRepeat, Infinity);
      a.time = name === 'rollover' ? 4.0 : 0.0; a.play(); a.paused = true;
      curClip = name;
    }
    function applyStage() {
      if (!B) return;
      const s = STAGE[cur.stage];
      if (B.head) B.head.scale.setScalar(s.head);
      [B.hipR, B.hipL, B.shR, B.shL].forEach(b => { if (b) b.scale.setScalar(s.leg); });
      if (B.spine) B.spine.scale.set(s.body, s.body, s.body);
      root.scale.setScalar(s.s);
    }
    function targets() {
      const p = cur.pose, m = cur.mood, sad = m === 'sad', joy = m === 'joy';
      const t = { jaw: 0, earA: 0, browA: 0, lidShut: 0, tailMode: 0, headPitch: 0, lookDown: 0 };
      if (joy) { t.jaw = 0.25; t.earA = -0.3; t.browA = 1; t.tailMode = 1; }
      else if (sad) { t.jaw = 0; t.earA = 1; t.browA = -1; t.tailMode = 2; }
      if (p === 'yawn') { t.jaw = 1; t.lidShut = 1; }
      if (p === 'sniff') { t.headPitch = 0.65; t.jaw = 0; }
      if (p === 'book') { t.lookDown = 1; t.jaw = 0; }
      if (p === 'run') t.tailMode = Math.max(t.tailMode, 1);
      if (p === 'jump') { t.jaw = 0.7; t.tailMode = 1; }
      return t;
    }
    function clipFor() {
      const p = cur.pose;
      if (p === 'lie') return 'rollover';
      return 'sitting';
    }
    function rot(b, x, y, z) { if (!b) return; ea.set(x, y, z, 'XYZ'); qa.setFromEuler(ea); b.quaternion.multiply(qa); }

    function procedural(dt) {
      if (!B) return;
      const p = cur.pose, moving = p === 'walk' || p === 'run';
      const sp = p === 'run' ? 14 : 8; if (moving) phase += dt * sp;
      const amp = moving ? (p === 'run' ? 0.36 : 0.28) : 0;
      const s1 = Math.sin(phase) * amp, s2 = Math.sin(phase + Math.PI) * amp;
      const tuck = p === 'jump' ? 0.9 : 0, pos = v => Math.max(0, v);
      if (moving || tuck) {
        rot(B.hipR, s1 + tuck * 0.6, 0, 0); rot(B.hipL, s2 + tuck * 0.6, 0, 0);
        rot(B.kneeR, -pos(-s1) * 1.1 - tuck * 0.7, 0, 0); rot(B.kneeL, -pos(-s2) * 1.1 - tuck * 0.7, 0, 0);
        rot(B.shR, s2 - tuck * 0.5, 0, 0); rot(B.shL, s1 - tuck * 0.5, 0, 0);
        rot(B.elbR, pos(-s2) * 1.0 + tuck * 0.6, 0, 0); rot(B.elbL, pos(-s1) * 1.0 + tuck * 0.6, 0, 0);
      }
      const wag = J.tailMode === 1 ? Math.sin(tNow * 20) * 0.5 : J.tailMode === 2 ? 0 : Math.sin(tNow * 4.5) * 0.18;
      const lift = J.tailMode === 2 ? 0.9 : J.tailMode === 1 ? -0.1 : 0;
      B.tail.forEach((b, i) => rot(b, lift * 0.25, wag * (0.4 + i * 0.1) * 0.5, 0));
      if (B.jaw) rot(B.jaw, J.jaw * 0.55, 0, 0);
      if (B.head) rot(B.head, J.headPitch * 0.5 + J.lookDown * 0.38, Math.sin(tNow * 0.8) * 0.05, 0);
      B.neck.forEach(b => rot(b, J.headPitch * 0.25 + J.lookDown * 0.12, 0, 0));
      [B.earR, B.earL].forEach((b, i) => { if (b) rot(b, J.earA * 0.55, 0, (i ? 1 : -1) * J.earA * 0.7); });
      [B.earRt, B.earLt].forEach((b, i) => { if (b) rot(b, J.earA * 0.35, 0, (i ? 1 : -1) * J.earA * 0.3); });
      [B.browR, B.browL].forEach(arr => arr.forEach((b, i) => {
        if (!b) return; const bp = baseP.get(b);
        const inner = (4 - i) / 4;
        const dy = J.browA < 0 ? (-J.browA) * (inner * 1.8 - 0.9) : J.browA * 1.1;
        b.position.y = bp.y + dy;
      }));
      /* nefes ve küçük hareketler */
      if (B.spine) { const br = 1 + Math.sin(tNow * 1.9) * 0.012; const s0 = STAGE[cur.stage].body; B.spine.scale.set(s0 * br, s0 * br, s0 * br); }
      let tiltZ = 0, yawnK = 0, flick = 0, sighK = 0;
      if (ov) {
        ov.t += dt; const u = clampN(ov.t / ov.dur, 0, 1), bell = Math.sin(u * Math.PI);
        if (ov.name === 'tilt') tiltZ = bell * 0.32;
        else if (ov.name === 'yawn') yawnK = Math.min(1, bell * 1.6);
        else if (ov.name === 'flick') flick = Math.sin(u * Math.PI * 4) * (1 - u);
        else if (ov.name === 'sigh') sighK = bell;
        if (u >= 1) ov = null;
      }
      if (tiltZ && B.head) rot(B.head, 0, 0, tiltZ);
      if (yawnK && B.jaw) rot(B.jaw, yawnK * 0.7, 0, 0);
      if (sighK) B.neck.forEach(b => rot(b, sighK * 0.2, 0, 0));
      if (flick) { rot(B.earR, 0, 0, flick * 0.45); }
      const shut = Math.max(J.lidShut, yawnK, (tNow % 4.3) > 4.2 ? 1 : 0);
      [B.lidR, B.lidL].forEach(b => { if (b) rot(b, shut * 1.0, 0, 0); });
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (now - lastDraw < 31) return;      // ~30 kare/sn: pil dostu
      const dt = Math.min(0.06, (now - (last || now)) / 1000); last = now; lastDraw = now; tNow += dt;
      draw(dt);
    }
    function draw(dt) {
      if (!api.ready) return;
      const k = 1 - Math.pow(0.002, dt);
      for (const key in J) J[key] = lerp(J[key], tgt[key], k);
      playClip(clipFor());
      const moving = cur.pose === 'walk' || cur.pose === 'run' || cur.pose === 'jump';
      if (curClip === 'standing') acts.standing.timeScale = moving ? 0 : 0.6;
      /* ekstra dönüşler her karede birikmesin: önce klibin verdiği duruşa dön
         (durdurulmuş klip kemikleri yeniden yazmaz) */
      baseQ.forEach((q, b) => b.quaternion.copy(q));
      mixer.update(dt);
      baseQ.forEach((q, b) => q.copy(b.quaternion));
      procedural(dt);
      rotY = angLerp(rotY, 0.1 + Math.sin(tNow * 0.5) * 0.03, 1 - Math.pow(0.0005, dt));
      yaw.rotation.y = rotY;
      /* ayaklar yere bassın */
      model.position.y = baseY; model.updateMatrixWorld(true);
      let minY = 1e9; footBones.forEach(b => { b.getWorldPosition(tmp); minY = Math.min(minY, tmp.y); });
      if (isFinite(minY)) model.position.y = baseY - (minY - 0.17 * root.scale.x) / root.scale.x;
      model.position.y += (cur.pose === 'run' ? Math.abs(Math.sin(phase)) * 0.09 : cur.pose === 'walk' ? Math.abs(Math.sin(phase)) * 0.03 : 0);
      renderer.render(scene, cam);
    }
    function resize(w, h) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    Object.assign(api, {
      resize, act,
      set(o) { Object.assign(cur, o); if (o.stage !== undefined) applyStage(); tgt = targets(); },
      start() { if (run) return; run = true; last = 0; raf = requestAnimationFrame(frame); },
      stop() { run = false; cancelAnimationFrame(raf); },
      still(dt) { draw(dt || 0.03); },
      snap() { Object.keys(tgt).forEach(k => J[k] = tgt[k]); rotY = 0.1; },
      _cam: cam
    });
    return api;
  }
  window.okuyucuDog3D = { create };
})();
