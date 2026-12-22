/* Background music and car radio. All songs are original, made for Breakout (files in the music folder).
   The game calls Music.tick() every frame with the name of the song that fits the moment. */
window.Music = (function () {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // ------------------------------------------------------------------ car radio
  const STATIONS = [
    { name: 'Harbor Rock', style: 'rock', songs: [['rock1', 'Steel and Gasoline'], ['rock2', 'Last Bridge Out']] },
    { name: 'Neon 88', style: 'synthwave', songs: [['synth1', 'Chrome Sunset'], ['synth2', 'Midnight Lanes']] },
    { name: 'Block Radio', style: 'hip-hop', songs: [['hip1', 'Corner Crown'], ['hip2', 'Cold Concrete']] },
    { name: 'Radio Sol', style: 'latin', songs: [['latin1', 'Fuego Lento'], ['latin2', 'Mercado']] },
    { name: 'Velvet FM', style: 'jazz and soul', songs: [['soul1', 'Smoke Rings'], ['soul2', 'Slow Honey']] },
    { name: 'Dust Road Radio', style: 'country', songs: [['road1', 'Two Lane Home'], ['road2', 'Porch Light']] },
  ];
  const isRadio = n => STATIONS.some(s => s.songs.some(q => q[0] === n));

  // ------------------------------------------------------------------ cutscenes: when one of these lines is spoken, the music changes
  const CUES = [
    // Missions 1 to 9
    ['I read your file. You didn\'t do what', 'suspense'], ['That cop... why did he help us', 'plan'], ['We need to find that cop', 'plan'], ['Are you two insane', 'plan'], ['We had to find you. Why did you help us', 'sad'],
    ['Hands where I can see them, big man', 'villain'], ['That\'s not mine! You just put that there', 'tragic'], ['Big guy! Run! I\'ll hold them off', 'panic'], ['Let go of me!', 'tragic'],
    ['Glad you both came. I\'ve got something', 'plan'], ['Twelve million dollars! Gone', 'villain'], ['Twelve million dollars, and every cent', 'hope'], ['Envelopes stuffed with cash', 'happy'],
    ['Cross is rattled', 'plan'], ['Whiskey. Leave the bottle', 'villain'], ['Well, well. The big man followed us', 'fight'], ['Six of my boys. With your bare hands', 'villain'], ['Harbor Bank refilled their vault', 'plan'],
    ['You had them, Voss. Both of them', 'villain'], ['(groaning) Okay! Okay', 'villain'], ['Voss. You brought my money', 'villain'], ['Five on one? That\'s not a fair fight', 'fight'], ['Twenty years, and you still punch', 'happy'],
    ['That was some fine driving, kid', 'plan'], ['Every dollar still inside', 'happy'], ['Wardens! Listen up', 'happy'],
    // the music turns in the middle of a scene
    ['(quietly) Captain? It\'s Dale', 'suspense'], ['I know everything that happens in my station', 'villain'], ['Hang on, Reyes. I\'m coming', 'panic'], ['Wait. Listen.', 'panic'], ['Maya. I\'ll come back for you. I promise', 'sad'], ['Big guy! Now! There\'s a car by the terminal', 'panic'],
    ['Sully works for Cross', 'villain'], ['No! You can\'t carry me and run', 'sad'], ['Reyes... those cars at the end of the street', 'panic'], ['That was the only proof', 'tragic'], ['you are sentenced to death', 'tragic'],
    ['No... Moose... Rico... I\'m so sorry', 'tragic'], ['Surprise.', 'title'], ['Sully pays double if the big man dies', 'panic'], ['We\'re down! All in one piece', 'happy'], ['Voss. Which house', 'suspense'],
  ];
  const plain = l => String(l || '').replace(/<[^>]+>/g, '');
  const cue = l => { const t = plain(l); for (const c of CUES) if (t.includes(c[0])) return c[1]; return null; };
  function guess(steps) { /* a scene nobody picked a song for: look at who talks and how they feel */
    const all = steps.filter(s => s.s).map(s => s.s).join(' '), n = {}; for (const s of steps) for (const k in s.f || {}) n[s.f[k]] = (n[s.f[k]] || 0) + 1;
    if ((n.sad || 0) + (n.cry || 0) >= 3) return 'sad'; if (/<b>(Captain Cross|Sgt\. Cross|Voss|Viper|Salazar|Sully)/.test(all)) return 'villain';
    if ((n.happy || 0) + (n.laugh || 0) >= 3) return 'happy'; if (/\(whispering\)/.test(all)) return 'suspense'; return 'plan';
  }
  function sceneSong(S) { /* the song for the cutscene S at the step it has reached */
    if (S.musI === S.i) return S.mus; const st = S.def.steps, first = S.musI == null;
    if (first) { S.mus = S.def.mus || null; if (!S.mus) for (const s of st.slice(0, 4)) if (s.s && cue(s.s)) { S.mus = cue(s.s); break; } if (!S.mus) S.mus = guess(st); }
    for (let i = first ? 0 : S.musI + 1; i <= S.i && st[i]; i++) S.mus = st[i].mus || (st[i].s && cue(st[i].s)) || S.mus;
    S.musI = S.i; return S.mus;
  }

  // ------------------------------------------------------------------ player: cross-fades between songs, background songs loop
  const EXT = window.WEB && !document.createElement('audio').canPlayType('audio/ogg; codecs="opus"') ? '.m4a' : '.ogg'; /* older iPhones */
  /* phones: a player only works if a tap opened it, so four players are opened by the first tap and shared by all songs */
  let slots = null; const posOf = {}, phone = () => window.WEB && window.TOUCH && TOUCH.on;
  const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
  function unlock(ac) { for (const n in pool) { pool[n].el.pause(); delete pool[n]; }
    slots = [0, 1, 2, 3].map(() => { const el = new Audio(SILENT), g = ac.createGain(); g.gain.value = 0; ac.createMediaElementSource(el).connect(g).connect(ac.destination); const p = el.play(); if (p) p.catch(() => {}); return { el, gain: g, q: null }; }); blocked = 0; waiting = false; cur = null; }
  function hush() { for (const n in pool) pool[n].el.pause(); }
  const loud = (q, v) => { if (q.slot) q.slot.gain.gain.value = v; else q.el.volume = v; };
  function borrow(name) { const s = slots.slice().sort((a, b) => (a.q ? a.q.g * 1e6 + a.q.last : -1e9) - (b.q ? b.q.g * 1e6 + b.q.last : -1e9))[0];
    if (s.q) { posOf[s.q.name] = s.el.currentTime; delete pool[s.q.name]; } const el = s.el; s.gain.gain.value = 0; el.pause(); el.loop = !isRadio(name) && !n0(name);
    const q = s.q = pool[name] = { name, el, slot: s, g: 0, last: name in posOf ? clock - 10 : -99, bad: false }; el.onerror = () => { if (s.q === q) q.bad = true; }; el.onended = () => { if (s.q === q && cur === name && onEnd) onEnd(name); };
    el.src = 'music/' + name + EXT; const at = posOf[name]; if (at > 0) el.addEventListener('loadedmetadata', () => { if (s.q === q && q.last > 0 && !q.zero) el.currentTime = at; }, { once: true }); return q; }
  const pool = {}, FADE = 1.3; let cur = null, blocked = 0, onEnd = null, clock = 0, waiting = false;
  function get(name) {
    if (pool[name]) return pool[name];
    if (slots) return borrow(name);
    const el = new Audio('music/' + name + EXT); el.preload = 'auto'; el.loop = !isRadio(name) && !n0(name); el.volume = 0;
    const q = pool[name] = { name, el, g: 0, last: -99, bad: false };
    el.addEventListener('error', () => { q.bad = true; }); el.addEventListener('ended', () => { if (cur === name && onEnd) onEnd(name); }); return q;
  }
  function run(q) { if (phone() && !slots) { waiting = true; return; } const p = q.el.play(); if (p && p.then) p.then(() => { waiting = false; }, e => { if (e && e.name === 'NotAllowedError') { blocked = clock + 0.5; waiting = true; } }); } /* browsers only allow sound after the first click or key */
  function tick(dt, want, vol, duck) {
    clock += dt; duckG += clamp((duck ? 0.42 : 1) - duckG, -dt * 3, dt * 1.2);
    if (want !== cur) { cur = want; if (want) { const q = get(want); if (n0(want) || clock - q.last > 45) { if (!q.start) try { q.el.currentTime = 0; } catch (e) { /* not loaded yet */ } } q.start = 0; } }
    for (const n in pool) { const q = pool[n], on = n === cur && vol > 0;
      q.g = clamp(q.g + (on ? dt / (n0(n) ? 0.05 : FADE) : -dt / FADE), 0, 1);
      if (on && q.el.paused && !q.el.ended && !q.bad && clock > blocked) run(q);
      if (q.g > 0) { loud(q, clamp(vol * q.g * q.g * (3 - 2 * q.g) * duckG, 0, 1)); q.last = clock; } else if (!q.el.paused) { loud(q, 0); q.el.pause(); } }
  }
  let duckG = 1; const n0 = n => n === 'win' || n === 'lose' || n === 'buy'; /* these always start from the beginning; the others go on where they were */
  function restart(name) { const q = get(name); q.zero = true; try { q.el.currentTime = 0; } catch (e) { /* not loaded yet */ } q.last = clock; }
  function tuneIn(name) { const q = get(name); q.start = 1; const go = () => { if (q.el.duration > 20 && isFinite(q.el.duration)) q.el.currentTime = Math.random() * q.el.duration * 0.6; }; if (q.el.readyState >= 1) go(); else q.el.addEventListener('loadedmetadata', go, { once: true }); } /* a station was already playing before you switched to it */
  return { STATIONS, CUES, cue, guess, sceneSong, unlock, hush, tick, restart, tuneIn, isRadio, get now() { return cur; }, get waiting() { return waiting; }, get pool() { return pool; }, set onEnd(f) { onEnd = f; } };
})();
