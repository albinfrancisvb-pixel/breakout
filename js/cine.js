/* Cutscenes: real 3D characters (the same low-poly rigs the sprites were rendered from), with
   moving hands, faces that change expression, lips that move while they talk, fights, and a
   film camera that cuts between shots (wide, two-shot, close-up, over the shoulder, low angle).
   Rendered at a lower resolution on purpose: it looks softer and runs on phones. */
window.makeCine = function (THREE, scene, renderer, api) {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x15131a, side: THREE.BackSide });
  const mats = {}; const M = c => mats[c] || (mats[c] = new THREE.MeshLambertMaterial({ color: c }));
  function part(parent, w, h, d, color, x, y, z, opt = {}) {
    const g = new THREE.BoxGeometry(w, h, d); if (opt.hang) g.translate(0, -h / 2, 0); if (opt.top) g.translate(0, -h / 2, 0);
    const m = new THREE.Mesh(g, opt.mat || M(color)); m.position.set(x, y, z); m.castShadow = true;
    const t = opt.ol == null ? 0.022 : opt.ol;
    if (t > 0) { const o = new THREE.Mesh(g, OUTLINE); o.scale.set(1 + 2 * t / Math.max(w, 0.01), 1 + 2 * t / Math.max(h, 0.01), 1 + 2 * t / Math.max(d, 0.01)); m.add(o); }
    parent.add(m); return m;
  }
  const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const SKIN = { light: 0xe8b890, tan: 0xd09a70, brown: 0xa8724c, dark: 0x7a4e34 };
  const LOOK = {
    moose: { H: 2.0, B: 1.45, belly: 1.25, brow: 0x3a2618, skin: SKIN.tan, shirt: 0xe8701e, pants: 0xe8701e, belt: 0xc85a14, shoes: 0x2a2420, beard: 0x3a2618, number: 0xf4f0e0 },
    rico: { H: 1.55, B: 0.85, headK: 1.08, skin: SKIN.brown, shirt: 0xf08a28, pants: 0xf08a28, belt: 0xd06e18, shoes: 0xf2f2f2, beanie: 0x22252c, hair: 0x1a1410, hairH: 0.25, number: 0xf4f0e0 },
    reyes: { H: 1.8, B: 1.05, skin: SKIN.light, shirt: 0x24366e, sleeves: 0x24366e, pants: 0x1a2240, belt: 0x111111, shoes: 0x111111, hair: 0x2a1a10, hairH: 0.22, stache: 0x2a1a10, cap: 0x1a2240, capPeak: 0x101010, capBadge: 0xe8c040, badge: 0xe8c040 },
    tate: { H: 1.82, B: 1.12, skin: SKIN.dark, shirt: 0x5a80c0, pants: 0x1a2240, belt: 0x111111, shoes: 0x111111, vest: 0x1e2a4a, cap: 0x1a2240, capPeak: 0x101010, capBadge: 0xe8c040, badge: 0xe8c040, hair: 0x15100c, hairH: 0.16 },
    cop: { H: 1.78, B: 1.1, skin: SKIN.tan, shirt: 0x5a80c0, pants: 0x1a2240, belt: 0x111111, shoes: 0x111111, vest: 0x1e2a4a, cap: 0x1a2240, capPeak: 0x101010, capBadge: 0xe8c040, badge: 0xe8c040, hair: 0x2a1a10, hairH: 0.2 },
    suspect: { H: 1.74, B: 0.95, skin: SKIN.light, shirt: 0xc8282a, sleeves: 0xc8282a, pants: 0x2a2e3a, shoes: 0x2a2a2a, hair: 0x5a3a1a, hairH: 0.28, belt: 0x1a1a1a, beanie: 0x1a1a1a },
    kade: { H: 1.84, B: 1.0, skin: SKIN.light, shirt: 0x2a2c32, sleeves: 0x2a2c32, pants: 0x1e2026, shoes: 0x101010, hair: 0x8a8a8a, hairH: 0.2, belt: 0x101010, vest: 0x3a3c44 },
    kane: { H: 1.86, B: 1.25, belly: 1.2, skin: SKIN.light, shirt: 0xe6e6ea, sleeves: 0xe6e6ea, pants: 0x1a2240, belt: 0x111111, shoes: 0x111111, hair: 0x9a9a9a, hairH: 0.18, stache: 0x8a8a8a, cap: 0x1a2240, capPeak: 0x101010, capBadge: 0xe8c040, badge: 0xe8c040 },
    viper: { H: 1.8, B: 1.05, skin: SKIN.light, shirt: 0x1e6a2e, sleeves: 0x2a2a2a, pants: 0x1a1a1a, shoes: 0x101010, hair: 0x101010, hairH: 0.2, belt: 0x101010, vest: 0x2e8a3e, stache: 0x101010 },
    vipers: { H: 1.76, B: 1.0, skin: SKIN.tan, shirt: 0x2e8a3e, pants: 0x1e2a1e, shoes: 0x101010, beanie: 0x1a3a1a, hair: 0x101010, hairH: 0.2, belt: 0x101010 },
    lord: { H: 1.78, B: 1.15, belly: 1.15, skin: SKIN.tan, shirt: 0xe8dcc0, sleeves: 0xe8dcc0, pants: 0xd8ccb0, shoes: 0x6a4a30, hair: 0x2a2a2a, hairH: 0.16, belt: 0x6a4a30, stache: 0x2a2a2a, vest: 0xd0c4a4 },
    dex: { H: 1.9, B: 1.3, skin: SKIN.dark, shirt: 0x6a2a8a, sleeves: 0x3a1a4a, pants: 0x2a2a3a, shoes: 0xf2f2f2, hair: 0x101010, hairH: 0.12, belt: 0x1a1a1a, beard: null, stache: 0x101010 },
    warden: { H: 1.8, B: 1.15, skin: SKIN.brown, shirt: 0xe8b41e, sleeves: 0x2a2a2a, pants: 0x2a2a30, shoes: 0x1a1a1a, beanie: 0x2a2a2a, hair: 0x101010, hairH: 0.2, belt: 0x1a1a1a },
    guard: { H: 1.8, B: 1.15, skin: SKIN.light, shirt: 0xa87a3a, pants: 0x4a3a2a, belt: 0x111111, shoes: 0x111111, vest: 0x6a5030, cap: 0x4a3a2a, capPeak: 0x101010, capBadge: 0xe8c040, badge: 0xe8c040, hair: 0x2a1a10, hairH: 0.2 },
    moosevet: { H: 2.0, B: 1.45, belly: 1.15, brow: 0x3a2618, skin: SKIN.tan, shirt: 0x56643a, sleeves: 0x56643a, forearm: 0x4a5632, pants: 0x7a6e4c, belt: 0x2e2a1c, shoes: 0x2a2018, beard: 0x3a2618, badge: 0xd0d0d0, beanie: 0x3e4a2a },
    ricoyoung: { H: 1.5, B: 0.8, headK: 1.12, skin: SKIN.brown, shirt: 0xc8322c, sleeves: 0xc8322c, pants: 0x3a5a8a, belt: 0x2a3a5a, shoes: 0xf2f2f2, hair: 0x1a1410, hairH: 0.32 },
    civa: { H: 1.76, B: 1.0, skin: SKIN.light, shirt: 0x3a8ac8, pants: 0x3a4a6a, shoes: 0x6a4a30, hair: 0x3a2a1e, hairH: 0.3, belt: 0x2a2a2a },
    civb: { H: 1.66, B: 0.88, skin: SKIN.brown, shirt: 0xd04a6a, pants: 0x2a2a30, shinCol: 0xb08870, skirt: 0x2a2a30, shoes: 0x2a2a2a, hair: 0x1e1612, hairH: 0.32, hairBack: 0.9, belt: 0x2a2a30 },
    lena: { H: 1.66, B: 0.86, skin: SKIN.tan, shirt: 0x9a3a5a, sleeves: 0x9a3a5a, pants: 0x6a2a40, shinCol: 0xc09070, skirt: 0x6a2a40, shoes: 0x3a2a22, hair: 0x2a1a12, hairH: 0.32, hairBack: 1.05, belt: 0x6a2a40 },
    maya: { H: 1.08, B: 0.62, headK: 1.3, skin: SKIN.tan, shirt: 0xf2c84a, sleeves: 0xf2c84a, pants: 0xf2c84a, shinCol: 0xc09070, skirt: 0xe8a830, shoes: 0xd84a6a, hair: 0x3a2414, hairH: 0.34, ponytail: true, belt: 0xe8a830 },
    nico: { H: 1.9, B: 1.3, belly: 1.1, skin: SKIN.light, shirt: 0x2a2a2a, sleeves: 0x2a2a2a, pants: 0x3a3226, shoes: 0x101010, hair: 0x101010, hairH: 0.1, belt: 0x101010, vest: 0x4a3a22, beard: 0x1a1410 },
    sully: { H: 1.76, B: 1.1, belly: 1.15, skin: SKIN.light, shirt: 0x3a4a5e, sleeves: 0x3a4a5e, pants: 0x2a3444, shoes: 0x2a1a12, hair: 0xb8b8b8, hairH: 0.14, belt: 0x1a1a1a, vest: 0x4a5a70, stache: 0xb0b0b0 },
    reyesplain: { H: 1.8, B: 1.05, skin: SKIN.light, shirt: 0x4a4e56, sleeves: 0x4a4e56, pants: 0x2e3a52, belt: 0x1a1a1a, shoes: 0x2a2a2a, hair: 0x2a1a10, hairH: 0.22, stache: 0x2a1a10, beanie: 0x2a2c32 },
    crooked: { H: 1.78, B: 1.12, skin: SKIN.tan, shirt: 0xa83a3a, pants: 0x1a2240, belt: 0x111111, shoes: 0x111111, vest: 0x4a1a1a, cap: 0x1a2240, capPeak: 0x101010, capBadge: 0xe8c040, badge: 0xe8c040, hair: 0x2a1a10, hairH: 0.2 },
    marlow: { H: 1.68, B: 0.9, skin: SKIN.tan, shirt: 0xf2f4f8, sleeves: 0xf2f4f8, pants: 0x1a2a5a, shoes: 0xf2f2f2, hair: 0x6a3a1a, hairH: 0.3, ponytail: true, belt: 0x1a2a5a, cap: 0x1a2a5a, capPeak: 0x101830, capBadge: 0xf2f4f8, badge: 0xd8b040 },
  };
  LOOK.judge = Object.assign({}, LOOK.sully, { shirt: 0x15151a, sleeves: 0x15151a, pants: 0x15151a, vest: 0x22222a, hair: 0xd8d8d8, stache: null }); /* Judge Hale: black robe, grey hair */
  { const O = { shirt: 0xe8701e, sleeves: 0xe8701e, pants: 0xe8701e, belt: 0xc85a14, shoes: 0x2a2420, number: 0xf4f0e0, vest: null, badge: null, cap: null, capBadge: null };
    LOOK.tank = Object.assign({}, LOOK.moose, O, { skin: SKIN.light, beard: 0x101010, brow: 0x101010, hair: 0x101010, hairH: 0.16, belly: 1.3 }); /* Tank: Sully's man, Moose's size, shaved head, black beard */
    LOOK.crossjail = Object.assign({}, LOOK.kane, O, { stache: 0x8a8a8a });
    LOOK.vossjail = Object.assign({}, LOOK.viper, O);
    LOOK.tankhood = Object.assign({}, LOOK.tank, { hood: 0x121214 }); LOOK.crosshood = Object.assign({}, LOOK.crossjail, { hood: 0x121214 });
    const G = { shirt: LOOK.guard.shirt, sleeves: LOOK.guard.shirt, pants: LOOK.guard.pants, belt: 0x111111, shoes: 0x111111, vest: LOOK.guard.vest, cap: LOOK.guard.cap, capPeak: 0x101010, capBadge: 0xe8c040, badge: 0xe8c040, number: null, beanie: null };
    LOOK.mooseguard = Object.assign({}, LOOK.moose, G); LOOK.ricoguard = Object.assign({}, LOOK.rico, G);
    const P = { shirt: LOOK.cop.shirt, sleeves: LOOK.cop.shirt, pants: LOOK.cop.pants, belt: 0x111111, shoes: 0x111111, vest: LOOK.cop.vest, cap: LOOK.cop.cap, capPeak: 0x101010, capBadge: 0xe8c040, badge: 0xe8c040, number: null, beanie: null };
    LOOK.moosecop = Object.assign({}, LOOK.moose, P); LOOK.ricocop = Object.assign({}, LOOK.rico, P); /* police disguises */
    LOOK.brick = Object.assign({}, LOOK.tank, { skin: SKIN.brown, beard: null, hair: 0x5a3a1a, hairH: 0.05, brow: 0x3a2a1a });
    LOOK.tankplain = Object.assign({}, LOOK.tank, { shirt: 0x1c1c22, sleeves: 0x1c1c22, pants: 0x2a2a32, belt: 0x111111, shoes: 0x111111, number: null });
    LOOK.crossplain = Object.assign({}, LOOK.kane, { shirt: 0x5a4a3a, sleeves: 0x5a4a3a, pants: 0x2a2a30, cap: null, capBadge: null, badge: null, vest: 0x3a3028 }); }
  // ------------------------------------------------------------------ the rig, with a face that can act
  function build(c) {
    const root = new THREE.Group(), H = c.H, B = c.B || 1; root.rotation.order = 'YXZ';
    const leg = H * 0.47, thigh = leg * 0.5, shin = leg * 0.42, foot = leg * 0.08, torsoH = H * 0.3, hs = H * 0.16 * (c.headK || 1);
    const hipW = 0.17 * B * (H / 1.75), legW = 0.15 * B * (H / 1.75);
    const body = joint(root, 0, leg, 0), lg = [], ar = [];
    for (const s of [-1, 1]) {
      const hip = joint(body, s * hipW * 0.55, 0, 0); part(hip, legW, thigh, legW * 1.1, c.pants, 0, 0, 0, { hang: true });
      const knee = joint(hip, 0, -thigh, 0); part(knee, legW * 0.9, shin, legW, c.shinCol || c.pants, 0, 0, 0, { hang: true });
      const ankle = joint(knee, 0, -shin, 0); part(ankle, legW * 1.05, foot, legW * 1.9, c.shoes, 0, -foot / 2, legW * 0.35); lg.push({ hip, knee });
    }
    const torsoW = 0.4 * B * (H / 1.75), torsoD = 0.22 * B * (H / 1.75) * (c.belly || 1), torso = joint(body, 0, 0, 0);
    part(torso, torsoW * 1.02, 0.12, torsoD, c.belt || c.pants, 0, 0.04, 0); const chest = part(torso, torsoW, torsoH, torsoD, c.shirt, 0, 0.1 + torsoH / 2, 0);
    if (c.belly > 1) part(torso, torsoW * 0.8, torsoH * 0.55, 0.08, c.shirt, 0, 0.1 + torsoH * 0.38, torsoD / 2, { ol: 0.015 });
    if (c.vest) part(torso, torsoW * 1.04, torsoH * 0.7, torsoD * 1.08, c.vest, 0, 0.1 + torsoH * 0.55, 0);
    if (c.badge) part(torso, 0.06, 0.07, 0.02, c.badge, -torsoW * 0.25, 0.1 + torsoH * 0.75, torsoD / 2 + (c.vest ? 0.025 : 0.005), { ol: 0.008 });
    if (c.number) part(torso, torsoW * 0.5, 0.08, 0.02, c.number, 0, 0.1 + torsoH * 0.7, torsoD / 2 + 0.005, { ol: 0.006 });
    const shoulderY = 0.1 + torsoH - 0.04, armW = 0.125 * B * (H / 1.75), upper = H * 0.17, fore = H * 0.15;
    for (const s of [-1, 1]) {
      const sh = joint(torso, s * (torsoW / 2 + armW * 0.5), shoulderY, 0); part(sh, armW, upper, armW, c.sleeves || c.shirt, 0, 0, 0, { hang: true });
      const el = joint(sh, 0, -upper, 0); part(el, armW * 0.9, fore, armW * 0.9, c.forearm || c.sleeves || c.shirt, 0, 0, 0, { hang: true });
      const hand = part(el, armW * 0.85, H * 0.05, armW * 0.85, c.skin, 0, -fore - H * 0.02, 0, { ol: 0.015 });
      let phone = null; if (s === 1) { const pw = Math.max(0.07, armW * 0.6); phone = part(el, pw, 0.15, 0.03, 0x15161a, 0, -fore - H * 0.03, armW * 0.42 + 0.015, { ol: 0.012 }); part(phone, pw * 0.75, 0.11, 0.005, 0x5ad0ff, 0, 0.005, 0.017, { ol: 0 }); phone.visible = false; }
      let card = null; if (s === 1) { card = part(el, 0.02, 0.09, 0.14, 0xf4f0d8, armW * 0.5, -fore - H * 0.04, 0.05, { ol: 0.006 }); part(card, 0.022, 0.03, 0.04, 0x3a6ac8, 0, 0.015, 0.03, { ol: 0 }); card.visible = false; }
      let gun = null; if (s === 1) { gun = part(el, 0.075, 0.32, 0.085, 0x1a1a1e, 0, -fore - H * 0.08, 0.01, { ol: 0.012 }); part(gun, 0.06, 0.07, 0.15, 0x2a2420, 0, 0.1, -0.09, { ol: 0.01 }); gun.visible = false; } /* a pistol, for 'aim' */
      ar.push({ sh, el, hand, phone, card, gun, fore, armW });
    }
    const neck = joint(torso, 0, 0.1 + torsoH, 0); part(neck, 0.1 * B, 0.06, 0.1 * B, c.skin, 0, 0.02, 0, { ol: 0.01 });
    const head = joint(neck, 0, 0.05, 0); part(head, hs, hs * 1.12, hs, c.skin, 0, hs * 0.56, 0);
    const fz = hs / 2, F = { brows: [], lids: [], pupils: [], hs };
    for (const s of [-1, 1]) {
      part(head, hs * 0.2, hs * 0.17, 0.01, 0xffffff, s * hs * 0.22, hs * 0.62, fz + 0.004, { ol: 0 });
      F.pupils.push(part(head, hs * 0.1, hs * 0.14, 0.012, 0x1a1418, s * hs * 0.2, hs * 0.61, fz + 0.008, { ol: 0 }));
      const lid = part(head, hs * 0.23, hs * 0.19, 0.014, c.skin, s * hs * 0.22, hs * 0.62 + hs * 0.095, fz + 0.011, { ol: 0, top: true }); lid.scale.y = 0.15; F.lids.push(lid);
      const bw = joint(head, s * hs * 0.22, hs * 0.8, fz + 0.012); part(bw, hs * 0.27, hs * 0.065, 0.014, c.brow || c.hair || 0x2a1a10, 0, 0, 0, { ol: 0 }); F.brows.push(bw);
    }
    const mz = c.beard ? hs * 0.58 + 0.012 : fz + 0.006, my = hs * 0.3, lip = c.beard ? 0x5a2a22 : 0x7a3a30;
    F.mouth = joint(head, 0, my, mz);
    F.inner = part(F.mouth, hs * 0.2, hs * 0.05, 0.008, 0x3a1214, 0, 0, -0.001, { ol: 0, top: false }); F.inner.scale.y = 0.01;
    F.upper = part(F.mouth, hs * 0.22, hs * 0.035, 0.01, lip, 0, hs * 0.012, 0.002, { ol: 0 });
    F.lower = part(F.mouth, hs * 0.2, hs * 0.035, 0.01, lip, 0, -hs * 0.012, 0.002, { ol: 0 });
    F.corners = [-1, 1].map(s => { const k = joint(F.mouth, s * hs * 0.11, 0, 0.002); part(k, hs * 0.07, hs * 0.03, 0.01, lip, s * hs * 0.03, 0, 0, { ol: 0 }); return k; });
    if (c.stache) part(head, hs * 0.5, hs * 0.1, 0.03, c.stache, 0, hs * 0.4, fz + 0.016, { ol: 0.008 });
    if (c.beard) part(head, hs * 1.04, hs * 0.42, hs * 0.34, c.beard, 0, hs * 0.18, hs * 0.4, { ol: 0.012 });
    if (c.hair) part(head, hs * 1.06, hs * (c.hairH || 0.3), hs * 1.06, c.hair, 0, hs * 1.12 - hs * (c.hairH || 0.3) / 2 + 0.02, -0.005, { ol: 0.015 });
    if (c.hairBack) part(head, hs * 1.06, hs * c.hairBack, hs * 0.3, c.hair, 0, hs * 1.1 - hs * c.hairBack / 2, -hs * 0.42, { ol: 0.015 });
    if (c.ponytail) part(head, hs * 0.3, hs * 0.7, hs * 0.25, c.hair, 0, hs * 0.55, -hs * 0.62, { ol: 0.012 });
    if (c.beanie) part(head, hs * 1.1, hs * 0.42, hs * 1.1, c.beanie, 0, hs * 1.05, 0, { ol: 0.015 });
    if (c.cap) { part(head, hs * 1.12, hs * 0.32, hs * 1.12, c.cap, 0, hs * 1.2, 0, { ol: 0.015 }); part(head, hs * 1.0, 0.03, hs * 0.45, c.capPeak || c.cap, 0, hs * 1.06, hs * 0.7, { ol: 0.012 }); if (c.capBadge) part(head, 0.05, 0.05, 0.01, c.capBadge, 0, hs * 1.22, hs * 0.57, { ol: 0 }); }
    if (c.hood) part(head, hs * 1.18, hs * 1.3, hs * 1.18, c.hood, 0, hs * 0.6, 0, { ol: 0.015 }); /* an execution hood over the whole head */
    if (c.skirt) part(torso, torsoW * 1.2, H * 0.17, torsoD * 1.5, c.skirt, 0, -0.06, 0);
    return { root, body, torso, neck, head, lg, ar, F, H, chest, hs, torsoH };
  }
  // ------------------------------------------------------------------ faces
  const EXPR = {
    neutral: { brow: 0, by: 0, lid: 0.15, smile: 0, open: 0 }, happy: { brow: -0.12, by: 0.015, lid: 0.32, smile: 1, open: 0.1 },
    angry: { brow: 0.42, by: -0.02, lid: 0.38, smile: -0.7, open: 0 }, sad: { brow: -0.42, by: 0.01, lid: 0.38, smile: -0.8, open: 0 },
    surprised: { brow: 0, by: 0.07, lid: 0, smile: 0, open: 0.65 }, smirk: { brow: 0.12, by: 0, lid: 0.3, smile: 0.55, open: 0, asym: 1 },
    worried: { brow: -0.32, by: 0.03, lid: 0.08, smile: -0.35, open: 0 }, hurt: { brow: -0.38, by: -0.01, lid: 0.65, smile: -1, open: 0.35 },
    determined: { brow: 0.28, by: -0.01, lid: 0.28, smile: 0.05, open: 0 }, cry: { brow: -0.55, by: 0.02, lid: 0.72, smile: -1, open: 0.22 }, laugh: { brow: -0.15, by: 0.03, lid: 0.55, smile: 1, open: 0.55 },
  };
  function face(a, dt, T) {
    const F = a.ch.F, e = EXPR[a.expr] || EXPR.neutral, k = Math.min(1, dt * 8), hs = F.hs, f = a.fs || (a.fs = { brow: 0, by: 0, lid: 0.15, smile: 0, open: 0, asym: 0 });
    for (const key of ['brow', 'by', 'lid', 'smile', 'open']) f[key] = lerp(f[key], e[key], k); f.asym = lerp(f.asym, e.asym || 0, k);
    if (T > a.blinkT) { a.blinkT = T + 2 + Math.random() * 3.5; a.blinkS = T; }
    const blink = T - a.blinkS < 0.14 ? Math.sin((T - a.blinkS) / 0.14 * Math.PI) : 0;
    F.lids.forEach(l => { l.scale.y = clamp(f.lid + (1 - f.lid) * blink, 0.02, 1); });
    F.brows.forEach((b, i) => { const s = i ? 1 : -1; b.rotation.z = s * f.brow; b.position.y = hs * 0.8 + f.by * hs * 2; });
    let talk = 0; if (a.talking) talk = 0.25 + 0.55 * Math.abs(Math.sin(T * 11 + Math.sin(T * 3.3) * 2)) * (0.6 + 0.4 * Math.sin(T * 1.7));
    const open = clamp(f.open + talk * (1 - f.open * 0.5), 0, 1);
    F.inner.scale.y = Math.max(0.01, open * 3.2); F.lower.position.y = -hs * 0.012 - open * hs * 0.13; F.inner.position.y = -open * hs * 0.065;
    F.corners.forEach((c, i) => { const s = i ? 1 : -1, sm = f.smile * (f.asym && i === 0 ? 0.25 : 1); c.rotation.z = s * sm * 0.55; c.position.y = sm * hs * 0.03 - open * hs * 0.04; });
    F.upper.scale.x = 1 - f.smile * 0.1; F.pupils.forEach((p, i) => { p.position.x = (i ? 1 : -1) * hs * 0.2 + (a.gaze || 0) * hs * 0.04; });
  }
  // ------------------------------------------------------------------ bodies
  const n2 = (t, s) => Math.sin(t * 1.3 + s) * 0.6 + Math.sin(t * 2.7 + s * 1.7) * 0.4;
  function rest() { return { by: 0, bx: 0, bz: 0, tx: 0.02, ty: 0, tz: 0, hx: 0, hy: 0, hz: 0, s: [[0, 0, 0.06], [0, 0, -0.06]], e: [-0.15, -0.15], h: [[0, 0], [0, 0]], k: [0, 0], rx: 0, snap: 8 }; }
  const ANIM = {
    idle(P, a, t, T) { const br = Math.sin(T * 1.6 + a.seed); P.tx = 0.02 + br * 0.012; P.s[0][2] = 0.07 + br * 0.01; P.s[1][2] = -0.07 - br * 0.01; P.bz = Math.sin(T * 0.45 + a.seed) * 0.025; P.hy = Math.sin(T * 0.33 + a.seed) * 0.12; P.hz = Math.sin(T * 0.5 + a.seed) * 0.03; },
    talk(P, a, t, T) { ANIM.idle(P, a, t, T); const q = a.seed, g1 = n2(T * 1.6, q), g2 = n2(T * 2.1, q + 3), g3 = n2(T * 1.3, q + 7);
      P.s[1] = [-0.45 - 0.35 * g1, 0.25 * g3, -0.25 - 0.1 * g2]; P.e[1] = -1.15 - 0.45 * g2;
      P.s[0] = [-0.15 - 0.25 * Math.max(0, g3), -0.15 * g1, 0.15 + 0.08 * g1]; P.e[0] = -0.5 - 0.6 * Math.max(0, g3);
      P.hx = Math.sin(T * 3.1 + q) * 0.06 - 0.02; P.ty = g1 * 0.08; },
    angry(P, a, t, T) { ANIM.idle(P, a, t, T); const sh = Math.sin(T * 9) * 0.22; P.s[1] = [-1.25 + sh, 0, -0.15]; P.e[1] = -1.65; P.s[0] = [-0.3, 0, 0.25]; P.e[0] = -1.0; P.tx = 0.12; P.hx = 0.1 + Math.sin(T * 9) * 0.04; P.snap = 14; },
    aim(P, a, t, T) { ANIM.idle(P, a, t, T); P.s[1] = [-1.5, 0.05, -0.05]; P.e[1] = -0.02; P.ty = -0.1; a.ch.ar[1].gun.visible = true; },
    point(P, a, t, T) { ANIM.idle(P, a, t, T); P.s[1] = [-1.45, 0.15, -0.05]; P.e[1] = -0.08; P.ty = -0.15; },
    shrug(P, a, t, T) { ANIM.idle(P, a, t, T); const k = 0.5 + 0.5 * Math.sin(Math.min(1, t * 2) * Math.PI / 2); P.s[0] = [-0.3, -0.5, 0.35 * k]; P.s[1] = [-0.3, 0.5, -0.35 * k]; P.e = [-1.45, -1.45]; P.hz = 0.15 * k; P.by = 0.02 * k; },
    cross(P, a, t, T) { ANIM.idle(P, a, t, T); P.s[0] = [-0.65, 0.55, -0.35]; P.s[1] = [-0.55, -0.55, 0.35]; P.e = [-1.95, -1.95]; P.tx = -0.03; },
    think(P, a, t, T) { ANIM.idle(P, a, t, T); P.s[1] = [-0.85, -0.45, 0.2]; P.e[1] = -2.35; P.s[0] = [-0.55, 0.5, -0.3]; P.e[0] = -1.7; P.hx = 0.12; P.hz = 0.1; },
    wave(P, a, t, T) { ANIM.idle(P, a, t, T); P.s[1] = [-0.2, 0, -2.45 - Math.sin(T * 9) * 0.3]; P.e[1] = -0.35; P.hz = -0.08; },
    cheer(P, a, t, T) { const j = Math.abs(Math.sin(T * 5)); P.s[0] = [-0.15, 0, 2.7 + j * 0.2]; P.s[1] = [-0.15, 0, -2.7 - j * 0.2]; P.e = [-0.25, -0.25]; P.by = j * 0.1; P.hx = -0.25; },
    fistpump(P, a, t, T) { ANIM.idle(P, a, t, T); const j = Math.max(0, Math.sin(T * 6)); P.s[1] = [-0.9 - j * 0.7, 0, -0.25]; P.e[1] = -2.2 + j * 0.6; P.hx = -0.15; P.snap = 14; },
    handout(P, a, t, T) { ANIM.idle(P, a, t, T); P.s[1] = [-1.1, 0.1, -0.05]; P.e[1] = -0.45; P.tx = 0.08; },
    shake(P, a, t, T) { ANIM.idle(P, a, t, T); P.s[1] = [-0.95 + Math.sin(T * 10) * 0.1, 0.2, -0.05]; P.e[1] = -0.55; P.tx = 0.06; },
    nod(P, a, t, T) { ANIM.idle(P, a, t, T); P.hx = 0.12 + Math.sin(T * 7) * 0.14; },
    no(P, a, t, T) { ANIM.idle(P, a, t, T); P.hy = Math.sin(T * 8) * 0.35; },
    hands(P, a, t, T) { ANIM.idle(P, a, t, T); P.s[0] = [-0.25, 0, -2.55]; P.s[1] = [-0.25, 0, 2.55]; P.e = [-0.5, -0.5]; }, /* hands up, out to the sides */
    phone(P, a, t, T) { ANIM.idle(P, a, t, T); a.ch.ar[1].phone.visible = true; const q = phoneArm(a.ch); P.s[1] = [q[0], q[1], q[2]]; P.e[1] = q[3]; P.s[0] = [-0.2 + Math.sin(T * 1.3) * 0.15, 0, 0.12]; P.e[0] = -0.6; P.hx = Math.sin(T * 2.3) * 0.05; },
    guard(P, a, t, T) { const b = Math.sin(T * 6) * 0.03; P.s[0] = [-0.95, 0, 0.12]; P.s[1] = [-0.85, 0, -0.12]; P.e = [-2.0, -2.0]; P.tx = 0.15; P.k = [0.25, 0.25]; P.h = [[-0.3, 0], [0.25, 0]]; P.by = -0.06 + b; P.hx = 0.1; P.snap = 12; },
    punch(P, a, t, T) { const c = (t % 0.55) / 0.55, k = c < 0.3 ? -0.3 * (c / 0.3) : c < 0.55 ? -0.3 + 1.3 * ((c - 0.3) / 0.25) : 1 - (c - 0.55) / 0.45, ext = Math.max(0, k);
      P.h = [[-0.25, 0], [0.35, 0]]; P.k = [0.35, 0.15]; P.s[1] = [-0.7 - ext * 0.85, 0, 0]; P.e[1] = -1.9 + ext * 1.85; P.s[0] = [-0.9, 0, 0.1]; P.e[0] = -2.0;
      P.ty = 0.35 - ext * 0.75 + (k < 0 ? -k * 0.3 : 0); P.tx = 0.12 + ext * 0.1; P.by = -0.05; P.snap = 22; },
    kick(P, a, t, T) { const c = Math.min(1, t / 0.5), ext = Math.sin(c * Math.PI); P.h = [[0.1, 0], [-1.5 * ext, 0]]; P.k = [0.1, 1.2 * (1 - ext)]; P.tx = -0.25 * ext; P.s[0] = [-0.8, 0, 0.3]; P.s[1] = [-0.6, 0, -0.3]; P.e = [-1.8, -1.8]; P.snap = 22; },
    hit(P, a, t, T) { const k = Math.exp(-t * 4); P.tx = -0.45 * k; P.hx = -0.55 * k; P.hz = 0.2 * k; P.s[0] = [0.4 * k, 0, 0.6 * k]; P.s[1] = [0.4 * k, 0, -0.6 * k]; P.e = [-0.4, -0.4]; P.k = [0.2 * k, 0.1]; P.snap = 25; },
    fall(P, a, t, T) { const k = Math.min(1, t / 0.45); P.rx = -Math.PI / 2 * (k * k); P.s[0] = [-0.3, 0, 1.2 * k]; P.s[1] = [-0.3, 0, -1.2 * k]; P.e = [-0.3, -0.3]; P.h = [[-0.2 * k, 0], [-0.4 * k, 0]]; P.k = [0.4 * k, 0.8 * k]; P.hx = -0.3 * k; P.snap = 30; },
    down(P, a, t, T) { P.rx = -Math.PI / 2; P.s[0] = [-0.3, 0, 1.2]; P.s[1] = [-0.3, 0, -1.2]; P.e = [-0.3, -0.3]; P.h = [[-0.2, 0], [-0.4, 0]]; P.k = [0.4, 0.8]; P.hx = -0.2 + Math.sin(T * 2) * 0.05; },
    kneel(P, a, t, T) { P.h = [[-1.5, 0], [0.2, 0]]; P.k = [1.5, 1.7]; P.by = -0.42 * a.ch.H / 1.75; P.tx = 0.35; P.s[0] = [-0.9, 0.3, -0.1]; P.s[1] = [-0.9, -0.3, 0.1]; P.e = [-0.6, -0.6]; P.hx = 0.25; },
    crouch(P, a, t, T) { const b = Math.sin(T * 1.8) * 0.01; P.h = [[-1.25, 0], [-0.95, 0]]; P.k = [1.75, 1.65]; P.by = -0.165 * a.ch.H + b; P.tx = 0.5; P.hx = -0.35; P.hy = Math.sin(T * 0.9) * 0.25; P.s[0] = [-0.75, 0, 0.12]; P.s[1] = [-0.65, 0, -0.12]; P.e = [-1.1, -1.1]; P.snap = 9; }, /* sneaking low */
    crouchwalk(P, a, t, T) { ANIM.crouch(P, a, t, T); const ss = Math.sin(T * 5), cc = Math.cos(T * 5); P.h = [[-1.1 + ss * 0.4, 0], [-1.1 - ss * 0.4, 0]]; P.k = [1.6 + Math.max(0, -cc) * 0.4, 1.6 + Math.max(0, cc) * 0.4]; P.s[0][0] += ss * 0.2; P.s[1][0] -= ss * 0.2; P.snap = 14; },
    cuffed(P, a, t, T) { P.s[0] = [0.45, 0, -0.2]; P.s[1] = [0.45, 0, 0.2]; P.e = [-0.3, -0.3]; P.hx = 0.2; P.tx = 0.08; },
    walk(P, a, t, T) { const run = a.run;
      const sw = run ? 0.85 : 0.5, arm = run ? 0.75 : 0.42, el = run ? 1.3 : 0.25, bob = run ? 0.07 : 0.035; const tt = T * (run ? 1.45 : 1);
      const ss = Math.sin(tt * 7.5), cc = Math.cos(tt * 7.5);
      P.h = [[ss * sw, 0], [-ss * sw, 0]]; P.k = [Math.max(0, -cc) * (run ? 1.4 : 0.75) + 0.05, Math.max(0, cc) * (run ? 1.4 : 0.75) + 0.05];
      P.s[0] = [ss * arm, 0, 0.06]; P.s[1] = [-ss * arm, 0, -0.06]; P.e = [-el, -el]; P.by = -Math.abs(ss) * bob + bob * 0.5; P.tx = run ? 0.2 : 0.04; P.ty = ss * 0.06; P.snap = 16; },
    drag(P, a, t, T) { ANIM.walk(P, a, t, T); P.s[0] = [-1.0, 0, 0.12]; P.s[1] = [-1.0, 0, -0.12]; P.e = [-0.35, -0.35]; P.tx = 0.38; P.hx = -0.2; }, /* walking backwards, bent over, both hands on the man being dragged */
    sob(P, a, t, T) { ANIM.kneel(P, a, t, T); const q = faceArms(a.ch), h = Math.max(0, Math.sin(T * 5.5)) ** 2; /* kneeling, face in his hands, shoulders heaving */
      P.s[0] = [q[0][0], q[0][1], q[0][2]]; P.e[0] = q[0][3]; P.s[1] = [q[1][0], q[1][1], q[1][2]]; P.e[1] = q[1][3]; P.tx = 0.5 + h * 0.06; P.hx = 0.45 + h * 0.05; P.hz = Math.sin(T * 1.1) * 0.04; P.by -= h * 0.012; P.snap = 8; },
    photo(P, a, t, T) { ANIM.idle(P, a, t, T); P.s[1] = [-1.05, 0.25, 0.25]; P.e[1] = -1.25; P.s[0] = [-0.6, -0.2, -0.2]; P.e[0] = -1.0; P.hx = 0.42; P.tx = 0.08; P.snap = 6; },
    hug(P, a, t, T) { ANIM.idle(P, a, t, T); const b = Math.sin(T * 2.2) * 0.04; P.s[0] = [-1.15, -0.55, 0.2]; P.s[1] = [-1.15, 0.55, -0.2]; P.e = [-1.35 + b, -1.35 - b]; P.tx = 0.12; P.hx = 0.15; P.snap = 6; },
    kneelhug(P, a, t, T) { ANIM.kneel(P, a, t, T); const b = Math.sin(T * 2.2) * 0.04; P.s[0] = [-1.2, -0.6, 0.15]; P.s[1] = [-1.2, 0.6, -0.15]; P.e = [-1.45 + b, -1.45 - b]; P.tx = 0.25; P.hx = 0.2 + Math.sin(T * 5) * 0.03; P.snap = 6; },
    sithit(P, a, t, T) { ANIM.sit(P, a, t, T); const k = Math.exp(-t * 4); P.hy = 0.7 * k; P.hz = 0.35 * k; P.hx = -0.3 * k + 0.25 * (1 - k); P.tx = -0.25 * k + 0.1; P.s[0] = [-0.3, 0, 0.35]; P.s[1] = [-0.3, 0, -0.35]; P.e = [-0.5, -0.5]; P.snap = 25; },
    tied(P, a, t, T) { ANIM.sit(P, a, t, T); P.s[0] = [0.45, 0, 0.25]; P.s[1] = [0.45, 0, -0.25]; P.e = [-0.4, -0.4]; P.hx = 0.18 + Math.sin(T * 0.8) * 0.04; },
    stab(P, a, t, T) { ANIM.kneel(P, a, t, T); const c = (t % 0.75) / 0.75, ext = c < 0.35 ? c / 0.35 : 1 - (c - 0.35) / 0.65; /* kneeling, the right hand jabs down and forward */
      P.s[1] = [-0.5 - 0.75 * ext, 0.1, -0.15]; P.e[1] = -1.3 + 1.1 * ext; P.tx = 0.5 + ext * 0.1; P.hx = 0.4; P.snap = 20; },
    sit(P, a, t, T) { ANIM.idle(P, a, t, T); P.h = [[-1.5, 0], [-1.5, 0]]; P.k = [1.5, 1.5]; P.by = -0.42 * a.ch.H / 1.75; P.s[0] = [-0.5, 0, 0.1]; P.s[1] = [-0.5, 0, -0.1]; P.e = [-0.9, -0.9]; },
  };
  function faceArms(ch) { /* numeric IK, once per rig: both hands over the face (for the sob pose) */
    if (ch._fa) return ch._fa; ch._fa = [0, 1].map(i => { const A = ch.ar[i], sg = i ? 1 : -1, off = new THREE.Vector3(0, -A.fore - ch.H * 0.03, 0), tgt = new THREE.Vector3(sg * ch.hs * 0.22, 0.1 + ch.torsoH + 0.02 + ch.hs * 0.3, ch.hs * 0.75 + 0.1);
      const sv = [A.sh.rotation.x, A.sh.rotation.y, A.sh.rotation.z, A.el.rotation.x, A.el.rotation.z], set = q => { A.sh.rotation.set(q[0], q[1], q[2]); A.el.rotation.set(q[3], 0, 0); };
      const cost = q => { set(q); ch.root.updateMatrixWorld(true); const h = A.el.localToWorld(off.clone()); ch.torso.worldToLocal(h); let c = h.distanceToSquared(tgt);
        const e = ch.torso.worldToLocal(A.el.getWorldPosition(new THREE.Vector3())), sp = A.sh.position; c += 0.3 * Math.max(0, sg * (sp.x - e.x) + 0.04) ** 2 + 0.3 * Math.max(0, e.y - sp.y + 0.05) ** 2; if (q[3] > 0) c += q[3] * q[3]; return c; };
      const P = [-1.2, sg * 0.2, sg * 0.3, -2.0]; let best = cost(P), st = 0.4;
      for (let it = 0; it < 400 && st > 0.002; it++) { let imp = false; for (let k = 0; k < 4; k++) for (const d of [st, -st]) { const q = [...P]; q[k] += d; const c = cost(q); if (c < best) { best = c; P[k] = q[k]; imp = true; } } if (!imp) st *= 0.6; }
      A.sh.rotation.set(sv[0], sv[1], sv[2]); A.el.rotation.set(sv[3], 0, sv[4]); return P; });
    return ch._fa;
  }
  function phoneArm(ch) { /* numeric IK, once per rig: shoulder + elbow angles that put the phone against the right ear */
    if (ch._ph) return ch._ph; const A = ch.ar[1], off = new THREE.Vector3(0, -A.fore - ch.H * 0.03, A.armW * 0.42 + 0.015), ear = new THREE.Vector3(ch.hs * 0.5 + 0.035, 0.1 + ch.torsoH + 0.05 + ch.hs * 0.5, 0.02);
    const sv = [A.sh.rotation.x, A.sh.rotation.y, A.sh.rotation.z, A.el.rotation.x, A.el.rotation.z], set = q => { A.sh.rotation.set(q[0], q[1], q[2]); A.el.rotation.set(q[3], 0, 0); };
    const cost = q => { set(q); ch.root.updateMatrixWorld(true); const h = A.el.localToWorld(off.clone()); ch.torso.worldToLocal(h); let c = h.distanceToSquared(ear);
      const e = ch.torso.worldToLocal(A.el.getWorldPosition(new THREE.Vector3())), sp = A.sh.position; c += 0.3 * Math.max(0, sp.x - e.x + 0.06) ** 2 + 0.3 * Math.max(0, e.y - sp.y + 0.05) ** 2;
      const n = new THREE.Vector3(0, 0, 1).applyQuaternion(A.phone.getWorldQuaternion(new THREE.Quaternion())).applyQuaternion(ch.torso.getWorldQuaternion(new THREE.Quaternion()).invert()); c += 0.01 * (1 + n.x); if (q[3] > 0) c += q[3] * q[3]; return c; };
    const P = [-0.9, 0.3, 0.5, -2.2]; let best = cost(P), st = 0.4;
    for (let it = 0; it < 400 && st > 0.002; it++) { let imp = false; for (let k = 0; k < 4; k++) for (const d of [st, -st]) { const q = [...P]; q[k] += d; const c = cost(q); if (c < best) { best = c; P[k] = q[k]; imp = true; } } if (!imp) st *= 0.6; }
    A.sh.rotation.set(sv[0], sv[1], sv[2]); A.el.rotation.set(sv[3], 0, sv[4]); return (ch._ph = P);
  }
  function applyPose(a, P, dt) {
    const ch = a.ch, k = Math.min(1, dt * P.snap), L = (o, key, v) => { o[key] = lerp(o[key], v, k); };
    L(ch.body.position, 'y', ch.H * 0.47 + P.by); L(ch.body.rotation, 'z', P.bz);
    L(ch.torso.rotation, 'x', P.tx); L(ch.torso.rotation, 'y', P.ty); L(ch.torso.rotation, 'z', P.tz);
    L(ch.head.rotation, 'x', P.hx); L(ch.head.rotation, 'y', clamp(P.hy + (a.headY || 0), -1.1, 1.1)); L(ch.head.rotation, 'z', P.hz);
    ch.ar.forEach((r, i) => { L(r.sh.rotation, 'x', P.s[i][0]); L(r.sh.rotation, 'y', P.s[i][1]); L(r.sh.rotation, 'z', P.s[i][2]); L(r.el.rotation, 'x', P.e[i]); L(r.el.rotation, 'z', 0); });
    ch.lg.forEach((l, i) => { L(l.hip.rotation, 'x', P.h[i][0]); L(l.hip.rotation, 'z', P.h[i][1]); L(l.knee.rotation, 'x', P.k[i]); });
    L(ch.root.rotation, 'x', P.rx);
    if (P.custom) { P.custom(ch); }
  }
  // ------------------------------------------------------------------ director
  const cam = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 900);
  let S = null; // the running cutscene
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  function actorAt(id) { return S.cast[id]; }
  function headPos(a) { a.ch.head.updateWorldMatrix(true, false); return a.ch.head.getWorldPosition(V(0, 0, 0)).add(V(0, a.ch.F.hs * 0.6, 0)); }
  function shotFor(kind, A, B) {
    const ha = headPos(A), hb = B ? headPos(B) : null, out = { fov: 36, drift: V(0, 0, 0) };
    const fwdA = V(Math.sin(A.ang), 0, Math.cos(A.ang)), dir = hb ? hb.clone().sub(ha).setY(0).normalize() : fwdA, side = V(dir.z, 0, -dir.x);
    if (kind === 'close') { const p = ha.clone().add(fwdA.clone().multiplyScalar(1.9)).add(side.clone().multiplyScalar(0.5 * (S.flip ? -1 : 1))); p.y -= 0.08; out.pos = p; out.look = ha.clone().add(V(0, -0.16, 0)); out.fov = 32; out.drift = side.clone().multiplyScalar(0.04); }
    else if (kind === 'ecu') { out.pos = ha.clone().add(fwdA.clone().multiplyScalar(1.15)); out.look = ha.clone().add(V(0, -0.05, 0)); out.fov = 28; out.drift = fwdA.clone().multiplyScalar(-0.05); }
    else if (kind === 'ots' && B) { const p = hb.clone().sub(dir.clone().multiplyScalar(1.0)).add(side.clone().multiplyScalar(-0.5)); p.y += 0.04; out.pos = p; out.look = ha.clone().add(V(0, -0.2, 0)); out.fov = 36; out.drift = side.clone().multiplyScalar(0.05); }
    else if (kind === 'low') { const p = ha.clone().add(fwdA.clone().multiplyScalar(2.7)).add(side.clone().multiplyScalar(0.6)); p.y = A.ch.root.position.y + 0.4; out.pos = p; out.look = ha.clone(); out.fov = 40; out.drift = V(0, 0.05, 0); }
    else if (kind === 'two' && B) { const m = ha.clone().add(hb).multiplyScalar(0.5), d = ha.distanceTo(hb), p = m.clone().add(side.clone().multiplyScalar((S.flip ? -1 : 1) * (2.4 + d * 0.9))); p.y -= 0.25; out.pos = p; out.look = m.clone().add(V(0, -0.25, 0)); out.fov = 38; out.drift = dir.clone().multiplyScalar(0.06); }
    else if (kind === 'action') { const c = S.center(S.fight), r = 5.2, an = S.orbit; out.pos = V(c.x + Math.sin(an) * r, c.y + 0.4, c.z + Math.cos(an) * r); out.look = V(c.x, c.y - 0.45, c.z); out.fov = 42; out.orbit = 0.35; }
    else { const c = S.center(), an = S.wideAng ?? 0.6, r = S.wideR || 9; out.pos = V(c.x + Math.sin(an) * r, c.y + 3.2, c.z + Math.cos(an) * r); out.look = V(c.x, c.y - 0.6, c.z); out.fov = 42; out.drift = V(Math.cos(an), 0, -Math.sin(an)).multiplyScalar(0.18); }
    return out;
  }
  function clearShot(sh) { return !api.blocked || !api.blocked(sh.look.x, sh.look.z, sh.pos.x, sh.pos.z); }
  function cut(kind, A, B) { let sh = shotFor(kind, A, B);
    if (kind === 'wide') for (let i = 0; i < 8 && !clearShot(sh); i++) { S.wideAng = (S.wideAng ?? 0.6) + 0.8; sh = shotFor('wide', A, B); }
    if (!clearShot(sh)) { S.flip = !S.flip; const alt = shotFor(kind, A, B); if (clearShot(alt)) sh = alt; else { for (const k of ['ots', 'close', 'ecu', 'two', 'wide']) { const t = shotFor(k, A, B); if (t.pos && clearShot(t)) { sh = t; kind = k; break; } } } } S.shot = { kind, A, B, ...sh, t: 0 }; S.lastKind = kind; }
  function play(def, done) {
    if (S) stop(true);
    const cast = {};
    for (const id in def.cast) { const c = def.cast[id], ch = build(LOOK[c.look || id] || LOOK.cop), a = { id, ch, x: c.x, z: c.z, ang: c.ang || 0, anim: c.anim || 'idle', at: 0, expr: c.expr || 'neutral', seed: Math.random() * 10, blinkT: 0, blinkS: -9, look: c.look2 || null, name: c.name, card: !!c.card };
      ch.root.position.set(c.x, c.y || 0, c.z); ch.root.rotation.y = a.ang; scene.add(ch.root); cast[id] = a; }
    S = { def, cast, done, i: -1, t: 0, T: 0, flip: false, orbit: 0, wideAng: def.wideAng, wideR: def.wideR, shake: 0, fade: 0 };
    S.center = (ids) => { let x = 0, y = 0, z = 0, n = 0; for (const id of (ids || Object.keys(cast))) { if (!cast[id]) continue; const p = cast[id].ch.root.position; x += p.x; y += p.y; z += p.z; n++; } return V(x / n, y / n + 1.3, z / n); };
    api.begin(def); next(); return S;
  }
  function next() {
    S.i++; S.t = 0; const st = S.def.steps[S.i]; if (!st) return stop(false);
    for (const id in S.cast) S.cast[id].talking = false;
    if (st.a) for (const id in st.a) { const a = S.cast[id]; if (a && a.anim !== st.a[id]) { a.anim = st.a[id]; a.at = 0; } }
    if (st.f) for (const id in st.f) if (S.cast[id]) S.cast[id].expr = st.f[id];
    if (st.l) for (const id in st.l) if (S.cast[id]) S.cast[id].look = st.l[id];
    if (st.m) for (const id in st.m) { const a = S.cast[id], g = st.m[id]; if (a) { a.goal = { x: g[0], z: g[1] }; a.run = !!g[2]; a.sp = typeof g[2] === 'number' ? g[2] : 0; a.back = !!g[3]; a.prevAnim = a.anim; a.anim = g[4] === 'keep' ? a.anim : (g[4] || 'walk'); a.at = 0; } } /* g[4]: an anim to move with ('keep' slides in the current pose: someone being dragged) */
    if (st.fx) S.fx = st.fx; if (st.fight) S.fight = st.fight; if (st.orbit != null) S.orbit = st.orbit;
    if (st.do) st.do(S);
    let spk = null;
    if (st.s) { api.say([st.s]); const nm = /^<b>([^<]*):<\/b>/.exec(st.s), id = nm && (S.def.who && S.def.who[nm[1]] || nm[1].toLowerCase().split(' ').pop()); spk = S.cast[id] || null;
      if (spk) { spk.talking = true; if (!st.a || !st.a[spk.id]) { if (['idle', 'talk', 'cross'].includes(spk.anim) || spk.anim === spk.autoTalk) { spk.anim = 'talk'; spk.at = 0; spk.autoTalk = 'talk'; } } }
      for (const id in S.cast) { const a = S.cast[id]; if (a !== spk && a.autoTalk === 'talk' && a.anim === 'talk') { a.anim = 'idle'; a.at = 0; } } }
    S.spk = spk;
    // camera
    let kind = st.shot, A = st.on ? S.cast[st.on] : spk, B = st.to ? S.cast[st.to] : null;
    if (!A) A = S.cast[S.def.main] || Object.values(S.cast)[0];
    if (!B) { B = Object.values(S.cast).find(o => o !== A && (o.id === A.look || o.look === A.id)) || Object.values(S.cast).find(o => o !== A) || null; }
    if (!kind && spk) kind = S.lastKind === 'close' ? 'ots' : S.lastKind === 'ots' ? 'close' : (S.i === 0 ? 'two' : 'close');
    if (st.cam) { const c = st.cam; S.shot = { kind: 'fixed', A, B, pos: V(c.p[0], c.p[1], c.p[2]), look: V(c.l[0], c.l[1], c.l[2]), fov: c.fov || 40, drift: V(0, 0, 0), t: 0 }; S.lastKind = 'fixed'; } /* a camera placed by hand */
    else if (kind) { if (kind === 'two' || kind === 'wide') S.flip = !S.flip; cut(kind, A, B); }
    else if (!S.shot) cut('wide', A, B);
  }
  function stop(skip) {
    if (!S) return; const s = S; S = null;
    for (const id in s.cast) scene.remove(s.cast[id].ch.root);
    api.end(skip); if (s.done) s.done(skip);
  }
  function update(dt) {
    if (!S) return; S.t += dt; S.T += dt; const st = S.def.steps[S.i];
    for (const id in S.cast) { const a = S.cast[id], ch = a.ch; a.at += dt;
      if (a.goal) { const dx = a.goal.x - a.x, dz = a.goal.z - a.z, d = Math.hypot(dx, dz), sp = a.sp || (a.run ? 4.8 : 1.6);
        if (d < 0.06) { a.goal = null; a.anim = a.after || (a.prevAnim === 'walk' ? 'idle' : a.prevAnim || 'idle'); a.at = 0; }
        else { const s2 = Math.min(d, sp * dt); a.x += dx / d * s2; a.z += dz / d * s2; a.ang += angDiff(a.ang, Math.atan2(a.back ? -dx : dx, a.back ? -dz : dz)) * Math.min(1, dt * 10); if (a.back) a.at -= dt * (1 + sp / 1.6); } } /* back: walking backwards, for the rewind */
      else if (a.look && S.cast[a.look] && a.anim !== 'down' && a.anim !== 'fall') { const o = S.cast[a.look], want = Math.atan2(o.x - a.x, o.z - a.z), d = angDiff(a.ang, want);
        a.headY = clamp(d, -0.7, 0.7); if (Math.abs(d) > 0.9 || a.turn) a.ang += d * Math.min(1, dt * 3); }
      else a.headY = 0;
      ch.root.position.x = a.x; ch.root.position.z = a.z; ch.root.rotation.y = a.ang;
      const P = rest(); (ANIM[a.anim] || ANIM.idle)(P, a, a.at, S.T + a.seed); applyPose(a, P, dt); if (a.anim !== 'phone' && ch.ar[1].phone) ch.ar[1].phone.visible = false; if (a.anim !== 'aim' && ch.ar[1].gun) ch.ar[1].gun.visible = false;
      if (ch.ar[1].card) ch.ar[1].card.visible = (a.anim === 'handout' || a.anim === 'photo') && !!a.card;
      if (a.anim === 'fall' && a.at > 0.3 && !a.thud) { a.thud = true; S.shake = 0.35; api.sfx('thud'); }
      if (a.anim !== 'fall') a.thud = false;
      if (a.anim === 'punch') { const c = (a.at % 0.55) / 0.55, pc = ((a.at - dt) % 0.55) / 0.55; if (c >= 0.5 && pc < 0.5) { api.sfx('punch'); S.shake = Math.max(S.shake, 0.15); } }
      a.talking = a === S.spk && api.subsBusy(); face(a, dt, S.T);
    }
    // camera: drift slowly, orbit for action, shake on hits
    const sh = S.shot; sh.t += dt; if (sh.kind === 'action') { S.orbit += dt * 0.35; Object.assign(sh, shotFor('action', sh.A, sh.B)); }
    else if (sh.kind !== 'wide' && sh.kind !== 'two' && sh.kind !== 'fixed') { const nw = shotFor(sh.kind, sh.A, sh.B), k = Math.min(1, dt * 3); sh.pos.lerp(nw.pos, k); sh.look.lerp(nw.look, k); } /* follow people as they turn and move */
    const p = sh.pos.clone().add(sh.drift.clone().multiplyScalar(sh.t)); if (S.shake > 0) { S.shake = Math.max(0, S.shake - dt); p.x += (Math.random() - 0.5) * S.shake * 0.25; p.y += (Math.random() - 0.5) * S.shake * 0.25; }
    cam.position.copy(p); cam.fov = sh.fov; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); cam.lookAt(sh.look);
    // next step: after the line has been spoken and the step's own time has passed
    const minT = st.d != null ? st.d : (st.s ? 0.6 : 1.2), moving = Object.values(S.cast).some(a => a.goal) && st.wait !== false && st.m;
    if (S.t >= minT && !(st.s && api.subsBusy()) && !moving) next();
  }
  return { play, update, stop, get on() { return !!S; }, camera: cam, LOOK, skip() { if (S) { api.clearSubs(); stop(true); } }, get state() { return S; } };
};
