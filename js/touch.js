/* Phone and tablet controls: a joystick, buttons that work like the keys of the PC version, and the sound
   player phones need. On a computer without a touch screen nothing here is shown. */
window.TOUCH = (function () {
  const q = location.search, coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  const T = { on: coarse || /[?&]touch/.test(q), pad: { on: false, x: 0, y: 0, m: 0 }, info: null };
  T.phone = T.on; /* lighter graphics */
  const $ = id => document.getElementById(id), ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  T.ios = ios;

  // ------------------------------------------------------------------ keys: a button press is the same as the key on a keyboard
  const NAMES = { space: ' ', shift: 'Shift', esc: 'Escape' };
  const held = new Set();
  function send(type, k) { const key = NAMES[k] || k; dispatchEvent(new KeyboardEvent(type, { key, code: /^[1-6]$/.test(k) ? 'Digit' + k : '' })); }
  function down(k) { for (const x of k.split('+')) { held.add(x); send('keydown', x); } }
  function up(k) { for (const x of k.split('+')) { held.delete(x); send('keyup', x); } }
  function tap(k) { down(k); setTimeout(() => up(k), 60); }
  T.tap = tap;

  // ------------------------------------------------------------------ words: "press", "click" and "WASD" make no sense on a phone
  const RULES = [
    [/<span class="hl">A and D together<\/span>/g, 'the <span class="hl">SLAM</span> button'],
    [/Click the map to set a waypoint \(purple GPS line\)\. Click it again/g, 'Tap the map to set a waypoint (purple GPS line). Tap it again'], [/ \(or right-click\)/g, ''], [/ or right-click/g, ''],
    [/Click to shoot from the car/g, 'Hold SHOOT to fire from the car'], [/click to shoot from the car/g, 'hold SHOOT to fire from the car'],
    [/\b([Pp])ress ([456])\b/g, (m, p, n) => (p === 'P' ? 'Hold ' : 'hold ') + ['Moose', 'Rico', 'Reyes'][n - 4] + '\'s picture'],
    [/\bclick or F\b/g, 'the F button'], [/Press a number or click\./g, 'Tap one.'],
    [/then pull up \(Space\)/g, 'then push the joystick up'], [/pull up gently \(Space\)/g, 'push the joystick up gently'], [/hold Space past 60 km\/h/g, 'push the joystick up past 60 km/h'], [/hold Space to lift (off|the nose)/g, 'push the joystick up to lift $1'], [/Space to lift off/g, 'Joystick up to lift off'],
    [/Full throttle \(W\)/g, 'Full power (hold POWER +)'], [/W\/S throttle · A\/D turn · Space nose up · Shift nose down · E/g, 'POWER + and - · joystick left and right to turn, up to climb, down to dive · E'],
    [/Space opens the parachute \(it opens by itself at 60 m\) · WASD steer/g, 'OPEN opens the parachute (it opens by itself at 60 m) · steer with the joystick'],
    [/Sprint \(Shift\)/g, 'Sprint (push the joystick all the way)'], [/Hold Shift to sprint/g, 'Push the joystick all the way to sprint'], [/hold Shift while driving/g, 'hold the NITRO button while driving'],
    [/1-4 or mouse wheel to switch/g, 'Tap WEAPON to switch'], [/W gas, S brake\/reverse, A\/D steer/g, 'GAS and BRAKE buttons, joystick steers'], [/Press the way you want to go/g, 'Push the joystick the way you want to go'],
    [/Press a character's number again/g, 'Tap the picture of the one you are playing'], [/Press 1, 2 or 3 to switch between/g, 'Tap a picture at the top to switch between'],
    [/\b([Pp])ress (<span class="(?:key|hl)">)?([1-3])(<\/span>)?/g, (m, p, a, n) => (p === 'P' ? 'Tap ' : 'tap ') + 'picture ' + (a || '') + n + (a ? '</span>' : '')], [/\bClick\b/g, 'Tap'], [/\bclick\b/g, 'tap'],
  ];
  const memo = new Map();
  T.text = h => { if (!T.on || !h) return h; let r = memo.get(h); if (r == null) { r = h; for (const [a, b] of RULES) r = r.replace(a, b); if (memo.size > 400) memo.clear(); memo.set(h, r); } return r; };
  const CARD = { 'W + A + S + D': 'Joystick', Shift: 'Joystick far out', '1 + 2 + 3': 'Tap a picture', '1': 'Tap Moose', '2': 'Tap Rico', '3': 'Tap Reyes', '4': 'Hold Moose', '5': 'Hold Rico', '6': 'Hold Reyes', M: 'Tap the round map', Esc: '\u275a\u275a', 'Same number': 'Same picture' };
  T.card = rows => !T.on ? rows : rows.filter(([k]) => k !== 'I' && k !== 'A + D').map(([k, t]) => [k === 'W + S' ? 'Joystick' : CARD[k] || k, k === 'W + S' ? 'Push it the way you want to go' : T.text(t).replace(' (or left tap)', '').replace(/Press the number of/, 'Of').replace('then 2 again', 'then tap Rico again').replace('then 1 again', 'then tap Moose again').replace('then 3 again', 'then tap Reyes again')]);

  // ------------------------------------------------------------------ sound: phones only play what was started by a tap, so one audio context is opened by the first one
  let ac = null; const buf = new Map();
  T.ctx = () => ac;
  function unlock() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* old phone */ }
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; } if (window.Music && Music.unlock) Music.unlock(ac); }
    if (ac.state !== 'running') ac.resume().catch(() => {});
    if (T.onUnlock) T.onUnlock();
  }
  function load(src) {
    let p = buf.get(src); if (p) { buf.delete(src); buf.set(src, p); return p; }
    p = fetch(src).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(a => new Promise((ok, no) => ac.decodeAudioData(a, ok, no)));
    p.catch(() => buf.delete(src)); buf.set(src, p); if (buf.size > 60) buf.delete(buf.keys().next().value); return p;
  }
  T.clip = (src, vol) => { /* behaves like an <audio> element: pause, play, ended */
    const c = { ended: false, paused: false, at: 0, node: null, volume: vol };
    c.go = b => { if (c.paused || c.ended) return; const n = c.node = ac.createBufferSource(), g = ac.createGain(); g.gain.value = vol; n.buffer = b; n.connect(g).connect(ac.destination); c.t0 = ac.currentTime - c.at; n.onended = () => { if (c.node === n) c.ended = true; }; n.start(0, c.at); };
    c.pause = () => { if (c.paused || c.ended) return; c.paused = true; if (c.node) { c.at = ac.currentTime - c.t0; const n = c.node; c.node = null; try { n.stop(); } catch (e) { /* not started */ } } };
    c.play = () => { if (c.paused) { c.paused = false; if (c.b) c.go(c.b); } return Promise.resolve(); };
    if (ac) load(src).then(b => { c.b = b; c.go(b); }).catch(() => { c.ended = true; }); else c.ended = true;
    return c;
  };
  T.prefetch = src => { if (ac && T.on) load(src); else fetch(src).catch(() => {}); };

  // ------------------------------------------------------------------ the screen
  /* [key, label, where, when it is shown] */
  const BTN = [
    ['l', i => i.mode === 'car' || i.gun ? 'SHOOT' : 'HIT', 'atk', i => (i.mode === 'foot' && !i.chute) || (i.mode === 'car' && i.gunner)],
    ['e', i => i.mode === 'car' ? 'GET OUT' : i.mode === 'plane' ? 'OUT' : 'USE', 'e', i => !i.chute && i.mode !== 'slam'],
    ['f', i => i.cop ? 'ARREST' : 'ACTION', 'f', i => i.mode === 'foot' && !i.chute],
    ['space', i => i.chute ? 'OPEN' : i.mode === 'car' ? 'DRIFT' : 'JUMP', 'sp', i => i.mode !== 'plane' && i.mode !== 'slam' && !i.boat],
    ['k', i => i.crouch ? 'STAND' : 'CROUCH', 'k', i => i.mode === 'foot' && !i.chute],
    ['q', () => 'WEAPON', 'q', i => i.mode === 'foot' && i.guns > 1 && !i.chute],
    ['r', () => 'RELOAD', 'r', i => i.mode === 'foot' && i.gun && !i.chute],
    ['shift', () => 'NITRO', 'k', i => i.mode === 'car' && i.nos],
    ['w', i => i.mode === 'plane' ? 'POWER +' : 'GAS', 'atk', i => i.mode === 'plane' || (i.mode === 'car' && i.pedals)],
    ['s', i => i.mode === 'plane' ? 'POWER -' : 'BRAKE', 'f', i => i.mode === 'plane' || (i.mode === 'car' && i.pedals)],
    ['a+d', () => 'SLAM', 'atk', i => i.mode === 'slam'],
  ];
  const MORE = [['4', 'Call Moose'], ['5', 'Call Rico'], ['6', 'Call Reyes'], ['c', 'Bring my car / crew in'], ['x', 'Garage'], ['g', 'Gang mission'], ['h', 'Call the Wardens'], ['b', 'Patrol car (Reyes)'], ['y', 'Restart side job'], ['z', 'Zoom (car)'], ['n', 'Next radio station'], ['u', 'Next song'], ['o', 'Radio off / on'], ['t', 'Driving style'], ['v', 'Sound off / on']];
  const els = {}; let more, extra, root, knob, base;
  function press(el, k) { /* pointer down and up on a button */
    let id = null, t0 = 0, late = 0; const let_go = () => { clearTimeout(late); late = 0; up(el.dataset.k || k); }; /* a very quick tap still lasts long enough for the game to see it */
    el.addEventListener('pointerdown', e => { e.preventDefault(); if (id != null) return; if (late) let_go(); t0 = performance.now(); id = e.pointerId; try { el.setPointerCapture(id); } catch (x) { /* gone */ } el.classList.add('dn'); down(el.dataset.k || k); });
    const off = e => { if (e.pointerId !== id) return; id = null; el.classList.remove('dn'); const w = 110 - (performance.now() - t0); if (w > 0) late = setTimeout(let_go, w); else let_go(); };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, off);
  }
  const tag = k => k === 'space' ? 'Space' : k === 'shift' ? 'Shift' : k === 'a+d' ? 'A+D' : k.toUpperCase();
  function build() {
    root = document.createElement('div'); root.id = 'touch';
    root.innerHTML = '<div id="t-zone"></div><div id="t-base"><i id="t-knob"></i></div><div id="t-btns"></div><div id="t-extra"></div><button id="t-pause">\u275a\u275a</button><button id="t-more">\u2022\u2022\u2022</button><div id="t-menu" class="hidden"></div>';
    document.body.appendChild(root); base = $('t-base'); knob = $('t-knob'); more = $('t-menu'); extra = $('t-extra');
    for (const b of BTN) { const el = document.createElement('button'); el.className = 'tb p-' + b[2] + ' hidden'; el.innerHTML = `<b></b><i>${tag(b[0])}</i>`; press(el, b[0]); $('t-btns').appendChild(el); els[b[0]] = { el, b, lab: el.firstChild, txt: '' }; }
    for (const [k, t] of MORE) { const el = document.createElement('button'); el.innerHTML = `<i>${k.toUpperCase()}</i>${t}`; el.addEventListener('click', () => { more.classList.add('hidden'); tap(k); }); more.appendChild(el); }
    $('t-pause').addEventListener('click', () => { more.classList.add('hidden'); tap('esc'); });
    $('t-more').addEventListener('click', () => more.classList.toggle('hidden'));
    // the joystick: put your thumb anywhere on the left side
    const Z = $('t-zone'); let id = null, cx = 0, cy = 0; const R = 52, P = T.pad;
    const move = e => { let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy); if (d > R * 1.5) { cx += dx / d * (d - R * 1.5); cy += dy / d * (d - R * 1.5); base.style.left = cx + 'px'; base.style.top = cy + 'px'; dx = e.clientX - cx; dy = e.clientY - cy; }
      const m = Math.min(1, Math.hypot(dx, dy) / R), a = Math.atan2(dy, dx); knob.style.transform = `translate(${Math.cos(a) * m * R}px, ${Math.sin(a) * m * R}px)`; P.m = m; P.on = m > 0.18; P.x = P.on ? Math.cos(a) * m : 0; P.y = P.on ? -Math.sin(a) * m : 0; };
    const end = e => { if (e && e.pointerId !== id) return; id = null; P.on = false; P.x = P.y = P.m = 0; knob.style.transform = ''; base.classList.remove('live'); base.style.left = base.style.top = ''; };
    T.letGo = () => { end(); for (const k of [...held]) up(k); for (const k in els) els[k].el.classList.remove('dn'); };
    Z.addEventListener('pointerdown', e => { e.preventDefault(); if (id != null) return; id = e.pointerId; try { Z.setPointerCapture(id); } catch (x) { /* gone */ } cx = e.clientX; cy = e.clientY; base.classList.add('live'); base.style.left = cx + 'px'; base.style.top = cy + 'px'; move(e); });
    Z.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) Z.addEventListener(n, end);
    // the pictures at the top: tap to play as him (again: side job), hold to call him to you
    document.querySelectorAll('#crew .cc').forEach((c, i) => { let t = 0, done = false;
      c.addEventListener('pointerdown', e => { e.preventDefault(); done = false; c.classList.add('dn'); t = setTimeout(() => { done = true; c.classList.remove('dn'); tap(String(i + 4)); }, 550); });
      c.addEventListener('pointerup', () => { c.classList.remove('dn'); clearTimeout(t); if (!done) tap(String(i + 1)); done = true; });
      c.addEventListener('pointercancel', () => { c.classList.remove('dn'); clearTimeout(t); done = true; }); });
    $('music-hint').textContent = '\u266a Tap for music';
    $('minimap').addEventListener('click', () => tap('m'));
    $('bigmap').addEventListener('click', e => { if (e.target.id !== 'bigmap-cv') tap('m'); });
    $('bigmap').querySelector('div').textContent = '\u2715 Close the map';
    $('cinebars').querySelector('span').textContent = 'Skip \u25b8\u25b8'; $('cinebars').querySelector('span').addEventListener('click', () => tap('space'));
    $('prompt').addEventListener('click', () => { const k = $('prompt').querySelector('.key'); if (k) { const n = k.textContent.trim().toLowerCase(); if (/^[a-z1-6]$/.test(n)) tap(n); } });
    // two fingers on the picture: zoom
    const cv = document.querySelector('#game canvas'); let pd = 0; const dist = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    cv.addEventListener('touchstart', e => { e.preventDefault(); if (e.targetTouches.length === 2) pd = dist(e); }, { passive: false });
    cv.addEventListener('touchmove', e => { e.preventDefault(); if (e.targetTouches.length !== 2) return; const d = dist(e); if (Math.abs(d - pd) > 22) { cv.dispatchEvent(new WheelEvent('wheel', { deltaY: d > pd ? -1 : 1, cancelable: true })); pd = d; } }, { passive: false });
    // no page zoom, no text menu, no scrolling except in lists
    for (const n of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(n, e => e.preventDefault());
    document.addEventListener('touchmove', e => { if (!e.target.closest || !e.target.closest('#menu-ui, .menu-panel, .menu-side, #name-in, .pause-card, #t-menu, input')) e.preventDefault(); }, { passive: false });
    // full screen, sideways (Android; an iPhone does it from the home screen icon)
    for (const b of ['btn-new', 'btn-new-yes', 'btn-continue', 'btn-free', 'btn-resume']) $(b).addEventListener('click', full);
    if (ios && !navigator.standalone && !/[?&]touch/.test(q)) { const p = document.createElement('p'); p.id = 't-tip'; p.textContent = 'Full screen: tap Share, then Add to Home Screen'; $('title').appendChild(p); }
    const turn = document.createElement('div'); turn.id = 'rotate'; turn.innerHTML = '<span>\u21bb</span><b>Turn your phone sideways</b>'; document.body.appendChild(turn);
    const G = () => window.__game, pause = () => { T.letGo(); const g = G(); if (g && g.touchInfo) { const i = g.touchInfo(); if (i.started && !i.paused && !i.menu) g.setPaused(true); } };
    document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); if (ac) ac.suspend(); if (window.Music && Music.hush) Music.hush(); } else if (ac) ac.resume().catch(() => {}); });
    const mq = matchMedia('(orientation: portrait)'), flip = () => { if (mq.matches) pause(); }; if (mq.addEventListener) mq.addEventListener('change', flip);
    fingers(); setInterval(refresh, 100);
  }
  /* A phone sends no "click" for a second finger, so with a thumb on the joystick no button would work.
     Every tap on a button is therefore made here, from the finger itself, and the phone's own click right after it is dropped. */
  function fingers() {
    const ON = '#t-more, #t-pause, #t-menu button, #minimap, #bigmap div, #prompt, #cinebars span, #title button, #pause button, #menu-ui button', at = new Map(); let last = -9999;
    const hit = e => e.target.closest && e.target.closest(ON);
    addEventListener('pointerdown', e => { const el = e.pointerType === 'touch' && hit(e); if (el) at.set(e.pointerId, { el, x: e.clientX, y: e.clientY }); }, true);
    addEventListener('pointercancel', e => at.delete(e.pointerId), true); /* the finger scrolled a list */
    addEventListener('pointerup', e => { const a = at.get(e.pointerId); at.delete(e.pointerId); if (!a || Math.hypot(e.clientX - a.x, e.clientY - a.y) > 14 || !a.el.isConnected) return; last = performance.now(); a.el.click(); });
    for (const n of ['mousedown', 'mouseup', 'click']) addEventListener(n, e => { if (e.isTrusted && performance.now() - last < 500) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  }
  function full() { const d = document.documentElement; if (document.fullscreenElement || !d.requestFullscreen) return; try { const p = d.requestFullscreen({ navigationUI: 'hide' }); if (p) p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {}); } catch (e) { /* not allowed */ } }
  let exSig = '';
  function refresh() { /* show the buttons that do something right now, and light up the one the game asks for */
    const g = window.__game; if (!g || !g.touchInfo) return; const i = T.info = g.touchInfo(), live = i.started && !i.paused && !i.menu && !i.cine && !i.map;
    if (root.classList.contains('live') !== live) { root.classList.toggle('live', live); if (!live) { T.letGo(); more.classList.add('hidden'); } }
    if (!live) return;
    document.body.classList.toggle('t-plane', i.mode === 'plane');
    const want = new Set(); for (const s of document.querySelectorAll('#prompt:not(.hidden) .key, #mission .key, #mission .hl')) { const n = s.textContent.trim().toLowerCase(); if (/^[a-z]$/.test(n)) want.add(n); }
    for (const k in els) { const E = els[k], show = !!E.b[3](i), t = E.b[1](i); if (E.show !== show) { E.show = show; E.el.classList.toggle('hidden', !show); if (!show && E.el.classList.contains('dn')) { E.el.classList.remove('dn'); up(k); } } if (t !== E.txt) { E.txt = t; E.lab.textContent = t; } E.el.classList.toggle('hot', show && want.has(k)); }
    const ex = [...want].filter(k => !(els[k] && els[k].show) && k !== 'm'), sig = ex.join(); /* a key with no button of its own right now */
    if (sig !== exSig) { exSig = sig; extra.innerHTML = ''; for (const k of ex) { const el = document.createElement('button'); el.className = 'tb hot'; el.dataset.k = k; el.innerHTML = `<b>${k.toUpperCase()}</b>`; press(el, k); extra.appendChild(el); } }
  }
  function start() { if (T.ready) return; T.ready = true; T.on = true; document.body.classList.add('touch'); if (ios) document.body.classList.add('ios'); build(); }
  T.boot = () => { /* called by the game when everything is there */
    if (T.on) start(); else addEventListener('touchstart', start, { once: true, passive: true }); /* a computer with a touch screen: from the first touch */
    for (const n of ['touchend', 'pointerup', 'keydown', 'click']) addEventListener(n, () => { if (T.on && window.WEB) unlock(); }, { passive: true, capture: true });
  };
  return T;
})();
