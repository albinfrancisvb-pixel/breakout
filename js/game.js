/* Harbor City - an open world city sandbox.
   Plain JavaScript + three.js (lib/three.min.js). No build step: open index.html.
   Characters: farmer-woman.glb and mechanic.glb (3D models, recolored outfits). Cars: our own low-poly 3D cars built in code. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------------------------------------------------------------- city layout
const ROADS = [-180, -120, -60, 0, 60, 120, 180];
const BLOCKS = [-150, -90, -30, 30, 90, 150];
const RHW = 6, LANE = 2.8, EDGE = 204, RING = 22.5;
const SPECIAL = { '-90,90': 'park', '-30,-30': 'plaza', '90,-90': 'lot', '-150,-150': 'police', '150,-150': 'hospital', '150,90': 'respray', '90,150': 'lockup', '-30,150': 'alley', '30,-90': 'bank', '150,30': 'factory' };
/* diners and clothes shops spread over the districts; each takes the south-west lot of a normal block */
const SHOP_AT = { '-150,30': 'diner', '30,90': 'diner', '150,-30': 'diner', '-90,-150': 'diner', '-30,-90': 'threads', '90,30': 'threads', '-150,150': 'threads', '150,150': 'threads', '-90,-30': 'diner', '30,30': 'threads', '-30,90': 'cars', '90,-30': 'cars', '-150,-90': 'cars', '-90,30': 'bar', '-150,-30': 'guns', '30,-150': 'guns', '90,90': 'guns', '-90,-90': 'safe', '-150,90': 'club' };
const SHOPS = { diners: [], threads: [], cars: [], guns: [], safe: [], club: [] };
const PLACES = {
  hospital: { x: 150, z: -126 }, police: { x: -150, z: -126 }, vee: { x: -30, z: -40 },
  respray: { x: 150, z: 70 }, lockup: { x: 90, z: 130 }, m10: { x: -132, z: -127.5 }, m11: { x: 42, z: 199 }, m12: { x: 47, z: 199.5 }, m13: { x: 90, z: 125.5 }, m14: { x: -144, z: -127 }, m15: { x: 60, z: -221 }, m16: { x: 84, z: 125.5 }, m17: { x: 24, z: -221 }, m8: { x: -78, z: 127.5 }, park: { x: -90, z: 90 }, factory: { x: 150, z: 50 },
};
const PIER = { x: 42, hw: 2, z0: 203, z1: 226 }; /* the marina pier at the south docks */
const MARINA = { slip: { x: 38.2, z: 219 }, walk: { x: 41.1, z: 219 } };
/* the container ship anchored off the south docks (Mission 12): you walk on its deck at ground height */
const SHIP = { x0: -150, x1: -70, z0: 283, z1: 301, cz: 292, cont: [] };
SHIP.ladderW = { x: -100, z: SHIP.z0 - 1.3 }; SHIP.ladderD = { x: -100, z: SHIP.z0 + 1.1 };
/* the airport on reclaimed land north of the city (Mission 14 on). The road in from the city crosses the sea wall at x = 0 */
const AIRPORT = { x0: -176, x1: 176, z0: -302, z1: -211.5, z0b: 0, front: -218, term: -233, tower: { x: -20, z: -232 }, hangar: { x: -110, z: -233 }, apron0: -242, apron1: -264, rw: -280, rwx0: -165, rwx1: 165, jet: { x: -104, z: -252 }, gap: 6.4 };
/* Port Sable: the town up the coast where Cross sent Lena and Maya (Missions 16 and 17). It sits far out over the sea to the north: you fly there.
   Streets every 50 m, an airstrip along its east side. */
const PS = { cx: 0, cz: -3200, x0: -118, x1: 164, z0: -3318, z1: -3082, offs: [-100, -50, 0, 50, 100], blocks: [-75, -25, 25, 75], rw: { x: 142, z0: -3300, z1: -3100 } };
const PS_POLICE = { x: 83.5, z: PS.cz + 92.6 }; /* Port Sable police station door, on Harbor Row */
const PS_STREETS = [{ n: 'North Road', z: -3300 }, { n: 'Lantern Street', z: -3250 }, { n: 'Market Street', z: -3200 }, { n: 'Mill Street', z: -3150 }, { n: 'Harbor Row', z: -3100 },
  { n: 'West Avenue', x: -100 }, { n: 'Bell Avenue', x: -50 }, { n: 'Center Avenue', x: 0 }, { n: 'Rose Avenue', x: 50 }, { n: 'East Avenue', x: 100 }];
const inPS = p => p.z < -700;
const ISLE = { x0: 480, x1: 640, z0: -235, z1: -5, rw: { x: 615, z0: -220, z1: -20 }, door: { x: 520, z: -178.4 }, dock: { x: 484, z: -60 }, gate: { x: 575, z: -150 } }; /* Blackrock: the prison island east of the city */
const inIsle = p => p.x > ISLE.x0 - 30 && p.x < ISLE.x1 + 30 && p.z > ISLE.z0 - 30 && p.z < ISLE.z1 + 30;
const COURT_DOOR = { x: -30, z: -51.4 }, COURT_O = { x: 530, z: 430 }; /* the courthouse on the plaza, and its courtroom interior */
const PS_BAR = { door: null }, PS_RING = { x: 122, z: -3200 + 40 }; /* Port Sable: the Salty Gull's door (set when the town is built), and where the wrestling ring goes up (the airstrip apron) */
function psStreet(x, z) { let best = null, bd = 9; for (const s of PS_STREETS) { const d = s.z != null ? Math.abs(z - s.z) : Math.abs(x - s.x); if (d < bd && x > -112 && x < 112 && z > -3312 && z < -3088) { bd = d; best = s.n; } } return best; }
const inAirport = p => p.x > AIRPORT.x0 && p.x < AIRPORT.x1 && p.z > AIRPORT.z0 && p.z < AIRPORT.z1;
const DOCKS = [{ boat: MARINA.slip, walk: MARINA.walk, ang: 0 }, { boat: SHIP.ladderW, walk: SHIP.ladderD, ang: Math.PI / 2 }];
function areaName(x, z) {
  if (inIsle({ x, z })) return 'Blackrock Island';
  if (z < -700) { if (x > 112 && z > PS.z0 && z < PS.z1) return 'Port Sable airstrip'; const st = psStreet(x, z); return st ? 'Port Sable, ' + st : (x > PS.x0 && x < PS.x1 && z > PS.z0 && z < PS.z1 ? 'Port Sable' : 'Open sea'); }
  if ((Math.abs(x) > EDGE + 6 || Math.abs(z) > EDGE + 6) && !(z < -206 && z > AIRPORT.z0 && x > AIRPORT.x0 && x < AIRPORT.x1)) return 'Harbor waters';
  if (z < -206 && x > AIRPORT.x0 - 4 && x < AIRPORT.x1 + 4) return 'Airport';
  if (Math.abs(x) < 90 && Math.abs(z) < 90) return 'Downtown';
  if (z > 90) return x < -90 ? 'Greenway' : 'The Docks';
  if (z < -90) return 'Northside';
  return x < 0 ? 'Westend' : 'Eastgate';
}

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
const TOUCH = window.TOUCH || { on: false, phone: false, pad: { on: false }, text: h => h, card: r => r }, PAD = TOUCH.pad, PHONE = TOUCH.phone; /* js/touch.js: phone controls */
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(innerWidth, innerHeight);
$('game').appendChild(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
// fixed camera from above (orthographic, matching the isometric car sprites so cars sit on the road)
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1600);
let viewSize = 36;
function setView(v) { viewSize = v; const a = innerWidth / innerHeight; camera.left = -v * a / 2; camera.right = v * a / 2; camera.top = v / 2; camera.bottom = -v / 2; camera.updateProjectionMatrix(); }
setView(viewSize);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); setView(viewSize); });
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
{ // sunset sky
  const c = canvas(4, 256), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#3b5fa8'); g.addColorStop(0.5, '#a98bc4'); g.addColorStop(0.75, '#ffb38a'); g.addColorStop(1, '#ffd9a8');
  x.fillStyle = g; x.fillRect(0, 0, 4, 256); scene.background = new THREE.CanvasTexture(c);
}
scene.fog = new THREE.Fog(0xe8b9a0, 420, 900);
const hemi = new THREE.HemisphereLight(0xdfe8ff, 0x6a5a50, 0.8); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd6a8, 0.4); sun.position.set(-120, 90, 60); scene.add(sun); // soft fill, no shadows
const sunSh = new THREE.DirectionalLight(0xfff0d8, 0.45); sunSh.castShadow = true; scene.add(sunSh, sunSh.target); // the moving sun: casts light, soft shadows
sunSh.shadow.mapSize.set(PHONE ? 1024 : 2048, PHONE ? 1024 : 2048); Object.assign(sunSh.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 1, far: 600 }); sunSh.shadow.bias = -0.0006; sunSh.shadow.normalBias = 0.04; sunSh.shadow.radius = 3;
const nightMats = [], SPR_TINT = new THREE.Color(1, 1, 1); // building windows that glow at night; colour applied to people at night

// ---------------------------------------------------------------- colliders
const boxes = []; // {x0,x1,z0,z1,h}
const CELL = 10, grid = new Map();
function addBox(x, z, w, d, h = 30) { boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h }); }
function addCircle(x, z, r) { const k = Math.floor(x / CELL) + ',' + Math.floor(z / CELL); if (!grid.has(k)) grid.set(k, []); grid.get(k).push({ x, z, r }); }
function resolveStatic(p, r) {
  let hit = false;
  const cx = Math.floor(p.x / CELL), cz = Math.floor(p.z / CELL);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const arr = grid.get((cx + i) + ',' + (cz + j)); if (!arr) continue;
    for (const c of arr) { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = r + c.r; if (d < m && d > 1e-4) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; hit = true; } }
  }
  for (const b of boxes) {
    if (p.x < b.x0 - r || p.x > b.x1 + r || p.z < b.z0 - r || p.z > b.z1 + r) continue;
    const qx = clamp(p.x, b.x0, b.x1), qz = clamp(p.z, b.z0, b.z1), dx = p.x - qx, dz = p.z - qz, d = Math.hypot(dx, dz);
    if (d < r) {
      if (d > 1e-4) { p.x = qx + dx / d * r; p.z = qz + dz / d * r; }
      else { const o = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], mi = o.indexOf(Math.min(...o)); if (mi === 0) p.x = b.x0 - r; else if (mi === 1) p.x = b.x1 + r; else if (mi === 2) p.z = b.z0 - r; else p.z = b.z1 + r; }
      hit = true;
    }
  }
  if (p.z > SHIP.z0 - 1.5 && p.z < SHIP.z1 + 1.5 && p.x > SHIP.x0 - 1.5 && p.x < SHIP.x1 + 1.5) { /* on the ship's deck */ const nx = clamp(p.x, SHIP.x0 + 0.5, SHIP.x1 - 0.5), nz = clamp(p.z, SHIP.z0 + 0.5, SHIP.z1 - 0.5); if (nx !== p.x || nz !== p.z) hit = true; p.x = nx; p.z = nz; }
  else if (p.z > EDGE && p.z < PIER.z1 + 2 && Math.abs(p.x - PIER.x) < PIER.hw && Math.abs(p.x) < EDGE) { /* out on the marina pier */ p.x = clamp(p.x, PIER.x - PIER.hw + 0.45, PIER.x + PIER.hw - 0.45); if (p.z > PIER.z1 - 0.4) { p.z = PIER.z1 - 0.4; hit = true; } }
  else if (p.z < -EDGE && p.z > AIRPORT.z0 - 6 && p.x > AIRPORT.x0 - 6 && p.x < AIRPORT.x1 + 6 && Math.abs(p.x) <= EDGE + 6) { /* the airport, and the road through the sea wall */ const A = AIRPORT, gap = Math.abs(p.x) < A.gap;
    if (p.z >= A.z1 && !gap) { if (p.z > (A.z1 - EDGE) / 2) p.z = -EDGE; else p.z = A.z1; hit = true; }
    if (p.z < A.z1) { const nx = clamp(p.x, A.x0 + 0.6, A.x1 - 0.6), nz = Math.max(p.z, A.z0 + 0.6); if (nx !== p.x || nz !== p.z) hit = true; p.x = nx; p.z = nz; } else if (gap) { const nx = clamp(p.x, -A.gap, A.gap); if (nx !== p.x) hit = true; p.x = nx; } }
  else if (p.z < -700) { /* Port Sable */ const nx = clamp(p.x, PS.x0 + 0.6, PS.x1 - 0.6), nz = clamp(p.z, PS.z0 + 0.6, PS.z1 - 0.6); if (nx !== p.x || nz !== p.z) hit = true; p.x = nx; p.z = nz; }
  else if (inIsle(p)) { /* Blackrock island */ const nx = clamp(p.x, ISLE.x0 + 0.6, ISLE.x1 - 0.6), nz = clamp(p.z, ISLE.z0 + 0.6, ISLE.z1 - 0.6); if (nx !== p.x || nz !== p.z) hit = true; p.x = nx; p.z = nz; }
  else if ((Math.abs(p.x) > EDGE || Math.abs(p.z) > EDGE) && !(p.x > 280 && p.z > 280)) { /* the bank interior lives outside the city */ p.x = clamp(p.x, -EDGE, EDGE); p.z = clamp(p.z, -EDGE, EDGE); hit = true; }
  return hit;
}
const wakeFoam = [], wakeGeo = new THREE.PlaneGeometry(1, 1); wakeGeo.rotateX(-Math.PI / 2);
function wakeAdd(v, dt) {
  v.wakeAcc = (v.wakeAcc || 0) + dt * (8 + Math.abs(v.speed) * 0.9); if (v.air) return;
  while (v.wakeAcc > 1) { v.wakeAcc -= 1; if (wakeFoam.length > 160) { const o = wakeFoam.shift(); scene.remove(o.m); o.m.material.dispose(); }
    const fx = Math.sin(v.angle), fz = Math.cos(v.angle), sp = Math.abs(v.speed), k = Math.random();
    const kind = k < 0.45 ? 0 : k < 0.72 ? 1 : -1; /* 0: churn straight behind the motor, 1/-1: the two arms of the V wake */
    const sx = v.pos.x - fx * 2.8 + fz * kind * 0.8, sz = v.pos.z - fz * 2.8 - fx * kind * 0.8;
    const m = new THREE.Mesh(wakeGeo, new THREE.MeshBasicMaterial({ map: softTex, color: 0xffffff, transparent: true, opacity: kind === 0 ? 0.75 : 0.5, depthWrite: false }));
    m.renderOrder = -150; m.position.set(sx, WATER_Y + 0.05, sz); m.rotation.y = v.angle; scene.add(m);
    const back = kind === 0 ? sp * 0.45 : sp * 0.12, out = kind === 0 ? rand(-0.4, 0.4) : kind * (1.2 + sp * 0.08);
    wakeFoam.push({ m, t: 0, life: kind === 0 ? 1.6 : 2.6, vx: -fx * back + fz * out, vz: -fz * back - fx * out, w: kind === 0 ? 1.1 : 0.6, grow: kind === 0 ? 1.8 : 2.6, kind });
  }
}
function wakeTick(dt) {
  for (let i = wakeFoam.length - 1; i >= 0; i--) { const f = wakeFoam[i]; f.t += dt; const k = f.t / f.life;
    if (k >= 1) { scene.remove(f.m); f.m.material.dispose(); wakeFoam.splice(i, 1); continue; }
    f.vx *= Math.pow(0.55, dt); f.vz *= Math.pow(0.55, dt); f.m.position.x += f.vx * dt; f.m.position.z += f.vz * dt; f.m.position.y = WATER_Y + 0.06 + waveH(f.m.position.x, f.m.position.z, now);
    const sc = f.w * (1 + k * f.grow); f.m.scale.set(sc * (f.kind ? 0.7 : 1), 1, sc * (f.kind ? 1.6 : 1.3)); f.m.material.opacity = (f.kind === 0 ? 0.75 : 0.5) * (1 - k) * (1 - k * 0.3);
  }
}
function waterClamp(v) { /* boats stay on the water: off the land, off the pier, inside the harbour */
  const p = v.pos, r = v.radius, L = 211 + r; let hit = false;
  if (Math.abs(p.x) < L && Math.abs(p.z) < L) { const o = [L - p.x, p.x + L, L - p.z, p.z + L], mi = o.indexOf(Math.min(...o)); if (mi === 0) p.x = L; else if (mi === 1) p.x = -L; else if (mi === 2) p.z = L; else p.z = -L; hit = true; }
  const x0 = PIER.x - PIER.hw - r * 0.8, x1 = PIER.x + PIER.hw + r * 0.8, z1 = PIER.z1 + r * 0.8;
  if (p.z > 200 && p.z < z1 && p.x > x0 && p.x < x1) { const o = [p.x - x0, x1 - p.x, z1 - p.z], mi = o.indexOf(Math.min(...o)); if (mi === 0) p.x = x0; else if (mi === 1) p.x = x1; else p.z = z1; hit = true; }
  { const x0 = SHIP.x0 - r * 0.8, x1 = SHIP.x1 + 10 + r * 0.8, z0 = SHIP.z0 - r * 0.8, z1 = SHIP.z1 + r * 0.8; if (p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1) { const o = [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z], mi = o.indexOf(Math.min(...o)); if (mi === 0) p.x = x0; else if (mi === 1) p.x = x1; else if (mi === 2) p.z = z0; else p.z = z1; hit = true; } }
  { const A = AIRPORT, x0 = A.x0 - r - 1.5, x1 = A.x1 + r + 1.5, z0 = A.z0 - r - 1.5; if (p.x > x0 && p.x < x1 && p.z > z0 && p.z < -205) { const o = [p.x - x0, x1 - p.x, p.z - z0], mi = o.indexOf(Math.min(...o)); if (mi === 0) p.x = x0; else if (mi === 1) p.x = x1; else p.z = z0; hit = true; } }
  if (p.x > 215 && p.z > 215) { /* the far south-east corner: the building interiors sit out there */ if (p.x - 215 < p.z - 215) p.x = 215; else p.z = 215; hit = true; }
  if (Math.abs(p.x) > 262 || Math.abs(p.z) > 340) { p.x = clamp(p.x, -262, 262); p.z = clamp(p.z, -340, 340); hit = true; }
  return hit;
}
function segBlocked(ax, az, bx, bz) { // 2D line of sight vs buildings
  for (const b of boxes) {
    let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az; let ok = true;
    for (const [p, q] of [[-dx, ax - b.x0], [dx, b.x1 - ax], [-dz, az - b.z0], [dz, b.z1 - az]]) {
      if (p === 0) { if (q < 0) { ok = false; break; } continue; }
      const t = q / p; if (p < 0) { if (t > t1) { ok = false; break; } if (t > t0) t0 = t; } else { if (t < t0) { ok = false; break; } if (t < t1) t1 = t; }
    }
    if (ok && t0 <= t1) return true;
  }
  return false;
}
function rayBoxes(o, d, maxT) { // 3D ray vs building boxes, returns nearest t
  let best = maxT;
  for (const b of boxes) {
    let t0 = 0, t1 = best;
    const lo = [b.x0, 0, b.z0], hi = [b.x1, b.h, b.z1], oo = [o.x, o.y, o.z], dd = [d.x, d.y, d.z];
    let ok = true;
    for (let a = 0; a < 3; a++) {
      if (Math.abs(dd[a]) < 1e-8) { if (oo[a] < lo[a] || oo[a] > hi[a]) { ok = false; break; } continue; }
      let ta = (lo[a] - oo[a]) / dd[a], tb = (hi[a] - oo[a]) / dd[a]; if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) { ok = false; break; }
    }
    if (ok && t0 < best) best = t0;
  }
  return best;
}

// ---------------------------------------------------------------- textures
function ctex(cv, rx = 1, ry = 1) { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t; }
function noiseFill(x, w, h, base, amt) { x.fillStyle = base; x.fillRect(0, 0, w, h); for (let i = 0; i < w * h / 6; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * amt})`; x.fillRect(Math.random() * w, Math.random() * h, 1, 1); } }
const roadCv = (() => { const c = canvas(128, 128), x = c.getContext('2d'); noiseFill(x, 128, 128, '#3a3b40', 0.12);
  x.fillStyle = '#e8c84a'; x.fillRect(0, 62, 128, 2); x.fillRect(0, 66, 128, 2); // double yellow
  x.fillStyle = '#ddd'; x.fillRect(0, 4, 128, 2); x.fillRect(0, 122, 128, 2);
  for (const y of [33, 95]) for (let i = 0; i < 128; i += 32) x.fillRect(i, y, 16, 2); return c; })();
const roadCvV = (() => { const c = canvas(128, 128), x = c.getContext('2d'); x.translate(64, 64); x.rotate(Math.PI / 2); x.drawImage(roadCv, -64, -64); return c; })();
const interCv = (() => { const c = canvas(128, 128), x = c.getContext('2d'); noiseFill(x, 128, 128, '#3a3b40', 0.12); x.fillStyle = '#e6e6e6';
  for (let i = 8; i < 120; i += 10) { x.fillRect(i, 2, 6, 14); x.fillRect(i, 112, 6, 14); x.fillRect(2, i, 14, 6); x.fillRect(112, i, 14, 6); } return c; })();
const walkCv = (() => { const c = canvas(64, 64), x = c.getContext('2d'); noiseFill(x, 64, 64, '#a8a6a2', 0.1); x.strokeStyle = '#8f8d8a'; x.lineWidth = 1; for (let i = 0; i <= 64; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 64); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(64, i); x.stroke(); } return c; })();
const grassCv = (() => { const c = canvas(64, 64), x = c.getContext('2d'); noiseFill(x, 64, 64, '#5f9a48', 0.18); return c; })();
const lotCv = (() => { const c = canvas(128, 128), x = c.getContext('2d'); noiseFill(x, 128, 128, '#45464b', 0.1); x.fillStyle = '#ddd'; for (let i = 0; i < 128; i += 21) { x.fillRect(i, 0, 2, 40); x.fillRect(i, 88, 2, 40); } return c; })();
const tileCv = (() => { const c = canvas(64, 64), x = c.getContext('2d'); noiseFill(x, 64, 64, '#c9b89a', 0.08); x.fillStyle = '#b5a384'; for (let i = 0; i < 64; i += 8) for (let j = 0; j < 64; j += 8) if ((i + j) % 16 === 0) x.fillRect(i, j, 8, 8); return c; })();
// facades: [wall, window lit, window dark, frame]
const FACADES = [
  ['#5d7fa8', '#bfe0ff', '#3a5a80', '#2a3c55'], ['#a8573f', '#ffe2a8', '#4a3a3a', '#7a3a2a'], ['#c8c2b4', '#ffe8b0', '#56606e', '#9a948a'],
  ['#3d4a5a', '#ffd27a', '#26303c', '#1e2630'], ['#d9cfa8', '#9ad0ff', '#5a6a7a', '#b0a682'], ['#6a8a7a', '#e0fff0', '#3a5a4a', '#4a6a5a'], ['#8a6a9a', '#ffd0f0', '#4a3a5a', '#5a4a6a'],
].map(([wall, lit, dark, frame], idx) => {
  const c = canvas(64, 64), x = c.getContext('2d'); noiseFill(x, 64, 64, wall, 0.08);
  const e = canvas(64, 64), ex = e.getContext('2d'); ex.fillStyle = '#000'; ex.fillRect(0, 0, 64, 64); // night glow: lit windows plus some that switch on after dark
  const glass = idx === 0 || idx === 3;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    x.fillStyle = frame; x.fillRect(i * 16 + 2, j * 16 + 3, glass ? 14 : 10, 11);
    const r = Math.random(); x.fillStyle = r < 0.3 ? lit : dark; x.fillRect(i * 16 + 3, j * 16 + 4, glass ? 12 : 8, 9);
    if (r < 0.55) { ex.fillStyle = pick(['#ffd88a', '#ffe6b0', '#fff0d0', '#bfe0ff']); ex.fillRect(i * 16 + 3, j * 16 + 4, glass ? 12 : 8, 9); }
    x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(i * 16 + 3, j * 16 + 4, 2, 9);
  }
  c.glow = e; return c;
});
const roofCv = (() => { const c = canvas(64, 64), x = c.getContext('2d'); noiseFill(x, 64, 64, '#55565a', 0.15); x.fillStyle = '#6a6b70'; x.fillRect(10, 10, 14, 10); x.fillRect(40, 34, 12, 16); return c; })();
const SIGNS = [['NOODLES', '#ff4fa0'], ['24/7', '#3affc8'], ['ARCADE', '#ffd23a'], ['HOTEL', '#6ab8ff'], ['PIZZA', '#ff7a3a'], ['BAR', '#c86bff'], ['TACOS', '#9aff4a'], ['RADIO', '#ff3a3a'], ['GYM', '#3ad0ff'], ['CAFE', '#ffe08a']];
function signTex(text, col) {
  const c = canvas(256, 64), x = c.getContext('2d'); x.fillStyle = '#111a'; x.fillRect(0, 0, 256, 64);
  x.font = 'bold 44px Arial Black, Arial'; { const w = x.measureText(text).width; if (w > 236) x.font = `bold ${Math.floor(44 * 236 / w)}px Arial Black, Arial`; } /* long names shrink to fit the board */ x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = col; x.shadowBlur = 14; x.fillStyle = col; x.fillText(text, 128, 34); x.shadowBlur = 0; x.fillStyle = '#fff'; x.globalAlpha = 0.5; x.fillText(text, 128, 34);
  return new THREE.CanvasTexture(c);
}

// ---------------------------------------------------------------- build city
const lampSpots = [], treeSpots = [], parkedSpots = []; let lampHeads = null;
// ---------------------------------------------------------------- water: rolling waves, sky reflection, sun glints
const WATER_Y = -1.6;
function waveH(x, z, t) { /* the same sum of waves runs in the water shader */
  return 0.17 * Math.sin(0.21 * x + 0.9 * t) + 0.12 * Math.sin(0.13 * x + 0.17 * z + 1.3 * t) + 0.07 * Math.sin(0.43 * (0.6 * x - 0.8 * z) + 2.1 * t) + 0.04 * Math.sin(0.9 * (0.2 * x + 0.98 * z) + 3.0 * t);
}
const waterMat = new THREE.ShaderMaterial({
  fog: true, depthWrite: false,
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uT: { value: 0 }, uSunDir: { value: new THREE.Vector3(0.3, 0.8, 0.4).normalize() }, uSunI: { value: 1 }, uDay: { value: 1 },
    uSky: { value: new THREE.Color(0xa8c8f0) }, uDeep: { value: new THREE.Color(0x1f4f80) }, uShallow: { value: new THREE.Color(0x3f86b8) } }]),
  vertexShader: `uniform float uT; varying vec3 vW; varying vec3 vN; varying float vH;
    #include <fog_pars_vertex>
    float wv(vec2 p, float t) { return 0.17 * sin(0.21 * p.x + 0.9 * t) + 0.12 * sin(0.13 * p.x + 0.17 * p.y + 1.3 * t) + 0.07 * sin(0.43 * (0.6 * p.x - 0.8 * p.y) + 2.1 * t) + 0.04 * sin(0.9 * (0.2 * p.x + 0.98 * p.y) + 3.0 * t); }
    void main() { vec4 w = modelMatrix * vec4(position, 1.0); vec2 p = w.xz; float h = wv(p, uT);
      float e = 0.35; float hx = wv(p + vec2(e, 0.0), uT) - wv(p - vec2(e, 0.0), uT), hz = wv(p + vec2(0.0, e), uT) - wv(p - vec2(0.0, e), uT);
      vN = normalize(vec3(-hx / (2.0 * e), 1.0, -hz / (2.0 * e))); w.y += h; vH = h; vW = w.xyz;
      vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: `uniform float uT; uniform vec3 uSunDir; uniform float uSunI; uniform float uDay; uniform vec3 uSky; uniform vec3 uDeep; uniform vec3 uShallow; varying vec3 vW; varying vec3 vN; varying float vH;
    #include <fog_pars_fragment>
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      vec2 q = vW.xz; float r1 = noise(q * 0.9 + vec2(uT * 0.6, uT * 0.3)) - 0.5, r2 = noise(q * 2.1 - vec2(uT * 0.4, -uT * 0.7)) - 0.5;
      vec3 n = normalize(vN + vec3(r1 * 0.35 + r2 * 0.2, 0.0, r2 * 0.35 - r1 * 0.2));
      vec3 V = normalize(cameraPosition - vW); float fres = pow(1.0 - max(dot(n, V), 0.0), 3.0) * 0.85 + 0.12;
      vec3 base = mix(uDeep, uShallow, clamp(vH * 1.6 + 0.45, 0.0, 1.0));
      vec3 col = mix(base, uSky, fres);
      float sp = pow(max(dot(reflect(-uSunDir, n), V), 0.0), 90.0) * uSunI * 1.6;
      float glint = step(0.985, noise(q * 6.0 + uT * 1.7)) * uSunI * 0.6 * (0.5 + 0.5 * sin(uT * 9.0 + q.x));
      float foam = smoothstep(0.24, 0.36, vH + r1 * 0.12) * 0.35;
      col += vec3(1.0, 0.95, 0.85) * (sp + glint) + vec3(foam);
      col *= mix(0.35, 1.0, uDay);
      gl_FragColor = vec4(col, 1.0);
      #include <fog_fragment>
    }`,
});
let waveMesh = null;
(function buildCity() {
  // ground layers draw first and write no depth, so upright car and people sprites are never cut off by the road
  const flat = (w, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); mat.depthWrite = false; m.renderOrder = -10 + Math.round(y * 100); m.receiveShadow = true; scene.add(m); return m; };
  flat(420, 420, new THREE.MeshLambertMaterial({ map: ctex(walkCv, 105, 105) }), 0, 0, 0);
  const water = flat(12000, 12000, new THREE.MeshPhongMaterial({ color: 0x2f6694, shininess: 60, specular: 0x556677 }), 0, -1.75, 0);
  { const g = new THREE.PlaneGeometry(420, 420, 140, 140); g.rotateX(-Math.PI / 2); waveMesh = new THREE.Mesh(g, waterMat); waveMesh.position.y = WATER_Y; waveMesh.renderOrder = -169; waveMesh.frustumCulled = false; scene.add(waveMesh); }

  function gapAt(m, len, half, g0, g1) { for (const [a, b] of [[-half, g0], [g1, half]]) { const k = m.clone(); k.scale.x = (b - a) / len; k.position.x = (a + b) / 2; scene.add(k); } }
  function gapSplit(m, len, half) { /* the south sea wall and rail leave a gap where the pier starts */
    const g0 = PIER.x - PIER.hw - 0.2, g1 = PIER.x + PIER.hw + 0.2;
    for (const [a, b] of [[-half, g0], [g1, half]]) { const k = m.clone(); k.scale.x = (b - a) / len; k.position.x = (a + b) / 2; scene.add(k); }
  }
  { /* marina: a wooden pier out into the water, posts, bollards and a little harbour office */
    const wood = new THREE.MeshLambertMaterial({ color: 0x9a7a52 }), post = new THREE.MeshLambertMaterial({ color: 0x5a4632 }), L = PIER.z1 - PIER.z0;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(PIER.hw * 2, 0.3, L), wood); deck.position.set(PIER.x, -0.11, (PIER.z0 + PIER.z1) / 2); deck.receiveShadow = true; scene.add(deck);
    for (let z = PIER.z0 + 1; z <= PIER.z1 + 0.01; z += 1.2) { const pl = new THREE.Mesh(new THREE.BoxGeometry(PIER.hw * 2 + 0.1, 0.04, 0.08), post); pl.position.set(PIER.x, 0.05, z); scene.add(pl); }
    const pg = new THREE.CylinderGeometry(0.2, 0.2, 2.6, 6);
    for (let z = PIER.z0 + 4; z <= PIER.z1; z += 4) for (const sx of [-1, 1]) { const c = new THREE.Mesh(pg, post); c.position.set(PIER.x + sx * (PIER.hw - 0.1), -0.9, z); c.castShadow = true; scene.add(c); }
    for (const z of [MARINA.slip.z - 2, MARINA.slip.z + 2]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.45, 8), new THREE.MeshLambertMaterial({ color: 0x2a2a2e })); b.position.set(PIER.x - PIER.hw + 0.25, 0.22, z); b.castShadow = true; scene.add(b); }
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.6, 0.15), new THREE.MeshLambertMaterial({ color: 0x333333 })); lamp.position.set(PIER.x + PIER.hw - 0.2, 1.3, PIER.z1 - 0.5); scene.add(lamp);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, 0.4), new THREE.MeshBasicMaterial({ color: 0xfff2c0 })); bulb.position.set(PIER.x + PIER.hw - 0.2, 2.7, PIER.z1 - 0.5); scene.add(bulb);
  }
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x8a8580 });
  for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.BoxGeometry(420, 3, 1), wallMat); a.position.set(0, -0.8, s * 210); if (s > 0) gapSplit(a, 420, 210); else gapAt(a, 420, 210, -AIRPORT.gap - 0.2, AIRPORT.gap + 0.2); const b = new THREE.Mesh(new THREE.BoxGeometry(1, 3, 420), wallMat); b.position.set(s * 210, -0.8, 0); scene.add(b); }
  const railMat = new THREE.MeshLambertMaterial({ color: 0x333333 });
  for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.BoxGeometry(416, 0.15, 0.15), railMat); a.position.set(0, 1, s * 207); if (s > 0) gapSplit(a, 416, 208); else gapAt(a, 416, 208, -AIRPORT.gap - 0.2, AIRPORT.gap + 0.2); const b = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 416), railMat); b.position.set(s * 207, 1, 0); scene.add(b); }
  const L = 372, roadH = new THREE.MeshLambertMaterial({ map: ctex(roadCv, L / 12, 1) }), roadV = new THREE.MeshLambertMaterial({ map: ctex(roadCvV, 1, L / 12) }), interM = new THREE.MeshLambertMaterial({ map: ctex(interCv) });
  for (const r of ROADS) { flat(L, RHW * 2, roadH, 0, 0.02, r); flat(RHW * 2, L, roadV, r, 0.025, 0); }
  for (const a of ROADS) for (const b of ROADS) flat(RHW * 2, RHW * 2, interM, a, 0.03, b);
  // lamps along roads
  for (const r of ROADS) for (let t = -174; t <= 174; t += 29) {
    if (ROADS.some(q => Math.abs(q - t) < 9)) continue;
    lampSpots.push([t, r + RHW + 1.2, 0], [r - RHW - 1.2, t, 1]);
  }
  const blockGround = { city: new THREE.MeshLambertMaterial({ map: ctex(walkCv, 10, 10), color: 0xd8d4cc }), park: new THREE.MeshLambertMaterial({ map: ctex(grassCv, 8, 8) }), plaza: new THREE.MeshLambertMaterial({ map: ctex(tileCv, 8, 8) }), lot: new THREE.MeshLambertMaterial({ map: ctex(lotCv, 2, 2) }) };
  const roofMat = new THREE.MeshLambertMaterial({ map: ctex(roofCv) });
  { /* the boat ramp at the east end of the main road: a car going fast enough flies into the sea */
    const rg = new THREE.BoxGeometry(9, 0.5, 7); const ramp = new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ color: 0x8a7a5a })); ramp.position.set(196, 0.45, 0); ramp.rotation.z = 0.16; scene.add(ramp);
    for (const sz of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(9, 0.25, 0.3), new THREE.MeshLambertMaterial({ color: 0xffcc33 })); st.position.set(196, 0.75, sz * 3.4); st.rotation.z = 0.16; scene.add(st); } }
  building(55, 196, 9, 6, 5, 0, 0xdde8f2, 'MARINA', '#3ad0ff', 'z-');
  { /* the container ship */
    const S = SHIP, L = S.x1 - S.x0, W = S.z1 - S.z0, hullM = new THREE.MeshLambertMaterial({ color: 0x8a2a24 }), blackM = new THREE.MeshLambertMaterial({ color: 0x22252a }), deckM = new THREE.MeshLambertMaterial({ color: 0x5a6068 });
    const sh = new THREE.Shape(); sh.moveTo(0, -W / 2 - 0.4); sh.lineTo(L + 1, -W / 2 - 0.4); sh.quadraticCurveTo(L + 9, -W / 2 + 2, L + 13, 0); sh.quadraticCurveTo(L + 9, W / 2 - 2, L + 1, W / 2 + 0.4); sh.lineTo(0, W / 2 + 0.4); sh.closePath();
    const hg = new THREE.ExtrudeGeometry(sh, { depth: 5.4, bevelEnabled: false }); hg.rotateX(-Math.PI / 2); hg.translate(S.x0 - 1, -5.42, S.cz);
    const hull = new THREE.Mesh(hg, hullM); hull.receiveShadow = true; scene.add(hull);
    const band = new THREE.Mesh(new THREE.BoxGeometry(L + 2, 0.5, W + 0.9), blackM); band.position.set((S.x0 + S.x1) / 2, -0.47, S.cz); scene.add(band);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(L + 1.6, 0.12, W + 0.4), deckM); deck.position.set((S.x0 + S.x1) / 2, -0.055, S.cz); deck.receiveShadow = true; deck.renderOrder = -5; scene.add(deck);
    const railM = new THREE.MeshLambertMaterial({ color: 0xd8d0b0 });
    for (const z of [S.z0 + 0.1, S.z1 - 0.1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(L + 1, 0.08, 0.08), railM); r.position.set((S.x0 + S.x1) / 2, 1.05, z); scene.add(r); for (let x = S.x0; x <= S.x1; x += 3) { const pst = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 0.08), railM); pst.position.set(x, 0.55, z); scene.add(pst); } }
    for (let k = 0; k < 7; k++) { const rg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 1.0), railM); rg.position.set(S.ladderD.x - 0.5 + (k % 2), -0.6 - k * 0.3, S.z0 - 0.45); scene.add(rg); }
    for (const sx of [-0.55, 0.55]) { const lg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.4, 0.08), railM); lg.position.set(S.ladderD.x + sx, -0.9, S.z0 - 0.45); scene.add(lg); }
    // bridge at the stern
    const brW = new THREE.MeshLambertMaterial({ color: 0xeeeeea }), br = new THREE.Mesh(new THREE.BoxGeometry(11, 9, 14), brW); br.position.set(S.x0 + 6, 4.8, S.cz); br.castShadow = true; scene.add(br);
    const top = new THREE.Mesh(new THREE.BoxGeometry(12, 2.2, 18), brW); top.position.set(S.x0 + 6, 10.3, S.cz); top.castShadow = true; scene.add(top);
    for (let i = 0; i < 6; i++) { const win = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.9, 2.2), new THREE.MeshBasicMaterial({ color: 0x9fd0ff })); win.position.set(S.x0 + 12.05, 10.4, S.cz - 7 + i * 2.8); scene.add(win); }
    const stack = new THREE.Mesh(new THREE.BoxGeometry(3, 4, 3), new THREE.MeshLambertMaterial({ color: 0x1a1a1a })); stack.position.set(S.x0 + 3, 13, S.cz); scene.add(stack);
    addBox(S.x0 + 6, S.cz, 11, 14, 12);
    for (const mx of [S.x0 + 30, S.x0 + 56]) { const mast = new THREE.Mesh(new THREE.BoxGeometry(0.5, 12, 0.5), new THREE.MeshLambertMaterial({ color: 0xe0b020 })); mast.position.set(mx, 6, S.cz + 7.6); scene.add(mast); const jib = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 12), mast.material); jib.position.set(mx, 11.6, S.cz + 2); scene.add(jib); addBox(mx, S.cz + 7.6, 0.8, 0.8, 12); }
    for (const [lx, lz] of [[S.x0 + 14, S.z0 + 0.4], [S.x0 + 40, S.z0 + 0.4], [S.x0 + 66, S.z0 + 0.4], [S.x0 + 26, S.z1 - 0.4], [S.x0 + 54, S.z1 - 0.4]]) { const lm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), new THREE.MeshBasicMaterial({ color: 0xffe8b0 })); lm.position.set(lx, 2.2, lz); scene.add(lm); }
    // container rows: north, middle, south. Doors face the walkways. Seven are marked with red paint: those are the ones to search
    const COLS = [0x2a6ab8, 0xc8542a, 0x3a8a4a, 0xd8b030, 0x8a8a90, 0x6a3a8a, 0xb83a3a, 0x2a8a8a], rows = [[S.cz - 5.2, -1], [S.cz, 1], [S.cz + 5.2, 1]], marked = ['0,1', '0,4', '1,2', '1,6', '2,0', '2,3', '2,5'];
    const corr = new THREE.MeshLambertMaterial({ color: 0x1a1a1a }), red = new THREE.MeshBasicMaterial({ color: 0xff3a2a });
    rows.forEach(([z, side], ri) => { for (let i = 0; i < 8; i++) { if (i === 3) continue; const x = S.x0 + 22 + i * 7.2, ci = i > 3 ? i - 1 : i;
      const mat = new THREE.MeshLambertMaterial({ color: COLS[(ri * 3 + i * 5) % COLS.length], emissive: COLS[(ri * 3 + i * 5) % COLS.length], emissiveIntensity: 0.18 }), c = new THREE.Mesh(new THREE.BoxGeometry(6.1, 2.6, 2.45), mat); c.position.set(x, 1.3, z); c.castShadow = true; c.receiveShadow = true; scene.add(c);
      for (let k = -2; k <= 2; k++) { const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.5, 2.5), corr); rib.position.set(x + k * 1.2, 1.3, z); scene.add(rib); }
      addBox(x, z, 6.1, 2.45, 3); const B = boxes[boxes.length - 1]; B.mats = [mat]; B.mesh = c; B.bits = [];
      if ((ri + i) % 3 !== 0) { const m2 = new THREE.MeshLambertMaterial({ color: COLS[(ri * 5 + i * 3 + 2) % COLS.length], emissive: COLS[(ri * 5 + i * 3 + 2) % COLS.length], emissiveIntensity: 0.18 }), c2 = new THREE.Mesh(new THREE.BoxGeometry(6.1, 2.6, 2.45), m2); c2.position.set(x, 3.9, z); c2.castShadow = true; scene.add(c2); B.mats.push(m2); B.h = 5.6; }
      const key = ri + ',' + ci, dz = z + side * 1.24, door = new THREE.Group(); door.position.set(x + 1.5, 1.3, dz);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(2.9, 2.4, 0.06), new THREE.MeshLambertMaterial({ color: 0x3a3a40 })); leaf.position.x = -1.45; door.add(leaf); door.rotation.y = 0; scene.add(door);
      const info = { x, z, side, door, open: false, marked: marked.includes(key), spot: { x: x + 0.2, z: z + side * 2.1 } };
      if (info.marked) { const pnt = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.35, 0.04), red); pnt.position.set(x, 2.2, z + side * 1.25); scene.add(pnt); B.bits.push(pnt); info.paint = pnt; }
      S.cont.push(info); } });
  }
  { /* the airport on reclaimed land north of the city: frontage road, terminal, tower, hangar, apron and one long runway */
    const A = AIRPORT, cx = (A.x0 + A.x1) / 2, cz = (A.z0 + A.z1) / 2, Wd = A.x1 - A.x0, Dp = A.z1 - A.z0 + 1.5;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(Wd + 2, 2.4, Dp + 2), new THREE.MeshLambertMaterial({ color: 0x8a8580 })); slab.position.set(cx, -1.5, cz - 0.75); slab.receiveShadow = true; slab.renderOrder = -200; scene.add(slab);
    flat(Wd, Dp, new THREE.MeshLambertMaterial({ map: ctex(grassCv, Wd / 6, Dp / 6), color: 0xc8d8b0 }), cx, 0.005, cz - 0.75);
    const tarM = new THREE.MeshLambertMaterial({ color: 0x55575c }), concM = new THREE.MeshLambertMaterial({ color: 0x9a9890 }), lineM = new THREE.MeshBasicMaterial({ color: 0xf4f4f0 }), yelM = new THREE.MeshBasicMaterial({ color: 0xf2c218 });
    flat(240, 13, concM, 20, 0.012, A.front);                              // car park / frontage
    flat(RHW * 2, -186 - A.apron0, new THREE.MeshLambertMaterial({ map: ctex(roadCvV, 1, 5) }), 0, 0.022, (-186 + A.apron0) / 2); // the road in from the city
    flat(Wd - 20, A.apron0 - A.apron1, concM, cx, 0.014, (A.apron0 + A.apron1) / 2);   // apron
    for (const tx of [-150, 0, 150]) flat(16, A.apron1 - A.rw - 9, concM, tx, 0.013, (A.apron1 + A.rw + 9) / 2); // taxiways to the runway
    flat(A.rwx1 - A.rwx0 + 10, 18, tarM, (A.rwx0 + A.rwx1) / 2, 0.016, A.rw);   // runway
    for (let x = A.rwx0 + 12; x < A.rwx1 - 12; x += 14) flat(7, 0.5, lineM, x, 0.02, A.rw);
    for (const s of [-1, 1]) { flat(A.rwx1 - A.rwx0, 0.35, lineM, (A.rwx0 + A.rwx1) / 2, 0.019, A.rw + s * 8.3); for (let k = -3; k <= 3; k++) { flat(6, 0.8, lineM, (s < 0 ? A.rwx0 + 6 : A.rwx1 - 6), 0.02, A.rw + k * 2); } }
    flat(Wd - 20, 0.3, yelM, cx, 0.018, (A.apron0 + A.apron1) / 2);
    const lampG = new THREE.BoxGeometry(0.4, 0.3, 0.4), lampW = new THREE.MeshBasicMaterial({ color: 0xfff2b0 }), lampB = new THREE.MeshBasicMaterial({ color: 0x4a8aff });
    for (let x = A.rwx0; x <= A.rwx1; x += 20) for (const s of [-1, 1]) { const l = new THREE.Mesh(lampG, x === A.rwx0 || x >= A.rwx1 - 19 ? lampB : lampW); l.position.set(x, 0.15, A.rw + s * 9.6); scene.add(l); }
    // sea walls round the reclaimed land, with a gap where the road comes in from the city
    const wallM = new THREE.MeshLambertMaterial({ color: 0x8a8580 }), railM = new THREE.MeshLambertMaterial({ color: 0x333333 });
    const wall = (x, z, w, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 3, d), wallM); m.position.set(x, -0.8, z); scene.add(m); };
    wall(cx, A.z0 - 0.5, Wd + 2, 1); wall(A.x0 - 0.5, cz, 1, Dp + 2); wall(A.x1 + 0.5, cz, 1, Dp + 2);
    for (const [x, z, w, d] of [[cx, A.z0 + 0.5, Wd, 0.15], [A.x0 + 0.5, cz, 0.15, Dp], [A.x1 - 0.5, cz, 0.15, Dp]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(w, 0.15, d), railM); r.position.set(x, 1, z); scene.add(r); }
    // buildings
    building(60, A.term, 70, 16, 12, 0, '#dfe6ee', 'AIRPORT', '#3ad0ff', 'z+');
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(60, 5), new THREE.MeshLambertMaterial({ color: 0x8ac8f0, emissive: 0x1a3a50 })); glass.position.set(60, 3, A.term + 8.08); scene.add(glass);
    const glass2 = glass.clone(); glass2.rotation.y = Math.PI; glass2.position.z = A.term - 8.08; scene.add(glass2);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(4, 3.2), new THREE.MeshLambertMaterial({ color: 0x2a3a4a })); door.position.set(60, 1.6, A.term + 8.1); scene.add(door);
    const twr = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3, 20, 10), new THREE.MeshLambertMaterial({ color: 0xe6e6ea })); twr.position.set(A.tower.x, 10, A.tower.z); twr.castShadow = true; scene.add(twr);
    const cab = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.4, 3.4, 10), new THREE.MeshLambertMaterial({ color: 0x6ab0e0, emissive: 0x1a3a5a })); cab.position.set(A.tower.x, 21.7, A.tower.z); scene.add(cab);
    const cr = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.6, 10), new THREE.MeshLambertMaterial({ color: 0x55575c })); cr.position.set(A.tower.x, 23.7, A.tower.z); scene.add(cr);
    addBox(A.tower.x, A.tower.z, 6, 6, 24);
    building(A.hangar.x, A.hangar.z, 40, 16, 11, 1, '#9aa4ae', 'HANGAR 2', '#ffcc33', 'z-');
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(30, 8), new THREE.MeshLambertMaterial({ color: 0x3a3e44 })); sh.rotation.y = Math.PI; sh.position.set(A.hangar.x, 4, A.hangar.z - 8.08); scene.add(sh);
    const windsock = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.4, 8, 1, true), new THREE.MeshLambertMaterial({ color: 0xff6a1a, side: THREE.DoubleSide })); windsock.rotation.z = Math.PI / 2; windsock.position.set(120, 6, A.rw + 14); scene.add(windsock);
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 6, 0.2), railM); pole.position.set(121.2, 3, A.rw + 14); scene.add(pole);
  }
  { /* Blackrock: the prison island east of the city, with its own airstrip (Mission 24) */
    const I = ISLE, cxm = (I.x0 + I.x1) / 2, czm = (I.z0 + I.z1) / 2, Wd = I.x1 - I.x0, Dp = I.z1 - I.z0, lam = c => new THREE.MeshLambertMaterial({ color: c });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(Wd + 2, 2.4, Dp + 2), lam(0x5a554e)); slab.position.set(cxm, -1.5, czm); slab.receiveShadow = true; slab.renderOrder = -200; scene.add(slab);
    flat(Wd, Dp, new THREE.MeshLambertMaterial({ map: ctex(walkCv, Wd / 4, Dp / 4), color: 0x8a847a }), cxm, 0.004, czm);
    const R = I.rw, tar = lam(0x4a4c50), line = new THREE.MeshBasicMaterial({ color: 0xf4f4f0 }); flat(18, R.z1 - R.z0 + 10, tar, R.x, 0.016, (R.z0 + R.z1) / 2); for (let z = R.z0 + 10; z < R.z1 - 10; z += 14) flat(0.5, 7, line, R.x, 0.02, z);
    flat(78, 52, new THREE.MeshLambertMaterial({ map: ctex(walkCv, 20, 13), color: 0xb8b2a8 }), 535, 0.01, -142); /* the yard */
    const wm = lam(0x8a8478), cw = (x, z, w, d, h = 6) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wm); m.position.set(x, h / 2, z); m.castShadow = true; scene.add(m); addBox(x, z, w, d, h); };
    cw(535, -200, 81, 1); cw(535, -110, 81, 1); cw(495, -155, 1, 90); cw(575, -177, 1, 46); cw(575, -128, 1, 36); /* the prison wall, with a gate in the east side */
    for (const [x, z] of [[497, -198], [573, -198], [497, -112], [573, -112]]) { cw(x, z, 3, 3, 11); const cab = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.6, 4.4), lam(0x4a4e54)); cab.position.set(x, 12.3, z); scene.add(cab); const lt = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.8), new THREE.MeshBasicMaterial({ color: 0xfff2b0 })); lt.position.set(x, 13.9, z); scene.add(lt); }
    building(520, -188, 40, 16, 9, 2, '#8a8478', 'BLOCK D', '#ff5a3a', 'z+');
    building(556, -124, 18, 10, 6, 1, '#a8a294', 'VISITORS', '#ffd23a', 'z+');
    const gs = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.2), new THREE.MeshBasicMaterial({ map: signTex('BLACKROCK PRISON', '#ffd23a'), transparent: true })); gs.position.set(575.6, 7.4, -150); gs.rotation.y = Math.PI / 2; scene.add(gs);
    const dk = new THREE.Mesh(new THREE.BoxGeometry(10, 0.5, 4), lam(0x6a4a30)); dk.position.set(I.x0 - 5, 0.05, I.dock.z); scene.add(dk); /* the jetty */
    for (const [x, z, w, d, h] of [[512, -150, 3, 1, 0.5], [530, -132, 3, 1, 0.5], [552, -158, 3, 1, 0.5]]) cw(x, z, w, d, h); /* benches in the yard */
  }
  { /* Port Sable: a small harbour town far up the coast, with an airstrip on its east side (Missions 16 and 17) */
    const cxm = (PS.x0 + PS.x1) / 2, czm = (PS.z0 + PS.z1) / 2, Wd = PS.x1 - PS.x0, Dp = PS.z1 - PS.z0;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(Wd + 2, 2.4, Dp + 2), new THREE.MeshLambertMaterial({ color: 0x8a8580 })); slab.position.set(cxm, -1.5, czm); slab.receiveShadow = true; slab.renderOrder = -200; scene.add(slab);
    flat(Wd, Dp, new THREE.MeshLambertMaterial({ map: ctex(walkCv, Wd / 4, Dp / 4) }), cxm, 0.004, czm);
    flat(PS.x1 - 112, Dp, new THREE.MeshLambertMaterial({ map: ctex(grassCv, (PS.x1 - 112) / 6, Dp / 6), color: 0xc8d8b0 }), (PS.x1 + 112) / 2, 0.006, czm);
    const L = 224, rH = new THREE.MeshLambertMaterial({ map: ctex(roadCv, L / 12, 1) }), rV = new THREE.MeshLambertMaterial({ map: ctex(roadCvV, 1, L / 12) }), iM = new THREE.MeshLambertMaterial({ map: ctex(interCv) });
    for (const o of PS.offs) { flat(L, RHW * 2, rH, PS.cx, 0.02, PS.cz + o); flat(RHW * 2, L, rV, PS.cx + o, 0.021, PS.cz); }
    for (const a of PS.offs) for (const b of PS.offs) flat(RHW * 2, RHW * 2, iM, PS.cx + a, 0.024, PS.cz + b);
    const tarM = new THREE.MeshLambertMaterial({ color: 0x55575c }), concM = new THREE.MeshLambertMaterial({ color: 0x9a9890 }), lineM = new THREE.MeshBasicMaterial({ color: 0xf4f4f0 });
    const R = PS.rw; flat(18, R.z1 - R.z0 + 10, tarM, R.x, 0.016, (R.z0 + R.z1) / 2); for (let z = R.z0 + 10; z < R.z1 - 10; z += 14) flat(0.5, 7, lineM, R.x, 0.02, z);
    for (const sx of [-1, 1]) { flat(0.35, R.z1 - R.z0, lineM, R.x + sx * 8.3, 0.019, (R.z0 + R.z1) / 2); for (let k = -3; k <= 3; k++) flat(0.8, 6, lineM, R.x + k * 2, 0.02, sx < 0 ? R.z0 + 6 : R.z1 - 6); }
    flat(20, 60, concM, 122, 0.014, PS.cz + 60); flat(12, 12, concM, 112, 0.013, PS.cz + 50);  // apron by the little terminal, and its link to East Avenue
    const lampG = new THREE.BoxGeometry(0.4, 0.3, 0.4), lampW = new THREE.MeshBasicMaterial({ color: 0xfff2b0 }), lampB = new THREE.MeshBasicMaterial({ color: 0x4a8aff });
    for (let z = R.z0; z <= R.z1; z += 20) for (const sx of [-1, 1]) { const l = new THREE.Mesh(lampG, z === R.z0 || z >= R.z1 - 19 ? lampB : lampW); l.position.set(R.x + sx * 9.6, 0.15, z); scene.add(l); }
    const wallM = new THREE.MeshLambertMaterial({ color: 0x8a8580 }), railM = new THREE.MeshLambertMaterial({ color: 0x333333 });
    const wall = (x, z, w, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 3, d), wallM); m.position.set(x, -0.8, z); scene.add(m); };
    wall(cxm, PS.z0 - 0.5, Wd + 2, 1); wall(cxm, PS.z1 + 0.5, Wd + 2, 1); wall(PS.x0 - 0.5, czm, 1, Dp + 2); wall(PS.x1 + 0.5, czm, 1, Dp + 2);
    for (const [x, z, w, d] of [[cxm, PS.z0 + 0.5, Wd, 0.15], [cxm, PS.z1 - 0.5, Wd, 0.15], [PS.x0 + 0.5, czm, 0.15, Dp], [PS.x1 - 0.5, czm, 0.15, Dp]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(w, 0.15, d), railM); r.position.set(x, 1, z); scene.add(r); }
    building(121, PS.cz + 18, 12, 22, 8, 2, '#e8e2d4', 'PORT SABLE', '#3ad0ff', 'x+');
    building(-62, PS.cz + 113.6, 12, 6, 5, 1, '#c8b89a', 'HARBOR OFFICE', '#ffd23a', 'z-'); /* Sully's office (contracts, after Mission 18) */
    const twr = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2, 12, 8), new THREE.MeshLambertMaterial({ color: 0xe6e6ea })); twr.position.set(124, 6, PS.cz - 20); scene.add(twr); addBox(124, PS.cz - 20, 4, 4, 14);
    const cab = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.2, 2.4, 8), new THREE.MeshLambertMaterial({ color: 0x6ab0e0, emissive: 0x1a3a5a })); cab.position.set(124, 13.2, PS.cz - 20); scene.add(cab);
    // the town: small blocks of shops and houses; the old town in the north-west has rows of little houses with coloured doors
    const SIGNS2 = [['HOTEL', '#6ab8ff'], ['BAKERY', '#ffd23a'], ['FISH', '#3affc8'], ['CAFE', '#ffe08a'], ['BAR', '#c86bff'], ['PHARMACY', '#9aff4a'], ['BOOKS', '#ff7a3a']];
    const doorCols = [0x3a6a3a, 0x8a2a2a, 0x6a4a2a, 0xd8c040, 0x5a3a6a, 0x2a2a2a, 0xc86a2a];
    let k = 0; PS.houses = [];
    for (const bx of PS.blocks) for (const bz of PS.blocks) {
      const X = PS.cx + bx, Z = PS.cz + bz;
      if (bx === -25 && bz === 25) { for (let i = 0; i < 16; i++) { const a = rand(0, TAU), r = rand(4, 15); treeSpots.push([X + Math.cos(a) * r, Z + Math.sin(a) * r]); } const pond = new THREE.Mesh(new THREE.CircleGeometry(4, 20), new THREE.MeshPhongMaterial({ color: 0x4a8ac0, shininess: 80 })); pond.rotation.x = -Math.PI / 2; pond.position.set(X, 0.04, Z); scene.add(pond); flat(36, 36, new THREE.MeshLambertMaterial({ map: ctex(grassCv, 6, 6) }), X, 0.012, Z); continue; }
      if (bx === 25 && bz === -25) { flat(36, 36, new THREE.MeshLambertMaterial({ map: ctex(tileCv, 9, 9) }), X, 0.012, Z); const f = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.8, 0.9, 20), new THREE.MeshLambertMaterial({ color: 0xbfb6a6 })); f.position.set(X, 0.45, Z); scene.add(f); addCircle(X, Z, 3.8);
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const st = new THREE.Mesh(new THREE.BoxGeometry(3, 2.4, 2), new THREE.MeshLambertMaterial({ color: pick([0xc84a3a, 0x3a7ac8, 0xe8b41e, 0x4aa85a]) })); st.position.set(X + sx * 10, 1.2, Z + sz * 10); scene.add(st); addBox(X + sx * 10, Z + sz * 10, 3, 2, 2.4); } continue; }
      const old = bx < 0 && bz < 0;
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const lx = X + sx * 8.5, lz = Z + sz * 8.5, h = old ? rand(6, 8) : rand(9, 22), face = sz > 0 ? 'z+' : 'z-';
        if (bx === -75 && bz === 25 && sz > 0) { /* Port Sable's own WHEELS dealer: showroom, and an open yard beside it */
          if (sx < 0) { flat(14, 14, blockGround.lot, lx, 0.016, lz); continue; }
          building(lx, lz, 14, 14, 7, 0, '#dfe8f0', 'WHEELS', '#3ad0ff', 'z+');
          const glass = new THREE.Mesh(new THREE.PlaneGeometry(10, 4), new THREE.MeshLambertMaterial({ color: 0x9ad0ff, emissive: 0x1a3040 })); glass.position.set(lx, 2.3, lz + 7.07); scene.add(glass);
          const door = new THREE.Mesh(new THREE.PlaneGeometry(3, 3.4), new THREE.MeshLambertMaterial({ color: 0x24303a })); door.position.set(lx, 1.7, lz + 7.09); scene.add(door);
          SHOPS.cars.push({ x: lx, z: lz + 8.4, yard: { x: lx - 17, z: lz }, ps: true }); continue; }
        if (sz > 0 && ((bx === 25 && bz === 75 && sx < 0) || (bx === -25 && bz === 75 && sx > 0))) { /* Port Sable's bar (the Salty Gull) and an apartment safehouse */
          const bar = bx === 25; building(lx, lz, 14, 14, bar ? 8 : 16, bar ? 1 : 5, bar ? '#c8a080' : '#c8b49a', bar ? 'SALTY GULL' : 'APARTMENTS', bar ? '#ff4fa0' : '#ffcc33', 'z+');
          const door = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.2), new THREE.MeshLambertMaterial({ color: bar ? 0x3a1a12 : 0x3a2a1a })); door.position.set(lx, 1.6, lz + 7.07); scene.add(door);
          const awn = new THREE.Mesh(new THREE.BoxGeometry(10, 0.3, 1.8), new THREE.MeshLambertMaterial({ color: bar ? 0x1a2a4a : 0x6a5a3a })); awn.position.set(lx, 3.9, lz + 7.9); scene.add(awn);
          if (bar) PS_BAR.door = { x: lx, z: lz + 8.4 }; else SHOPS.safe.push({ x: lx, z: lz + 8.4, ps: true }); continue; }
        if (bx === 75 && bz === 75 && sx > 0 && sz > 0) { building(lx, lz, 14, 14, 11, 0, '#2c4a8a', 'POLICE', '#5ab0ff', 'z+'); const d = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3), new THREE.MeshLambertMaterial({ color: 0x1a2a4a })); d.position.set(lx, 1.5, lz + 7.07); scene.add(d); continue; } /* Port Sable police station */
        const shopK = sz > 0 ? ({ '25,25,-1': 'diners', '75,-25,-1': 'guns', '75,25,1': 'threads', '-25,-25,1': 'diners' })[bx + ',' + bz + ',' + sx] : null;
        if (shopK) { /* a real shop: walk up to its door and press E, like at home */ const nm = { diners: ['DINER', '#ff8a6a'], guns: ['GUNS', '#ff3a3a'], threads: ['THREADS', '#ff7ad8'] }[shopK];
          building(lx, lz, 14, 14, 7, 2, '#e8dcc8', nm[0], nm[1], 'z+');
          const door = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3), new THREE.MeshLambertMaterial({ color: 0x2a2a30 })); door.position.set(lx, 1.5, lz + 7.07); scene.add(door);
          const awn = new THREE.Mesh(new THREE.BoxGeometry(9, 0.3, 1.6), new THREE.MeshLambertMaterial({ color: shopK === 'guns' ? 0x3a3a3a : shopK === 'diners' ? 0xc8322c : 0x9a3aa8 })); awn.position.set(lx, 3.7, lz + 7.8); scene.add(awn);
          const win = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.2), new THREE.MeshLambertMaterial({ color: 0x9ad0ff, emissive: 0x2a3a40 })); win.position.set(lx, 1.6, lz + 7.06); win.scale.x = 1; scene.add(win); door.position.z += 0.01;
          SHOPS[shopK].push({ x: lx, z: lz + 8.4, ps: true }); continue; }
        const sg = !old && Math.random() < 0.5 ? SIGNS2[k++ % SIGNS2.length] : null;
        building(lx, lz, 14, 14, h, old ? pick([1, 2, 4]) : Math.floor(rand(0, FACADES.length)), null, sg && sg[0], sg && sg[1], face);
        if (old) { /* a front door on the street side */ const dz = lz + sz * 7.06, blue = bx === -75 && bz === -75 && sx < 0 && sz > 0, col = blue ? 0x2a5ad8 : doorCols[(k++) % doorCols.length];
          const d = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.3), new THREE.MeshLambertMaterial({ color: col })); d.position.set(lx, 1.15, dz); d.rotation.y = sz > 0 ? 0 : Math.PI; scene.add(d);
          const st = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.18, 0.7), new THREE.MeshLambertMaterial({ color: 0x8a8278 })); st.position.set(lx, 0.09, dz + sz * 0.35); scene.add(st);
          PS.houses.push({ x: lx, z: dz + sz * 1.3, blue, door: d }); }
      }
    }
    for (let t = -105; t <= 105; t += 15) { if (PS.offs.some(o => Math.abs(o - t) < 8) || t === -60) continue; treeSpots.push([PS.cx + t, PS.z0 + 3], [PS.cx + t, PS.z1 - 3], [PS.x0 + 3, PS.cz + t]); }
  }
  let signI = 0;
  for (const cx of BLOCKS) for (const cz of BLOCKS) {
    const type = SPECIAL[cx + ',' + cz] || 'city';
    if (type === 'park') { flat(42, 42, blockGround.park, cx, 0.015, cz); parkBlock(cx, cz); continue; }
    if (type === 'plaza') { flat(42, 42, blockGround.plaza, cx, 0.015, cz); plazaBlock(cx, cz); continue; }
    if (type === 'lot') { flat(42, 42, blockGround.lot, cx, 0.015, cz); for (let i = 0; i < 6; i++) parkedSpots.push([cx - 15 + i * 6, cz - 13, 0]); for (let i = 0; i < 5; i++) parkedSpots.push([cx - 15 + i * 7, cz + 13, Math.PI]); continue; }
    const downtown = Math.abs(cx) <= 90 && Math.abs(cz) <= 90;
    if (type === 'police') { building(cx, cz + 4, 34, 26, 14, 0, '#2c4a8a', 'POLICE', '#5ab0ff', 'z+'); parkedSpots.push([cx - 12, cz + 19, Math.PI / 2, 'police'], [cx + 2, cz + 19, Math.PI / 2, 'police']); continue; }
    if (type === 'hospital') { building(cx, cz - 2, 36, 30, 20, 2, null, 'HOSPITAL', '#ff4a4a', 'z+'); continue; }
    if (type === 'respray') { building(cx, cz + 10, 22, 18, 9, 3, null, 'FRESH COAT', '#ff5ad0', 'z-'); building(cx - 16, cz + 4, 8, 30, 16, 1); building(cx + 16, cz + 4, 8, 30, 12, 4); continue; }
    if (type === 'alley') { flat(42, 42, blockGround.city, cx, 0.012, cz); alleyBlock(cx, cz); continue; }
    if (type === 'bank') { flat(42, 42, blockGround.plaza, cx, 0.015, cz); building(cx, cz - 2, 34, 26, 24, 0, '#e6dcc0', 'HARBOR BANK', '#ffd23a', 'z+');
      const colM = new THREE.MeshLambertMaterial({ color: 0xeee6d2 }); for (let i = -2; i <= 2; i++) { if (!i) continue; const c = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 9, 10), colM); c.position.set(cx + i * 5, 4.5, cz + 11.8); scene.add(c); addCircle(cx + i * 5, cz + 11.8, 0.6); }
      const door = new THREE.Mesh(new THREE.PlaneGeometry(4, 4.2), new THREE.MeshLambertMaterial({ color: 0x3a2a1a })); door.position.set(cx, 2.1, cz + 11.07); scene.add(door); continue; }
    if (type === 'factory') { flat(42, 42, blockGround.lot, cx, 0.015, cz);
      building(cx, cz - 6, 36, 24, 14, 1, '#8a6a5a', 'STEELWORKS', '#ff6a3a', 'z+');
      const cm = new THREE.MeshLambertMaterial({ color: 0x6a4a3a }); for (const dx of [-11, -4]) { const ch = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, 14, 10), cm); ch.position.set(cx + dx, 20, cz - 12); scene.add(ch); }
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), new THREE.MeshLambertMaterial({ color: 0x3a3a3e })); sh.position.set(cx + 6, 3, cz + 6.07); scene.add(sh);
      const sd = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.2), new THREE.MeshLambertMaterial({ color: 0x2a2a2e })); sd.rotation.y = Math.PI / 2; sd.position.set(cx + 18.07, 1.6, cz - 6); scene.add(sd);
      for (const [x, z] of [[cx - 17, cz + 10], [cx - 17, cz + 13], [cx + 17, cz + 16]]) { const cr = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2, 2.4), new THREE.MeshLambertMaterial({ color: 0x8a6a3a })); cr.position.set(x, 1, z); scene.add(cr); addBox(x, z, 2.4, 2.4, 2); }
      continue; }
    if (type === 'lockup') { building(cx, cz + 8, 24, 22, 8, 3, null, 'HIDEOUT', '#ffcc33', 'z-'); building(cx - 17, cz, 7, 40, 14, 1); building(cx + 17, cz, 7, 40, 18, 5); continue; }
    flat(42, 42, blockGround.city, cx, 0.012, cz);
    if (downtown && !SHOP_AT[cx + ',' + cz] && Math.random() < 0.35) { building(cx, cz, 38, 38, rand(55, 95), pick([0, 3, 4])); continue; }
    const shop = SHOP_AT[cx + ',' + cz];
    if (shop === 'bar') { const lx = cx - 11, lz = cz + 11;
      building(lx, lz - 1, 16, 14, 8, 1, '#c8a080', 'BAR', '#ff4fa0', 'z+');
      const door = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.2), new THREE.MeshLambertMaterial({ color: 0x3a1a12 })); door.position.set(lx, 1.6, lz + 6.07); scene.add(door);
      const awn = new THREE.Mesh(new THREE.BoxGeometry(10, 0.3, 1.8), new THREE.MeshLambertMaterial({ color: 0x1a2a4a })); awn.position.set(lx, 3.9, lz + 6.9); scene.add(awn);
      flat(18, 18, blockGround.lot, cx + 11, 0.016, cz + 11); }
    else if (shop === 'cars') { const lx = cx - 11, lz = cz + 11; /* car dealer: showroom plus an open yard where bought cars wait */
      building(lx, lz - 1, 16, 14, 7, 0, '#dfe8f0', 'WHEELS', '#3ad0ff', 'z+');
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(12, 4), new THREE.MeshLambertMaterial({ color: 0x9ad0ff, emissive: 0x1a3040 })); glass.position.set(lx, 2.3, lz + 6.08); scene.add(glass);
      const door = new THREE.Mesh(new THREE.PlaneGeometry(3, 3.4), new THREE.MeshLambertMaterial({ color: 0x24303a })); door.position.set(lx, 1.7, lz + 6.1); scene.add(door);
      flat(18, 18, blockGround.lot, cx + 11, 0.016, cz + 11);
      SHOPS.cars.push({ x: lx, z: lz + 7.6, yard: { x: cx + 11, z: cz + 11 }, cx, cz }); }
    else if (shop === 'club') { const lx = cx - 11, lz = cz + 11; /* THE LANTERN: the Wardens' club, Dex's crew */
      building(lx, lz - 1, 16, 14, 10, 3, '#4a3a5a', 'THE LANTERN', '#ffb030', 'z+');
      const door = new THREE.Mesh(new THREE.PlaneGeometry(3, 3.4), new THREE.MeshLambertMaterial({ color: 0x2a1a30 })); door.position.set(lx, 1.7, lz + 6.07); scene.add(door);
      const awn = new THREE.Mesh(new THREE.BoxGeometry(12, 0.3, 2), new THREE.MeshLambertMaterial({ color: 0xc88a1a })); awn.position.set(lx, 3.9, lz + 7); scene.add(awn);
      SHOPS.club.push({ x: lx, z: lz + 7.6, cx, cz }); }
    else if (shop === 'guns' || shop === 'safe') { const lx = cx - 11, lz = cz + 11, gn = shop === 'guns';
      building(lx, lz - 1, 16, 14, gn ? 7 : 16, gn ? 0 : 5, gn ? '#4a4a52' : '#c8b49a', gn ? 'GUNS & AMMO' : 'APARTMENTS', gn ? '#ff3a3a' : '#ffcc33', 'z+');
      const door = new THREE.Mesh(new THREE.PlaneGeometry(3, 3.4), new THREE.MeshLambertMaterial({ color: gn ? 0x1a1a1e : 0x3a2a1a })); door.position.set(lx, 1.7, lz + 6.07); scene.add(door);
      const awn = new THREE.Mesh(new THREE.BoxGeometry(12, 0.3, 2), new THREE.MeshLambertMaterial({ color: gn ? 0x8a1a1a : 0x6a5a3a })); awn.position.set(lx, 3.9, lz + 7); scene.add(awn);
      SHOPS[shop].push({ x: lx, z: lz + 7.6, cx, cz }); }
    else if (shop) { const lx = cx - 11, lz = cz + 11, dn = shop === 'diner';
      building(lx, lz - 1, 16, 14, dn ? 8 : 11, dn ? 2 : 4, dn ? '#f0d0c0' : null, dn ? 'DINER' : 'THREADS', dn ? '#ff5a5a' : '#c86bff', 'z+');
      const door = new THREE.Mesh(new THREE.PlaneGeometry(3, 3.4), new THREE.MeshLambertMaterial({ color: dn ? 0x3a2a22 : 0x2a2a30 })); door.position.set(lx, 1.7, lz + 6.07); scene.add(door);
      const awn = new THREE.Mesh(new THREE.BoxGeometry(12, 0.3, 2), new THREE.MeshLambertMaterial({ color: dn ? 0xd84a4a : 0x8a4ad8 })); awn.position.set(lx, 3.9, lz + 7); scene.add(awn);
      (dn ? SHOPS.diners : SHOPS.threads).push({ x: lx, z: lz + 7.6, cx, cz }); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const lx = cx + sx * 11, lz = cz + sz * 11;
      if (shop && sx < 0 && sz > 0) continue;
      if ((shop === 'cars' || shop === 'bar') && sx > 0 && sz > 0) continue;
      if (Math.random() < 0.12) { treeSpots.push([lx - 3, lz], [lx + 3, lz + 3], [lx, lz - 4]); continue; }
      const h = downtown ? rand(22, 60) : rand(8, 24);
      const w = rand(15, 18), d = rand(15, 18);
      const face = Math.random() < 0.5 ? (sx > 0 ? 'x+' : 'x-') : (sz > 0 ? 'z+' : 'z-');
      const sg = Math.random() < 0.45 ? SIGNS[signI++ % SIGNS.length] : null;
      building(lx, lz, w, d, h, Math.floor(rand(0, FACADES.length)), null, sg && sg[0], sg && sg[1], face);
    }
  }
  function building(x, z, w, d, h, fi, tint, sign, signCol, face) {
    const cv = FACADES[fi];
    const mk = (rw) => { const rx = Math.max(1, Math.round(rw / 7)), ry = Math.max(1, Math.round(h / 7)), t = ctex(cv, rx, ry); const M = new THREE.MeshLambertMaterial({ map: t, color: tint || 0xffffff, emissiveMap: ctex(cv.glow, rx, ry), emissive: 0xffffff, emissiveIntensity: 0 }); nightMats.push(M); return M; };
    const sx = mk(d), sz = mk(w);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [sx, sx, roofMat, roofMat, sz, sz]); m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = true; scene.add(m);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.6, d + 0.6), new THREE.MeshLambertMaterial({ color: 0x55575c })); cap.position.set(x, h + 0.3, z); cap.castShadow = true; scene.add(cap); const roofBits = [cap];
    if (h > 40 && Math.random() < 0.6) { const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 8, 5), new THREE.MeshLambertMaterial({ color: 0x888888 })); ant.position.set(x + w / 4, h + 4, z); scene.add(ant); const tip = new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff3030 })); tip.position.set(x + w / 4, h + 8, z); scene.add(tip); roofBits.push(ant, tip); }
    addBox(x, z, w, d, h); boxes[boxes.length - 1].mats = [sx, sz, m.material[2] = roofMat.clone()]; m.material[3] = m.material[2]; boxes[boxes.length - 1].bits = roofBits; boxes[boxes.length - 1].mesh = m;
    if (sign) {
      let sw = Math.min(14, (face[0] === 'x' ? d : w) - 2), sh = sw / 4;
      if (4.4 + sh > h - 0.3) { sh = Math.max(1.6, h - 0.3 - 4.4); sw = Math.min(sw, sh * 4); } /* keep the sign above door awnings (they top out at about 4 m) */
      const sMat = new THREE.MeshBasicMaterial({ map: signTex(sign, signCol), transparent: true, fog: false });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), sMat);
      const y = Math.max(4.4 + sh / 2, Math.min(h - sh, 6 + sh / 2));
      if (h <= 16) { /* low shops also get a big sign standing on the roof edge, tilted back so the high street camera can read it */
        const rw = Math.min(14, (face[0] === 'x' ? d : w) - 1), rh = rw / 4, r = new THREE.Mesh(new THREE.PlaneGeometry(rw, rh), sMat), e = 0.9, ry = h + 0.6 + rh / 2 * Math.cos(0.45);
        const back = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.3, rh + 0.3, 0.15), new THREE.MeshLambertMaterial({ color: 0x1a1a1e }));
        const g = new THREE.Group(); g.add(back, r); r.position.z = 0.09; r.rotation.y = 0; g.rotation.order = 'YXZ'; g.rotation.x = -0.45;
        if (face === 'x+') { g.position.set(x + w / 2 - e, ry, z); g.rotation.y = Math.PI / 2; }
        if (face === 'x-') { g.position.set(x - w / 2 + e, ry, z); g.rotation.y = -Math.PI / 2; }
        if (face === 'z+') { g.position.set(x, ry, z + d / 2 - e); }
        if (face === 'z-') { g.position.set(x, ry, z - d / 2 + e); g.rotation.y = Math.PI; }
        scene.add(g); roofBits.push(g); }
      if (face === 'x+') { p.position.set(x + w / 2 + 0.08, y, z); p.rotation.y = Math.PI / 2; }
      if (face === 'x-') { p.position.set(x - w / 2 - 0.08, y, z); p.rotation.y = -Math.PI / 2; }
      if (face === 'z+') { p.position.set(x, y, z + d / 2 + 0.08); }
      if (face === 'z-') { p.position.set(x, y, z - d / 2 - 0.08); p.rotation.y = Math.PI; }
      scene.add(p); roofBits.push(p);
    }
  }
  function alleyBlock(cx, cz) { // two long buildings with a narrow alley between them, running from road to road
    building(cx - 12, cz, 17.5, 40, 16, 1, 0xc8b8a8, 'PAWN', '#ffd23a', 'z-'); building(cx + 12, cz, 17.5, 40, 22, 4, null, 'LAUNDRY', '#6ab8ff', 'z-');
    const dark = new THREE.MeshLambertMaterial({ map: ctex((() => { const c = canvas(64, 64); noiseFill(c.getContext('2d'), 64, 64, '#3e3d3b', 0.16); return c; })(), 1, 6) }); flat(6.4, 44, dark, cx, 0.016, cz);
    const bin = new THREE.MeshLambertMaterial({ color: 0x2f6a3a }), lid = new THREE.MeshLambertMaterial({ color: 0x24292e });
    for (const [x, z] of [[cx - 2.2, cz - 8], [cx + 2.2, cz + 6], [cx - 2.3, cz + 14]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.3, 2.4), bin); b.position.set(x, 0.65, z); scene.add(b); const l = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 2.5), lid); l.position.set(x, 1.36, z); scene.add(l); addBox(x, z, 1.4, 2.4, 1.4); }
    for (const [x, z] of [[cx + 2.4, cz - 14], [cx - 2.5, cz + 2]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), new THREE.MeshLambertMaterial({ color: 0x9a7a4a })); c.position.set(x, 0.45, z); scene.add(c); }
  }
  function parkBlock(cx, cz) {
    for (let i = 0; i < 26; i++) { const a = rand(0, TAU), r = rand(6, 19); treeSpots.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
    const pond = new THREE.Mesh(new THREE.CircleGeometry(5, 24), new THREE.MeshPhongMaterial({ color: 0x4a8ac0, shininess: 80 })); pond.rotation.x = -Math.PI / 2; pond.position.set(cx, 0.04, cz); pond.material.depthWrite = false; pond.renderOrder = -5; scene.add(pond);
    const benchM = new THREE.MeshLambertMaterial({ color: 0x8a5a3a });
    for (const [bx, bz] of [[cx - 8, cz], [cx + 8, cz], [cx, cz + 8]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.8), benchM); b.position.set(bx, 0.5, bz); scene.add(b); }
  }
  function plazaBlock(cx, cz) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.4, 1, 24), new THREE.MeshLambertMaterial({ color: 0xbfb6a6 })); f.position.set(cx, 0.5, cz); scene.add(f);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 0.2, 24), new THREE.MeshPhongMaterial({ color: 0x5aa8e0, shininess: 100 })); w.position.set(cx, 1, cz); scene.add(w);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 4, 10), new THREE.MeshLambertMaterial({ color: 0xd8d0c0 })); col.position.set(cx, 2.5, cz); scene.add(col);
    addCircle(cx, cz, 5.4);
    building(cx, cz - 14, 24, 12, 13, 0, '#ece4d2', 'COURTHOUSE', '#ffd23a', 'z-'); /* Harbor City courthouse (Mission 22), entrance on the street side */
    for (let i = -2; i <= 2; i++) { if (!i) continue; const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 8, 10), new THREE.MeshLambertMaterial({ color: 0xf2ecde })); col.position.set(cx + i * 4.5, 4, cz - 20.9); scene.add(col); addCircle(cx + i * 4.5, cz - 20.9, 0.5); }
    const steps = new THREE.Mesh(new THREE.BoxGeometry(16, 0.25, 2.2), new THREE.MeshLambertMaterial({ color: 0xd8d2c4 })); steps.position.set(cx, 0.12, cz - 21.1); scene.add(steps);
    const cdoor = new THREE.Mesh(new THREE.PlaneGeometry(3, 4), new THREE.MeshLambertMaterial({ color: 0x3a2618 })); cdoor.position.set(cx, 2, cz - 20.08); cdoor.rotation.y = Math.PI; scene.add(cdoor);
    for (const [px, pz] of [[cx - 15, cz - 15], [cx + 15, cz - 15], [cx - 15, cz + 15], [cx + 15, cz + 15]]) treeSpots.push([px, pz]);
  }
  // trees
  for (const r of [-180, 180]) for (let t = -170; t <= 170; t += 14) { if (ROADS.some(q => Math.abs(q - t) < 9)) continue; treeSpots.push([t, r + Math.sign(r) * 13], [r + Math.sign(r) * 13, t]); }
  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.28, 2.4, 6); trunkGeo.translate(0, 1.2, 0);
  const crownGeo = new THREE.IcosahedronGeometry(1.9, 0); crownGeo.translate(0, 3.6, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshLambertMaterial({ color: 0x6a4a30 }), treeSpots.length);
  const crowns = new THREE.InstancedMesh(crownGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), treeSpots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color();
  treeSpots.forEach(([x, z], i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand(0, TAU)); const k = rand(0.8, 1.25); s.set(k, k, k); p.set(x, 0, z); m.compose(p, q, s); trunks.setMatrixAt(i, m); crowns.setMatrixAt(i, m); crowns.setColorAt(i, col.setHSL(rand(0.22, 0.32), 0.5, rand(0.3, 0.42))); addCircle(x, z, 0.4); });
  trunks.castShadow = crowns.castShadow = true; scene.add(trunks, crowns);
  const poleGeo = new THREE.CylinderGeometry(0.09, 0.12, 6, 5); poleGeo.translate(0, 3, 0);
  const headGeo = new THREE.BoxGeometry(1.4, 0.2, 0.45); headGeo.translate(0.6, 6, 0);
  const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshLambertMaterial({ color: 0x2a2c30 }), lampSpots.length);
  const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshBasicMaterial({ color: 0xffe6b0 }), lampSpots.length);
  lampSpots.forEach(([x, z, vert], i) => { const near = vert ? ROADS.reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a) : ROADS.reduce((a, b) => Math.abs(b - z) < Math.abs(a - z) ? b : a); const ang = vert ? (x > near ? Math.PI : 0) : (z > near ? Math.PI / 2 : -Math.PI / 2); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ang); s.set(1, 1, 1); p.set(x, 0, z); m.compose(p, q, s); poles.setMatrixAt(i, m); heads.setMatrixAt(i, m); addCircle(x, z, 0.2); });
  poles.castShadow = true; scene.add(poles, heads); lampHeads = heads;
})();

// ---------------------------------------------------------------- shared sprite bits
const shadowGeo = new THREE.CircleGeometry(1, 16); shadowGeo.rotateX(-Math.PI / 2);
const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false });
function camVectors() { return { fx: -Math.sin(cam.yaw), fz: -Math.cos(cam.yaw), rx: Math.cos(cam.yaw), rz: -Math.sin(cam.yaw) }; }
function relAngle(angle) { const c = camVectors(), dx = Math.sin(angle), dz = Math.cos(angle); return Math.atan2(dx * c.rx + dz * c.rz, dx * c.fx + dz * c.fz); }

// characters: the animated 8-direction farmer sprites, recolored per role
const loader = new THREE.TextureLoader();
function rgb2hsv(r, g, b) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) { if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h /= 6; if (h < 0) h += 1; } return [h, mx ? d / mx : 0, mx]; }
function hsv2rgb(h, s, v) { const i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s); return [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][((i % 6) + 6) % 6]; }
const SHEET_IMG = {};
for (const set in window.CHAR_SETS) { SHEET_IMG[set] = {}; for (const k in window.CHAR_SETS[set]) { const im = () => { const q = new Image(); q.src = window.CHAR_SETS[set][k]; return q; }; if (window.WEB) { let c = null; Object.defineProperty(SHEET_IMG[set], k, { get: () => c || (c = im()) }); } else SHEET_IMG[set][k] = im(); } } /* on the web each sheet is downloaded the first time it is needed */
// a recolored copy of one sheet; skin tones are kept
function sheetTexture(anim, opt, set = 'civa') {
  const t = new THREE.Texture(); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  const img = SHEET_IMG[set][anim] || SHEET_IMG[set][anim === 'crouchwalk' ? 'walk' : 'idle'];
  const go = () => {
    const sc = PHONE ? 0.75 : 1, c = canvas(img.width * sc, img.height * sc), x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
    if (opt) {
      const id = x.getImageData(0, 0, c.width, c.height), d = id.data;
      for (let i = 0; i < d.length; i += 4) {
        if (!d[i + 3]) continue;
        let [h, s, v] = rgb2hsv(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255);
        if ((h <= 0.11 || h >= 0.97) && s >= 0.15 && s <= 0.6 && v >= 0.55) continue; // skin
        if (opt.hue != null) { h = opt.hue; if (s < 0.12) s = 0.25; } else if (opt.shift != null) h = (h + opt.shift) % 1;
        s = Math.min(1, s * (opt.sat || 1)); v = Math.min(1, v * (opt.val || 1));
        const [r, g, b] = hsv2rgb(h, s, v); d[i] = r * 255; d[i + 1] = g * 255; d[i + 2] = b * 255;
      }
      x.putImageData(id, 0, 0);
    }
    t.image = c; t.needsUpdate = true;
  };
  if (img.complete && img.naturalWidth) go(); else img.addEventListener('load', go);
  return t;
}
const ANIM = { walk: { cols: 12, fps: 12 }, run: { cols: 8, fps: 12 }, idle: { cols: 1, fps: 1 }, punch: { cols: 6, fps: 20 }, phone: { cols: 1, fps: 1 }, phonewalk: { cols: 12, fps: 12 }, gun: { cols: 1, fps: 1 }, gunwalk: { cols: 12, fps: 12 }, gunrun: { cols: 8, fps: 12 }, crouch: { cols: 1, fps: 1 }, crouchwalk: { cols: 12, fps: 12 } };
for (const w of ['smg', 'shotgun', 'rifle']) Object.assign(ANIM, { ['gun_' + w]: { cols: 1, fps: 1 }, ['gunwalk_' + w]: { cols: 12, fps: 12 }, ['gunrun_' + w]: { cols: 8, fps: 12 } });
/* where the pistol's muzzle sits in each sprite set's aiming pose: [right, up, forward] in metres, measured in the sprite generator */
const MUZZLE = { pistol: { moose: [0.086, 1.592, 0.881], rico: [0.022, 1.252, 0.723], reyes: [0.027, 1.442, 0.819], cop: [0.028, 1.426, 0.817], civa: [0.024, 1.412, 0.804], civb: [0.024, 1.337, 0.759], moosevet: [0.079, 1.592, 0.876], ricoyoung: [0.023, 1.215, 0.703], kane: [0.049, 1.484, 0.849] }, smg: {moose: [0.052, 1.487, 0.81], rico: [0.042, 1.18, 0.603], reyes: [0.047, 1.353, 0.672], cop: [0.046, 1.338, 0.674], civa: [0.045, 1.326, 0.658], civb: [0.045, 1.256, 0.626], moosevet: [0.05, 1.488, 0.791], ricoyoung: [0.04, 1.146, 0.589], kane: [0.051, 1.392, 0.739]}, shotgun: {moose: [0.111, 1.59, 0.932], rico: [0.088, 1.26, 0.758], reyes: [0.102, 1.444, 0.811], cop: [0.102, 1.428, 0.814], civa: [0.101, 1.414, 0.8], civb: [0.096, 1.341, 0.774], moosevet: [0.112, 1.589, 0.916], ricoyoung: [0.086, 1.223, 0.747], kane: [0.104, 1.487, 0.871]}, rifle: {moose: [0.111, 1.58, 0.932], rico: [0.088, 1.25, 0.757], reyes: [0.102, 1.434, 0.811], cop: [0.102, 1.418, 0.814], civa: [0.101, 1.404, 0.8], civb: [0.096, 1.331, 0.774], moosevet: [0.112, 1.579, 0.916], ricoyoung: [0.086, 1.223, 0.747], kane: [0.104, 1.477, 0.871]} };
const PUNCH_T = 0.3;
const DIR_ROWS = ['S', 'SW', 'W', 'NW', 'N', 'NE', 'E', 'SE'], DIR_BY_REL = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
function look(opt, set) { /* each sheet is recoloured the first time someone with this look needs it */
  const L = { set: set || 'civa' }, cache = {}; for (const a in ANIM) Object.defineProperty(L, a, { get: () => cache[a] || (cache[a] = sheetTexture(a, opt, set)), enumerable: true }); return L; }
const LOOKS = {
  vee: [look(null, 'civa')],
  big: [look(null, 'moose')], small: [look(null, 'rico')], reyes: [look(null, 'reyes')],
  cop: [look(null, 'cop')],
  guard: look({ hue: 0.09, sat: 0.45, val: 0.8 }, 'cop'),
  moosevet: look(null, 'moosevet'), ricoyoung: look(null, 'ricoyoung'), kane: look(null, 'kane'),
  viper: look({ hue: 0.36, sat: 1.3, val: 0.55 }, 'civb'), lord: look({ hue: 0.08, sat: 0.25, val: 1.25 }, 'civa'), vipers: [look({ hue: 0.33, sat: 1.4, val: 0.7 }, 'civa'), look({ hue: 0.35, sat: 1.4, val: 0.65 }, 'civb')],
  marlow: look({ hue: 0.58, sat: 0.45, val: 1.2 }, 'civb'), dex: look({ hue: 0.78, sat: 1.1, val: 0.65 }, 'civa'), kade: look({ hue: 0.6, sat: 0.1, val: 0.3 }, 'civa'), wardens: [look({ hue: 0.13, sat: 1.5, val: 0.95 }, 'civa'), look({ hue: 0.12, sat: 1.5, val: 0.9 }, 'civb')],
  gang: [look({ hue: 0.0, sat: 1.6, val: 0.8 }, 'civa'), look({ hue: 0.0, sat: 1.6, val: 0.8 }, 'civb')],
  civ: [look(null, 'civa'), look(null, 'civb'), look({ shift: 0.33 }, 'civa'), look({ shift: 0.4 }, 'civb'), look({ shift: 0.55 }, 'civa'), look({ shift: 0.2 }, 'civb'), look({ hue: 0.08, sat: 0.6, val: 1.1 }, 'civa'), look({ shift: 0.75 }, 'civb')],
};
const SPR = 128 / 45.25; // frame size in world units (sprite scale is 45.25 px per metre at 1x)

const freeSheet = t => { const c = t.image; if (c && c.width > 1) setTimeout(() => { c.width = c.height = 1; }, 0); }; /* phones: once a sheet is on the graphics chip, give its memory back */
const blankTex = new THREE.DataTexture(new Uint8Array(4), 1, 1); blankTex.needsUpdate = true;
const ready = t => window.WEB && !t.image ? blankTex : t; /* nothing is drawn until the picture has arrived */
class Person {
  constructor(lk, x, z, role) {
    this.look = lk; this.role = role; this.pos = new THREE.Vector3(x, 0, z); this.angle = rand(0, TAU); this.moving = false; this.t = rand(0, 10); this.hp = 30; this.down = false; this.downT = 0;
    this.H = 1.75; this.tex = {};
    this.mat = new THREE.SpriteMaterial({ map: ready(this.tx('idle')), alphaTest: 0.3, fog: true });
    this.sprite = new THREE.Sprite(this.mat); this.sprite.center.set(0.5, 0.1875);
    const k = role === 'player' ? 1 : rand(0.92, 1.04); this.sprite.scale.set(SPR * k, SPR * k, 1);
    this.shadow = new THREE.Mesh(shadowGeo, shadowMat); this.shadow.scale.set(0.42, 1, 0.42);
    scene.add(this.sprite, this.shadow); this.flash = 0; this.speedMul = 1;
  }
  update(dt) {
    if (this.down) {
      this.sprite.center.set(0.5, 0.5); this.mat.rotation = Math.PI / 2 * (this.fallDir || 1); this.mat.map = ready(this.tx('idle'));
      this.sprite.position.set(this.pos.x, 0.25, this.pos.z); this.mat.color.set(0x8a8a8a).multiply(SPR_TINT);
      this.shadow.position.set(this.pos.x, 0.05, this.pos.z); return;
    }
    this.punchT = (this.punchT || 0) - dt; const punching = this.punchT > 0;
    const gunOn = (this.holdGun && !this.crouch) || (this.gunT || -9) > now - 1.4; /* crouched: the gun stays tucked in until he fires */ /* a gun out: it is drawn in his hands, aimed while standing or walking */
    const wsf = this.wpn && this.wpn !== 'pistol' ? '_' + this.wpn : '';
    let anim = gunOn ? (!this.moving ? 'gun' : this.speedMul > 2 ? 'gunrun' : 'gunwalk') + wsf : punching ? 'punch' : this.crouch ? (this.moving ? 'crouchwalk' : 'crouch') : this.phoneOn ? (this.moving ? 'phonewalk' : 'phone') : !this.moving ? 'idle' : this.speedMul > 2 ? 'run' : 'walk'; if (window.WEB && !this.tx(anim).image) anim = this.tx('walk').image ? 'walk' : 'idle'; const A = ANIM[anim]; /* still downloading: walk on */
    this.t += dt * (this.moving ? 1 : 0);
    const col = punching && !gunOn ? Math.min(A.cols - 1, Math.floor((1 - this.punchT / PUNCH_T) * A.cols)) : this.moving ? Math.floor(this.t * A.fps * Math.min(1.5, Math.max(0.7, this.speedMul / (anim === 'run' ? 3.2 : 1)))) % A.cols : 0;
    const rel = relAngle(this.angle), row = DIR_ROWS.indexOf(DIR_BY_REL[((Math.round(rel / (Math.PI / 4)) % 8) + 8) % 8]);
    const t = this.tx(anim); t.offset.set(col / A.cols, 1 - (row + 1) / 8); this.mat.map = ready(t);
    this.sprite.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.shadow.position.set(this.pos.x, 0.05, this.pos.z);
    this.flash -= dt; this.mat.color.set(this.flash > 0 ? 0xff7070 : 0xffffff).multiply(SPR_TINT);
  }
  tx(a) { let t = this.tex[a]; if (!t) { t = this.look[a].clone(); t.repeat.set(1 / ANIM[a].cols, 1 / 8); if (PHONE && ANIM[a].cols > 1) t.onUpdate = freeSheet; this.tex[a] = t; } return t; }
  standUp() { this.down = false; this.sprite.center.set(0.5, 0.1875); this.mat.rotation = 0; this.mat.color.set(0xffffff); }
  setVisible(v) { this.sprite.visible = v; this.shadow.visible = v; }
  remove() { scene.remove(this.sprite, this.shadow); this.mat.dispose(); }
}

// ---------------------------------------------------------------- cars: our own low-poly 3D cars, built from boxes
const CAR_STATS = {
  'sports-car': [44, 26, 90], 'muscle-car': [41, 24, 110], coupe: [36, 20, 100], convertible: [36, 20, 90], sedan: [32, 17, 100], taxi: [33, 17, 100], police: [38, 22, 150],
  'compact-car': [29, 16, 80], 'electric-car': [33, 22, 90], suv: [31, 16, 140], minivan: [27, 13, 120], 'pickup-truck': [30, 15, 140], 'delivery-van': [25, 11, 160],
  'classic-car': [30, 14, 100], 'ice-cream-truck': [24, 10, 160], boat: [30, 12, 160], 'camper-van': [23, 10, 170], bike: [40, 26, 60], 'prison-van': [22, 9, 300],
};
const TRAFFIC_TYPES = ['sedan', 'sedan', 'taxi', 'taxi', 'compact-car', 'coupe', 'suv', 'minivan', 'pickup-truck', 'delivery-van', 'electric-car', 'convertible', 'classic-car', 'sports-car', 'muscle-car', 'camper-van', 'bike', 'bike'];
// L length, W width, H body height, cab [front, back] as fractions of length from the front, ch cabin height, colors
const CAR_DEFS = {
  sedan: { L: 4.6, W: 1.85, H: 0.7, cab: [0.3, 0.78], ch: 0.6 }, taxi: { L: 4.6, W: 1.85, H: 0.7, cab: [0.3, 0.78], ch: 0.6, color: 0xf2c218, taxi: true },
  police: { L: 4.7, W: 1.9, H: 0.72, cab: [0.3, 0.78], ch: 0.6, color: 0xf4f4f4, police: true },
  'compact-car': { L: 3.7, W: 1.7, H: 0.75, cab: [0.25, 0.9], ch: 0.65 }, coupe: { L: 4.4, W: 1.85, H: 0.62, cab: [0.36, 0.76], ch: 0.52 },
  'electric-car': { L: 4.5, W: 1.85, H: 0.66, cab: [0.24, 0.85], ch: 0.6, colors: [0xffffff, 0xd8e8f0, 0x2a3a4a] },
  convertible: { L: 4.4, W: 1.85, H: 0.62, cab: [0.4, 0.72], ch: 0, open: true }, 'classic-car': { L: 4.9, W: 1.9, H: 0.7, cab: [0.34, 0.72], ch: 0.6, colors: [0x7ac8c0, 0xe8a0a8, 0xf0e2b0] },
  'sports-car': { L: 4.4, W: 1.9, H: 0.5, cab: [0.4, 0.78], ch: 0.48, colors: [0xe02828, 0x2a2a2a, 0xff8a1a, 0x1a6ae0] },
  'muscle-car': { L: 4.7, W: 1.95, H: 0.62, cab: [0.42, 0.8], ch: 0.52, color: 0xf2c218, stripes: true },
  suv: { L: 4.8, W: 2.0, H: 0.95, cab: [0.28, 0.96], ch: 0.7 }, minivan: { L: 4.8, W: 1.95, H: 0.9, cab: [0.2, 0.97], ch: 0.8 },
  'pickup-truck': { L: 5.2, W: 2.0, H: 0.85, cab: [0.25, 0.52], ch: 0.75, bed: true }, 'delivery-van': { L: 5.6, W: 2.1, H: 1.0, cab: [0.08, 0.98], ch: 1.3, colors: [0xffffff, 0xe8d8b8, 0x8aa0b8], box: true },
  'camper-van': { L: 5.8, W: 2.1, H: 1.0, cab: [0.1, 0.98], ch: 1.3, colors: [0xf0e8d8], box: true, stripe: 0x3a8ac8 },
  'prison-van': { L: 6.0, W: 2.2, H: 1.0, cab: [0.08, 0.98], ch: 1.45, color: 0xe4e6e8, box: true, stripe: 0x1a3a7a, prison: true },
  'ice-cream-truck': { L: 5.4, W: 2.1, H: 1.0, cab: [0.1, 0.98], ch: 1.3, color: 0xfff4f8, box: true, icecream: true },
};
const CAR_COLORS = [0xc83a3a, 0x3a6ac8, 0x2a2a2e, 0xe8e8e8, 0x8a9aa8, 0x3a8a5a, 0xd88a3a, 0x6a3a8a, 0x1a3a6a, 0xb8b0a0];
const matCache = {};
const lam = (c, opts) => { const k = c + (opts ? JSON.stringify(opts) : ''); return matCache[k] || (matCache[k] = new THREE.MeshLambertMaterial(Object.assign({ color: c }, opts || {}))); };
const GLASS = 0x22303e, TYRE = 0x1a1a1c, TRIM = 0x2c2c30;
const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 14); wheelGeo.rotateZ(Math.PI / 2);
const hubGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.28, 8); hubGeo.rotateZ(Math.PI / 2);
function buildBike() {
  const g = new THREE.Group(), paint = new THREE.MeshLambertMaterial({ color: pick([0xd02a2a, 0x2a2a2e, 0x2a6ad0, 0xe0a020, 0x3a9a4a]) }), parts = { paint, wheels: [], lights: [] };
  const box = (w, h, l, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mat); m.position.set(x, y, z); g.add(m); return m; };
  const wg = new THREE.CylinderGeometry(0.34, 0.34, 0.16, 14); wg.rotateZ(Math.PI / 2); const hg = new THREE.CylinderGeometry(0.14, 0.14, 0.18, 8); hg.rotateZ(Math.PI / 2);
  for (const sz of [-1, 1]) { const w = new THREE.Group(); w.add(new THREE.Mesh(wg, lam(TYRE)), new THREE.Mesh(hg, lam(0xb8b8b8))); w.position.set(0, 0.34, sz * 0.74); g.add(w); parts.wheels.push(w); }
  box(0.12, 0.12, 1.3, lam(0x2a2a2e), 0, 0.5, 0);           // frame
  box(0.34, 0.3, 0.7, paint, 0, 0.72, 0.2);                 // tank
  box(0.3, 0.14, 0.7, lam(0x1a1a1a), 0, 0.82, -0.36);       // seat
  box(0.3, 0.12, 0.5, paint, 0, 0.62, -0.72);               // rear fender
  box(0.1, 0.55, 0.1, lam(0x9a9a9a), 0, 0.68, 0.66);        // fork
  box(0.78, 0.06, 0.07, lam(0x222222), 0, 1.0, 0.6);        // handlebar
  box(0.09, 0.09, 0.6, lam(0xa8a8a8), 0.2, 0.38, -0.36);    // exhaust
  box(0.18, 0.14, 0.06, new THREE.MeshBasicMaterial({ color: 0xfff2c0 }), 0, 0.86, 0.72);
  box(0.16, 0.08, 0.04, new THREE.MeshBasicMaterial({ color: 0xd02020 }), 0, 0.72, -0.98);
  g.userData = parts; return { g, L: 2.0, W: 0.7, H: 1.0 };
}
// ---- headlight beams and street-light pools: additive glows on the ground, only visible after dark
const glowTex = (() => { const c = canvas(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const beamTex = (() => { const c = canvas(64, 128), x = c.getContext('2d'); for (let y = 0; y < 128; y++) { const f = y / 128, w = 10 + f * 52, a = (1 - f) * 0.9; const g = x.createLinearGradient(32 - w / 2, 0, 32 + w / 2, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, y, 64, 1); } return new THREE.CanvasTexture(c); })();
const beamGeo = new THREE.PlaneGeometry(3.8, 9); beamGeo.rotateX(-Math.PI / 2); beamGeo.translate(0, 0, 4.5);
const glowGeo = new THREE.PlaneGeometry(1, 1); glowGeo.rotateX(-Math.PI / 2);
const brakeMat = new THREE.MeshBasicMaterial({ map: glowTex, color: 0xff2a1a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
const beamMat = new THREE.MeshBasicMaterial({ map: beamTex, color: 0xfff0c8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
function buildBoat() { /* a small open motorboat; forward is +z */
  const g = new THREE.Group(), paint = new THREE.MeshLambertMaterial({ color: 0x1a6ae0 }), parts = { paint, wheels: [], lights: [] };
  const box = (w, h, l, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mat); m.position.set(x, y, z); g.add(m); return m; };
  const hullShape = (k) => { const sh = new THREE.Shape(); sh.moveTo(-1.05 * k, 2.45 * k); sh.lineTo(1.05 * k, 2.45 * k); sh.lineTo(1.05 * k, -1.0 * k); sh.quadraticCurveTo(0.9 * k, -2.2 * k, 0, -2.75 * k); sh.quadraticCurveTo(-0.9 * k, -2.2 * k, -1.05 * k, -1.0 * k); sh.closePath(); return sh; };
  const slab = (k, h, mat, y) => { const ge = new THREE.ExtrudeGeometry(hullShape(k), { depth: h, bevelEnabled: false }); ge.rotateX(-Math.PI / 2); const m = new THREE.Mesh(ge, mat); m.position.y = y; g.add(m); return m; };
  slab(1, 0.42, lam(0xf2f2ee), 0); slab(1.01, 0.14, paint, 0.42); slab(1, 0.12, lam(0xf2f2ee), 0.56); slab(0.86, 0.04, lam(0xb08850), 0.66);
  box(1.5, 0.5, 0.5, lam(0xf2f2ee), 0, 0.92, 0.55);                                  // console
  const ws = box(1.6, 0.42, 0.05, lam(GLASS, { transparent: true, opacity: 0.7 }), 0, 1.3, 0.78); ws.rotation.x = -0.4; // windscreen
  box(0.36, 0.06, 0.06, lam(0x222222), -0.35, 1.2, 0.36);                            // wheel
  for (const sx of [-0.45, 0.45]) box(0.6, 0.28, 0.6, lam(0xe8e2d0), sx, 0.82, -0.35); // seats
  box(1.7, 0.3, 0.55, lam(0xe8e2d0), 0, 0.82, -1.7);                                  // back bench
  box(0.42, 0.95, 0.42, lam(0x1a1a1c), 0, 0.75, -2.62); box(0.5, 0.36, 0.6, lam(0x1a1a1c), 0, 1.25, -2.62); // outboard
  box(0.12, 0.12, 0.04, new THREE.MeshBasicMaterial({ color: 0xff2a2a }), -0.95, 0.62, 1.4); box(0.12, 0.12, 0.04, new THREE.MeshBasicMaterial({ color: 0x2aff5a }), 0.95, 0.62, 1.4); // nav lights
  box(0.1, 0.5, 0.1, lam(0xdddddd), 0, 1.0, -2.2); box(0.16, 0.12, 0.16, new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, 1.3, -2.2);
  const fig = (x, z) => { const h = new THREE.Group(); h.position.set(x, 0.92, z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.4, 0.28), new THREE.MeshLambertMaterial({ color: 0x555555 })); body.position.y = 0.2; h.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.29, 0.27), new THREE.MeshLambertMaterial({ color: 0xd8a07a })); head.position.y = 0.55; h.add(head);
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.09, 0.29), new THREE.MeshLambertMaterial({ color: 0x2a1e16 })); hair.position.y = 0.72; h.add(hair);
    h.userData = { body, head, hair }; h.visible = false; g.add(h); return h; };
  parts.pilot = fig(-0.45, -0.35); parts.guest = fig(0.45, -0.35);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData = parts; return { g, L: 5.2, W: 2.1, H: 1.4 };
}
function buildCar(type) {
  if (type === 'bike') return buildBike();
  if (type === 'boat') return buildBoat();
  const D = CAR_DEFS[type] || CAR_DEFS.sedan, g = new THREE.Group(), color = D.color != null ? D.color : pick(D.colors || CAR_COLORS);
  const paint = new THREE.MeshLambertMaterial({ color }), parts = { paint, wheels: [], lights: [] };
  const box = (w, h, l, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mat); m.position.set(x, y, z); g.add(m); return m; };
  const L = D.L, W = D.W, base = 0.32, top = base + D.H;
  // forward is +z: front of the car at z = +L/2
  const zf = f => L / 2 - f * L; parts.dims = { L, W, base, top, D };
  box(W, D.H, L, paint, 0, base + D.H / 2, 0);
  box(W + 0.04, 0.18, 0.2, lam(TRIM), 0, base + 0.12, L / 2); box(W + 0.04, 0.18, 0.2, lam(TRIM), 0, base + 0.12, -L / 2);
  if (!D.open && D.ch > 0) {
    const c0 = zf(D.cab[0]), c1 = zf(D.cab[1]), cl = c0 - c1, cw = W * (D.box ? 1 : 0.86);
    if (D.box) { // tall van body with windscreen at the front
      box(cw, D.ch, cl, paint, 0, top + D.ch / 2, (c0 + c1) / 2);
      box(cw * 0.9, D.ch * 0.45, 0.05, lam(GLASS), 0, top + D.ch * 0.62, c0 + 0.03);
      for (const sx of [-1, 1]) box(0.05, D.ch * 0.4, Math.min(1.1, cl * 0.25), lam(GLASS), sx * (cw / 2 + 0.02), top + D.ch * 0.62, c0 - 0.6);
      if (D.stripe != null) for (const sx of [-1, 1]) box(0.04, 0.22, cl, lam(D.stripe), sx * (cw / 2 + 0.02), top + 0.25, (c0 + c1) / 2);
    } else {
      box(cw * 0.98, D.ch, cl, lam(GLASS), 0, top + D.ch / 2, (c0 + c1) / 2); // glass all round
      box(cw * 1.0, 0.08, cl * 0.82, paint, 0, top + D.ch + 0.04, (c0 + c1) / 2 - cl * 0.04); // roof
      for (const zz of [c0 - 0.04, c1 + 0.04]) box(cw, D.ch, 0.08, paint, 0, top + D.ch / 2, zz); // pillars
    }
  } else if (D.open) { box(W * 0.9, 0.35, 0.06, lam(GLASS), 0, top + 0.18, zf(D.cab[0])); box(W * 0.8, 0.15, (D.cab[1] - D.cab[0]) * L * 0.7, lam(0x3a2a22), 0, top + 0.02, zf((D.cab[0] + D.cab[1]) / 2));
    /* no roof: the people inside show. Seats: driver, front passenger, two in the back */
    parts.heads = [[0.23, D.cab[0] + 0.14], [-0.23, D.cab[0] + 0.14], [0.23, D.cab[1] - 0.06], [-0.23, D.cab[1] - 0.06]].map(([fx, fz]) => {
      const h = new THREE.Group(); h.position.set(fx * W, top + 0.05, zf(fz));
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.26), new THREE.MeshLambertMaterial({ color: 0x555555 })); body.position.y = 0.14; h.add(body);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.26), new THREE.MeshLambertMaterial({ color: 0xd8a07a })); head.position.y = 0.45; h.add(head);
      const hair = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.28), new THREE.MeshLambertMaterial({ color: 0x2a1e16 })); hair.position.y = 0.62; h.add(hair);
      h.userData = { body, head, hair }; h.visible = false; g.add(h); return h; }); }
  if (D.bed) { const b0 = zf(D.cab[1]) - 0.05, bl = b0 + L / 2; for (const sx of [-1, 1]) box(0.08, 0.4, bl, paint, sx * (W / 2 - 0.04), top + 0.2, b0 - bl / 2); box(W, 0.4, 0.08, paint, 0, top + 0.2, -L / 2 + 0.04); }
  if (D.stripes) for (const sx of [-0.25, 0.25]) box(0.22, 0.02, L * 0.98, lam(0x1a1a1a), sx, top + 0.005, 0), box(0.22, 0.02, (D.cab[1] - D.cab[0]) * L, lam(0x1a1a1a), sx, top + D.ch + 0.09, zf((D.cab[0] + D.cab[1]) / 2));
  if (D.taxi) { box(0.7, 0.22, 0.3, lam(0xffffff, { emissive: 0x554400 }), 0, top + D.ch + 0.19, zf(0.55)); for (const sx of [-1, 1]) box(0.03, 0.18, L * 0.5, lam(0x1a1a1a), sx * (W / 2 + 0.01), base + D.H * 0.55, 0); }
  if (D.police) {
    for (const sx of [-1, 1]) box(0.03, D.H * 0.55, L * 0.45, lam(0x1a2a6a), sx * (W / 2 + 0.01), base + D.H * 0.45, -0.1);
    box(W * 1.0, 0.06, L * 0.3, lam(0x1a1a1a), 0, top + 0.03, zf(0.12));
    const r = box(0.5, 0.16, 0.3, new THREE.MeshLambertMaterial({ color: 0x8a1010 }), -0.27, top + D.ch + 0.16, zf(0.55));
    const b = box(0.5, 0.16, 0.3, new THREE.MeshLambertMaterial({ color: 0x10208a }), 0.27, top + D.ch + 0.16, zf(0.55));
    parts.bar = [r, b];
  }
  if (D.prison) {
    const bars = lam(0x1a1a1a), c1 = zf(D.cab[1]);
    box(W * 0.6, 0.5, 0.05, lam(0x6a7a88), 0, top + D.ch * 0.62, c1 - 0.03);
    for (let i = 0; i < 6; i++) box(0.05, 0.5, 0.07, bars, -W * 0.27 + i * W * 0.108, top + D.ch * 0.62, c1 - 0.05);
    for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) { box(0.05, 0.35, 0.8, lam(0x6a7a88), sx * (W / 2 + 0.02), top + D.ch * 0.65, -0.6 - k * 1.4); for (let i = 0; i < 4; i++) box(0.07, 0.35, 0.05, bars, sx * (W / 2 + 0.03), top + D.ch * 0.65, -0.3 - k * 1.4 - i * 0.2); }
    const r = box(0.5, 0.16, 0.3, new THREE.MeshLambertMaterial({ color: 0x8a1010 }), -0.3, top + D.ch + 0.08, zf(0.2));
    const b = box(0.5, 0.16, 0.3, new THREE.MeshLambertMaterial({ color: 0x10208a }), 0.3, top + D.ch + 0.08, zf(0.2));
    parts.bar = [r, b];
  }
  if (D.icecream) {
    for (const sx of [-1, 1]) box(0.04, 0.3, L * 0.7, lam(0xff8ab8), sx * (W / 2 + 0.03), top + 0.85, -0.2);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.8, 10), lam(0xd8a060)); cone.rotation.x = Math.PI; cone.position.set(0, top + D.ch + 0.45, -0.4); g.add(cone);
    const sc = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), lam(0xff9ac8)); sc.position.set(0, top + D.ch + 0.95, -0.4); g.add(sc);
  }
  // lights
  for (const sx of [-1, 1]) {
    box(0.36, 0.14, 0.04, new THREE.MeshBasicMaterial({ color: 0xfff2c0 }), sx * (W / 2 - 0.3), base + D.H * 0.7, L / 2 + 0.01);
    const tl = box(0.32, 0.14, 0.04, new THREE.MeshBasicMaterial({ color: 0x9a1818 }), sx * (W / 2 - 0.28), base + D.H * 0.7, -L / 2 - 0.01); (parts.tails = parts.tails || []).push(tl.material);
  }
  // wheels
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = new THREE.Group(); w.add(new THREE.Mesh(wheelGeo, lam(TYRE)), new THREE.Mesh(hubGeo, lam(0xb8b8b8)));
    w.position.set(sx * (W / 2 - 0.12), 0.36, sz * (L / 2 - Math.min(0.85, L * 0.18))); g.add(w); parts.wheels.push(w);
  }
  const beam = new THREE.Group(); beam.position.set(0, 0.06, L / 2); g.add(beam); parts.beam = beam; // two headlight beams, one per lamp
  for (const sx of [-1, 1]) { const b = new THREE.Mesh(beamGeo, beamMat); b.scale.set(0.5, 1, 0.95); b.position.x = sx * (W / 2 - 0.3); b.rotation.y = -sx * 0.06; b.renderOrder = -1; beam.add(b); }
  const brake = new THREE.Mesh(glowGeo, brakeMat); brake.scale.set(W * 1.7, 1, 2.2); brake.position.set(0, 0.07, -L / 2 - 0.8); brake.renderOrder = -1; brake.visible = false; g.add(brake); parts.brake = brake;
  g.traverse(o => { if (o.isMesh && o.parent !== beam && o !== brake) o.castShadow = true; });
  g.userData = parts; return { g, L, W, H: top + (D.ch || 0.3) };
}
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const vehicles = [];
class Vehicle {
  constructor(type, x, z, angle, mode) {
    const st = CAR_STATS[type] || [30, 16, 100];
    this.type = type; this.pos = new THREE.Vector3(x, 0, z); this.angle = angle; this.speed = 0; this.mode = mode;
    this.maxSpeed = st[0]; this.accel = st[1]; this.maxHp = st[2]; this.hp = st[2]; this.burnT = 0; this.wreckT = 0; this.stuckT = 0; this.ghostT = 0; this.cruise = rand(10, 14); this.smokeT = 0;
    const b = buildCar(type); this.model = b.g; this.parts = b.g.userData; this.height = b.H; this.len = b.L / 2;
    this.radius = type === 'bike' ? 0.9 : Math.max(1.2, b.L * 0.3); this.halfL = b.L / 2; this.halfW = b.W / 2; this.isBike = type === 'bike'; this.roll = 0; this.lift = 0; this.model.rotation.order = 'YXZ';
    this.shadow = new THREE.Mesh(shadowGeo, shadowMat); this.shadow.scale.set(b.W * 0.62, 1, b.L * 0.58);
    scene.add(this.model, this.shadow);
    this.driver = mode === 'traffic' || mode === 'police'; this.spin = 0;
    if (type === 'police') this.siren = false;
    if (type === 'boat') { this.boat = true; this.grip = 0.35; this.shadow.scale.set(0.001, 1, 0.001); this.lift = -1.3; this.vy = 0; this.air = false; }
    vehicles.push(this);
  }
  get alive() { return this.mode !== 'wreck'; }
  render() {
    if (this.rider) { /* a traffic biker sits on his bike until someone takes it */
      const r = this.rider;
      if (!this.driver || !this.alive || (this.mode !== 'traffic' && !this.valet)) { r.remove(); this.rider = null; }
      else { r.pos.set(this.pos.x, 0, this.pos.z); r.angle = this.angle; r.moving = false; r.update(0.016); r.sprite.scale.y = r.sprite.scale.x * 0.8; r.sprite.position.y = 0.42 + this.lift; r.setVisible(this.model.visible); }
    }
    const running = this.alive && this.burnT <= 0 && (this.driver || !!this.driverSeat || this.mode === 'script' || this.mode === 'player');
    if (this.parts.beam) this.parts.beam.visible = running;
    if (this.parts.tails) { /* brake lights: bright red (and a red glow behind) while the car slows down */
      const sp = Math.abs(this.speed), dec = (this._ls ?? sp) - sp; this._ls = sp;
      if (running && dec > 0.06 && sp > 0.3) this.brakeT = 0.3; else this.brakeT = (this.brakeT || 0) - 0.016;
      const on = running && this.brakeT > 0; if (on !== this._brk) { this._brk = on; for (const t of this.parts.tails) t.color.setHex(on ? 0xff3a2a : 0x9a1818); this.parts.brake.visible = on; }
    }
    if (this.boat) { /* bob on the water, lean into turns, nose up with speed */
      const lean = clamp(angDiff(this.slip ?? this.angle, this.angle) * 0.6, -0.12, 0.12), dt = clamp(now - (this._lt ?? now), 0, 0.05); this._lt = now;
      const x = this.pos.x, z = this.pos.z, fx = Math.sin(this.angle), fz = Math.cos(this.angle), surf = WATER_Y + 0.3 + waveH(x, z, now);
      const pitchW = (waveH(x + fx * 1.2, z + fz * 1.2, now) - waveH(x - fx * 1.2, z - fz * 1.2, now)) / 2.4, rollW = (waveH(x + fz * 0.8, z - fx * 0.8, now) - waveH(x - fz * 0.8, z + fx * 0.8, now)) / 1.6;
      if (this.air) { /* flying off a wave */
        this.vy -= 17 * dt; this.lift += this.vy * dt; this.model.rotation.x = lerp(this.model.rotation.x, -0.12 + this.vy * 0.03, Math.min(1, dt * 4));
        if (this.lift <= surf) { this.lift = surf; this.air = false; const k = Math.min(1, -this.vy / 6); this.speed *= 0.93; if (this === player.car) shake(0.12 + k * 0.2, 0.25); splashSound(0.4 + k * 0.6);
          for (let i = 0; i < 10; i++) puff(x + rand(-1.4, 1.4), WATER_Y + 0.1, z + rand(-1.6, 1.6), 0xf4fbff, rand(0.8, 1.6), 0.8, rand(1, 3), 2.2); }
      } else {
        const launch = pitchW * this.speed; this.lift = lerp(this.lift, surf, Math.min(1, dt * 12));
        if (launch > 0.9 && this.speed > 13 && !(this.jumpT > now)) { this.air = true; this.vy = 2.4 + launch * 2.2; this.jumpT = now + 1.2; this.jumpT = now + 0.6; }
        this.model.rotation.x = lerp(this.model.rotation.x, -pitchW * 0.9 - clamp(this.speed / 30, 0, 1) * 0.09, Math.min(1, dt * 6));
      }
      this.roll = lerp(this.roll, rollW * 0.7 - lean, Math.min(1, dt * 5));
      if (Math.abs(this.speed) > 2.5) wakeAdd(this, dt);
      const P = this.parts, who = this.driverSeat, col = c => c === crew[0] ? [0xc8906a, 0xc8906a, 0xe8782a] : c === crew[1] ? [0xb07850, 0x1a1a1a, 0xe8782a] : c === crew[2] ? [0xc8906a, 0x1a2a5a, 0x2a3a6a] : [0xd8a07a, 0x2a1e16, 0x3a5a8a];
      const show = (f, c, look) => { f.visible = !!c && this.model.visible; if (!c) return; const k = look || col(c); f.userData.head.material.color.setHex(k[0]); f.userData.hair.material.color.setHex(k[1]); f.userData.body.material.color.setHex(k[2]); };
      const pas = crew.find(c => c.car === this && c !== who);
      show(P.pilot, who); show(P.guest, this.guest || pas, this.guest ? [0xe0b090, 0x1a2a5a, 0xf4f4f4] : null);
    }
    this.model.position.copy(this.pos); this.model.position.y += this.lift; this.model.rotation.y = this.angle; this.model.rotation.z = this.roll;
    this.shadow.position.set(this.pos.x, 0.04, this.pos.z); this.shadow.rotation.y = this.angle;
    this.spin += this.speed * 0.016 / 0.36; for (const w of this.parts.wheels) w.rotation.x = this.spin;
    if (this.parts.heads) { /* convertible: show whoever sits in it */
      const crewIn = crew.filter(c => c.car === this), drv = this.driverSeat && crewIn.includes(this.driverSeat) ? this.driverSeat : null;
      const npc = this.driver && this.alive && (this.mode === 'traffic' || this.mode === 'police') ? 'npc' : null, first = drv || npc;
      const seats = first ? [first, ...crewIn.filter(c => c !== drv)] : crewIn;
      this.parts.heads.forEach((h, i) => { const who = seats[i]; h.visible = !!who && this.model.visible; if (!who) return; const u = h.userData;
        const look = who === 'npc' ? (this.npcLook || (this.npcLook = { skin: pick([0xd8a07a, 0xb07850, 0x8a5a3a, 0xf0c8a0]), hair: pick([0x2a1e16, 0x5a3a1a, 0x1a1a1a, 0xc8a050]), body: pick([0x3a5a8a, 0x8a3a3a, 0x3a7a4a, 0x6a6a6a, 0xd8d8d8]) }))
          : who === crew[0] ? { skin: 0xc8906a, hair: 0xc8906a, body: 0xe8782a } : who === crew[1] ? { skin: 0xb07850, hair: 0x1a1a1a, body: 0xe8782a } : { skin: 0xc8906a, hair: 0x1a2a5a, body: 0x2a3a6a };
        u.head.material.color.setHex(look.skin); u.hair.material.color.setHex(look.hair); u.body.material.color.setHex(look.body); });
    }
    if (this.parts.bar) {
      const on = this.siren && this.alive, f = Math.floor(now * 6) % 2;
      this.parts.bar[0].material.emissive.setHex(on && f ? 0xff2020 : 0x000000); this.parts.bar[1].material.emissive.setHex(on && !f ? 0x3050ff : 0x000000);
    }
  }
  setWreck() { this.model.traverse(o => { if (o.isMesh) { o.material = lam(0x2a2522); } }); }
  remove() { scene.remove(this.model, this.shadow); if (this.rider) { this.rider.remove(); this.rider = null; } const i = vehicles.indexOf(this); if (i >= 0) vehicles.splice(i, 1); }
}
// keeps a person (position p, radius r) out of every car's real box footprint; returns the car it touched
function carPush(p, r) {
  let hit = null;
  for (const v of vehicles) {
    const dx = p.x - v.pos.x, dz = p.z - v.pos.z; if (dx > 5 || dx < -5 || dz > 5 || dz < -5) continue;
    const c = Math.cos(v.angle), s = Math.sin(v.angle), lf = dx * s + dz * c, lr = dx * c - dz * s, hl = v.halfL + r, hw = v.halfW + r;
    if (Math.abs(lf) < hl && Math.abs(lr) < hw) {
      let nf = lf, nr = lr; if (hl - Math.abs(lf) < hw - Math.abs(lr)) nf = Math.sign(lf || 1) * hl; else nr = Math.sign(lr || 1) * hw;
      p.x = v.pos.x + nf * s + nr * c; p.z = v.pos.z + nf * c - nr * s; hit = v;
    }
  }
  return hit;
}
function laneSetup(v, axisX, line, sign, along) { // put a vehicle on a lane
  v.dirIdx = axisX ? (sign > 0 ? 0 : 2) : (sign > 0 ? 1 : 3); v.line = line;
  const D = DIRS[v.dirIdx];
  if (axisX) { v.pos.z = line + D[0] * LANE; v.pos.x = along; } else { v.pos.x = line - D[1] * LANE; v.pos.z = along; }
  let next = null; for (const r of (sign > 0 ? ROADS : [...ROADS].reverse())) if ((r - along) * sign > 0.5) { next = r; break; }
  if (next === null) { v.dirIdx = (v.dirIdx + 2) % 4; return laneSetup(v, axisX, line, -sign, along); }
  v.nextI = next; v.angle = Math.atan2(D[0], D[1]);
}
function spawnTraffic(type, far) {
  for (let tries = 0; tries < 30; tries++) {
    const axisX = Math.random() < 0.5, line = pick(ROADS), sign = Math.random() < 0.5 ? 1 : -1, along = rand(-174, 174);
    if (ROADS.some(r => Math.abs(r - along) < 8)) continue;
    const x = axisX ? along : line, z = axisX ? line : along;
    if (far && Math.hypot(x - player.pos.x, z - player.pos.z) < far) continue;
    if (vehicles.some(o => Math.hypot(o.pos.x - x, o.pos.z - z) < 8)) continue;
    const v = new Vehicle(type || pick(TRAFFIC_TYPES), x, z, 0, 'traffic'); laneSetup(v, axisX, line, sign, along);
    if (v.isBike) { v.rider = new Person(pick(LOOKS.civ), x, z, 'civ'); v.cruise = rand(13, 17); }
    return v;
  }
  return null;
}
function snapToLane(v) { v.ov = 0; v.ovGoal = 0; v.ovBy = null;
  if (v.psg || inPS(v.pos)) { const nx = PSX.reduce((a, b) => Math.abs(b - v.pos.x) < Math.abs(a - v.pos.x) ? b : a), nz = PSZ.reduce((a, b) => Math.abs(b - v.pos.z) < Math.abs(a - v.pos.z) ? b : a), tx = player.pos.x - v.pos.x, tz = player.pos.z - v.pos.z;
    if (Math.abs(v.pos.x - nx) < Math.abs(v.pos.z - nz)) psLaneSetup(v, false, nx, Math.sign(tz) || 1, clamp(v.pos.z, PSZ[0] + 1, PSZ[4] - 1)); else psLaneSetup(v, true, nz, Math.sign(tx) || 1, clamp(v.pos.x, PSX[0] + 1, PSX[4] - 1)); return; }
  const nx = ROADS.reduce((a, b) => Math.abs(b - v.pos.x) < Math.abs(a - v.pos.x) ? b : a), nz = ROADS.reduce((a, b) => Math.abs(b - v.pos.z) < Math.abs(a - v.pos.z) ? b : a);
  const tx = player.pos.x - v.pos.x, tz = player.pos.z - v.pos.z;
  if (Math.abs(v.pos.x - nx) < Math.abs(v.pos.z - nz)) laneSetup(v, false, nx, Math.sign(tz) || 1, v.pos.z);
  else laneSetup(v, true, nz, Math.sign(tx) || 1, v.pos.x);
}

// ---------------------------------------------------------------- particles / effects / audio
const softTex = (() => { const c = canvas(32, 32), x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
const particles = [];
function puff(x, y, z, color, size, life, vy = 1, grow = 1.5, additive = false, vx = 0, vz = 0) {
  if (particles.length > 260) return;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
  s.position.set(x, y, z); s.scale.setScalar(size); scene.add(s);
  particles.push({ s, life, t: 0, vy, vx, vz, grow, size });
}
const tracers = [];
let nosShown = null, nosW = -1;
function nosHud() { const nv = !!(player.car && player.car.nitro); if (nv !== nosShown) { nosShown = nv; $('nos-bar').classList.toggle('hidden', !nv); } if (nv) { const w = Math.round(player.car.nos * 100); if (w !== nosW) { nosW = w; $('nos-fill').style.width = w + '%'; } } }
function nitroTick(v, want, dt) { /* Shift: burn nitrous for a few seconds, then it refills */
  if (!v.nitro) return false; if (v.nos == null) v.nos = 1;
  const on = want && v.nos > 0.01 && (v.nosOn || v.nos > 0.15) && v.speed > -1;
  if (on) { v.nos = Math.max(0, v.nos - dt / 2.2); if (!v.nosOn) { noiseSound(0.6, 1400, 0.1); tone(180, 0.45, 'sawtooth', 0.01, 240); shake(0.1, 0.3); }
    v.nosSnd = (v.nosSnd || 0) - dt; if (v.nosSnd <= 0) { v.nosSnd = 0.35; noiseSound(0.4, 900, 0.035); }
    const s = Math.sin(v.angle), c = Math.cos(v.angle), back = (v.len || 2) + 0.2;
    v.nosFx = (v.nosFx || 0) - dt; if (v.nosFx <= 0) { v.nosFx = 0.05; for (const sx of [-0.35, 0.35]) { const x = v.pos.x - s * back + c * sx, z = v.pos.z - c * back - s * sx; puff(x, 0.4, z, Math.random() < 0.5 ? 0x4a90ff : 0x9fd0ff, rand(0.18, 0.28), 0.12, 0, 1.1, true, -s * 2, -c * 2); } }
  } else v.nos = Math.min(1, v.nos + dt / 22);
  v.nosOn = on; return on;
}
// ---- tailing: a suspicion meter (fills while you are close and in view) and a distance gauge (too far for too long = lost)
let tailUsedT = 0;
function tailMeter(m, target, dt, o) { /* returns a fail reason, or null */
  const P = player.car ? player.car.pos : player.pos, d = dist2(target.pos, P), seen = !segBlocked(target.pos.x, target.pos.z, P.x, P.z);
  m.sus = m.sus || 0; m.lostT = m.lostT || 0;
  if (d < o.near && seen) m.sus += dt * (15 + (o.near - d) / o.near * 45); else if (d < o.near * 1.6 && seen) m.sus += dt * 4; else m.sus -= dt * 7;
  if (player.car && Math.abs(player.car.speed) > 1 && d < o.near * 0.6) m.sus += dt * 25; /* right on his bumper */
  m.sus = clamp(m.sus, 0, 100); m.lostT = d > o.lose ? m.lostT + dt : Math.max(0, m.lostT - dt * 2);
  tailUsedT = now; let el = $('tailmeter');
  if (!el) { el = document.createElement('div'); el.id = 'tailmeter'; el.innerHTML = '<div class="tm-row"><span>SUSPICION</span><div class="tm-bar"><div id="tm-sus"></div></div></div><div class="tm-row"><span>DISTANCE</span><div class="tm-dist"><div class="tm-zone"></div><div id="tm-dot"></div></div></div><div id="tm-msg"></div>'; document.body.appendChild(el); }
  el.classList.remove('hidden'); $('tm-sus').style.width = m.sus.toFixed(0) + '%'; $('tm-sus').style.background = m.sus > 70 ? '#ff3a2a' : m.sus > 35 ? '#ffaa2a' : '#ffd84a';
  const span = o.lose * 1.15, k = clamp(d / span, 0, 1); $('tm-dot').style.left = (k * 100).toFixed(1) + '%';
  el.querySelector('.tm-zone').style.left = (o.near / span * 100).toFixed(1) + '%'; el.querySelector('.tm-zone').style.width = ((o.far - o.near) / span * 100).toFixed(1) + '%';
  const msg = m.lostT > 0.2 ? `Too far! Losing ${o.who} in ${Math.max(0, Math.ceil(o.lostMax - m.lostT))}...` : d < o.near ? 'Too close! Back off.' : d > o.far ? 'Falling behind. Catch up.' : 'Good distance.';
  $('tm-msg').textContent = msg; $('tm-msg').className = m.lostT > 0.2 || d < o.near ? 'bad' : d > o.far ? 'warn' : 'ok';
  if (m.sus >= 100) return o.who.charAt(0).toUpperCase() + o.who.slice(1) + ' spotted you. Too close!';
  if (m.lostT > o.lostMax) return 'You lost ' + o.who + '. Too far behind.';
  return null;
}
function tailMeterHide() { const el = $('tailmeter'); if (el && now - tailUsedT > 0.25) el.classList.add('hidden'); }
function pickWpn(p) { /* which gun someone carries: cops pistols (some shotguns), gangs SMGs and rifles, guards shotguns */
  if (p.wpn) return p.wpn; const r = Math.random();
  return (p.wpn = p.look === LOOKS.guard ? 'shotgun' : p.role === 'cop' ? (r < 0.2 ? 'shotgun' : 'pistol') : p.role === 'gang' ? (r < 0.45 ? 'smg' : r < 0.7 ? 'rifle' : 'pistol') : p.gun ? (r < 0.5 ? 'rifle' : 'smg') : 'pistol');
}
function muzzleOf(p) { /* the tip of the gun in this person's hands, in the world */
  const MW = MUZZLE[p.wpn || 'pistol'] || MUZZLE.pistol, m = MW[(p.look && p.look.set) || 'civa'] || MW.civa, k = p.sprite.scale.x / SPR, sn = Math.sin(p.angle), cs = Math.cos(p.angle);
  return new THREE.Vector3(p.pos.x + (m[0] * cs + m[2] * sn) * k, p.pos.y + m[1] * k, p.pos.z + (-m[0] * sn + m[2] * cs) * k);
}
function tracer(a, b, color = 0xffe9a0) {
  if (a.y > 0.9) { /* a shot fired by someone on foot: he raises his gun, turns to the target, and the bullet leaves the muzzle */
    let who = null; for (const q of crew) if (!q.car && !q.down && Math.abs(q.pos.x - a.x) < 0.02 && Math.abs(q.pos.z - a.z) < 0.02) who = q;
    if (!who) for (const q of peds) if (!q.down && Math.abs(q.pos.x - a.x) < 0.02 && Math.abs(q.pos.z - a.z) < 0.02) { who = q; break; }
    if (who) { if (crew.includes(who)) { const cw = who.cur && who.weapons && who.weapons[who.cur] && !WEAPONS[who.cur].melee ? who.cur : 'pistol'; who.wpn = who === player ? (WEAPONS[state.cur].melee ? 'pistol' : state.cur) : cw; } else pickWpn(who); who.gunT = now; who.punchT = 0; who.angle = Math.atan2(b.x - who.pos.x, b.z - who.pos.z); a = muzzleOf(who); puff(a.x, a.y, a.z, 0xffd27a, 0.45, 0.06, 0, 1, true); }
  }
  const g = new THREE.BufferGeometry().setFromPoints([a, b]);
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 })); scene.add(l); tracers.push({ l, t: 0 });
}
const SETTINGS_KEY = 'breakout-settings-v1';
const settings = Object.assign({ master: 80, voice: 100, sfx: 80, music: 60, radio: {}, drive: PHONE ? 'screen' : 'classic', subs: true, help: true }, (() => { try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch (e) { return {}; } })());
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* storage blocked */ } }
let actx = null, muted = false, sirenOsc = null, sirenGain = null, sfxBus = null;
function applyVolume() { if (sfxBus) sfxBus.gain.value = settings.master / 100 * settings.sfx / 100; }
function initAudio() {
  if (actx) return; try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  sfxBus = actx.createGain(); sfxBus.connect(actx.destination); applyVolume();
  sirenOsc = actx.createOscillator(); sirenOsc.type = 'triangle'; sirenGain = actx.createGain(); sirenGain.gain.value = 0; sirenOsc.connect(sirenGain).connect(sfxBus); sirenOsc.start();
}
function noiseSound(dur, freq, vol, q = 1) {
  if (!actx || muted) return;
  const n = Math.floor(actx.sampleRate * dur), buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.5);
  const src = actx.createBufferSource(); src.buffer = buf; const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq; f.Q.value = q;
  const g = actx.createGain(); g.gain.value = vol; src.connect(f).connect(g).connect(sfxBus); src.start();
}
function splashSound(k = 1) { /* water, not metal: a soft low thump, a hiss of spray that falls away, then a few drips */
  if (!actx || muted) return; const t0 = actx.currentTime, sr = actx.sampleRate;
  const noise = (dur, shape) => { const n = Math.floor(sr * dur), b = actx.createBuffer(1, n, sr), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * shape(i / n); const s = actx.createBufferSource(); s.buffer = b; return s; };
  const thump = noise(0.35, x => Math.pow(1 - x, 3)), lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; const g1 = actx.createGain(); g1.gain.value = 0.7 * k; thump.connect(lp).connect(g1).connect(sfxBus); thump.start(t0);
  const hiss = noise(0.5 + k * 0.6, x => Math.min(1, x * 25) * Math.pow(1 - x, 1.6)), bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7; bp.frequency.setValueAtTime(2600, t0); bp.frequency.exponentialRampToValueAtTime(700, t0 + 0.5 + k * 0.6);
  const g2 = actx.createGain(); g2.gain.value = 0.45 * k; hiss.connect(bp).connect(g2).connect(sfxBus); hiss.start(t0 + 0.02);
  for (let i = 0; i < 3 + Math.round(k * 4); i++) { const o = actx.createOscillator(), g = actx.createGain(), t = t0 + 0.15 + Math.random() * (0.5 + k * 0.5), f = 700 + Math.random() * 900; o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.8, t + 0.06); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05 * k, t + 0.005); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07); o.connect(g).connect(sfxBus); o.start(t); o.stop(t + 0.08); }
}
const sfx = { pistol: () => noiseSound(0.18, 2400, 0.5), smg: () => noiseSound(0.1, 2800, 0.3), shotgun: () => noiseSound(0.35, 1500, 0.7), rifle: () => noiseSound(0.16, 3200, 0.45), boom: () => noiseSound(1.4, 400, 1.2), hit: () => noiseSound(0.06, 5000, 0.15), crash: () => noiseSound(0.3, 900, 0.5), punch: () => noiseSound(0.08, 700, 0.4) };

// ---------------------------------------------------------------- voices (generated offline, see voices.js) and synthesized sound effects
const VO = window.VOICES || { lines: {}, barks: {} };
const voByText = {}, voByWho = {}; for (const k in VO.lines) { const L = VO.lines[k]; voByText[L.text] = L; voByWho[L.who + '|' + L.text] = L; }
const VO_WHO = { Sully: 'sully', Frankie: 'debtor', 'Harbor Boy': 'thug', Smuggler: 'thug', Kessler: 'thug', Guard: 'police2', 'Crooked cop': 'police', Lena: 'lena', Maya: 'maya', Nico: 'nico', Bodyguard: 'guard', Salazar: 'lord', Moose: 'moose', Rico: 'rico', 'Officer Reyes': 'reyes', 'Captain Cross': 'cross', Voss: 'viper', Viper: 'viper', Dex: 'dex', Warden: 'warden', Kade: 'kade', 'Officer Tate': 'tate', Dispatch: 'dispatch', 'Instructor Marlow': 'marlow', Neighbor: 'civ_f', 'Old man': 'civ_m', Woman: 'civ_f', Man: 'civ_m', Nurse: 'civ_f', 'Officer Dale': 'police', 'Captain Ada': 'ada', 'Judge Hale': 'judge', 'Court guard': 'police2', 'TV News': 'narrator', 'Radio News': 'narrator', Tank: 'tank', Cross: 'cross', Thug: 'thug', Brick: 'thug', 'Crooked guard': 'police', 'Gate guard': 'police2' };
const voCool = {};
const plainText = h => h.replace(/<b>[^<]*:<\/b>/, '').replace(/<[^>]+>/g, '').replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
function preVoice(lines) { if (window.WEB) for (const l of lines) { const sp = /^<b>([^<]*):<\/b>/.exec(l), t = plainText(l), v = (sp && VO_WHO[sp[1]] && voByWho[VO_WHO[sp[1]] + '|' + t]) || voByText[t]; if (v && !v.pre) { v.pre = true; TOUCH.prefetch(v.src); } } } /* fetch a voice before it is needed */
function playClip(src, vol = 1) { if (muted || !src) return null; if (TOUCH.on && window.WEB) return TOUCH.clip(src, clamp(vol * settings.master / 100 * settings.voice / 100, 0, 1)); try { const a = new Audio(src); a.volume = clamp(vol * settings.master / 100 * settings.voice / 100, 0, 1); a.play().catch(() => {}); return a; } catch (e) { return null; } }
let lineAudio = null;
function speakLine(html) { // voice for a subtitle line; returns its length in seconds (0 when it has no recording)
  const sp = /^<b>([^<]*):<\/b>/.exec(html), who = sp && VO_WHO[sp[1]], t = plainText(html); // the same words can be recorded by two speakers
  const v = (who && voByWho[who + '|' + t]) || voByText[t]; if (!v) return 0;
  if (lineAudio) lineAudio.pause(); lineAudio = playClip(v.src, 1); return v.d;
}
const charVoice = c => c === crew[0] ? 'moose' : c === crew[1] ? 'rico' : 'reyes';
function bark(who, kind, pos, chance = 1, cool = 1.6) { // a short shout, quieter with distance
  const set = VO.barks[who] && VO.barks[who][kind]; if (!set || !set.length || Math.random() > chance) return;
  if ((voCool[who] || 0) > now) return; if (subT > 0 && who !== 'moose' && who !== 'rico' && who !== 'reyes') cool += 1;
  const d = pos ? dist2(pos, player.pos) : 0; if (d > 45) return;
  voCool[who] = now + cool; const b = pick(set); playClip(b.src, (1 - d / 50) * 0.9);
}
function tone(freq, dur, type = 'sine', vol = 0.15, slide = 0, delay = 0) {
  if (!actx || muted) return; const t = actx.currentTime + delay, o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); o.connect(g).connect(sfxBus); o.start(t); o.stop(t + dur + 0.02);
}
Object.assign(sfx, {
  thud: () => { tone(110, 0.16, 'sine', 0.35, -60); noiseSound(0.06, 900, 0.25); },
  door: () => { noiseSound(0.09, 500, 0.4); tone(160, 0.08, 'square', 0.05, -80, 0.03); },
  step: run => { noiseSound(0.04, run ? 1700 : 1200, run ? 0.13 : 0.08); noiseSound(0.025, run ? 420 : 360, run ? 0.09 : 0.05); },
  cash: () => { tone(988, 0.09, 'triangle', 0.12); tone(1319, 0.16, 'triangle', 0.12, 0, 0.08); },
  heal: () => { tone(660, 0.12, 'sine', 0.12); tone(880, 0.18, 'sine', 0.12, 0, 0.1); },
  pass: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.13, 0, i * 0.12)),
  fail: () => [392, 330, 262].forEach((f, i) => tone(f, 0.35, 'sawtooth', 0.06, 0, i * 0.18)),
  wasted: () => { tone(220, 1.2, 'sawtooth', 0.08, -150); noiseSound(0.6, 300, 0.3); },
  checkpoint: () => { tone(880, 0.1, 'square', 0.06); tone(1175, 0.14, 'square', 0.06, 0, 0.08); },
  switch: () => { tone(300, 0.25, 'sine', 0.1, 600); noiseSound(0.25, 3000, 0.06); },
  beep: () => tone(660, 0.15, 'square', 0.06),
  go: () => tone(990, 0.4, 'square', 0.07),
});
// continuous engine and tyre noise for the car you drive
let engOsc = null, engGain = null, engFilt = null, skidSrc = null, skidGain = null;
function initEngine() {
  if (!actx || engOsc) return;
  engOsc = actx.createOscillator(); engOsc.type = 'sawtooth'; engFilt = actx.createBiquadFilter(); engFilt.type = 'lowpass'; engFilt.frequency.value = 400; engGain = actx.createGain(); engGain.gain.value = 0;
  engOsc.connect(engFilt).connect(engGain).connect(sfxBus); engOsc.start();
  const n = actx.sampleRate * 2, buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  skidSrc = actx.createBufferSource(); skidSrc.buffer = buf; skidSrc.loop = true; const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 6; skidGain = actx.createGain(); skidGain.gain.value = 0;
  skidSrc.connect(bp).connect(skidGain).connect(sfxBus); skidSrc.start();
}
let stepT = 0;
function updateSounds(dt, drift) {
  if (!actx) return; initEngine();
  const v = player.car, driving = v && v.alive && (v.mode === 'player' || v.mode === 'traffic' || v.mode === 'ride');
  const sp = driving ? Math.abs(v.speed) : 0, bike = driving && v.isBike;
  engOsc.frequency.value = (bike ? 70 : 42) + sp * (bike ? 4.2 : 2.6) + Math.sin(now * 30) * 2;
  engFilt.frequency.value = 300 + sp * 25;
  engGain.gain.value = muted || !driving ? 0 : 0.035 + Math.min(sp, 30) * 0.0015;
  skidGain.gain.value = muted ? 0 : clamp(drift || 0, 0, 1) * 0.09;
  if (!player.car && player.moving && player.pos.y <= 0.01 && state.hp > 0 && !crouching && !fly) { const run = keys.has('shift') || PAD.m > 0.85; stepT -= dt * (run ? 1.75 : 1); if (stepT <= 0) { stepT = 0.36; sfx.step(run); } } /* soft steps walking, firmer sprinting, silent crouched */
}
// skid marks
const skidMat = new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.45, depthWrite: false }), skidGeo = new THREE.PlaneGeometry(0.28, 0.9); skidGeo.rotateX(-Math.PI / 2);
const skids = []; let skidI = 0;
function skidMark(x, z, ang) {
  let m = skids[skidI]; if (!m) { m = new THREE.Mesh(skidGeo, skidMat); m.renderOrder = -1; scene.add(m); skids[skidI] = m; }
  m.position.set(x, 0.045, z); m.rotation.y = ang; skidI = (skidI + 1) % 260;
}
// direction arrow over a checkpoint, pointing at the next one
const arrowG = (() => {
  const g = new THREE.Group(), sh = new THREE.Shape(); sh.moveTo(0, 2.2); sh.lineTo(1.6, 0.4); sh.lineTo(0.6, 0.4); sh.lineTo(0.6, -1.8); sh.lineTo(-0.6, -1.8); sh.lineTo(-0.6, 0.4); sh.lineTo(-1.6, 0.4); sh.closePath();
  const flat = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: 0x40d0ff, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
  flat.rotation.x = -Math.PI / 2; flat.position.y = 0.12; flat.renderOrder = -1; g.add(flat);
  const up = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.35, bevelEnabled: false }), new THREE.MeshLambertMaterial({ color: 0x40d0ff, emissive: 0x104050 }));
  up.rotation.x = -Math.PI / 2; up.position.y = 5; up.scale.setScalar(0.9); g.add(up); g.userData.up = up;
  g.visible = false; scene.add(g); return g;
})();
function markerArrow(x, z, to) { if (!to) { arrowG.visible = false; return; } arrowG.visible = true; arrowG.position.set(x, 0, z); arrowG.rotation.y = Math.atan2(to.x - x, to.z - z) + Math.PI; /* the arrow shape points to -z, so turn it around */ arrowG.userData.up.position.y = 5 + Math.sin(now * 4) * 0.4; }

// ---------------------------------------------------------------- state
const state = { bribe: 0, gang: null, clock: 600, vipHit: 0, vipers: null, drunkT: 0, mods: {}, cars: { moose: [], rico: [], reyes: [] }, myCar: {}, wallet: { moose: 50, rico: 50, reyes: 50 }, owned: { moose: ['orange'], rico: ['orange'], reyes: ['uniform'] }, wear: { moose: 'orange', rico: 'orange', reyes: 'uniform' }, money: 50, hp: 100, armor: 0, heat: 0, mission: 0, weapons: { fists: { mag: 0, res: 0 }, pistol: { mag: 12, res: 48 } }, cur: 'pistol' };
const WEAPONS = {
  fists: { name: 'Fists', dmg: 9, rate: 0.4, melee: true },
  pistol: { name: 'Pistol', dmg: 26, rate: 0.26, mag: 12, spread: 0.012, range: 95, auto: false, snd: 'pistol' },
  smg: { name: 'SMG', dmg: 15, rate: 0.085, mag: 30, spread: 0.035, range: 75, auto: true, snd: 'smg' },
  shotgun: { name: 'Shotgun', dmg: 14, pellets: 7, rate: 0.85, mag: 6, spread: 0.08, range: 40, auto: false, snd: 'shotgun' },
  rifle: { name: 'Rifle', dmg: 34, rate: 0.12, mag: 30, spread: 0.012, range: 120, auto: true, snd: 'rifle' },
};
const W_ORDER = ['fists', 'pistol', 'smg', 'shotgun', 'rifle'];
const STAR_AT = [1, 3, 6, 10, 15];
const stars = () => { let s = 0; for (const t of STAR_AT) if (state.heat >= t) s++; return s; };
const starsOf = h => { let s = 0; for (const t of STAR_AT) if (h >= t) s++; return s; };
/* police can also hunt a crew member you are not playing: cops carry .chase, patrol cars .chaseC */
const validChase = c => !!c && c !== player && c.heat > 0 && !c.down && !c.hidden && !c.cuffed && !mission;
const chasePos = o => { const c = o.chaseC; return c ? (c.car ? c.car.pos : c.pos) : player.pos; };
function addHeat(n, min = 0) { if (player === crew[2]) return; if (stars() === 0) setTimeout(() => { const c = peds.find(q => q.role === 'cop' && !q.down && dist2(q.pos, player.pos) < 40); if (c && stars() > 0) bark(c.voice, 'spot', c.pos, 1, 2); }, 300); if (state.heat < min) state.heat = min; state.heat = Math.min(20, state.heat + n); evadeT = 0; }
let evadeT = 0, seen = false, now = 0;
// ---- police witnesses: a cop (on foot or in a patrol car) who can see a crime reacts at once and adds stars
function copWitnesses(r = 32, at = player.pos) {
  const w = [];
  for (const p of peds) if (p.role === 'cop' && !p.down && !p.arrested && dist2(p.pos, at) < r && !segBlocked(p.pos.x, p.pos.z, at.x, at.z)) w.push(p);
  for (const v of vehicles) if (v.alive && v.driver && v.type === 'police' && (v.mode === 'police' || v.mode === 'traffic') && dist2(v.pos, at) < r + 8 && !segBlocked(v.pos.x, v.pos.z, at.x, at.z)) w.push(v);
  return w;
}
/* after Mission 23 Moose and Rico go straight: no stealing, no hurting innocent people, only legal side jobs (story missions still do what they need) */
function legal() { return state.mission >= 23 && (player === crew[0] || player === crew[1]) && !(mission && !mission.contract); }
function goingStraight(what) { if (now > (goingStraight.t || 0)) { goingStraight.t = now + 3; toast(player.name + ' is going straight', what); } }
function crime(n, min = STAR_AT[0], at = player.pos) { // returns true when the police saw it
  if (player === crew[2] || story.noCops) return false;
  const w = copWitnesses(32, at); if (!w.length) return false;
  if (bribeLook()) return false; // a cop on Reyes' payroll saw nothing
  addHeat(n, min);
  for (const c of w) {
    if (c instanceof Person) { if (c.state !== 'hostile') { c.state = 'hostile'; bark(c.voice, 'spot', c.pos, 0.8, 2); } }
    else { c.siren = true; if (c.mode === 'traffic') c.mode = 'police'; }
  }
  if (!w.some(c => c.flagT > now)) { const c = w[0]; c.flagT = now + 3; floatText('!', c.pos, '#ff5050'); }
  return true;
}

// the crew: three playable characters, switch with 1 / 2 / 3
function makeCrew(lk, name, blurb, sx, sy, H, weapons, cur) {
  const p = new Person(lk, 0, 0, 'crew'); p.sprite.scale.set(SPR * sx, SPR * sy, 1); p.shadow.scale.set(0.42 * sx, 1, 0.42 * sx);
  Object.assign(p, { vy: 0, car: null, fireCd: 0, reloadT: 0, lastFire: -9, invuln: 0, bustT: 0, punchT: 0, name, blurb, sx, sy, H, hp: 100, armor: 0, heat: 0, weapons, cur, hidden: false });
  return p;
}
const crew = [
  makeCrew(LOOKS.big[0], 'Moose', 'The big guy. Hits like a truck.', 1, 1, 2.25, { fists: { mag: 0, res: 0 }, smg: { mag: 30, res: 120 } }, 'fists'),
  makeCrew(LOOKS.small[0], 'Rico', 'The small guy. Best driver in town.', 1, 1, 1.5, { fists: { mag: 0, res: 0 }, pistol: { mag: 12, res: 36 } }, 'pistol'),
  makeCrew(LOOKS.reyes[0], 'Officer Reyes', 'A cop with his own plans.', 1, 1, 1.8, { fists: { mag: 0, res: 0 }, pistol: { mag: 12, res: 72 }, smg: { mag: 30, res: 90 } }, 'pistol'),
];
let player = crew[0]; state.weapons = player.weapons; state.cur = player.cur;
let classicDrive = settings.drive !== 'screen'; // car-relative driving by default; T switches to screen-relative
const cam = { yaw: Math.PI / 4, pitch: Math.PI / 6, zoom: 17, carZoom: 30, tx: 0, tz: 0 };
const mouse = new THREE.Vector2(0, 0), aimPt = new THREE.Vector3(); let mouseX = innerWidth / 2, mouseY = innerHeight / 2;

// ---------------------------------------------------------------- people
const peds = [];
function corner(cx, cz, i) { const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i]; return { x: cx + c[0] * RING, z: cz + c[1] * RING, sx: c[0], sz: c[1] }; }
function nearestBlock(v) { return BLOCKS.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a); }
function setWalk(p) {
  p.state = 'walk'; p.bx = nearestBlock(p.pos.x); p.bz = nearestBlock(p.pos.z);
  let bi = 0, bd = 1e9; for (let i = 0; i < 4; i++) { const c = corner(p.bx, p.bz, i), d = Math.hypot(c.x - p.pos.x, c.z - p.pos.z); if (d < bd) { bd = d; bi = i; } }
  p.ci = bi; p.target = corner(p.bx, p.bz, bi); p.dirStep = Math.random() < 0.5 ? 1 : 3;
}
function sidewalkPoint(minD = 0, maxD = 1e9) {
  if (inPS(player.pos)) { const RG = 25 - RHW - 1.5; /* Port Sable: its own smaller blocks */
    for (let i = 0; i < 200; i++) { const bx = PS.cx + pick(PS.blocks), bz = PS.cz + pick(PS.blocks), side = Math.floor(rand(0, 4)), t = rand(-RG, RG), x = bx + (side === 0 ? RG : side === 1 ? -RG : t), z = bz + (side === 2 ? RG : side === 3 ? -RG : t), d = Math.hypot(x - player.pos.x, z - player.pos.z); if (d >= minD && d <= maxD) return { x, z }; }
    return { x: PS_SPAWN.x, z: PS_SPAWN.z }; }
  const near = maxD < 90, bxs = near ? BLOCKS.filter(b => Math.abs(b - player.pos.x) < maxD + 30) : BLOCKS, bzs = near ? BLOCKS.filter(b => Math.abs(b - player.pos.z) < maxD + 30) : BLOCKS; // close points: only look at nearby blocks
  for (let i = 0; i < 200; i++) {
    const bx = pick(bxs.length ? bxs : BLOCKS), bz = pick(bzs.length ? bzs : BLOCKS), side = Math.floor(rand(0, 4)), t = rand(-RING, RING);
    const x = bx + (side === 0 ? RING : side === 1 ? -RING : t), z = bz + (side === 2 ? RING : side === 3 ? -RING : t);
    const d = Math.hypot(x - player.pos.x, z - player.pos.z); if (d >= minD && d <= maxD) return { x, z };
  }
  return { x: PLACES.vee.x, z: PLACES.vee.z };
}
function spawnPed(role, x, z, lk) {
  const art = lk || (role === 'cop' ? pick(LOOKS.cop) : role === 'gang' || role === 'crim' ? pick(LOOKS.gang) : role === 'vee' ? LOOKS.vee[0] : pick(LOOKS.civ));
  const p = new Person(art, x, z, role);
  p.voice = role === 'cop' ? pick(['police', 'police2']) : role === 'civ' ? (LOOKS.civ.indexOf(art) % 2 ? 'civ_f' : 'civ_m') : 'thug';
  p.hp = role === 'cop' ? 70 : role === 'gang' || role === 'crim' ? 60 : role === 'vee' ? 9999 : 30; p.maxHp = p.hp;
  p.shootCd = rand(1, 2); p.speed = role === 'civ' ? rand(1.4, 2.1) : 2;
  setWalk(p); peds.push(p); return p;
}
function removePed(p) { p.remove(); const i = peds.indexOf(p); if (i >= 0) peds.splice(i, 1); }
function knockDown(p, byPlayer, dirx = 1) {
  if (p.scripted) return;
  if (p.down || p.role === 'vee') return;
  p.down = true; p.downT = 0; p.hp = 0; p.fallDir = dirx >= 0 ? 1 : -1; p.state = 'down';
  if (byPlayer) {
    if (p.role === 'civ' && !crime(1.6, STAR_AT[1], p.pos)) addHeat(0.7); // seen by a cop: straight to 2 stars
    if (p.role === 'cop') addHeat(2.5, 3);
    const cash = p.noDrop ? 0 : p.role === 'civ' ? Math.round(rand(5, 40)) : p.role === 'cop' ? 30 : 60;
    if (cash && Math.random() < (p.role === 'civ' ? 0.6 : 1)) addPickup('cash', p.pos.x + rand(-.5, .5), p.pos.z + rand(-.5, .5), cash);
    if (p.role !== 'civ' && !p.noDrop && Math.random() < 0.6) addPickup(p.role === 'gang' ? 'smg' : 'pistol', p.pos.x + 0.8, p.pos.z);
    if (p.role === 'gang') missionEvent('gangDown');
  }
  panic(p.pos, 22);
}
let playerFoe = null;
function hurtPed(p, dmg, byPlayer, dirx) {
  if (p.scripted) return; // actors in a story scene
  if (byPlayer && player === crew[2] && p.role !== 'crim' && p.role !== 'gang') return; // Reyes never hurts innocent people
  if (byPlayer && legal() && !p.jobPed && !(p.role === 'gang' && p.state === 'hostile')) { goingStraight('No more hurting people. Only fight back when someone attacks you'); return; }
  if (byPlayer) playerFoe = p; // a friend at your side joins in on whoever you hit
  if (p.down || p.role === 'vee') return;
  p.hp -= dmg; p.flash = 0.12; sfx.hit();
  if (p.voice) bark(p.voice, 'hurt', p.pos, 0.45, 1.2);
  if (p.hp <= 0) { knockDown(p, byPlayer, dirx); if (p.role === 'cop') { const o = peds.find(q => q.role === 'cop' && !q.down && q !== p && dist2(q.pos, p.pos) < 30); if (o) bark(o.voice, 'down', o.pos, 1, 1); } }
  else if (p.role === 'crim' && !p.armed) { p.state = 'flee'; p.fleeT = 1e9; p.threat = player.pos; }
  else if (p.role === 'civ') { p.state = 'flee'; p.fleeT = 7; p.threat = player.pos.clone(); }
  else { p.state = 'hostile'; if (p.role === 'cop' && byPlayer) addHeat(1, 2); }
}
function panic(at, r) {
  let shouted = false;
  for (const p of peds) if (p.role === 'civ' && !p.down && p.state !== 'flee' && Math.hypot(p.pos.x - at.x, p.pos.z - at.z) < r) { p.state = 'flee'; p.fleeT = rand(5, 9); p.threat = at.clone(); if (!shouted) { shouted = true; bark(p.voice, 'panic', p.pos, 0.6, 2.5); } }
}

// ---------------------------------------------------------------- pickups
const ICONS = {};
function iconTex(draw) { const c = canvas(32, 32), x = c.getContext('2d'); x.fillStyle = '#000a'; x.beginPath(); x.arc(16, 16, 15, 0, TAU); x.fill(); draw(x); return new THREE.CanvasTexture(c); }
ICONS.health = iconTex(x => { x.fillStyle = '#4fe06a'; x.fillRect(12, 6, 8, 20); x.fillRect(6, 12, 20, 8); });
ICONS.armor = iconTex(x => { x.fillStyle = '#4a9bff'; x.beginPath(); x.moveTo(16, 5); x.lineTo(26, 9); x.lineTo(24, 20); x.lineTo(16, 27); x.lineTo(8, 20); x.lineTo(6, 9); x.closePath(); x.fill(); });
ICONS.cash = iconTex(x => { x.fillStyle = '#6fe38a'; x.font = 'bold 22px Arial'; x.textAlign = 'center'; x.fillText('$', 16, 24); });
const gunIcon = (col, len) => iconTex(x => { x.fillStyle = col; x.fillRect(6, 12, len, 5); x.fillRect(8, 16, 5, 9); x.fillRect(6 + len - 3, 10, 3, 3); });
ICONS.pistol = gunIcon('#ddd', 14); ICONS.smg = gunIcon('#ffcc33', 18); ICONS.shotgun = gunIcon('#ff8a4a', 21); ICONS.rifle = gunIcon('#ff5a5a', 22);
const pickups = [];
function addPickup(kind, x, z, amount, respawn = 0) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ICONS[kind], transparent: true, depthWrite: false })); s.scale.set(0.9, 0.9, 1); scene.add(s);
  const p = { kind, x, z, s, t: rand(0, 6), amount, respawn, home: respawn ? { x, z } : null }; pickups.push(p); return p;
}
const PICKUP_SPOTS = [['health', -120, -98], ['health', 150, -124], ['health', 30, 98], ['armor', -150, -124], ['armor', 98, 30], ['smg', -98, 150], ['smg', 120, 98], ['shotgun', 98, -150], ['shotgun', -60, 52], ['rifle', -154, -124], ['pistol', 52, -60], ['pistol', -98, -30], ['health', -30, 160], ['armor', 160, 160]];
for (const [k, x, z] of PICKUP_SPOTS) addPickup(k, x, z, 0, 40);
function collect(p) {
  const k = p.kind;
  if (k === 'cash') { state.money += p.amount; floatText('+$' + p.amount, player.pos, '#6fe38a'); sfx.cash(); }
  else if (k === 'health') { if (state.hp >= 100) return false; state.hp = Math.min(100, state.hp + 50); floatText('+50 HP', player.pos, '#4fe06a'); sfx.heal(); }
  else if (k === 'armor') { if (state.armor >= 100) return false; state.armor = 100; floatText('Armor', player.pos, '#4a9bff'); sfx.heal(); }
  else { const W = WEAPONS[k]; const have = state.weapons[k]; if (have) have.res += W.mag * 3; else { state.weapons[k] = { mag: W.mag, res: W.mag * 3 }; state.cur = k; toast(W.name, 'New weapon! 1-4 or mouse wheel to switch'); } floatText(W.name + ' ammo', player.pos, '#ffcc33'); }
  return true;
}

// ---------------------------------------------------------------- UI helpers
function toast(title, sub = '') { const box = $('toast'); while (box.children.length >= 3) box.firstChild.remove(); const d = document.createElement('div'); d.className = 't'; d.innerHTML = TOUCH.text(`${title}${sub ? `<small>${sub}</small>` : ''}`); box.appendChild(d); setTimeout(() => d.remove(), 3300); }
let bigT = 0;
function big(text, cls, sub = '', dur = 3) { const b = $('big'); b.className = cls; b.innerHTML = TOUCH.text(`${text}${sub ? `<small>${sub}</small>` : ''}`); bigT = dur; }
const floaters = [];
const tmpV = new THREE.Vector3();
function toScreen(v) { tmpV.copy(v).project(camera); return { x: (tmpV.x + 1) / 2 * innerWidth, y: (1 - tmpV.y) / 2 * innerHeight, vis: tmpV.z < 1 && Math.abs(tmpV.x) < 1.1 && Math.abs(tmpV.y) < 1.1 }; }
function floatText(text, pos, color = '#fff') { const d = document.createElement('div'); d.className = 'floater'; d.textContent = text; d.style.color = color; $('floaters').appendChild(d); floaters.push({ d, p: new THREE.Vector3(pos.x, 2.2, pos.z), t: 0 }); }
let subQ = [], subT = 0;
function say(lines) { subQ = subQ.concat(lines); preVoice(lines); if (subT <= 0) nextSub(); }
function nextSub() { const l = subQ.shift(); if (!l) { $('subtitle').classList.add('hidden'); subT = 0; return; } $('subtitle').innerHTML = TOUCH.text(l); $('subtitle').classList.remove('hidden'); $('subtitle').classList.toggle('narr', !l.includes('<b>') && !$('fbcard').classList.contains('hidden')); const vd = speakLine(l); subT = vd ? Math.max(vd + 0.45, 1.2) : 2 + l.length * 0.035; }
function updateHud() {
  $('hp-fill').style.width = clamp(state.hp, 0, 100) + '%'; $('armor-fill').style.width = state.armor + '%';
  $('money').textContent = '$' + Math.floor(state.money).toLocaleString();
  const s = stars(); let h = ''; for (let i = 0; i < 5; i++) h += `<span class="${i < s ? 'on' : ''}">★</span>`; $('stars').innerHTML = h; $('stars').classList.toggle('flash', s > 0 && !seen);
  const W = WEAPONS[state.cur], a = state.weapons[state.cur];
  $('weapon-name').textContent = W.name; $('ammo').textContent = W.melee ? '' : (player.reloadT > 0 ? 'reloading' : `${a.mag} / ${a.res}`);
  if (mission) $('mission').innerHTML = `<b>${mission.def.title.toUpperCase()}</b>${TOUCH.text(mission.obj)}`;
  else $('mission').innerHTML = '<b>FREE ROAM</b>' + TOUCH.text(nextStepHtml() + (TOUCH.on ? 'Tap a picture at the top to switch. Tap the same one again for a side job. Hold one to call him.' : 'Press 1, 2 or 3 to switch between Moose, Rico and Officer Reyes. Press a character\'s number again for side jobs: 1 Moose, 2 Rico, 3 Reyes callouts.'));
  if (!mission && job) $('mission').innerHTML = `<b>JOB: ${job.def.title.toUpperCase()}</b>${TOUCH.text(job.obj)}` + (vanJob(job) ? '<br><span class="hl">Finish this job to unlock Mission 9.</span>' : '');
  if (!mission && callout) $('mission').innerHTML = `<b>CALLOUT: ${callout.def.title.toUpperCase()}</b>${TOUCH.text(callout.obj)}`;
  if (typeof updateCrewHud === 'function') updateCrewHud();
}

// ---------------------------------------------------------------- missions
const markerMat = new THREE.MeshBasicMaterial({ color: 0xffcc33, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
const marker = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 40, 20, 1, true), markerMat); marker.position.y = 20; scene.add(marker);
const ringM = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.8, 24), new THREE.MeshBasicMaterial({ color: 0xffcc33, transparent: true, opacity: 0.8, side: THREE.DoubleSide })); ringM.rotation.x = -Math.PI / 2; ringM.position.y = 0.1; scene.add(ringM);
let markerAt = null;
function setMarker(x, z, r = 1.6, col = 0xffcc33, to = null) { markerArrow(x, z, to); markerAt = { x, z, r }; marker.visible = ringM.visible = true; marker.position.set(x, 20, z); ringM.position.set(x, 0.1, z); marker.scale.set(r / 1.6, 1, r / 1.6); ringM.scale.set(r / 1.6, r / 1.6, 1); markerMat.color.set(col); ringM.material.color.set(col); }
function clearMarker() { markerAt = null; marker.visible = ringM.visible = false; markerArrow(); }
const CHECKPOINTS = [[0, -120], [120, -120], [180, 0], [120, 120], [0, 180], [-120, 120], [-180, 0], [-60, -60]];
// ---------------------------------------------------------------- story: the crew and mission 1
const story = { lock: false, noCops: false, noBust: false, noExit: false, lockSwitch: true, allow: -1, camFocus: null, zoom: null, onE: null, onF: null, onSwitch: null, prompt: '' };
let shakeT = 0, shakeAmt = 0, switchFx = 0, checkpoint = null;
const BIG = crew[0], SMALL = crew[1], COP = crew[2];
function shake(t, a) { shakeT = Math.max(shakeT, t); shakeAmt = Math.max(shakeAmt, a); }
function fade(on) { $('fade').classList.toggle('on', on); }
function storeCur() { const c = player; state.wallet[charKey(c)] = state.money; c.hp = state.hp; c.armor = state.armor; c.heat = state.heat; c.cur = state.cur; }
function loadCur() { const c = player; state.money = state.wallet[charKey(c)] ?? 0; state.hp = c.hp; state.armor = c.armor; state.heat = c.heat; state.weapons = c.weapons; state.cur = c.cur; }
function setPlayer(c) { if (player !== c) { storeCur(); player = c; } loadCur(); updateHud(); }
function switchTo(i) {
  const next = crew[i]; if (next && next === player && started && state.hp > 0) return i === 2 ? startCallout() : startJob(i);
  if (!next || next === player || state.hp <= 0 || !started) return;
  if ((story.lockSwitch && story.allow !== i) || (story.deny && story.deny.includes(i))) { toast("Can't switch right now", 'Finish this part of the mission first'); return; }
  if (state.taken && next === BIG && !mission) { toast('Sully has Moose', 'Rico promised to look after Maya until you get him back'); return; }
  if (state.ricoTaken && next === SMALL && !mission) { toast('Sully has Rico', 'Reyes is the only one left to get them out'); return; }
  if (next.down) { toast(next.name + ' is down', 'He wakes up at the hospital in a few seconds'); return; }
  if (player.car && player.car.boat && started) { toast('Not out on the water', 'Bring the boat back to the marina pier first'); return; }
  const prev = player; storeCur(); next.cuffed = false; if (prev === crew[2]) for (const c of crew) c.cuffed = false;
  if (prev.car && prev.car.mode === 'player') prev.car.mode = 'parked';
  prev.moving = false;
  next.escortT = 0; player = next; loadCur();
  for (const p of peds) if (p.role === 'cop' && p.state === 'hostile') { if (p.chase === next) p.chase = null; else if (!p.chase && prev.heat > 0) p.chase = prev; }
  for (const v of vehicles) if (v.type === 'police' && (v.mode === 'chase' || v.siren)) { if (v.chaseC === next) v.chaseC = null; else if (!v.chaseC && prev.heat > 0) v.chaseC = prev; }
  next.wpR = null; gps = null;
  if (next.car && next.car.driverSeat === next) next.car.mode = 'player';
  else if (next.car && crew.includes(next.car.driverSeat) && !next.car.isBike && next.car.alive) { const v = next.car; snapToLane(v); v.mode = 'traffic'; v.cruise = 19; v.ghostT = 0; toast(v.driverSeat.name + ' drives', 'Point and click to shoot from the car'); }
  switchFx = 1.3; initAudio(); sfx.switch(); if (!story.quietSwitch) { toast(next.name, next.blurb); setTimeout(() => bark(charVoice(next), 'switch', null, 1, 2), 500); }
  updateHud();
  if (story.onSwitch) story.onSwitch(next);
}
function setLook(c, lk) { // swap a person's outfit (flashback)
  c.look = lk; c.tex = {}; c.mat.map = ready(c.tx('idle')); c.portrait = false;
}
function walkTo(c, x, z, sp, dt) {
  const dx = x - c.pos.x, dz = z - c.pos.z, d = Math.hypot(dx, dz);
  if (d < 0.25) { c.moving = false; return true; }
  const s = Math.min(d, sp * dt); c.pos.x += dx / d * s; c.pos.z += dz / d * s; c.angle = Math.atan2(dx, dz); c.moving = true; c.speedMul = sp / 2.6; return false;
}
function faceTo(c, p) { c.angle = Math.atan2(p.x - c.pos.x, p.z - c.pos.z); }
// draws and poses every crew member: hidden inside cars, seated on bikes
function updateCrew(dt) {
  for (const c of crew) {
    const onBike = c.car && c.car.isBike && c.car.driverSeat === c;
    if (c !== player) {
      if (c.escortT > 0) { c.escortT -= dt; if (mission || c.down || c.cuffed || c.hidden) c.escortT = 0; else if (c.escortT <= 0) toast(c.name + ' heads off', 'Call him again (4, 5, 6) if you need him'); }
      if (c.car && (!c.car.alive || !vehicles.includes(c.car))) { c.car = null; if (c.hidden && c !== COP) c.hidden = false; } // his car is gone: never leave him invisible
      if (c.car) { c.pos.set(c.car.pos.x, 0, c.car.pos.z); c.angle = c.car.angle; c.moving = false; }
      if (c.down) { c.downT += dt; if (c.downT > 9) crewToHospital(c); }
      else if (c.chuting) { /* floating down under a parachute */ }
      else if (c.cuffed && !c.car) followReyes(c, dt);
      else if (c.call && !mission && !story.lock) crewCall(c, dt);
      else if (!mission && !story.lock && wpOf(c) && crewWp(c, dt)) { /* heading to his waypoint */ }
      else if (!c.car && !c.hidden && !mission && !story.lock) crewAI(c, dt);
      if (!c.hidden && (!c.car || onBike)) c.update(dt);
      c.moving = false; c.speedMul = 1;
    }
    c.setVisible(!c.hidden && (!c.car || onBike) && !(fly && c === player));
    c.sprite.scale.y = SPR * c.sy * (onBike ? 0.8 : 1); c.crouch = crouching && !c.car && (c === player || sneaksAlong(c)); /* K: crouch, drawn with its own sneaking sheets */
    if (onBike) c.sprite.position.y = 0.42;
  }
}
// fake arrest: Reyes "cuffs" Moose or Rico (F), they follow him, and once every cuffed crew member is in
// his police car their wanted stars are wiped - the cops think they are in custody.
// ---- the crew members you are not playing live their own life: walk the sidewalks, stop for a while,
// and fight anyone hostile who comes close (Moose punches, Rico and Reyes shoot). They can get hurt too.
function crewStep(c, tx, tz, speed, dt) { // walk toward a point, stepping around things in the way
  const dx = tx - c.pos.x, dz = tz - c.pos.z, d = Math.hypot(dx, dz); if (d < 0.05) return d;
  const sp = Math.min(speed * dt, d), ox = c.pos.x, oz = c.pos.z;
  let ux = dx / d, uz = dz / d; if (c.sideT > 0) { c.sideT -= dt; const t = ux; ux = ux * 0.3 - uz * c.side; uz = uz * 0.3 + t * c.side; }
  c.pos.x += ux * sp; c.pos.z += uz * sp; resolveStatic(c.pos, 0.4); carPush(c.pos, 0.35);
  c.angle += angDiff(c.angle, Math.atan2(ux, uz)) * Math.min(1, dt * 10); c.moving = true; c.speedMul = speed / 2;
  const blocked = Math.hypot(c.pos.x - ox, c.pos.z - oz) < sp * 0.3; c.stuckT = blocked ? (c.stuckT || 0) + dt : Math.max(0, (c.stuckT || 0) - dt * 0.5);
  if (blocked && !(c.sideT > 0)) { c.sideT = 0.7; c.side = Math.random() < 0.5 ? 1 : -1; }
  return d;
}
const sneaksAlong = c => ((mission && mission.mate === c) || c.escortT > 0 || c.team) && !c.down && dist2(c.pos, player.pos) < 14; /* whoever comes along with you crouches when you crouch */
function mateAlong(c, dt, reach = 3.2) { /* a story partner: gets in your car, gets out with you, and walks at your side */
  const v = player.car;
  if (c.car && c.car !== v) { const o = c.car, s = o.angle - Math.PI / 2; c.car = null; c.pos.set(o.pos.x + Math.sin(s) * (o.radius + 1), 0, o.pos.z + Math.cos(s) * (o.radius + 1)); resolveStatic(c.pos, 0.4); sfx.door(); }
  c.hidden = false; if (c.car) return true;
  const P = v ? v.pos : player.pos, d = dist2(c.pos, P);
  if (v) { if (d < v.radius + reach) { c.car = v; sfx.door(); return true; } crewStep(c, P.x, P.z, 7, dt); return false; }
  if (d > 2.4) crewStep(c, P.x, P.z, d > 7 ? 7 : crouching ? 2.8 : 5, dt); return true;
}
function crewThreat(c) {
  const esc = c.escortT > 0;
  if (esc && playerFoe && !playerFoe.down && !playerFoe.arrested && peds.includes(playerFoe) && dist2(playerFoe.pos, c.pos) < 30 && dist2(playerFoe.pos, player.pos) < 30 && (c !== crew[2] || playerFoe.role === 'gang' || playerFoe.role === 'crim' || (playerFoe.state === 'hostile' && playerFoe.role !== 'cop'))) return playerFoe;
  let best = null, bd = esc ? 26 : c === crew[0] ? 10 : 18;
  for (const p of peds) {
    if (p.down || p.arrested || p.role === 'vee' || p.role === 'vip' || p.scripted) continue;
    const bad = c === crew[2] ? (p.role === 'crim' || p.role === 'gang' || (esc && p.state === 'hostile' && p.role !== 'cop')) : (p.state === 'hostile' && p.role !== 'cop') || p.role === 'gang' || (p.role === 'cop' && p.state === 'hostile' && c.heat > 0);
    if (!bad) continue; let d = dist2(p.pos, c.pos);
    if (esc) { const dp = dist2(p.pos, player.pos); if (dp > 24) continue; d = Math.min(d, dp); } // a friend at your side goes for whoever is near you
    if (d < bd && !segBlocked(c.pos.x, c.pos.z, p.pos.x, p.pos.z)) { bd = d; best = p; }
  }
  return best;
}
function crewAI(c, dt) {
  if (c.task && c.task(c, dt)) return; // a scripted job for him (Moose smashing the vault)
  c.aiCd = (c.aiCd || 0) - dt; c.thinkT = (c.thinkT || 0) - dt;
  if (c.thinkT <= 0) { c.thinkT = 0.4; c.foe = crewThreat(c); }
  const f = c.foe && !c.foe.down && peds.includes(c.foe) ? c.foe : null;
  if (f) {
    const d = dist2(f.pos, c.pos); c.angle = Math.atan2(f.pos.x - c.pos.x, f.pos.z - c.pos.z);
    if (c === crew[0]) { // Moose: walk up and punch
      if (d > 1.4) crewStep(c, f.pos.x, f.pos.z, 5, dt);
      else if (c.aiCd <= 0) { c.aiCd = 0.7; c.punchT = PUNCH_T; sfx.punch(); bark('moose', 'punch', c.pos, 0.3, 2); hurtPed(f, 27, false, Math.sign(f.pos.x - c.pos.x) || 1); f.pos.x += (f.pos.x - c.pos.x) * 0.3; f.pos.z += (f.pos.z - c.pos.z) * 0.3; }
    } else if (c.aiCd <= 0) { // Rico / Reyes: shoot
      c.aiCd = rand(0.6, 1.0); const hit = Math.random() < 0.6;
      const from = new THREE.Vector3(c.pos.x, 1.2, c.pos.z), to = new THREE.Vector3(f.pos.x + (hit ? 0 : rand(-1.5, 1.5)), hit ? 1.1 : rand(0.4, 2.2), f.pos.z + (hit ? 0 : rand(-1.5, 1.5)));
      tracer(from, to); if (dist2(c.pos, player.pos) < 70) sfx.pistol();
      if (hit) hurtPed(f, c === crew[2] ? 16 : 20, false, Math.sign(f.pos.x - c.pos.x) || 1);
    }
    return;
  }
  if (c.escortT > 0) { escortFollow(c, dt); return; }
  if (inPS(c.pos)) { psCrewWander(c, dt); return; }
  // wander the sidewalks block by block, with pauses
  if (c.pauseT > 0) { c.pauseT -= dt; return; }
  if (!c.target || c.bx == null) setWalk(c);
  if (crewStep(c, c.target.x, c.target.z, c === crew[2] ? 1.7 : 1.9, dt) < 0.7) {
    if (Math.random() < 0.35) c.pauseT = rand(2, 7);
    const cur = corner(c.bx, c.bz, c.ci);
    if (Math.random() < 0.25 && !c.crossing) {
      const opts = []; if (BLOCKS.includes(c.bx + cur.sx * 60)) opts.push([c.bx + cur.sx * 60, c.bz, -cur.sx, cur.sz]); if (BLOCKS.includes(c.bz + cur.sz * 60)) opts.push([c.bx, c.bz + cur.sz * 60, cur.sx, -cur.sz]);
      if (opts.length) { const [nbx, nbz, nsx, nsz] = pick(opts); c.bx = nbx; c.bz = nbz; c.ci = [[-1, -1], [1, -1], [1, 1], [-1, 1]].findIndex(q => q[0] === nsx && q[1] === nsz); c.target = corner(nbx, nbz, c.ci); c.crossing = true; return; }
    }
    c.crossing = false; c.ci = (c.ci + c.dirStep) % 4; c.target = corner(c.bx, c.bz, c.ci);
  }
}
function escortFollow(c, dt) { // a called friend sticks with you: walks at your side and gets in your car
  if (c.task && c.task(c, dt)) return; // a scripted job comes first (Moose smashing the vault)
  const v = player.car, P = v ? v.pos : player.pos, d = dist2(c.pos, P);
  if (d > 90 && !c.jobEsc) { c.escortT = 0; toast(c.name + ' lost you', 'Call him again to bring him back'); return; }
  if (v && !v.isBike && v.alive && v.mode !== 'script' && seatsUsed(v) < 3 && d < v.radius + 3) { c.car = v; c.call = null; sfx.door(); return; }
  if (d > (v ? v.radius + 1.5 : 3)) crewStep(c, P.x, P.z, d > 8 ? 5.5 : 2.6, dt); else faceTo(c, P);
}
function hurtCrew(c, dmg, dirx = 1) {
  if (c === player) return hurtPlayer(dmg);
  if (c.down || c.hidden || mission) return;
  if (c.car) dmg = Math.round(dmg * 0.35);
  c.lastHurt = now;   c.hp -= dmg; c.flash = 0.15; floatText('-' + Math.round(dmg), c.pos, '#ff9a6a');
  if (c.hp > 0) { bark(charVoice(c), 'hurt', c.pos, 0.6, 1.4); return; }
  c.hp = 0; c.cuffed = false; if (c.car) { c.car = null; c.setVisible(true); }
  c.down = true; c.downT = 0; c.fallDir = dirx >= 0 ? 1 : -1; c.moving = false; bark(charVoice(c), 'die', c.pos, 1, 0);
  toast(c.name + ' is down!', 'He will wake up at the hospital');
}
/* call combos: playing Rico, press 2 1 2 1 quickly and Moose comes to you (2 3 2 3 calls Reyes, 1 3 1 3 Moose calls Reyes...) */
let numBuf = [], numTimer = null;
function numKey(i) {
  const cur = crew.indexOf(player);
  if (!numBuf.length && i !== cur) { switchTo(i); return; } /* a different number with nothing pending switches at once */
  numBuf.push(i); clearTimeout(numTimer);
  const b = numBuf.slice(-4);
  if (b.length === 4 && b[0] === cur && b[2] === cur && b[1] === b[3] && b[1] !== cur) { numBuf = []; phoneCall(crew[b[1]]); return; }
  numTimer = setTimeout(() => { const q = numBuf; numBuf = []; if (q.every(x => x === q[0])) for (const x of q) switchTo(x); else if (q[q.length - 1] !== crew.indexOf(player)) switchTo(q[q.length - 1]); }, 330);
}
// ---- phoning a crew member: ring, the two talk on the phone (props at their ears), then he heads over
const PHONE_ASK = { moose: { rico: "(phone) Rico, it's Moose. Need you here, little man. Come find me.", reyes: "(phone) Reyes, it's Moose. Can you come to me? I'll be waiting." },
  rico: { moose: "(phone) Big man! It's Rico. Get over here, I need some muscle.", reyes: "(phone) Reyes, Rico here. Can you swing by my spot? It's important." },
  reyes: { moose: "(phone) Moose, it's Reyes. Come to my position. Keep your head down.", rico: "(phone) Rico, Reyes here. Get to my position, quick." } };
const PHONE_ANS = { moose: ["(phone) I see you. Coming over.", "(phone) On my way. Hang tight."], rico: ["(phone) Got you. Be right there.", "(phone) Say no more. I'm driving over."], reyes: ["(phone) Copy. Walking over to you.", "(phone) Copy that. I'm on my way in the cruiser."] };
const phoneTex = (() => { const c = canvas(32, 48), x = c.getContext('2d'); x.fillStyle = '#111'; x.beginPath(); x.roundRect ? x.roundRect(6, 2, 20, 44, 5) : x.rect(6, 2, 20, 44); x.fill(); x.fillStyle = '#5ad0ff'; x.fillRect(9, 7, 14, 30); x.fillStyle = '#fff'; x.fillRect(9, 7, 14, 6); x.fillStyle = '#888'; x.fillRect(13, 40, 6, 3); return new THREE.CanvasTexture(c); })();
let phone = null;
function phoneProp(a, on) { // a phone held up to the ear, drawn just in front of the sprite
  if (!a.phoneS) { a.phoneS = new THREE.Sprite(new THREE.SpriteMaterial({ map: phoneTex, depthTest: false, transparent: true })); a.phoneS.scale.set(0.28, 0.42, 1); a.phoneS.renderOrder = 20; scene.add(a.phoneS); }
  const mv = a._ppx != null && Math.hypot(a.pos.x - a._ppx, a.pos.z - a._ppz) > 0.005; a._ppx = a.pos.x; a._ppz = a.pos.z;
  a.phoneOn = on; a.phoneS.visible = false && mv; // the phone sheets (standing and walking) draw the phone in his hand // standing: the phone pose sprite holds it; walking: a phone floats at the ear
  if (a.phoneS.visible) { const v = camVectors(), side = 0.3, bob = Math.sin(now * 3) * 0.02; a.phoneS.position.set(a.pos.x + v.rx * side - v.fx * 0.3, 1.62 * (a.sy || 1) + bob, a.pos.z + v.rz * side - v.fz * 0.3); }
}
function phoneCall(c) {
  if (phone) { toast('Already on a call'); return; }
  const here = (c.car && c.car === player.car) || (!c.car && dist2(c.pos, player.car ? player.car.pos : player.pos) < 6);
  if (mission || !started || state.hp <= 0 || c.down || here) return callCrew(c); // the usual messages (and Mission 6 starting when he's right beside you)
  if (c.hidden || c.cuffed) return;
  phone = { c, t: 0, stage: 'ring', ring: 0 }; initAudio();
  const box = $('phone'); box.classList.remove('hidden'); box.classList.add('ringing');
  const src = document.querySelector(`#crew .cc[data-i="${crew.indexOf(c)}"] canvas`), pc = $('phone-cv').getContext('2d'); pc.clearRect(0, 0, 48, 48); if (src) pc.drawImage(src, 0, 0, 48, 48);
  $('phone-name').textContent = c.name; $('phone-st').textContent = 'Calling...';
}
function phoneTick(dt) {
  const P = phone; if (!P) return; P.t += dt; const c = P.c;
  if (mission || state.hp <= 0) { phoneEnd(); return; }
  phoneProp(player, true);
  if (P.stage === 'ring') {
    if (P.t >= P.ring) { P.ring += 1.1; tone(880, 0.35, 'sine', 0.05); tone(1100, 0.35, 'sine', 0.04, 0, 0.05); }
    if (P.t > 1.8) { // he picks up: ask him over, he answers, and he sets off right away
      P.stage = 'talk'; P.t0 = P.t; $('phone').classList.remove('ringing'); $('phone-st').textContent = 'On the line'; sfx.beep();
      const me = charVoice(player), him = charVoice(c), nm = q => q === COP ? 'Officer Reyes' : q.name;
      callCrew(c, true);
      const drive = c.call && c.call.mode === 'drive';
      say(['<b>' + nm(player) + ':</b> ' + PHONE_ASK[me][him], '<b>' + nm(c) + ':</b> ' + PHONE_ANS[him][drive ? 1 : 0]]);
    }
  } else {
    phoneProp(c, P.t - P.t0 < 5 && dist2(c.pos, player.pos) < 70);
    if (P.t - P.t0 > 2 && subT <= 0 && !subQ.length || P.t - P.t0 > 9) phoneEnd();
  }
}
function phoneEnd() { const P = phone; phone = null; if (!P) return; phoneProp(player, false); phoneProp(P.c, false); $('phone').classList.add('hidden'); }
function callCrew(c, quiet) {
  if (mission || !started || state.hp <= 0) { toast('Can\'t call now', mission ? 'Not during a story mission' : ''); return; }
  if (c.down) { toast(c.name + ' is down', 'He wakes up at the hospital soon'); return; }
  if (state.mission === 5 && state.vipHit && c === partnerOf(player) && (player === BIG || player === SMALL) && ((c.car && c.car === player.car) || (!c.car && dist2(c.pos, player.car ? player.car.pos : player.pos) < 6))) { startMission(); return; } // he's already with you: Mission 6 starts now
  if (c.hidden || c.cuffed) return;
  if (wpOf(c)) { const v = c.car; clearWaypoint(c); if (v && v.mode === 'script' && v.driverSeat === c) { v.mode = 'parked'; v.speed = 0; } toast(c.name + ' drops his trip', 'Called back to you'); }
  if (c.call && c.call.v && c.call.v.alive && c.call.v.mode === 'script') { c.call.v.mode = 'parked'; c.call.v.driverSeat = null; }
  if (c.car && c.car === player.car) { toast(c.name + ' is right here'); return; }
  const d = dist2(c.pos, player.pos);
  if (c.car) { c.car = null; c.setVisible(true); }
  if (d < 70) { c.call = { mode: 'walk' }; toast('Calling ' + c.name, 'He is on his way on foot'); }
  else {
    const rp = roadPoint(c.pos), lane = rp.axis === 'x' ? { x: rp.x - LANE, z: rp.z } : { x: rp.x, z: rp.z + LANE };
    let v = null;
    if (c === COP) { v = new Vehicle('police', lane.x, lane.z, 0, 'script'); }
    else if (state.myCar[garKey(c)]) { v = spawnOwnCar(c, { x: lane.x, z: lane.z, a: 0 }); if (v) v.mode = 'script'; }
    if (!v) v = new Vehicle(pick(['sedan', 'coupe', 'suv', 'compact-car']), lane.x, lane.z, 0, 'script');
    v.special = true; v.driverSeat = c; c.car = v; v.slip = v.angle;
    c.call = { mode: 'drive', v, route: { route: roadRoute(v.pos, player.pos), i: 0 } };
    toast('Calling ' + c.name, c === COP ? 'He is coming in a patrol car' : 'He is driving over');
  }
  if (!quiet) bark(charVoice(c), 'switch', null, 0.8, 1);
}
function crewCall(c, dt) {
  const k = c.call, P = player.car ? player.car.pos : player.pos;
  if (k.mode === 'drive') {
    const v = k.v;
    if (!v.alive || v.burnT > 0 || c.car !== v) { c.call = { mode: 'walk' }; return; }
    const last = k.route.route[k.route.route.length - 1];
    if (Math.hypot(last.x - P.x, last.z - P.z) > 30) { k.route = { route: roadRoute(v.pos, P), i: 0 }; }
    const done = driveRoute(v, k.route, dt);
    if (done || dist2(v.pos, P) < 12) {
      v.speed = 0; v.mode = 'parked'; v.driverSeat = null; c.car = null; const sd = v.angle + Math.PI / 2;
      c.pos.set(v.pos.x + Math.sin(sd) * (v.radius + 1), 0, v.pos.z + Math.cos(sd) * (v.radius + 1)); resolveStatic(c.pos, 0.4); c.setVisible(true);
      c.call = { mode: 'walk' }; sfx.door();
    }
    return;
  }
  const d = dist2(c.pos, P);
  if (d < (player.car ? player.car.radius + 2.2 : 2.4)) { c.call = null; c.target = null; c.bx = null; c.pauseT = 6; faceTo(c, P); c.escortT = 180; c.foe = null; c.thinkT = 0; toast(c.name + ' is here', 'He has your back: he sticks with you and fights anyone who comes at you'); if (c === COP && autoFakeArrest()) return; if (state.mission === 5 && state.vipHit && !mission && c === partnerOf(player) && (player === BIG || player === SMALL)) startMission(); return; }
  crewStep(c, P.x, P.z, d > 8 ? 5.5 : 2.5, dt);
  if (c.stuckT > 4 && d > 30) { c.call = null; callCrew(c); }
}
function crewToHospital(c) {
  c.standUp(); c.hp = 100; c.heat = 0; c.car = null; c.target = null; c.bx = null; c.foe = null;
  if (inPS(c.pos)) { c.pos.set(PS_SPAWN.x + rand(-2, 2), 0, PS_SPAWN.z + rand(-2, 2)); c.psb = null; return; }
  c.pos.set(PLACES.hospital.x + rand(-3, 3), 0, PLACES.hospital.z + rand(2, 4)); if (!mission) spawnOwnCar(c, CAR_SPOTS.hospital);
}
function followReyes(c, dt) {
  const R = crew[2]; if (player !== R) { c.cuffed = false; return; }
  const v = R.car, tx = v ? v.pos.x : R.pos.x, tz = v ? v.pos.z : R.pos.z, dx = tx - c.pos.x, dz = tz - c.pos.z, d = Math.hypot(dx, dz);
  if (v && v.type === 'police' && (v.driverSeat === R || (ride && v === ride.v)) && (d < v.radius + 6 || (c.stuckT > 2.5 && d < 30)) && seatsUsed(v) < 3) { c.car = v; sfx.door(); checkFakeArrest(); return; }
  if (d > (v ? 0.5 : 1.8) && d < 60) {
    const sp = Math.min(d > 6 ? 5.5 : 3.2, d) * dt, ox = c.pos.x, oz = c.pos.z;
    let ux = dx / d, uz = dz / d; if (c.sideT > 0) { c.sideT -= dt; const t = ux; ux = ux * 0.3 - uz * c.side; uz = uz * 0.3 + t * c.side; }
    c.pos.x += ux * sp; c.pos.z += uz * sp; resolveStatic(c.pos, 0.4); c.angle = Math.atan2(ux, uz); c.moving = true;
    const blocked = Math.hypot(c.pos.x - ox, c.pos.z - oz) < sp * 0.3; c.stuckT = blocked ? (c.stuckT || 0) + dt : Math.max(0, (c.stuckT || 0) - dt * 0.5);
    if (blocked && !(c.sideT > 0)) { c.sideT = 0.7; c.side = Math.random() < 0.5 ? 1 : -1; } // walked into something: step around it
  }
}
function checkFakeArrest() {
  const R = crew[2], v = R.car; if (!v) return;
  const cuffed = crew.filter(c => c.cuffed); if (!cuffed.length || cuffed.some(c => c.car !== v)) return;
  const names = cuffed.map(c => c.name).join(' and ');
  for (const c of cuffed) { c.cuffed = false; c.heat = 0; }
  for (const p of [...peds]) if (p.role === 'cop' && p.state === 'hostile') p.state = 'idle';
  big('IN CUSTODY', 'passed', names + ': stars cleared', 3); sfx.pass(); bark('reyes', 'arrest', null, 1, 0);
  setTimeout(() => bark('dispatch', 'good', null, 1, 0), 1200);
  toast('Fake arrest done', 'Drive them somewhere quiet, then switch back with 1 / 2');
}
function autoFakeArrest() { /* Reyes answers a call from a wanted Moose or Rico: he "arrests" them on the spot, everyone sharing their car too */
  if (mission || isCop()) return false;
  const pc = player.car, group = [player, ...crew.filter(q => q !== player && q !== COP && !q.down && (pc ? q.car === pc : (!q.car && !q.hidden && dist2(q.pos, player.pos) < 9)))];
  const wanted = group.filter(q => (q === player ? state.heat : q.heat) > 0 && starsOf(q === player ? state.heat : q.heat) > 0);
  if (!wanted.length) return false;
  faceTo(COP, player.pos); COP.punchT = PUNCH_T; sfx.punch(); bark('reyes', 'arrest', null, 1, 0);
  for (const q of group) { if (q === player) state.heat = 0; else q.heat = 0; q.cuffed = false; floatText('CUFFED', pc ? pc.pos : q.pos, '#6ab8ff'); }
  for (const p of [...peds]) if (p.role === 'cop' && (p.state === 'hostile' || p.chase)) { p.chase = null; p.state = 'walk'; setWalk(p); }
  for (const v of vehicles) if (v.mode === 'chase' || (v.mode === 'police' && v.siren)) { v.mode = 'traffic'; v.siren = false; v.chaseC = null; snapToLane(v); }
  const names = group.map(q => q.name).join(' and ');
  big('IN CUSTODY', 'passed', names + ': stars cleared', 3); sfx.pass(); setTimeout(() => bark('dispatch', 'good', null, 1, 0), 1200);
  say(['<b>Officer Reyes:</b> ' + (group.length > 1 ? 'You\'re both under arrest. (quietly) Relax, I\'ve got you. Dispatch, suspects in custody.' : 'You\'re under arrest. (quietly) Relax, it\'s me. Dispatch, suspect in custody.')]);
  toast('Fake arrest', 'Reyes told dispatch he has you. The police stop chasing');
  updateHud(); return true;
}
function fakeArrest() {
  if (!isCop() || player.car || mission) return false;
  const c = crew.find(q => q !== player && !q.car && !q.hidden && !q.down && !q.cuffed && dist2(q.pos, player.pos) < 2.6);
  if (!c) return false;
  c.cuffed = true; player.punchT = PUNCH_T; floatText('CUFFED', c.pos, '#6ab8ff'); sfx.punch(); bark('reyes', 'arrest', null, 1, 1);
  const left = crew.filter(q => q !== player && !q.cuffed && !q.hidden && !q.down && !q.car && q.heat > 0);
  toast(c.name + ' is "under arrest"', left.length ? 'Cuff ' + left.map(q => q.name).join(', ') + ' too, then get them into a police car' : 'Get into a police car (B calls one) - he follows you in');
  return true;
}
function updateCrewHud() {
  crew.forEach((c, i) => {
    const el = document.querySelector(`#crew .cc[data-i="${i}"]`); if (!el) return;
    el.classList.toggle('active', c === player);
    el.classList.toggle('locked', c !== player && ((story.lockSwitch && story.allow !== i) || !!(story.deny && story.deny.includes(i))));
    el.classList.toggle('ask', c !== player && story.allow === i);
    el.querySelector('i').style.width = clamp(c === player ? state.hp : c.hp, 0, 100) + '%';
    if (!c.portrait) { const img = c.look.idle.image; if (img && img.width) { const x = el.querySelector('canvas').getContext('2d'); x.imageSmoothingEnabled = true; x.clearRect(0, 0, 48, 48); x.drawImage(img, 0, 0, 128, 128, -14, -6, 76, 76); c.portrait = true; } }
  });
}
function drawFrame(x, tex, anim, row, col, cx, footY, scale) {
  const img = tex.image; if (!img || !img.width) return;
  const fw = img.width / ANIM[anim].cols, fh = img.height / 8, dw = fw * scale, dh = fh * scale;
  x.drawImage(img, col * fw, row * fh, fw, fh, cx - dw / 2, footY - dh * (1 - 0.1875), dw, dh);
}
// the inside of the prison van, drawn as a picture-in-picture view
function drawVan(m, s, atWall) {
  const c = $('van-cv'), x = c.getContext('2d'), W = c.width, H = c.height, sh = Math.abs(m.kick) * 40;
  x.save(); x.fillStyle = '#16181c'; x.fillRect(0, 0, W, H); x.translate(rand(-sh, sh), rand(-sh, sh));
  const poly = (pts, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]); x.closePath(); x.fill(); };
  const bx0 = 110, bx1 = W - 110, by0 = 44, by1 = H - 62;
  poly([-10, -10, bx0, by0, bx0, by1, -10, H + 10], '#3c4048'); poly([W + 10, -10, bx1, by0, bx1, by1, W + 10, H + 10], '#3c4048');
  poly([-10, -10, W + 10, -10, bx1, by0, bx0, by0], '#2c2f35'); poly([-10, H + 10, bx0, by1, bx1, by1, W + 10, H + 10], '#25272c');
  x.fillStyle = '#4a4f58'; x.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
  x.strokeStyle = '#2a2d33'; x.lineWidth = 3; x.beginPath(); x.moveTo(W / 2, by0); x.lineTo(W / 2, by1); x.stroke();
  x.fillStyle = '#8fb4c8'; x.fillRect(W / 2 - 62, by0 + 18, 52, 30); x.fillRect(W / 2 + 10, by0 + 18, 52, 30);
  x.strokeStyle = '#222'; x.lineWidth = 3; for (let i = 0; i < 4; i++) { const a = W / 2 - 54 + i * 13, b = W / 2 + 18 + i * 13; x.beginPath(); x.moveTo(a, by0 + 18); x.lineTo(a, by0 + 48); x.moveTo(b, by0 + 18); x.lineTo(b, by0 + 48); x.stroke(); }
  if (atWall) poly(s < 0 ? [-10, -10, bx0, by0, bx0, by1, -10, H + 10] : [W + 10, -10, bx1, by0, bx1, by1, W + 10, H + 10], 'rgba(255,200,60,0.35)');
  poly([0, H - 70, bx0, by1 - 26, bx0, by1 - 10, 0, H - 40], '#6a4a32'); poly([W, H - 70, bx1, by1 - 26, bx1, by1 - 10, W, H - 40], '#6a4a32');
  drawFrame(x, SMALL.look.idle, 'idle', 0, 0, 62, H - 52, 0.95);
  drawFrame(x, LOOKS.cop[0].idle, 'idle', 0, 0, W - 62, H - 52, 1.1);
  const mx = W / 2 + s * (W / 2 - 120), row = Math.cos(m.sw) > 0 ? 6 : 2;
  drawFrame(x, BIG.look.walk, 'walk', row, Math.floor(now * 12) % 12, mx, H - 14, 1.45);
  x.restore();
  x.textAlign = 'center'; x.font = 'bold 26px Arial Black, Arial'; x.lineWidth = 5; x.strokeStyle = '#000';
  const t = atWall ? (TOUCH.on ? 'NOW! SLAM' : 'NOW!  A + D') : 'wait for the wall...';
  x.fillStyle = atWall ? '#ffcc33' : '#9aa'; x.font = atWall ? 'bold 30px Arial Black, Arial' : 'bold 16px Arial'; x.strokeText(t, W / 2, 32); x.fillText(t, W / 2, 32);
  for (let i = 0; i < 3; i++) { x.fillStyle = i < m.slams ? '#ffcc33' : '#0008'; x.beginPath(); x.arc(W / 2 - 24 + i * 24, H - 14, 8, 0, TAU); x.fill(); }
  if (m.miss > 0) { x.fillStyle = '#ff6a6a'; x.font = 'bold 18px Arial'; x.fillText('Too early!', W / 2, 60); }
}

const ROAD_Z = 120, EAST_LANE = ROAD_Z + LANE, WEST_LANE = ROAD_Z - LANE, ALLEY_X = -30;
const GETAWAY = { x: -22, z: 180 - LANE };
function clearRoad(minD) { for (const v of [...vehicles]) if (v.mode === 'traffic' && Math.abs(v.pos.z - ROAD_Z) < 9 && v.pos.x < 25 && dist2(v.pos, player.pos) > minD) v.remove(); }
function resetStory() { Object.assign(story, { deny: null, lock: false, noCops: false, noBust: false, noExit: false, lockSwitch: false, allow: -1, camFocus: null, zoom: null, onE: null, onF: null, onSwitch: null, prompt: '', quietSwitch: false }); $('vanbox').classList.add('hidden'); fade(false); }
function freeRoam() {
  resetStory();
  for (const c of crew) { c.standUp(); c.car = null; c.hidden = false; c.hp = Math.max(c.hp, 60); }
  BIG.pos.set(PLACES.lockup.x - 2, 0, PLACES.lockup.z - 2); SMALL.pos.set(PLACES.lockup.x + 2, 0, PLACES.lockup.z - 2); COP.pos.set(PLACES.police.x, 0, PLACES.police.z + 2);
  setPlayer(BIG); cam.tx = player.pos.x; cam.tz = player.pos.z;
}

function m1Fence(m) { /* keeps Moose (on foot or on the bike) on the road between the crash and the roadblock */
  const L = m.lim; if (!L) return; const v = player.car, P = v ? v.pos : player.pos, r = v ? 0.8 : 0.4;
  const x = clamp(P.x, L.x0 + r, L.x1 - r), z = clamp(P.z, L.z0 + r, L.z1 - r);
  if (x !== P.x || z !== P.z) { P.x = x; P.z = z; if (v) v.speed *= 0.85; }
}
function setupOut(m) { // after the crash: the two get out next to the van, bikes and the roadblock are waiting
  const van = m.van; van.speed = 0;
  BIG.car = SMALL.car = null; BIG.hidden = SMALL.hidden = false;
  BIG.pos.set(van.pos.x + 1, 0, van.pos.z - 4.4); SMALL.pos.set(van.pos.x - 1.6, 0, van.pos.z - 4.6); BIG.angle = SMALL.angle = Math.PI;
  for (let i = 0; i < 2; i++) { const g = spawnPed('cop', van.pos.x - 3.5 + i * 1.4, van.pos.z - 3 + i * 0.6); knockDown(g, false, i ? 1 : -1); m.peds.push(g); }
  let bx = van.pos.x + 14; while (ROADS.some(r => Math.abs(r - bx) < 9)) bx += 3;
  m.bike1 = new Vehicle('bike', bx, 127.6, Math.PI / 2, 'parked'); m.bike2 = new Vehicle('bike', bx + 3.2, 127.6, Math.PI / 2, 'parked');
  m.car = new Vehicle('muscle-car', GETAWAY.x, GETAWAY.z, Math.PI / 2, 'parked'); m.car.special = true;
  const rb1 = new Vehicle('police', 5, 116.8, 0.35, 'parked'), rb2 = new Vehicle('police', 5, 124.4, Math.PI - 0.35, 'parked');
  for (const v of [m.bike1, m.bike2, rb1, rb2]) { v.special = true; m.objs.push(v); }
  m.objs.push(m.car); rb1.siren = rb2.siren = true;
  m.lim = { x0: van.pos.x - 6, x1: 4, z0: ROAD_Z - 7, z1: 129.6 }; /* invisible walls: after the crash you can only go up this road, toward the police */
  m.cops = [];
  for (const z of [114.6, 118.4, 126, 129.6]) { const p = spawnPed('cop', -0.5, z); p.state = 'idle'; p.face = BIG.pos; m.cops.push(p); m.peds.push(p); }
  COP.standUp(); COP.hidden = false; COP.car = null; COP.pos.set(1.2, 0, 121.6); COP.angle = -Math.PI / 2;
  story.camFocus = null; story.zoom = null; story.lock = false; story.noExit = false; $('vanbox').classList.add('hidden');
  setPlayer(BIG); state.hp = Math.max(state.hp, 100);
  m.phase = 'out'; m.t = 0; m.rico = 'walk';
}
function hitReyes(m) {
  if (dist2(player.pos, COP.pos) > 3.2) { toast('Get closer to Reyes'); return true; }
  faceTo(player, COP.pos); player.punchT = PUNCH_T; sfx.punch(); shake(0.3, 0.4);
  COP.down = true; COP.fallDir = Math.sign(COP.pos.x - player.pos.x) || 1; COP.pos.x += 0.6; floatText('POW!', COP.pos, '#ffcc33');
  m.phase = 'run'; m.t = 0; m.step = 0; m.stun = 1.3; story.zoom = null; story.onF = null; story.lock = false; story.noBust = false; story.noCops = false; story.prompt = '';
  state.heat = 1.5; for (const p of m.cops) if (!p.down) p.state = 'idle';
  setMarker(ALLEY_X, 127.5, 2.5);
  say(['<b>Police:</b> Officer down! Get him!']); toast('RUN!', 'Into the alley. Hold Shift to sprint');
  return true;
}
function startEscape(m) {
  bigT = 0; $('big').classList.add('hidden');
  m.phase = 'escape'; story.allow = -1; story.lock = false; story.noExit = true; story.prompt = ''; story.onSwitch = null;
  BIG.heat = 0; clearMarker();
  say(['<b>Rico:</b> Hold on, big guy. Nobody out-drives me.', '<b>Rico:</b> Lose the cops first, then we go to the hideout at the docks.']);
}
const MISSIONS = [{
  title: 'Mission 1: Breakout', reward: 2000, retry: true,
  start(m) {
    m.objs = []; m.peds = []; m.cops = [];
    for (const c of crew) { c.standUp(); c.car = null; c.hp = 100; c.armor = 0; c.heat = 0; c.moving = false; c.hidden = false; }
    player = BIG; loadCur();
    Object.assign(story, { lock: true, noCops: true, noBust: true, noExit: true, lockSwitch: true, allow: -1, onE: null, onF: null, onSwitch: null, prompt: '' });
    for (const p of [...peds]) if (p.role === 'cop') removePed(p);
    for (const v of [...vehicles]) if (v.mode === 'police' || v.mode === 'chase') v.remove();
    const van = m.van = new Vehicle('prison-van', -176, EAST_LANE, Math.PI / 2, 'script'); van.special = true; m.objs.push(van);
    COP.hidden = true; COP.pos.set(1.2, 0, 121.6);
    if (checkpoint === 'ride') { // retry from the bikes: the van is already on its side
      van.pos.set(-104, 0, 126.4); van.angle = Math.PI / 2 - 0.7; van.roll = Math.PI / 2; van.lift = 0.85;
      setupOut(m); m.t = 3; m.rico = 'gone'; SMALL.car = m.car; m.car.driverSeat = SMALL;
      player.pos.set(m.bike1.pos.x - 2, 0, m.bike1.pos.z - 2); cam.tx = player.pos.x; cam.tz = player.pos.z;
      toast('Checkpoint', 'Back at the bikes'); m.obj = 'Get on a bike (E).'; return;
    }
    clearRoad(0);
    BIG.car = SMALL.car = van;
    player.pos.copy(van.pos); cam.tx = van.pos.x; cam.tz = van.pos.z;
    story.camFocus = van; story.zoom = 26;
    m.phase = 'van'; m.t = 0; m.sw = 0; m.slams = 0; m.both = false; m.kick = 0; m.miss = 0;
    $('vanbox').classList.remove('hidden');
    say(['<b>Guard:</b> Sit down and keep quiet back there.', '<b>Rico:</b> (whispering) Moose. When you swing into the wall, hit it with everything. <b>A and D together.</b>']);
    m.obj = 'Inside the van: when Moose swings into a wall, press <span class="hl">A and D together</span>. Slams 0/3';
  },
  tick(m, dt) {
    m.t += dt; story.prompt = '';
    // Rico on his own after the crash
    if (m.rico === 'walk') {
      if (!m.ricoBike || m.ricoBike === player.car) m.ricoBike = player.car === m.bike1 ? m.bike2 : player.car === m.bike2 ? m.bike1 : m.bike2;
      const b = m.ricoBike;
      if (walkTo(SMALL, b.pos.x - 1, b.pos.z - 1.1, 4.6, dt) && m.t > 2.4) { SMALL.car = b; b.driverSeat = SMALL; b.mode = 'script'; b.angle = -Math.PI / 2; m.rico = 'ride'; }
    } else if (m.rico === 'ride') {
      const b = SMALL.car; b.speed = Math.min(22, b.speed + 12 * dt);
      b.angle = -Math.PI / 2 + clamp((WEST_LANE - b.pos.z) * 0.12, -0.5, 0.5);
      b.pos.x += Math.sin(b.angle) * b.speed * dt; b.pos.z += Math.cos(b.angle) * b.speed * dt; b.render();
      if (dist2(b.pos, player.pos) > 60 || b.pos.x < -175) { b.remove(); SMALL.car = m.car; m.car.driverSeat = SMALL; m.rico = 'gone'; }
    }
    switch (m.phase) {
      case 'van': {
        const van = m.van, ahead = vehicles.some(o => o !== van && o.alive && Math.abs(o.pos.z - van.pos.z) < 2.6 && o.pos.x > van.pos.x && o.pos.x - van.pos.x < 9);
        van.speed = lerp(van.speed, ahead ? 0 : 8.5, Math.min(1, dt * 2)); van.pos.x += van.speed * dt;
        if (van.pos.x > -72) { van.pos.x = -176; cam.tx = van.pos.x; }
        clearRoad(30);
        m.sw += dt * 2.3; m.miss -= dt; const s = Math.sin(m.sw), atWall = Math.abs(s) > 0.8;
        const both = keys.has('a') && keys.has('d');
        if (both && !m.both) {
          if (atWall) {
            m.slams++; m.kick = 0.24 * Math.sign(s); sfx.crash(); shake(0.35, 0.5); big('SLAM!', 'passed', `${m.slams} / 3`, 0.9);
            if (m.slams === 1) say(['<b>Guard:</b> Hey! What was that?']); else if (m.slams === 2) say(['<b>Driver:</b> Whoa! Stop rocking the van!']);
          } else m.miss = 0.7;
        }
        m.both = both;
        m.kick *= Math.pow(0.03, dt); van.roll = m.kick * Math.cos(m.t * 16) + s * 0.03;
        m.obj = `Inside the van: when Moose swings into a wall, press <span class="hl">A and D together</span>. Slams ${m.slams}/3`;
        drawVan(m, s, atWall);
        if (m.slams >= 3) { m.phase = 'crash'; m.ct = 0; van.speed = 9; subQ = []; nextSub(); say(['<b>Driver:</b> I can\'t hold it!']); }
        break;
      }
      case 'crash': {
        const van = m.van; m.ct += dt;
        drawVan(m, Math.sin(m.sw), false); m.kick = 0.2;
        if (m.ct < 1.0) {
          van.angle = lerp(van.angle, Math.PI / 2 - 0.75, Math.min(1, dt * 3)); van.roll = lerp(van.roll, -0.25, dt * 4);
          if (Math.random() < dt * 30) puff(van.pos.x - 2, 0.3, van.pos.z, 0x9a9a9a, 0.8, 0.6, 0.5, 2);
        } else {
          if (!m.boom) { m.boom = true; sfx.crash(); setTimeout(sfx.crash, 120); noiseSound(0.9, 300, 0.9); shake(0.9, 1.2); for (let i = 0; i < 14; i++) puff(van.pos.x + rand(-3, 3), rand(0.3, 1.8), van.pos.z + rand(-2, 2), pick([0xffc04a, 0xaaaaaa, 0x777777]), rand(1, 2.4), rand(0.5, 1.2), rand(0.5, 2), 2); $('vanbox').classList.add('hidden'); }
          van.roll = lerp(van.roll, Math.PI / 2, Math.min(1, dt * 7)); van.lift = Math.sin(van.roll) * 0.85;
        }
        van.speed = Math.max(0, van.speed - (m.ct < 1 ? 2 : 14) * dt);
        van.pos.x += Math.sin(van.angle) * van.speed * dt; van.pos.z = Math.min(126.6, van.pos.z + Math.cos(van.angle) * van.speed * dt);
        if (m.ct > 2.0 && !m.faded) { m.faded = true; fade(true); }
        if (m.ct > 2.9) {
          setupOut(m); fade(false);
          say(['<b>Rico:</b> Moose! You actually did it! Bikes, right there!', '<b>Rico:</b> We split up so they can\'t catch us both. Meet me on the road behind the alley!']);
        }
        break;
      }
      case 'out': {
        m1Fence(m);
        if (Math.random() < dt * 3) puff(m.van.pos.x, 1.2, m.van.pos.z, 0x444444, 1.4, 2, 1.6, 2);
        if (player.car === m.bike1 || player.car === m.bike2) {
          m.phase = 'ride'; story.noExit = true; checkpoint = 'ride'; setMarker(-8, EAST_LANE, 3); toast('Ride!', 'Head east along the road');
        } else {
          const b = [m.bike1, m.bike2].filter(b => b.mode !== 'script' && b.vehicleAlive !== false).sort((a, c) => dist2(a.pos, player.pos) - dist2(c.pos, player.pos))[0];
          if (b) setMarker(b.pos.x, b.pos.z, 1.8);
          m.obj = 'Get on a bike (<span class="hl">E</span>).';
          if (b && dist2(b.pos, player.pos) < 3.5) story.prompt = 'Press <span class="key">E</span> to get on the bike';
        }
        break;
      }
      case 'ride': {
        m1Fence(m);
        m.obj = 'Ride east. Get as far from the crash as you can!'; clearRoad(35);
        for (const p of m.cops) if (!p.down) faceTo(p, player.pos);
        if (player.pos.x > -15 && Math.abs(player.pos.z - ROAD_Z) < 14) {
          m.phase = 'block'; m.t = 0; story.lock = true; story.zoom = 30; clearMarker(); toast('ROADBLOCK!'); shake(0.3, 0.3);
          m.back = [];
          for (const [dz, a] of [[-4.6, Math.PI / 2 + 0.45], [3.2, Math.PI / 2 - 0.45]]) { const v = new Vehicle('police', player.pos.x - 46, ROAD_Z + dz + 0.8, a, 'parked'); v.siren = true; v.special = true; m.objs.push(v); m.back.push({ v, tx: player.pos.x - 11 }); }
          say(['<b>Police:</b> FREEZE! Off the bike! Hands where we can see them!', '<b>Officer Reyes:</b> Stand down, everyone. I\'ve got him.']);
          m.said = false;
        }
        break;
      }
      case 'block': {
        clearRoad(28);
        const v = player.car;
        if (v) { v.speed *= Math.pow(0.004, dt); if (Math.abs(v.speed) < 1.5 && m.t > 0.5) { v.speed = 0; v.mode = 'parked'; v.driverSeat = null; player.car = null; player.pos.z -= 1.4; resolveStatic(player.pos, 0.4); m.ring = true; } }
        for (const b of m.back) { b.v.pos.x = lerp(b.v.pos.x, b.tx, Math.min(1, dt * 2.5)); }
        if (m.ring && !m.ringSet) { // every cop closes in around him
          m.ringSet = true;
          for (const b of m.back) for (const s of [-1, 1]) { const p = spawnPed('cop', b.v.pos.x + 1.5, b.v.pos.z + s * 1.6); m.cops.push(p); m.peds.push(p); }
          const free = m.cops.filter(p => !p.down);
          free.forEach((p, i) => { const a = (i / free.length) * TAU + 0.3; p.state = 'goto'; p.goal = { x: player.pos.x + Math.cos(a) * 4.2, z: player.pos.z + Math.sin(a) * 4.2 }; p.face = player.pos; });
        }
        if (m.t > 1.2) {
          const tx = player.pos.x + 1.5, tz = player.pos.z;
          if (walkTo(COP, tx, tz, 4.2, dt)) faceTo(COP, player.pos);
          faceTo(player, COP.pos);
          if (!m.said && dist2(COP.pos, player.pos) < 2.2) { m.said = true; cineSay(['<b>Officer Reyes:</b> (quietly) Listen to me. I read your file. You didn\'t do what they say you did.', '<b>Officer Reyes:</b> So hit me, and run. Into the alley behind you. Go!', '<b>Moose:</b> ...Okay.']); }
        }
        m.obj = 'Busted at a police roadblock...';
        if (m.said && subT <= 0 && subQ.length === 0) { m.phase = 'hit'; story.onF = () => hitReyes(m); }
        break;
      }
      case 'hit': {
        faceTo(COP, player.pos);
        m.obj = 'Hit Officer Reyes! (<span class="hl">F</span> or left click)'; story.prompt = 'Press <span class="key">F</span> or click to hit Reyes';
        break;
      }
      case 'run': {
        if (m.stun > 0) { m.stun -= dt; if (m.stun <= 0) for (const p of m.cops) if (!p.down) p.state = 'hostile'; }
        if (state.heat < 1) state.heat = 1;
        const nearCar = dist2(player.pos, m.car.pos) < 4.8;
        if (m.step === 0) { m.obj = 'Run into the alley!'; if (dist2(player.pos, { x: ALLEY_X, z: 127.5 }) < 3.5) { m.step = 1; setMarker(ALLEY_X, 174, 2.5); } }
        else if (m.step === 1) { m.obj = 'Run through the alley!'; if (player.pos.z > 170) { m.step = 2; say(['<b>Rico:</b> Big man! Over here! Get in!']); } }
        if (m.step === 2 || nearCar) { m.step = 2; m.obj = 'Get in Rico\'s car!'; setMarker(m.car.pos.x, m.car.pos.z, 2.6); }
        if (nearCar) story.prompt = 'Press <span class="key">E</span> to get in';
        story.onE = () => {
          if (!nearCar) return false;
          BIG.car = m.car; player.moving = false; m.phase = 'switch'; story.onE = null; story.lock = true; story.noExit = true; clearMarker();
          story.allow = 1; SMALL.heat = 6; SMALL.hp = 100;
          story.onSwitch = c => { if (c === SMALL) startEscape(m); };
          big('PRESS 2', 'passed', 'Switch to Rico. He\'s the driver.', 2.5);
          return true;
        };
        break;
      }
      case 'switch': {
        m.obj = 'Press <span class="hl">2</span> to switch to Rico, the driver.'; story.prompt = 'Press <span class="key">2</span> to switch to Rico';
        break;
      }
      case 'escape': {
        if (!m.car.alive || m.car.burnT > 0) return fail('The getaway car was wrecked.');
        if (player !== SMALL) { m.obj = 'Switch back to Rico (<span class="hl">2</span>).'; break; }
        if (stars() > 0) { m.obj = `Lose the cops! Break their line of sight. ${'★'.repeat(stars())}`; clearMarker(); }
        else {
          m.obj = 'Drive to the hideout at the docks (yellow marker).'; setMarker(PLACES.lockup.x, PLACES.lockup.z, 4);
          if (dist2(m.car.pos, PLACES.lockup) < 6) pass();
        }
        break;
      }
    }
  },
  done(m) {
    checkpoint = null;
    for (const v of m.objs) if (v !== m.car && v.alive && dist2(v.pos, player.pos) > 30) v.remove();
    resetStory();
    BIG.car = null; BIG.pos.set(m.car.pos.x - 3, 0, m.car.pos.z - 3); BIG.heat = 0;
    COP.standUp(); COP.hidden = false; COP.car = null; COP.pos.set(PLACES.police.x, 0, PLACES.police.z + 2); COP.hp = 100;
    setTimeout(() => cineSay(['<b>Moose:</b> That cop... why did he help us?', '<b>Rico:</b> No idea. But we owe him one.', 'Free roam unlocked. Press <b>1</b>, <b>2</b> or <b>3</b> to switch between Moose, Rico and Officer Reyes.', 'Mission 2 starts at the orange beacon at the hideout (M on the map).']), 3600);
  },
  cleanup(m) {
    for (const v of m.objs) v.remove();
    for (const p of m.peds) if (peds.includes(p)) removePed(p);
    for (const c of crew) { c.car = null; c.standUp(); }
    resetStory(); story.lockSwitch = true;
  },
}, {
  title: 'Mission 2: Old Debts', reward: 3000, retry: true, trigger: 'lockup',
  start(m) {
    m.objs = []; m.peds = [];
    for (const c of crew) { c.standUp(); c.car = null; c.hidden = false; c.cuffed = false; c.hp = 100; c.armor = 0; c.heat = 0; c.moving = false; }
    resetStory(); story.deny = [2];
    COP.hidden = true; COP.pos.set(REYES_SPOT.x, 0, REYES_SPOT.z);
    if (player === COP) setPlayer(BIG); else loadCur();
    if (checkpoint === 'flash') return startFlashback(m);
    if (checkpoint === 'find') { state.heat = STAR_AT[1]; m.phase = 'radio'; m.t = 0; toast('Checkpoint', 'Find Officer Reyes'); return; }
    const other = player === BIG ? SMALL : BIG; other.pos.set(player.pos.x + 2, 0, player.pos.z + 1); resolveStatic(other.pos, 0.4);
    m.phase = 'chaos'; m.t = 0;
    cineSay(['<b>Rico:</b> We need to find that cop. Reyes.', '<b>Moose:</b> How? We don\'t even know where he works.', '<b>Rico:</b> Easy. We make enough noise, and every cop in the city comes running. He\'ll be one of them.']);
  },
  tick(m, dt) {
    m.t += dt; story.prompt = '';
    const subsDone = subT <= 0 && subQ.length === 0;
    if (m.fb) { state.heat = 0; for (const c of crew) c.heat = 0; }
    switch (m.phase) {
      case 'chaos': {
        const n = stars();
        m.obj = `Cause chaos in the city as Moose or Rico (<span class="hl">1</span> / <span class="hl">2</span>). Wanted level: ${'★'.repeat(n)}${'☆'.repeat(Math.max(0, 3 - n))}`;
        if (n >= 3) {
          m.phase = 'radio'; m.t = 0; checkpoint = 'find';
          say(['<b>Dispatch:</b> All units, all units! Escaped convicts causing chaos downtown.', '<b>Dispatch:</b> Officer Reyes, hold your position at Greenway park.', '<b>Rico:</b> Greenway park! That\'s him!']);
        }
        break;
      }
      case 'radio': {
        if (!m.reyesCar) {
          const v = m.reyesCar = new Vehicle('police', REYES_SPOT.x - 3, REYES_SPOT.z - 3.6, Math.PI / 2, 'parked'); v.special = true; v.tough = true; v.siren = true; m.objs.push(v);
          COP.hidden = false; COP.car = null; COP.pos.set(REYES_SPOT.x, 0, REYES_SPOT.z); COP.angle = 0;
        }
        faceTo(COP, player.pos);
        setMarker(REYES_SPOT.x, REYES_SPOT.z, 3, 0x6ab8ff);
        m.obj = `Find Officer Reyes at Greenway park (blue marker). The cops are still after you! ${'★'.repeat(stars())}`;
        if (dist2(player.pos, COP.pos) < 9) {
          m.phase = 'meet'; m.t = 0; clearMarker(); story.lock = true; story.noCops = true; story.zoom = 22;
          if (player.car) enterExit();
          const other = player === BIG ? SMALL : BIG; other.car = null; other.hidden = false; other.pos.set(COP.pos.x - 2.5, 0, COP.pos.z + 2); resolveStatic(other.pos, 0.4);
          player.pos.set(COP.pos.x - 2.2, 0, COP.pos.z - 1.2); resolveStatic(player.pos, 0.4);
          cineSay(['<b>Officer Reyes:</b> Are you two insane? Half the force is out looking for you!', '<b>Officer Reyes:</b> (into his radio) Dispatch, false alarm at Greenway. Suspects fled north.']);
          m.radioT = 6.5; callOffCops(m);
        }
        break;
      }
      case 'meet': {
        for (const c of [BIG, SMALL]) faceTo(c, COP.pos); faceTo(COP, player.pos);
        m.obj = 'Officer Reyes...';
        if (m.radioT > 0) { m.radioT -= dt; if (m.radioT <= 0) { // the cops are called off
          m.reyesCar.siren = false;
          cineSay(['<b>Moose:</b> We had to find you. Why did you help us?', '<b>Officer Reyes:</b> Because I owe you. Both of you.', '<b>Rico:</b> Owe us? We never met you before that day.', '<b>Officer Reyes:</b> You did. Five years ago. I was there the night they took you.']);
        } }
        else if (subsDone && !m.faded) { m.faded = true; fade(true); setTimeout(() => mission === m && startFlashback(m), 1100); }
        break;
      }
      // ---------------- flashback: five years earlier
      case 'fb_walk': {
        m.obj = 'Walk home from the veterans\' bar (yellow marker).';
        setMarker(FB.home.x, FB.home.z, 2.5);
        if (player.pos.x > FB.stopX && !m.kane) { // a police car pulls up
          m.phase = 'fb_stop'; m.t = 0; story.lock = true; story.zoom = 24; clearMarker(); player.moving = false;
          const v = m.kcar = new Vehicle('police', player.pos.x - 40, 60 - LANE, Math.PI / 2, 'script'); v.special = true; v.tough = true; v.siren = true; v.speed = 16; m.objs.push(v);
        }
        break;
      }
      case 'fb_stop': {
        const v = m.kcar; faceTo(BIG, v.pos);
        if (!m.kane) {
          v.speed = Math.max(0, v.speed - (v.pos.x > BIG.pos.x - 10 ? 22 : 0) * dt); v.pos.x += v.speed * dt;
          if (v.speed <= 0.1) {
            v.speed = 0; v.siren = false;
            const k = m.kane = spawnPed('cop', v.pos.x + 1, v.pos.z - 2.2, LOOKS.kane); k.name = 'Cross'; k.scripted = true; m.peds.push(k);
            const c2 = spawnPed('cop', v.pos.x - 1.5, v.pos.z - 2.2); c2.scripted = true; m.peds.push(c2); m.cop2 = c2;
            COP.hidden = false; COP.car = null; COP.pos.set(v.pos.x - 2.5, 0, v.pos.z - 1.5);
            for (const [p, dx, dz] of [[k, 1.6, 0], [c2, -1.4, 1.3]]) { p.state = 'goto'; p.goal = { x: BIG.pos.x + dx, z: BIG.pos.z + dz }; p.face = BIG.pos; p.speed = 2; }
            cineSay(['<b>Sgt. Cross:</b> Hands where I can see them, big man!', '<b>Moose:</b> What\'s this about? I\'m just walking home.', '<b>Sgt. Cross:</b> Jewelry store on Fifth got robbed an hour ago. The guy was your size.', '<b>Moose:</b> I was at the veterans\' bar all night. Ask anyone.', '<b>Sgt. Cross:</b> Funny. Look what I found in your jacket.']);
            m.t = 0;
          }
        } else {
          faceTo(BIG, m.kane.pos); if (dist2(COP.pos, BIG.pos) > 5) walkTo(COP, BIG.pos.x - 4, BIG.pos.z + 0.5, 2, dt); else { COP.moving = false; faceTo(COP, BIG.pos); }
          if (subsDone && !m.planted) { m.planted = true; floatText('PLANTED EVIDENCE', BIG.pos, '#ffcc33'); m.kane.punchT = PUNCH_T; cineSay(['<b>Moose:</b> That\'s not mine! You just put that there!', '<b>Sgt. Cross:</b> Cuff him. Rookie, you didn\'t see a thing. Understood?', '<b>Officer Reyes:</b> ...Yes, Sergeant.']); }
          else if (subsDone && m.planted) { // into the car, then it drives off
            m.phase = 'fb_take'; m.t = 0; fade(true);
          }
        }
        m.obj = 'Stopped by the police...';
        break;
      }
      case 'fb_take': {
        if (m.t > 0.9 && !m.taken) {
          m.taken = true; const v = m.kcar;
          BIG.car = v; removePed(m.kane); removePed(m.cop2); m.kane = null; COP.hidden = true;
          v.mode = 'script'; v.route = { route: roadRoute(v.pos, FB.station), i: 0 }; v.siren = true;
          SMALL.hidden = false; SMALL.car = null; SMALL.pos.set(FB.rico.x, 0, FB.rico.z); SMALL.angle = Math.PI;
          const rc = m.ricoCar = new Vehicle('muscle-car', FB.rico.x + 3.5, FB.rico.z - 6.5, Math.PI / 2, 'parked'); rc.special = true; rc.tough = true; m.objs.push(rc);
          story.camFocus = SMALL; story.zoom = 22; story.lockSwitch = true; story.allow = 1; story.deny = null;
          story.onSwitch = c => { if (c === SMALL) { m.phase = 'fb_chase'; m.rams = 0; m.ramCd = 0; story.lock = false; story.camFocus = null; story.zoom = null; story.allow = -1; story.onSwitch = null; checkpoint = 'flash';
            say(['<b>Rico:</b> That\'s the soldier who gave me his coat last winter. They can\'t do this to him!']); } };
          fade(false); big('PRESS 2', 'passed', 'Young Rico saw everything.', 2.5);
        }
        if (m.taken) { m.obj = 'Press <span class="hl">2</span> to switch to Rico.'; story.prompt = 'Press <span class="key">2</span> to switch to Rico'; m.kcar.speed = 0; }
        break;
      }
      case 'fb_chase': {
        const v = m.kcar;
        if (driveRoute(v, v.route, dt)) return fail('The police car got away with Moose.');
        v.speed = Math.min(v.speed, 15); v.render && v.render();
        m.ramCd -= dt;
        const pc = player.car;
        if (!pc) { m.obj = 'Get in the car and chase the police car! (E)'; setMarker(m.ricoCar.pos.x, m.ricoCar.pos.z, 2.2); }
        else {
          m.obj = `Ram the police car to stop it! <span class="hl">${m.rams}/3</span>`; setMarker(v.pos.x, v.pos.z, 3, 0x6ab8ff);
          if (m.ramCd <= 0 && v.rammedT > now - 0.1 && v.rammedSp > 5) {
            m.rams++; m.ramCd = 1.2; sfx.crash(); shake(0.4, 0.6); damageCar(v, 0); v.speed *= 0.4; puff(v.pos.x, 1, v.pos.z, 0x999999, 1.5, 1, 1, 2);
            big('RAM!', 'passed', `${m.rams} / 3`, 0.9);
            if (m.rams >= 3) { m.phase = 'fb_stopped'; m.t = 0; clearMarker(); story.lock = true; v.speed = 0; v.mode = 'parked'; v.siren = false; }
          }
        }
        if (dist2(v.pos, player.pos) > 140) return fail('The police car got away with Moose.');
        break;
      }
      case 'fb_stopped': {
        const v = m.kcar;
        if (!m.out) {
          m.out = true; if (player.car) { player.car.speed = 0; enterExit(); }
          BIG.car = null; BIG.pos.set(v.pos.x + Math.sin(v.angle + Math.PI / 2) * 2.4, 0, v.pos.z + Math.cos(v.angle + Math.PI / 2) * 2.4); resolveStatic(BIG.pos, 0.4);
          const k = m.kane = spawnPed('cop', v.pos.x - Math.sin(v.angle + Math.PI / 2) * 2.4, v.pos.z - Math.cos(v.angle + Math.PI / 2) * 2.4, LOOKS.kane); k.state = 'idle'; k.face = player.pos; k.scripted = true; m.peds.push(k);
          story.zoom = 24;
          cineSay(['<b>Rico:</b> Big guy! Run! I\'ll hold them off!', '<b>Moose:</b> Kid, no! Come with me!', '<b>Sgt. Cross:</b> Get them both! Nobody makes a fool of me!']);
        }
        faceTo(BIG, SMALL.pos); faceTo(SMALL, BIG.pos);
        m.obj = 'Moose is free...';
        if (subsDone && !m.backup) { // backup arrives and grabs Rico
          m.backup = true; m.t = 0;
          for (const [dx, dz] of [[-16, -3], [14, 3]]) { const b = new Vehicle('police', player.pos.x + dx, player.pos.z + dz, dx < 0 ? Math.PI / 2 : -Math.PI / 2, 'parked'); b.siren = true; b.special = true; b.tough = true; m.objs.push(b); resolveStatic(b.pos, b.radius); }
          m.grab = [];
          for (let i = 0; i < 3; i++) { const g = spawnPed('cop', player.pos.x + (i - 1) * 6, player.pos.z + (i === 1 ? -7 : 5)); g.state = 'goto'; g.speed = 2.6; g.goal = { x: player.pos.x + (i - 1) * 0.9, z: player.pos.z + (i === 1 ? -0.9 : 0.8) }; g.face = player.pos; g.scripted = true; m.peds.push(g); m.grab.push(g); }
        }
        if (m.backup && !m.tackled && m.t > 2.2) { m.tackled = true; SMALL.down = true; SMALL.fallDir = 1; shake(0.3, 0.4); sfx.punch(); cineSay(['<b>Rico:</b> Let go of me!', '<b>Moose:</b> Let the kid go! I\'ll come quietly.', '<b>Sgt. Cross:</b> Oh no. You\'re both going away.']); }
        if (m.tackled) { walkTo(BIG, m.kane.pos.x + 1.2, m.kane.pos.z, 1.4, dt) || 0; faceTo(m.kane, BIG.pos); }
        if (m.tackled && subsDone && !m.ending) { m.ending = true; m.phase = 'fb_end'; m.t = 0; fade(true); }
        break;
      }
      case 'fb_end': {
        if (!m.card && m.t > 1) { m.card = true; $('fbcard').classList.remove('hidden'); $('fbcard').innerHTML = '';
          say(['Moose got fifteen years for a robbery he never committed.', 'Rico got five, for trying to save him.', '<b>Officer Reyes:</b> I saw Cross plant that bag. And I said nothing.']);
          m.cardLines = ['Moose got fifteen years for a robbery he never committed.', 'Rico got five, for trying to save him.'];
        }
        if (m.card) $('fbcard').innerHTML = m.cardLines.slice(0, subQ.length >= 2 ? 1 : 2).map(t => `<p>${t}</p>`).join('');
        if (m.card && m.t > 2 && subT <= 0 && subQ.length === 0) { $('fbcard').classList.add('hidden'); endFlashback(m); }
        break;
      }
      case 'present': {
        for (const c of [BIG, SMALL]) faceTo(c, COP.pos); faceTo(COP, BIG.pos);
        m.obj = 'Officer Reyes...';
        if (subsDone && m.t > 1) pass();
        break;
      }
    }
  },
  done(m) {
    checkpoint = null; resetStory();
    for (const v of m.objs) if (v !== m.reyesCar && v.alive) v.remove();
    for (const p of m.peds) if (peds.includes(p)) removePed(p);
    if (m.reyesCar) { m.reyesCar.special = false; }
    setTimeout(() => say(['Free roam. Officer Reyes is on your side now. Captain Cross is next.']), 4200);
  },
  cleanup(m) {
    if (m.fb) undoFlashbackLook();
    for (const v of m.objs) if (v.alive) v.remove();
    for (const p of m.peds) if (peds.includes(p)) removePed(p);
    for (const c of crew) { c.car = null; c.standUp(); c.hidden = false; }
    $('fbcard').classList.add('hidden'); resetStory();
  },
}, {
  title: 'Mission 3: The Cross Account', reward: 25000, retry: true, trigger: 'lockup',
  start(m) {
    m.objs = []; m.peds = []; m.bags = 0;
    for (const c of crew) { c.standUp(); c.car = null; c.hidden = false; c.cuffed = false; c.hp = 100; c.armor = 0; c.heat = 0; c.moving = false; }
    resetStory(); bankReset();
    if (checkpoint === 'inside' || checkpoint === 'escape') { setPlayer(BIG); return bankEnter(m); }
    const L = PLACES.lockup;
    BIG.pos.set(L.x - 2, 0, L.z - 2); SMALL.pos.set(L.x + 2, 0, L.z - 2); COP.pos.set(L.x, 0, L.z - 5);
    if (player !== BIG) setPlayer(BIG); else loadCur();
    story.lock = true; story.zoom = 20; story.deny = [0, 1, 2];
    m.phase = 'meet'; m.t = 0;
    cineSay(['<b>Officer Reyes:</b> Glad you both came. I\'ve got something for you.', '<b>Officer Reyes:</b> Cross keeps his dirty money at Harbor Bank. Bribes, drug money, all of it. Box seventy-seven, in the vault.',
      '<b>Rico:</b> You want us to rob a bank?', '<b>Officer Reyes:</b> Not the bank. Just Cross. Touch nothing else.', '<b>Moose:</b> And the police?',
      '<b>Officer Reyes:</b> I\'ll be on the radio. When the alarm goes off, I\'ll send them the wrong way.', '<b>Rico:</b> I drive. Moose opens doors. I like this plan.']);
  },
  tick(m, dt) {
    m.t += dt; story.prompt = '';
    const subsDone = subT <= 0 && subQ.length === 0, O = BANK.O;
    switch (m.phase) {
      case 'meet': {
        for (const c of [BIG, SMALL]) faceTo(c, COP.pos); faceTo(COP, BIG.pos);
        m.obj = 'Meeting at the hideout...';
        if (subsDone && m.t > 1) {
          COP.hidden = true; COP.pos.set(PLACES.police.x, 0, PLACES.police.z + 2);
          const v = m.car = new Vehicle('muscle-car', PLACES.lockup.x + 4, PLACES.lockup.z - 12, Math.PI / 2, 'parked'); v.special = true; m.objs.push(v);
          resolveStatic(v.pos, v.radius); BIG.car = v; v.driverSeat = SMALL; SMALL.car = v; v.mode = 'player'; setPlayer(SMALL);
          resetStory(); story.deny = [0, 2]; story.noExit = true; m.phase = 'drive';
        }
        break;
      }
      case 'drive': {
        if (!m.car.alive || m.car.burnT > 0) return fail('The getaway car was wrecked.');
        m.obj = stars() ? `Lose the cops before the job! ${'★'.repeat(stars())}` : 'Drive Moose to Harbor Bank (yellow marker).';
        if (!stars()) setMarker(BANK.car.x, BANK.car.z, 4); else clearMarker();
        if (!stars() && dist2(m.car.pos, BANK.car) < 7 && Math.abs(m.car.speed) < 6) {
          m.car.speed = 0; m.phase = 'arrive'; m.t = 0; story.lock = true; clearMarker(); m.car.pos.set(BANK.car.x, 0, BANK.car.z); m.car.angle = Math.PI / 2;
          say(['<b>Rico:</b> I\'ll keep the engine running. Go get it, big guy.']);
        }
        break;
      }
      case 'arrive': {
        m.obj = 'Harbor Bank';
        if (subsDone && !m.faded) { m.faded = true; fade(true); setTimeout(() => { if (mission === m) bankEnter(m); }, 800); }
        break;
      }
      case 'guards': {
        const left = m.guards.filter(g => !g.down).length;
        m.obj = `Take out the bank guards (${3 - left}/3). Leave the customers alone.`;
        for (const c of m.civs) if (!c.down && c.state !== 'flee') { c.state = 'idle'; c.face = player.pos; }
        if (!left) { m.phase = 'vault'; m.vp = 0; say(['<b>Moose:</b> Now, the vault.']); }
        break;
      }
      case 'vault': {
        const near = dist2(player.pos, { x: O.x, z: O.z - 11 }) < 3.2;
        setMarker(O.x, O.z - 10.6, 1.8);
        m.vp = Math.max(0, m.vp - 7 * dt);
        story.onF = near ? () => { m.vp += 9; player.punchT = PUNCH_T; faceTo(player, { x: O.x, z: O.z - 13 }); sfx.thud(); sfx.punch(); shake(0.12, 0.25); if (Math.random() < 0.3) bark('moose', 'punch', null, 1, 0.8); return true; } : null;
        m.obj = near ? `Break open the vault! Mash <span class="hl">F</span>  ${'█'.repeat(Math.floor(Math.min(100, m.vp) / 10))}${'░'.repeat(10 - Math.floor(Math.min(100, m.vp) / 10))}` : 'Go to the vault door (yellow marker).';
        if (near) story.prompt = 'Mash <span class="key">F</span> to smash the vault door';
        if (m.vp >= 100) {
          story.onF = null; clearMarker(); bankOpenVault(); m.phase = 'loot'; m.t = 0; m.alarmT = 0;
          sfx.crash(); shake(0.6, 0.8); big('VAULT OPEN', 'passed', 'The alarm is ringing!', 2);
          m.bp = 0; m.boxOpen = false; /* Cross's deposit box 77 glows gold on the back wall: Moose smashes it open */
          say(['<b>Moose:</b> Box seventy-seven. There you are.']);
          for (const c of m.civs) if (!c.down) { c.state = 'flee'; c.fleeT = 3; c.threat = player.pos.clone(); }
        }
        break;
      }
      case 'loot': {
        bankIn.hinge.rotation.y = Math.max(-1.9, bankIn.hinge.rotation.y - dt * 1.2);
        m.alarmT -= dt; if (m.alarmT <= 0) { m.alarmT = 0.55; tone(880, 0.25, 'square', 0.05); tone(660, 0.25, 'square', 0.05, 0, 0.27); }
        if (!m.boxOpen) { /* smash box 77 */
          const B = { x: O.x + 0.75, z: O.z - 18.5 }, near = dist2(player.pos, B) < 1.9, bx = bankIn.box77;
          setMarker(B.x, B.z, 1.1); m.bp = Math.max(0, m.bp - 8 * dt);
          story.onF = near ? () => { m.bp += 11; player.punchT = PUNCH_T; faceTo(player, { x: B.x, z: B.z - 2 }); sfx.thud(); sfx.punch(); shake(0.1, 0.2); bx.position.x = O.x + 0.75 + rand(-0.04, 0.04); if (Math.random() < 0.3) bark('moose', 'punch', null, 1, 0.8); return true; } : null;
          const bar = '█'.repeat(Math.floor(Math.min(100, m.bp) / 10)) + '░'.repeat(10 - Math.floor(Math.min(100, m.bp) / 10));
          m.obj = near ? `Smash open Cross's box 77! Mash <span class="hl">F</span>  ${bar}` : 'Smash Cross\'s deposit box 77 (the gold one on the back wall). The alarm is ringing!';
          if (near) story.prompt = 'Mash <span class="key">F</span> to smash box 77';
          if (m.bp >= 100) {
            m.boxOpen = true; m.bags = 3; story.onF = null; story.prompt = ''; clearMarker(); sfx.crash(); sfx.cash(); shake(0.5, 0.6); m.boxT = 0;
            bx.position.x = O.x + 0.75; m.cash = [];
            const billM = new THREE.MeshLambertMaterial({ color: 0x5aa05a, emissive: 0x1a3a1a, side: THREE.DoubleSide });
            for (let k = 0; k < 46; k++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.15), billM); q.position.set(B.x + rand(-0.3, 0.3), 1.4, O.z - 19.2); scene.add(q);
              m.cash.push({ q, vx: rand(-2.4, 2.4), vy: rand(1.5, 4.5), vz: rand(1.2, 3.8), sp: rand(-8, 8) }); }
            big('BOX 77', 'passed', 'Cross\'s dirty money', 2); floatText('+$12,000,000', player.pos, '#7fe07a');
            say(['<b>Moose:</b> Twelve million dollars of Cross\'s dirty money. Every bribe he ever took.', '<b>Moose:</b> Let\'s see him explain this one.']);
          }
        } else if (m.cash) { /* the box door flies off and the cash rains down */
          m.boxT += dt; const bx = bankIn.box77; if (m.boxT < 0.6) { bx.rotation.x = -m.boxT * 3; bx.position.z = O.z - 19.5 + m.boxT * 1.5; bx.position.y = Math.max(0.1, 1.4 - m.boxT * m.boxT * 6); }
          for (const c of m.cash) { if (c.q.position.y > 0.03) { c.vy -= 6 * dt; c.vx *= 0.98; c.vz *= 0.98; c.q.position.x += c.vx * dt; c.q.position.y = Math.max(0.03, c.q.position.y + c.vy * dt); c.q.position.z += c.vz * dt; c.q.rotation.x += c.sp * dt; c.q.rotation.y += c.sp * 0.7 * dt; if (c.q.position.y <= 0.03) { c.q.rotation.set(-Math.PI / 2, 0, rand(0, TAU)); } } }
          if (m.boxT > 2.2 && !m.grabbed) { m.grabbed = true; sfx.cash(); for (const c of m.cash) scene.remove(c.q); m.cash = null; floatText('Grabbed it all', player.pos, '#7fe07a'); }
        }
        if (!m.boxOpen || m.cash) { if (m.boxOpen) m.obj = 'Grab the cash!'; }
        else { m.obj = 'Get out of the bank! (yellow marker)'; setMarker(O.x, O.z + 11, 2.2); if (dist2(player.pos, { x: O.x, z: O.z + 11 }) < 2.4) { clearMarker(); m.phase = 'exit'; m.t = 0; fade(true); } }
        break;
      }
      case 'exit': {
        if (m.t > 0.8 && !m.outside) {
          m.outside = true; checkpoint = 'escape';
          for (const p of m.peds) if (peds.includes(p)) removePed(p); m.peds = [];
          if (!m.car || !m.car.alive) { m.car = new Vehicle('muscle-car', BANK.car.x, BANK.car.z, Math.PI / 2, 'parked'); m.car.special = true; m.objs.push(m.car); }
          const v = m.car; v.pos.set(BANK.car.x, 0, BANK.car.z); v.angle = Math.PI / 2; v.speed = 0; v.hp = v.maxHp; v.burnT = 0;
          BIG.car = v; SMALL.car = v; SMALL.hidden = false; v.driverSeat = SMALL; v.mode = 'player'; setPlayer(SMALL);
          state.heat = STAR_AT[3]; story.deny = [2]; story.noExit = true; story.lock = false; fade(false);
          cam.tx = v.pos.x; cam.tz = v.pos.z;
          say(['<b>Rico:</b> Get in, get in, get in!']); m.phase = 'escape'; m.t = 0; m.radio = false;
          for (let i = 0; i < 2; i++) { const c = spawnTraffic('police', 40); if (c) { c.mode = 'police'; c.siren = true; c.driver = true; } }
        }
        break;
      }
      case 'escape': {
        if (!m.car.alive || m.car.burnT > 0) return fail('The getaway car was wrecked.');
        if (!m.radio && m.t > 7) { m.radio = true; say(['<b>Officer Reyes:</b> (on the police radio) All units, robbery suspects heading for the airport!', '<b>Officer Reyes:</b> Go, you two. You\'ve got one minute.']); if (state.heat > STAR_AT[2]) state.heat = STAR_AT[2]; }
        if (player.car !== m.car) { m.obj = 'Get back in the getaway car!'; break; }
        if (stars() > 0) { m.obj = `Lose the cops! ${'★'.repeat(stars())}`; clearMarker(); }
        else { m.obj = 'Drive to the hideout (yellow marker).'; setMarker(PLACES.lockup.x, PLACES.lockup.z, 4); if (dist2(m.car.pos, PLACES.lockup) < 6) { m.phase = 'cross'; m.t = 0; clearMarker(); story.lock = true; fade(true); } }
        break;
      }
      case 'cross': { // meanwhile, at the police station
        if (m.t > 0.8 && !m.crossOn) {
          m.crossOn = true; const P = PLACES.police;
          if (player.car) { player.car.speed = 0; }
          const k = m.cross = spawnPed('cop', P.x + 2, P.z - 2.5, LOOKS.kane); k.state = 'idle'; m.peds.push(k);
          const o = spawnPed('cop', P.x + 4.5, P.z - 1.2); o.state = 'idle'; o.face = k.pos; m.peds.push(o); k.face = o.pos;
          story.camFocus = { pos: new THREE.Vector3(P.x + 3, 0, P.z - 2) }; story.zoom = 16; fade(false);
          big('MEANWHILE', 'passed', 'Police headquarters', 2.5);
          cineSay(['<b>Captain Cross:</b> Twelve million dollars! Gone!', '<b>Police:</b> Captain, it\'s strange. They only opened one box.', '<b>Captain Cross:</b> One box. MY box. Somebody knows.', '<b>Captain Cross:</b> Find them. I don\'t care what it takes!']);
        }
        if (m.cross && m.t > 6 && m.t < 6.3) { m.cross.punchT = PUNCH_T; shake(0.2, 0.3); }
        m.obj = 'Meanwhile...';
        if (m.crossOn && subsDone && m.t > 3 && !m.back) { m.back = true; fade(true); setTimeout(() => { if (mission !== m) return; const L = PLACES.lockup;
          for (const p of m.peds) if (peds.includes(p)) removePed(p); m.peds = [];
          for (const c of crew) { c.car = null; c.hidden = false; } m.car.mode = 'parked'; m.car.driverSeat = null;
          BIG.pos.set(L.x - 2, 0, L.z - 2); SMALL.pos.set(L.x + 2, 0, L.z - 2); COP.pos.set(L.x, 0, L.z - 5); setPlayer(SMALL); state.heat = 0;
          story.camFocus = null; story.zoom = 20; fade(false); m.phase = 'end'; m.t = 0;
          cineSay(['<b>Rico:</b> Twelve million dollars, and every cent of it was his.', '<b>Moose:</b> No. Every cent of it was stolen from this city. From people who had nothing.', '<b>Rico:</b> So... we give it back?', '<b>Officer Reyes:</b> The shelter on the docks, the food bank, the families in the old flats. Leave it at their doors. No names.', '<b>Moose:</b> Then Cross can watch his money feed the people he robbed.']); }, 800); }
        break;
      }
      case 'end': {
        for (const c of [BIG, SMALL]) faceTo(c, COP.pos); faceTo(COP, SMALL.pos);
        m.obj = 'Back at the hideout';
        if (subsDone && m.t > 1) { /* the money goes to the people who need it: three stops */
          m.phase = 'give'; m.t = 0; story.lock = false; story.noExit = false; story.deny = [2]; m.gave = 0;
          const names = ['the shelter on the docks', 'the food bank', 'the families in the old flats'];
          m.stops = names.map((n, i) => { const sp = [{ x: -30 + RING, z: 150 - RING * 0.3 }, { x: 30 - RING, z: 90 + RING * 0.4 }, { x: -90 + RING, z: 30 - RING * 0.5 }][i], ppl = [];
            for (let k = 0; k < 3; k++) { const q = spawnPed('civ', sp.x + rand(-2, 2), sp.z + rand(-2, 2)); q.state = 'idle'; q.face = { x: sp.x, z: sp.z }; q.scripted = true; ppl.push(q); m.peds.push(q); }
            return { x: sp.x, z: sp.z, n, ppl, done: false }; });
          toast('Give it back', 'Drop $4,000,000 at each of the three places (yellow markers)');
        }
        break;
      }
      case 'give': {
        const left = m.stops.filter(q => !q.done), P = player.car ? player.car.pos : player.pos;
        let near = null, nd = 1e9; for (const q of left) { const d = dist2(q, P); if (d < nd) { nd = d; near = q; } }
        if (near) { setMarker(near.x, near.z, 2.4); m.obj = `Give Cross's money to the poor: drop $4,000,000 at <span class="hl">${near.n}</span> (${m.gave}/3)`;
          if (nd < 4.5) { near.done = true; m.gave++; sfx.cash(); floatText('-$4,000,000', P, '#7fe07a'); floatText('Thank you!', near, '#ffffff');
            for (const q of near.ppl) { q.scripted = false; q.state = 'idle'; bark(q.voice, 'thanks', q.pos, 0.8, 0); }
            say([m.gave === 1 ? '<b>Rico:</b> (leaving an envelope at the door) Four million. Nobody saw a thing.' : m.gave === 2 ? '<b>Moose:</b> Food for a whole year. Maybe more.' : '<b>Rico:</b> That\'s the last of it. Twelve million, all gone. Feels better than keeping it.']); } }
        if (!left.length || (left.length === 1 && left[0].done)) { m.phase = 'news'; m.t = 0; clearMarker(); story.lock = true;
          cineSay(['<b>Radio News:</b> Envelopes stuffed with cash have turned up all over the poor side of Harbor City tonight. Twelve million dollars in total.', '<b>Radio News:</b> Nobody knows who left them. The food bank says it can feed every family on its list for years.', '<b>Moose:</b> Good night, Captain Cross.']); }
        break;
      }
      case 'news': { m.obj = '...'; if (subsDone && m.t > 1) pass(); break; }
    }
  },
  done(m) {
    checkpoint = null; resetStory(); bankReset();
    for (const p of m.peds) if (peds.includes(p)) removePed(p);
    if (m.car) m.car.special = false;
    for (const c of crew) { c.car = null; c.hidden = false; }
  },
  cleanup(m) { if (m.cash) { for (const c of m.cash) scene.remove(c.q); m.cash = null; }
    for (const v of m.objs) if (v.alive) v.remove();
    for (const p of m.peds) if (peds.includes(p)) removePed(p);
    for (const c of crew) { c.car = null; c.standUp(); c.hidden = false; }
    bankReset(); resetStory();
    if (player.pos.x > 260) { player.pos.set(BANK.out.x, 0, BANK.out.z); }
  },
}, {
  title: 'Mission 4: Last Call', reward: 6000, retry: true, trigger: 'lockup',
  start(m) {
    m.objs = []; m.peds = []; m.lostT = 0; m.closeT = 0;
    for (const c of crew) { c.standUp(); c.car = null; c.hidden = false; c.cuffed = false; c.hp = 100; c.armor = 0; c.heat = 0; c.moving = false; }
    resetStory(); story.noCops = true; state.heat = 0; barReset();
    if (checkpoint === 'follow') return m4Follow(m);
    const L = PLACES.lockup;
    BIG.pos.set(L.x - 2, 0, L.z - 2); SMALL.pos.set(L.x + 2, 0, L.z - 2); COP.pos.set(L.x, 0, L.z - 5);
    if (player !== SMALL) setPlayer(SMALL); else loadCur();
    story.lock = true; story.zoom = 20; story.deny = [0, 1, 2];
    m.phase = 'meet'; m.t = 0;
    cineSay(['<b>Officer Reyes:</b> Cross is rattled. Every Friday night he drinks at the Anchor bar.', '<b>Officer Reyes:</b> He leaves the station at nine. Follow his car, but not too close.',
      '<b>Rico:</b> And when he\'s drunk?', '<b>Officer Reyes:</b> He gets careless. Then it\'s your move.', '<b>Rico:</b> I know exactly what to do with that shiny car of his.']);
  },
  tick(m, dt) {
    m.t += dt; story.prompt = '';
    const subsDone = subT <= 0 && subQ.length === 0, B = BAR.O;
    switch (m.phase) {
      case 'meet': {
        for (const c of [BIG, SMALL]) faceTo(c, COP.pos); faceTo(COP, SMALL.pos);
        m.obj = 'Meeting at the hideout...';
        if (subsDone && m.t > 1 && !m.faded) { m.faded = true; fade(true); setTimeout(() => { if (mission !== m) return;
          COP.hidden = true; COP.pos.set(PLACES.police.x, 0, PLACES.police.z + 2);
          const cc = m.crossCar = new Vehicle('classic-car', -140, -120 + LANE, Math.PI / 2, 'script'); cc.special = true; cc.parts.paint.color.setHex(0x16161a); m.objs.push(cc);
          cc.route = { route: roadRoute(cc.pos, BAR.park), i: 0 };
          const v = m.car = new Vehicle('muscle-car', -178, -120 + LANE, Math.PI / 2, 'parked'); v.special = true; m.objs.push(v);
          BIG.car = v; SMALL.car = v; v.driverSeat = SMALL; v.mode = 'player'; setPlayer(SMALL); cam.tx = v.pos.x; cam.tz = v.pos.z;
          resetStory(); story.noCops = true; story.deny = [0, 2]; story.noExit = true; m.phase = 'tail'; m.t = 0; fade(false);
          big('LAST CALL', 'passed', 'Follow Captain Cross', 2.5);
          say(['<b>Moose:</b> There he is. Black car.', '<b>Rico:</b> Nice and easy. He won\'t even see us.']); }, 800); }
        break;
      }
      case 'tail': {
        const cc = m.crossCar, v = m.car;
        if (!v.alive || v.burnT > 0) return fail('Your car was wrecked.');
        if (m.t < 3) { cc.speed = 0; m.obj = 'Wait for Cross to pull out...'; break; }
        const arrived = driveRoute(cc, cc.route, dt);
        cc.speed = Math.min(cc.speed, 17);
        const d = dist2(cc.pos, player.pos);
        { const why = tailMeter(m, cc, dt, { near: 14, far: 55, lose: 70, lostMax: 6, who: 'Cross' }); if (why) return fail(why); }
        m.obj = d > 55 ? '<span class="hl">Too far!</span> Catch up with Cross.' : d < 14 ? '<span class="hl">Too close!</span> Back off a little.' : 'Follow Cross\'s black car. Not too close, not too far.';
        setMarker(cc.pos.x, cc.pos.z, 2.4, 0xff5a5a);
        if (arrived) { m.phase = 'cross_park'; m.t = 0; clearMarker(); }
        break;
      }
      case 'cross_park': {
        const cc = m.crossCar, P = BAR.yard;
        m.obj = 'Cross is parking. Stay back.';
        if (m.t < 1.6) { const f = Math.min(1, dt * 2); cc.pos.x += (P.x - cc.pos.x) * f; cc.pos.z += (P.z - cc.pos.z) * f; cc.angle += angDiff(cc.angle, Math.PI) * f; cc.speed = 0; }
        else if (!m.cross) {
          cc.mode = 'parked'; cc.speed = 0;
          const k = m.cross = spawnPed('vee', cc.pos.x - 2, cc.pos.z, LOOKS.kane); k.state = 'goto'; k.goal = { x: BAR.door.x, z: BAR.door.z - 0.6 }; k.gotoSp = 1.8; m.peds.push(k);
          say(['<b>Captain Cross:</b> (to himself) One drink. Maybe five.']);
        } else if (m.cross.state === 'idle' || dist2(m.cross.pos, BAR.door) < 1.2) {
          m.cross.pos.set(B.x + 1, 0, B.z - 4.4); m.cross.state = 'idle'; m.cross.face = { x: B.x + 1, z: B.z - 8 };
          m.phase = 'to_bar'; m.t = 0; story.noExit = false;
          say(['<b>Moose:</b> I\'ll stay with the car. Go keep an eye on him.']);
        }
        break;
      }
      case 'to_bar': {
        if (player.car) { m.obj = 'Park, get out (<span class="hl">E</span>) and follow Cross into the bar.'; setMarker(BAR.door.x, BAR.door.z, 1.6); if (m.car.driverSeat !== SMALL && !player.car) {} break; }
        m.obj = 'Go into the bar (yellow marker).'; setMarker(BAR.door.x, BAR.door.z, 1.6);
        if (m.car.driverSeat === null && BIG.car === m.car) { /* Moose waits in the car */ }
        if (dist2(player.pos, BAR.door) < 1.8) { clearMarker(); m.phase = 'bar_in'; m.t = 0; fade(true); story.lock = true; }
        break;
      }
      case 'bar_in': {
        if (m.t > 0.7 && !m.inside) {
          m.inside = true; story.deny = [0, 1, 2];
          SMALL.pos.set(B.x + 6, 0, B.z + 5); SMALL.angle = Math.PI; cam.tx = SMALL.pos.x; cam.tz = SMALL.pos.z; story.zoom = 22; story.lock = false; fade(false);
          m.phase = 'sit'; m.t = 0;
        }
        break;
      }
      case 'sit': {
        m.obj = 'Sit in the corner booth and watch Cross (green marker).'; setMarker(barIn.spots.booth.x, barIn.spots.booth.z, 1.2, 0x6aff8a);
        if (dist2(player.pos, barIn.spots.booth) < 1.3) { clearMarker(); m.phase = 'drinks'; m.t = 0; m.round = 0; story.lock = true; faceTo(SMALL, m.cross.pos);
          story.camFocus = { pos: new THREE.Vector3(B.x + 1, 0, B.z - 3) }; story.zoom = 15;
          cineSay(['<b>Captain Cross:</b> Whiskey. Leave the bottle.', '<b>Bartender:</b> Rough week, Captain?', '<b>Captain Cross:</b> Somebody took twelve million dollars from me. MY money.']); }
        break;
      }
      case 'drinks': {
        const k = m.cross; faceTo(SMALL, k.pos);
        m.obj = `Cross is drinking...  ${'🥃'.repeat(m.round)}`;
        if (m.t > 2.6 + m.round * 2.4 && m.round < 5) { m.round++; k.punchT = PUNCH_T; tone(1800, 0.06, 'triangle', 0.08); tone(2400, 0.05, 'triangle', 0.06, 0, 0.07);
          if (m.round === 3) say(['<b>Captain Cross:</b> I\'m the law in this town! Me!', '<b>Captain Cross:</b> When I find them... (hic)']);
          if (m.round === 5) say(['<b>Bartender:</b> Captain? Captain...', '<b>Rico:</b> (whispering) Out cold. And his keys are right there.']); }
        if (m.round >= 5 && m.t > 15) { k.mat.rotation = 0.5; k.sprite.center.set(0.5, 0.35); }
        if (m.round >= 5 && subsDone && m.t > 17) { m.phase = 'keys'; m.t = 0; story.lock = false; story.camFocus = null; story.zoom = 22; }
        break;
      }
      case 'keys': {
        const k = m.cross; k.mat.rotation = 0.5;
        const near = dist2(player.pos, k.pos) < 1.9;
        m.obj = 'Take Cross\'s car keys (walk up to him, press <span class="hl">E</span>).'; setMarker(k.pos.x + 0.6, k.pos.z + 0.9, 1.1);
        if (near) story.prompt = 'Press <span class="key">E</span> to lift the car keys';
        story.onE = near ? () => { story.onE = null; clearMarker(); sfx.cash(); floatText('KEYS', player.pos, '#ffcc33'); m.phase = 'leave'; m.t = 0; say(['<b>Rico:</b> Thank you, Captain.']); return true; } : null;
        break;
      }
      case 'leave': {
        m.obj = 'Leave the bar (yellow marker).'; setMarker(barIn.spots.exit.x, barIn.spots.exit.z, 1.4);
        if (dist2(player.pos, barIn.spots.exit) < 1.4) { clearMarker(); m.phase = 'out'; m.t = 0; fade(true); story.lock = true; }
        break;
      }
      case 'out': {
        if (m.t > 0.7 && !m.outside) {
          m.outside = true; SMALL.pos.set(BAR.door.x + 1, 0, BAR.door.z + 1.4); cam.tx = SMALL.pos.x; cam.tz = SMALL.pos.z; story.lock = false; story.zoom = null; fade(false);
          m.crossCar.mode = 'parked'; m.crossCar.special = true; m.phase = 'steal'; m.t = 0;
          say(['<b>Rico:</b> Moose, follow me to the docks. This car is going for a swim.', '<b>Moose:</b> Right behind you.']);
        }
        break;
      }
      case 'steal': {
        const cc = m.crossCar;
        if (!cc.alive || cc.burnT > 0) return fail('Cross\'s car blew up on the road. Not part of the plan.');
        if (player.car !== cc) { m.obj = 'Get in Cross\'s black car (<span class="hl">E</span>).'; setMarker(cc.pos.x, cc.pos.z, 2.4); break; }
        story.noExit = true;
        m.obj = 'Drive Cross\'s car off the dock ramp into the sea (yellow marker). Go fast!'; setMarker(DOCK.ramp.x, DOCK.ramp.z, 3);
        if (cc.pos.x > DOCK.ramp.x - 5 && Math.abs(cc.pos.z - DOCK.ramp.z) < 4.5) {
          if (cc.speed < 11) { story.prompt = 'Faster! You need speed to make the jump.'; break; }
          clearMarker(); m.phase = 'jump'; m.t = 0; m.vx = Math.max(cc.speed, 20); m.vy = 7.5; m.y = 0.3;
          cc.mode = 'script'; cc.driverSeat = null; player.car = null; SMALL.pos.set(cc.pos.x - 1.5, 0, cc.pos.z + 3.2); SMALL.down = false; story.lock = true; story.noExit = false;
          story.camFocus = { pos: new THREE.Vector3(DOCK.ramp.x + 14, 0, DOCK.ramp.z) }; story.zoom = 22; sfx.thud();
          say(['<b>Rico:</b> Bon voyage, Captain!']);
        }
        break;
      }
      case 'jump': {
        const cc = m.crossCar; m.obj = '';
        if (!m.splash) {
          m.vy -= 15 * dt; m.y += m.vy * dt; cc.pos.x += m.vx * dt; cc.lift = m.y; cc.model.rotation.x = -clamp(m.vy * 0.06, -0.6, 0.4); cc.angle = Math.PI / 2;
          if (m.y < -1.2) { m.splash = true; m.st = 0; splashSound(1.3); shake(0.4, 0.5);
            for (let i = 0; i < 26; i++) puff(cc.pos.x + rand(-2, 2), rand(0, 1), cc.pos.z + rand(-2, 2), 0xe8f4ff, rand(1.2, 2.4), rand(0.6, 1.2), rand(3, 7), 1.6); }
        } else { m.st += dt; cc.lift = -1.2 - m.st * 1.4; cc.model.rotation.x = -0.4; if (m.st > 2.2 && cc.alive) { cc.remove(); } }
        if (m.splash && m.st > 1.2 && !m.sirens) {
          m.sirens = true; m.cops = [];
          for (const [z, dz] of [[-LANE, -4], [LANE, 5]]) { const pv = new Vehicle('police', 140, z, Math.PI / 2, 'script'); pv.special = true; pv.siren = true; pv.speed = 20; pv.goal = { x: 180, z: dz }; m.objs.push(pv); m.cops.push(pv); }
          say(['<b>Officer Reyes:</b> (radio) Rico! Patrol cars heading your way! Get out of th...', '<b>Police:</b> Freeze! Hands where we can see them!', '<b>Rico:</b> Oh, come on.']);
          story.camFocus = SMALL; story.zoom = 20;
        }
        if (m.cops) for (const pv of m.cops) { const g = pv.goal, d = Math.hypot(g.x - pv.pos.x, g.z - pv.pos.z); if (d > 1.5) { pv.angle += angDiff(pv.angle, Math.atan2(g.x - pv.pos.x, g.z - pv.pos.z)) * Math.min(1, dt * 3); pv.speed = Math.min(20, d * 2.5); pv.pos.x += Math.sin(pv.angle) * pv.speed * dt; pv.pos.z += Math.cos(pv.angle) * pv.speed * dt; } else if (!pv.out) { pv.out = true; pv.speed = 0; for (let i = 0; i < 2; i++) { const c = spawnPed('cop', pv.pos.x + 2, pv.pos.z + (i ? 1.5 : -1.5)); c.state = 'goto'; c.goal = { x: SMALL.pos.x - 1.2 + i * 2.4, z: SMALL.pos.z - 1.2 }; c.gotoSp = 3; m.peds.push(c); } } }
        if (m.sirens) faceTo(SMALL, m.cops[0].pos);
        if (m.sirens && m.cops.every(p => p.out) && subsDone && m.t > 9 && !m.bust) { m.bust = true; big('BUSTED', 'busted', 'Rico is under arrest', 2.6); sfx.fail();
          setTimeout(() => { if (mission !== m) return; say(['<b>Officer Reyes:</b> (radio) Cross is listening on this channel. I can\'t call this one off.', '<b>Moose:</b> Then I\'ll follow them. Nobody takes my little buddy.']); fade(true);
            setTimeout(() => { if (mission === m) m4Follow(m); }, 900); }, 2600); }
        break;
      }
      case 'follow': {
        const pv = m.pcar, v = m.car;
        if (!v.alive || v.burnT > 0) return fail('Moose\'s car was wrecked.');
        driveRoute(pv, pv.route, dt); pv.speed = Math.min(pv.speed, 15);
        const d = dist2(pv.pos, player.pos); { const why = tailMeter(m, pv, dt, { near: 10, far: 55, lose: 75, lostMax: 6, who: 'the police car' }); if (why) return fail(why); }
        m.obj = player.car ? 'Follow the police car taking Rico to the station.' : 'Get back in the car!'; setMarker(pv.pos.x, pv.pos.z, 2.4, 0x6ab8ff);
        if (pv.route.i >= 2 && pv.pos.x < 60) { /* the ambush */
          m.phase = 'ambush'; m.t = 0; clearMarker();
          const vx = pv.pos.x - 34; const van = m.van = new Vehicle('delivery-van', vx, pv.pos.z, Math.PI / 2, 'script'); van.special = true; van.parts.paint.color.setHex(0x1f3a1f); m.objs.push(van); van.speed = 14;
          say(['<b>Moose:</b> What the... who are these guys?']);
        }
        break;
      }
      case 'ambush': {
        const pv = m.pcar, van = m.van;
        m.obj = 'Something is happening ahead...';
        if (!m.hit) { pv.speed *= Math.pow(0.1, dt); pv.pos.x += Math.sin(pv.angle) * pv.speed * dt; pv.pos.z += Math.cos(pv.angle) * pv.speed * dt;
          van.pos.x += Math.sin(van.angle) * van.speed * dt;
          if (dist2(van.pos, pv.pos) < 6.2) { m.hit = true; m.ht = 0; sfx.crash(); shake(0.4, 0.4); damageCar(pv, 40); pv.speed = 0; van.speed = 0; pv.siren = false;
            m.cops2 = []; for (const s of [-1, 1]) { const c = spawnPed('cop', pv.pos.x + 1, pv.pos.z + s * 2.2); c.state = 'idle'; c.face = van.pos; m.peds.push(c); m.cops2.push(c); }
            m.vipers = []; for (const s of [-1, 0, 1]) { const g = spawnPed('civ', van.pos.x - 1, van.pos.z + s * 2.4, pick(LOOKS.vipers)); g.state = 'idle'; g.face = pv.pos; g.noDrop = true; m.peds.push(g); m.vipers.push(g); }
            say(['<b>Viper:</b> The little guy comes with us!']); } }
        else {
          m.ht += dt;
          if (m.ht > 1 && !m.shot) { m.shot = true; for (const [i, c] of m.cops2.entries()) { const sh = m.vipers[i]; setTimeout(() => { if (mission !== m) return; tracer(new THREE.Vector3(sh.pos.x, 1.2, sh.pos.z), new THREE.Vector3(c.pos.x, 1.1, c.pos.z), 0xffb0a0); sfx.pistol(); knockDown(c, false, 1); }, i * 500); } }
          if (m.ht > 2.2 && !m.ricoOut) { m.ricoOut = true; SMALL.hidden = false; SMALL.car = null; SMALL.pos.set(pv.pos.x - 1, 0, pv.pos.z + 2.4); }
          if (m.ricoOut && !m.ricoIn) { if (walkTo(SMALL, van.pos.x + 1.6, van.pos.z + 2.4, 3.2, dt)) { m.ricoIn = true; SMALL.hidden = true; SMALL.car = van;
            for (const g of m.vipers) if (peds.includes(g)) removePed(g); m.vipers = [];
            van.route = { route: [{ x: 0, z: 0 }, { x: 0, z: 60 }, { x: 120, z: 60 }, FACTORY.park], i: 0 }; m.phase = 'van'; m.t = 0; m.lostT = 0;
            say(['<b>Moose:</b> Hang on, Rico. I\'m coming.']); } }
        }
        break;
      }
      case 'van': {
        const van = m.van, v = m.car;
        if (!v.alive || v.burnT > 0) return fail('Moose\'s car was wrecked.');
        const done = driveRoute(van, van.route, dt); van.speed = Math.min(van.speed, 17);
        const d = dist2(van.pos, player.pos); { const why = tailMeter(m, van, dt, { near: 12, far: 60, lose: 80, lostMax: 7, who: 'the van' }); if (why) return fail(why); }
        m.obj = d > 60 ? '<span class="hl">Too far!</span> Keep up with the green van.' : 'Follow the green van. Don\'t lose it!'; setMarker(van.pos.x, van.pos.z, 2.6, 0x6aff8a);
        if (done) { m.phase = 'park'; m.t = 0; clearMarker(); }
        break;
      }
      case 'park': {
        const van = m.van, P = FACTORY.yard;
        if (m.t < 1.6) { const f = Math.min(1, dt * 2); van.pos.x += (P.x - van.pos.x) * f; van.pos.z += (P.z - van.pos.z) * f; van.angle += angDiff(van.angle, Math.PI) * f; van.speed = 0; }
        else if (!m.gang) {
          van.mode = 'parked'; SMALL.hidden = false; SMALL.car = null; SMALL.pos.set(P.x - 4, 0, P.z - 5); faceTo(SMALL, P);
          const boss = m.boss = spawnPed('vee', P.x - 1.5, P.z - 6.5, LOOKS.viper); boss.state = 'idle'; boss.face = P; m.peds.push(boss);
          m.gang = [];
          for (const [gx, gz] of [[-7, -2], [-3, 2], [2, 3], [6, -1], [8, 4], [-8, 5]]) { const g = spawnPed('gang', P.x + gx, P.z + gz, pick(LOOKS.vipers)); g.state = 'idle'; g.face = P; g.melee = true; g.dmg = 7; g.hp = 45; g.maxHp = 45; g.noDrop = true; m.gang.push(g); m.peds.push(g); }
          m.phase = 'yard'; m.t = 0;
        }
        m.obj = 'Follow the green van.';
        break;
      }
      case 'yard': {
        const P = FACTORY.yard; faceTo(SMALL, player.pos);
        if (!m.fight) { m.obj = 'Go to the factory yard (marker).'; setMarker(P.x, P.z + 6, 3);
          if (dist2(player.pos, P) < 24) { m.fight = true; clearMarker(); for (const g of m.gang) { g.state = 'hostile'; } cineSay(['<b>Viper:</b> Well, well. The big man followed us. Boys!', '<b>Moose:</b> Let him go. Now.']); }
          break; }
        const left = m.gang.filter(g => !g.down).length;
        m.obj = `Beat up the Vipers (${6 - left}/6)`;
        if (!left) { m.phase = 'offer'; m.t = 0; story.lock = true; if (player.car) enterExit(); story.camFocus = { pos: new THREE.Vector3(P.x - 2, 0, P.z - 4) }; story.zoom = 15;
          m.phase = 'approach'; faceTo(m.boss, player.pos); }
        break;
      }
      case 'approach': { /* Moose walks up to the boss instead of jumping there */
        const P = FACTORY.yard; m.obj = ''; faceTo(m.boss, player.pos); faceTo(SMALL, player.pos);
        if (walkTo(player, P.x + 1, P.z - 3.5, 3, dt) || m.t > 12) { player.moving = false; faceTo(player, m.boss.pos); m.phase = 'offer'; m.t = 0;
          cineSay(['<b>Viper:</b> (clapping) Six of my boys. With your bare hands.', '<b>Viper:</b> I took your friend because Cross wanted him. But you... I could use a man like you.', '<b>Viper:</b> Join the Vipers. One job, a bank. You both walk away rich. Or you both just walk away. Your choice.']); }
        break;
      }
      case 'offer': {
        faceTo(player, m.boss.pos); faceTo(SMALL, player.pos);
        m.obj = 'The offer...';
        if (subsDone && m.t > 2 && !m.asked) { m.asked = true;
          openMenu('THE OFFER', 'Viper wants Moose and Rico to join his gang for one bank job.', [
            { label: 'Join the Vipers', right: 'one job', act: () => { closeMenu(); m4Choice(m, 'join'); } },
            { label: 'Refuse', right: 'walk away', act: () => { closeMenu(); m4Choice(m, 'refuse'); } }]);
          uiMenu.onClose = () => { if (mission === m && m.phase === 'offer') m.asked = false; };
        }
        break;
      }
      case 'join_end': {
        m.obj = ''; faceTo(player, m.boss.pos);
        if (subsDone && m.t > 1) pass();
        break;
      }
      case 'refuse_hit': {
        m.obj = '';
        if (!m.sneaker) { /* a Viper comes out of the factory shutter and creeps up behind Moose while he talks */
          const F = FACTORY.yard, g = m.sneaker = spawnPed('civ', F.x + 6, F.z - 7, pick(LOOKS.vipers)); g.noDrop = true; m.peds.push(g); }
        const g = m.sneaker, bx = player.pos.x - Math.sin(player.angle) * 1.3, bz = player.pos.z - Math.cos(player.angle) * 1.3;
        if (!m.whack) { if (Math.hypot(g.pos.x - bx, g.pos.z - bz) > 0.5) { g.state = 'goto'; g.goal = { x: bx, z: bz }; g.gotoSp = 2.4; } else { g.state = 'idle'; g.face = player.pos; } }
        if (subsDone && !m.whack && Math.hypot(g.pos.x - bx, g.pos.z - bz) < 0.8) { m.whack = true; g.state = 'idle'; g.face = player.pos;
          setTimeout(() => { if (mission !== m) return; g.punchT = PUNCH_T; sfx.thud(); sfx.punch(); shake(0.5, 0.6); player.down = true; player.fallDir = 1; fade(true); big('...', 'wasted', '', 1.5);
            setTimeout(() => { if (mission === m) { player.standUp(); player.down = false; pass(); } }, 2200); }, 900); }
        break;
      }
    }
  },
  done(m) {
    checkpoint = null; resetStory(); barReset();
    for (const p of m.peds) if (peds.includes(p)) removePed(p);
    for (const v of m.objs) if (v.alive && v !== m.car) v.remove();
    for (const c of crew) { c.car = null; c.hidden = false; c.standUp(); }
    if (m.car) { m.car.special = false; m.car.mode = 'parked'; m.car.driverSeat = null; }
    if (state.vipers === 'refuse' && !m.replay) { const go = () => { if (mission || state.mission !== 4) return; if (CINE.on || tutReady()) { setTimeout(go, 1000); return; } startMission(); }; setTimeout(go, 4200); } /* the tutorial comes first */
  },
  cleanup(m) {
    for (const v of m.objs) if (v.alive) v.remove();
    for (const p of m.peds) if (peds.includes(p)) removePed(p);
    for (const c of crew) { c.car = null; c.standUp(); c.hidden = false; }
    barReset(); resetStory();
    if (player.pos.x > 260) player.pos.set(BAR.door.x, 0, BAR.door.z + 2);
  },
}, {
  title: 'Mission 5: Viper\'s Nest', reward: 15000, retry: true,
  get trigger() { return state.vipers === 'join' ? 'factory' : null; },
  start(m) {
    m.objs = []; m.peds = []; m.bags = 0; m.lostT = 0;
    for (const c of crew) { c.standUp(); c.car = null; c.hidden = false; c.cuffed = false; c.hp = 100; c.armor = 0; c.heat = 0; c.moving = false; }
    resetStory(); story.noCops = true; state.heat = 0; bankReset(); factReset();
    if (checkpoint === 'sneak') return m5Sneak(m, true);
    if (checkpoint === 'brawl') return m5Brawl(m, true);
    if (checkpoint === 'escape') return m5Escape(m);
    if (checkpoint === 'reyes' || state.vipers !== 'join') return m5Locked(m);
    const P = FACTORY.yard;
    BIG.pos.set(P.x + 1, 0, P.z - 2); SMALL.pos.set(P.x + 3, 0, P.z - 2); COP.hidden = true;
    if (player !== BIG) setPlayer(BIG); else loadCur();
    const boss = m.boss = spawnPed('vee', P.x - 1.5, P.z - 5, LOOKS.viper); boss.state = 'idle'; boss.face = BIG.pos; m.peds.push(boss);
    story.lock = true; story.zoom = 18; story.deny = [0, 1, 2]; m.phase = 'h_meet'; m.t = 0;
    cineSay(['<b>Viper:</b> Harbor Bank refilled their vault. Funny, right after somebody emptied it.', '<b>Viper:</b> You smash the vault. My boys watch your back. The little one drives.', '<b>Rico:</b> I don\'t like this, Moose.', '<b>Moose:</b> One job. Then we\'re out.']);
  },
  tick(m, dt) {
    m.t += dt; story.prompt = '';
    const subsDone = subT <= 0 && subQ.length === 0, O = BANK.O, F = FACT.O;
    switch (m.phase) {
      case 'h_meet': {
        faceTo(BIG, m.boss.pos); faceTo(SMALL, BIG.pos);
        m.obj = 'The Vipers\' plan...';
        if (subsDone && m.t > 1 && !m.faded) { m.faded = true; fade(true); setTimeout(() => { if (mission === m) m5Heist(m); }, 800); }
        break;
      }
      case 'h_guards': {
        m5Allies(m, dt);
        const left = m.guards.filter(g => !g.down).length;
        m.obj = `Take out the bank guards (${3 - left}/3)`;
        for (const c of m.civs) if (!c.down && c.state !== 'flee') { c.state = 'idle'; c.face = player.pos; }
        if (!left) { m.phase = 'h_vault'; m.vp = 0; say(['<b>Viper:</b> The vault, big man. Smash it.']); }
        break;
      }
      case 'h_vault': {
        m5Allies(m, dt);
        const near = dist2(player.pos, { x: O.x, z: O.z - 11 }) < 3.2; setMarker(O.x, O.z - 10.6, 1.8);
        m.vp = Math.max(0, m.vp - 7 * dt);
        story.onF = near ? () => { m.vp += 9; player.punchT = PUNCH_T; faceTo(player, { x: O.x, z: O.z - 13 }); sfx.thud(); sfx.punch(); shake(0.12, 0.25); return true; } : null;
        m.obj = near ? `Break open the vault! Mash <span class="hl">F</span>  ${'█'.repeat(Math.floor(Math.min(100, m.vp) / 10))}${'░'.repeat(10 - Math.floor(Math.min(100, m.vp) / 10))}` : 'Go to the vault door (yellow marker).';
        if (near) story.prompt = 'Mash <span class="key">F</span> to smash the vault door';
        if (m.vp >= 100) { story.onF = null; clearMarker(); bankOpenVault(); m.phase = 'h_loot'; m.t = 0; m.alarmT = 0; sfx.crash(); shake(0.6, 0.8); big('VAULT OPEN', 'passed', '', 1.6);
          for (const [bx, bz] of [[O.x - 3, O.z - 17], [O.x + 0.75, O.z - 18.6], [O.x + 3.4, O.z - 16.4]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), new THREE.MeshLambertMaterial({ color: 0x4a6a3a })); b.scale.set(1, 0.8, 1); b.position.set(bx, 0.36, bz); scene.add(b); bankIn.bags.push(b); }
          for (const c of m.civs) if (!c.down) { c.state = 'flee'; c.fleeT = 3; c.threat = player.pos.clone(); } }
        break;
      }
      case 'h_loot': {
        m5Allies(m, dt);
        bankIn.hinge.rotation.y = Math.max(-1.9, bankIn.hinge.rotation.y - dt * 1.2);
        m.alarmT -= dt; if (m.alarmT <= 0) { m.alarmT = 0.55; tone(880, 0.25, 'square', 0.05); tone(660, 0.25, 'square', 0.05, 0, 0.27); }
        for (const b of [...bankIn.bags]) { b.rotation.y += dt * 2; if (Math.hypot(b.position.x - player.pos.x, b.position.z - player.pos.z) < 1.3) { scene.remove(b); bankIn.bags.splice(bankIn.bags.indexOf(b), 1); m.bags++; sfx.cash(); } }
        m.obj = `Grab the money bags (${m.bags}/3)`;
        if (m.bags >= 3) { m.phase = 'h_betray'; m.t = 0; story.lock = true; bankCut(true); say(['<b>Moose:</b> Got it. Let\'s go.', '<b>Viper:</b> Nice work, big man. Really. Nothing personal...']); }
        break;
      }
      case 'h_betray': {
        m.obj = '';
        const up = m.allies.filter(q => peds.includes(q) && !q.down);
        if (!up.length) { const q = spawnPed('vee', O.x, O.z - 10, pick(LOOKS.vipers)); q.state = 'idle'; m.allies.push(q); m.peds.push(q); up.push(q); }
        up.sort((p, q) => dist2(p.pos, player.pos) - dist2(q.pos, player.pos)); const a = m.hitter && up.includes(m.hitter) ? m.hitter : (m.hitter = up[0]);
        if (!m.whack) {
          for (const q of up) { const d = dist2(q.pos, player.pos), stop = q === a ? 1.05 : 2.2; if (d > stop) m5Go(q, player.pos, q === a ? 4 : 3); else { q.state = 'idle'; q.face = player.pos; } }
          if (m.t > 15 && dist2(a.pos, player.pos) > 1.3) a.pos.set(player.pos.x - Math.sin(player.angle), 0, player.pos.z - Math.cos(player.angle)); /* never leave the scene hanging */
          if (subsDone && m.t > 2 && dist2(a.pos, player.pos) < 1.3) { m.whack = true; m.whackT = 0; a.state = 'idle'; a.face = player.pos; faceTo(a, player.pos); a.punchT = PUNCH_T; }
        } else if (!m.hitDone && (m.whackT += dt) > 0.18) { m.hitDone = true; sfx.thud(); sfx.punch(); shake(0.5, 0.6); player.down = true; player.fallDir = Math.sign(player.pos.x - a.pos.x) || -1;
          setTimeout(() => { if (mission === m) { fade(true); big('...', 'wasted', '', 1.5); } }, 900);
          setTimeout(() => { if (mission === m) { player.standUp(); player.down = false; bankReset(); m5Locked(m); } }, 2900); }
        break;
      }
      case 'locked': {
        m.obj = 'Locked up...';
        if (subsDone && m.t > 1 && !m.faded2) { m.faded2 = true; fade(true); setTimeout(() => { if (mission === m) m5Reyes(m); }, 800); }
        break;
      }
      case 'search': {
        const P = FACTORY.yard, d = dist2(player.pos, P);
        m.obj = d > 70 ? 'Find the Vipers\' hideout. Rico\'s phone pinged near the east docks (search area).' : 'Look around for the Vipers\' green van.';
        setMarker(166, 30, 2.4, 0x6aff8a);
        if (d < 28) { m.phase = 'door'; m.t = 0; clearMarker(); say(['<b>Officer Reyes:</b> That\'s their van. They\'re inside the old steelworks.', '<b>Officer Reyes:</b> Front door is guarded. I\'ll use the side door and stay quiet.']); }
        break;
      }
      case 'door': {
        m.obj = 'Sneak in through the side door of the factory (yellow marker).'; setMarker(FACTORY.side.x, FACTORY.side.z, 1.6);
        if (dist2(player.pos, FACTORY.side) < 1.8 && !player.car) { clearMarker(); m.phase = 'goin'; m.t = 0; fade(true); story.lock = true; setTimeout(() => { if (mission === m) m5Sneak(m); }, 800); }
        break;
      }
      case 'lesson': m.obj = '...'; break;
      case 'teach': { /* the guards wait until you have tried it */
        const e = factIn.spots.exit, T = { x: e.x + 0.4, z: e.z - 6 }, at = dist2(player.pos, T) < 1.5; setMarker(T.x, T.z, 1.4, 0x6aff8a);
        for (const g of m.guards) g.cone.visible = false;
        m.obj = crouching ? 'Good. Now sneak to the <span class="hl">green ring</span> while you are crouched.' : 'Try it: press <span class="hl">K</span> to crouch.';
        story.prompt = crouching ? 'Sneak to the green ring (WASD)' : (at ? 'Crouch first: press ' : 'Press ') + '<span class="key">K</span>' + (at ? '' : ' to crouch');
        if (at && crouching) { m.phase = 'sneak'; m.t = 0; clearMarker(); sfx.pass(); toast('That\'s it', 'Guards can\'t hear you while you crouch. K to stand up. F behind a guard = takedown. If a guard sees a body, it\'s over'); }
        break;
      }
      case 'sneak': {
        m5Guards(m, dt); if (mission !== m) return;
        const cell = factIn.spots.cell, near = dist2(player.pos, cell) < 1.8;
        const up = m.guards.filter(g => !g.down).length;
        m.obj = `Sneak to the cell and free Moose and Rico. Stay out of the guards' sight cones (they turn red when a guard notices you). Take them down from behind with <span class="hl">F</span>. (${up} guards)`;
        setMarker(cell.x, cell.z, 1.2, 0x6aff8a);
        if (near) story.prompt = 'Press <span class="key">E</span> to open the cell';
        story.onE = near ? () => { story.onE = null; clearMarker(); factOpenCell(); sfx.door(); m5Brawl(m); return true; } : null;
        break;
      }
      case 'brawl': {
        const alive = m.wave.filter(g => !g.down && peds.includes(g));
        for (const c of crew) if (c !== player) { /* Reyes and Rico fight beside Moose */
          c.aiCd = (c.aiCd || 0) - dt; let best = null, bd = 18; for (const g of alive) { const d = dist2(g.pos, c.pos); if (d < bd && !segBlocked(c.pos.x, c.pos.z, g.pos.x, g.pos.z)) { bd = d; best = g; } }
          if (best) { faceTo(c, best.pos); if (c.aiCd <= 0) { c.aiCd = rand(0.7, 1.1); c.punchT = PUNCH_T; const hit = Math.random() < 0.6; sfx.pistol(); tracer(new THREE.Vector3(c.pos.x, 1.2, c.pos.z), new THREE.Vector3(best.pos.x + (hit ? 0 : rand(-1.5, 1.5)), 1.1, best.pos.z + (hit ? 0 : rand(-1.5, 1.5)))); if (hit) hurtPed(best, 16, false, Math.sign(best.pos.x - c.pos.x) || 1); } }
          else if (dist2(c.pos, player.pos) > 4) crewStep(c, player.pos.x + (c === SMALL ? 1.5 : -1.5), player.pos.z - 1.5, 4.5, dt);
        }
        m.obj = `Fight off the Vipers! Wave ${m.waveN}/2 (${m.wave.length - alive.length}/${m.wave.length})`;
        if (!alive.length && m.t > 1) {
          if (m.waveN === 1) { m.waveN = 2; m.t = 0; m5Wave(m, 7); say(['<b>Viper:</b> (shouting) More of you! Get in there!']); }
          else { m.phase = 'free'; m.t = 0; say(['<b>Moose:</b> Anyone else?', '<b>Officer Reyes:</b> That\'s all of them. Back door, now. Move!']); }
        }
        break;
      }
      case 'free': {
        const ex = factIn.spots.exit;
        for (const c of crew) if (c !== player && dist2(c.pos, player.pos) > 2.2) crewStep(c, player.pos.x + (c === SMALL ? 1.2 : -1.2), player.pos.z - 1.3, 4.5, dt);
        m.obj = 'Get everyone out through the back door (yellow marker).'; setMarker(ex.x, ex.z, 1.6);
        if (dist2(player.pos, ex) < 1.8) { clearMarker(); m.phase = 'goout'; m.t = 0; fade(true); story.lock = true; setTimeout(() => { if (mission === m) m5Escape(m); }, 800); }
        break;
      }
      case 'escape': {
        const v = m.car;
        if (!v.alive || v.burnT > 0) return fail('The escape car was wrecked.');
        for (const g of m.chasers) gangChase(g, dt, m);
        for (const g of [...m.chasers]) if (dist2(g.pos, v.pos) >= 110) { if (vehicles.includes(g)) g.remove(); m.chasers.splice(m.chasers.indexOf(g), 1); } /* shaken off: gone from the street and the map */
        const close = m.chasers.filter(g => g.alive && g.burnT <= 0);
        if (player.car !== v) { m.obj = 'Get back in the car!'; break; }
        if (close.length) { m.obj = `Lose the Vipers! (${close.length} cars on your tail)`; clearMarker(); m.safe = 0; }
        else { m.obj = 'You lost them! Drive to the hideout (yellow marker).'; setMarker(PLACES.lockup.x, PLACES.lockup.z, 4);
          if (!m.lostSaid) { m.lostSaid = true; say(['<b>Rico:</b> Bye bye, snakes!']); }
          if (dist2(v.pos, PLACES.lockup) < 7) { m.phase = 'end'; m.t = 0; clearMarker(); story.lock = true; v.speed = 0; fade(true);
            setTimeout(() => { if (mission !== m) return; const L = PLACES.lockup; for (const c of crew) { c.car = null; c.hidden = false; }
              v.mode = 'parked'; v.driverSeat = null; BIG.pos.set(L.x - 2, 0, L.z - 2); SMALL.pos.set(L.x + 2, 0, L.z - 2); COP.pos.set(L.x, 0, L.z - 5); setPlayer(SMALL);
              for (const g of m.chasers) if (g.alive) g.remove(); story.camFocus = null; story.zoom = 20; fade(false);
              say(state.vipers === 'join' ? M5_END_JOIN : M5_END_REFUSE); }, 800); } }
        break;
      }
      case 'end': {
        m.obj = 'Back at the hideout';
        if (m.t > 1.5) { for (const c of [BIG, SMALL]) faceTo(c, COP.pos); faceTo(COP, SMALL.pos); }
        if (subsDone && m.t > 3) pass();
        break;
      }
    }
  },
  done(m) {
    m5Rearm(m);
    checkpoint = null; resetStory(); bankReset(); factReset();
    for (const p of m.peds) if (peds.includes(p)) removePed(p);
    for (const v of m.objs) if (v.alive && v !== m.car) v.remove();
    if (m.car) { m.car.special = false; }
    for (const c of crew) { c.car = null; c.hidden = false; c.standUp(); }
  },
  cleanup(m) {
    m5Rearm(m);
    for (const v of m.objs) if (v.alive) v.remove();
    for (const p of m.peds) if (peds.includes(p)) removePed(p);
    for (const c of crew) { c.car = null; c.standUp(); c.hidden = false; }
    bankReset(); factReset(); resetStory();
    if (player.pos.x > 260) player.pos.set(FACTORY.yard.x, 0, FACTORY.yard.z + 8);
  },
}, {
  title: 'Mission 6: Snake Eyes', reward: 8000, retry: true,
  trigger: null, manual: true, // starts when you call your partner after the first Viper attack
  start(m) {
    m.objs = []; m.peds = []; m.lostT = 0;
    if (player !== BIG && player !== SMALL) setPlayer(BIG);
    if (player.car && checkpoint !== 'sneak' && checkpoint !== 'away') { player.car.speed = 0; enterExit(); }
    const me = player, mate = m.mate = partnerOf(player);
    for (const c of crew) { c.standUp(); c.car = null; c.cuffed = false; c.hp = 100; c.armor = 0; c.heat = 0; c.moving = false; c.call = null; }
    COP.hidden = true; mate.hidden = false;
    resetStory(); story.noCops = true; state.heat = 0; callOffCops(); factReset(); viperEnd();
    if (checkpoint === 'sneak') return m6Sneak(m);
    if (checkpoint === 'away') return m6Away(m);
    if (dist2(mate.pos, me.pos) > 3) { mate.pos.set(me.pos.x + 1.4, 0, me.pos.z + 0.6); resolveStatic(mate.pos, 0.4); }
    story.lock = true; story.camFocus = { pos: new THREE.Vector3((me.pos.x + mate.pos.x) / 2, 0, (me.pos.z + mate.pos.z) / 2) }; story.zoom = 15;
    faceTo(me, mate.pos); faceTo(mate, me.pos);
    const M = '<b>Moose:</b> ', R = '<b>Rico:</b> ';
    say(me === BIG
      ? [R + 'They found you too? They shot up my whole street!', M + 'Green car. Four of them. They\'re not going to stop, Rico.',
         R + 'So who runs the Vipers? That guy in the yard?', M + 'Dante Voss. On the street they just call him Viper.',
         M + 'Cross pays him. Voss does the dirty work.', R + 'Then we find out what they\'re planning next. Before they find us.',
         M + 'The steelworks. Side door on the east wall. We go in quiet and listen.', R + 'Quiet. With you. Sure.']
      : [M + 'You okay, kid? Word is the Vipers hit you.', R + 'A green car full of snakes. I barely got out.',
         R + 'Who even runs them? The guy who offered us the job?', M + 'Dante Voss. On the street they just call him Viper.',
         M + 'Cross pays him. Voss does the dirty work.', R + 'Then we find out what they\'re planning next. Before they find us again.',
         M + 'The steelworks. Side door on the east wall. We go in quiet and listen.', R + 'Quiet. With you. Sure.']);
    m.phase = 'talk'; m.t = 0;
  },
  tick(m, dt) {
    m.t += dt; const mate = m.mate, subsDone = subT <= 0 && subQ.length === 0;
    switch (m.phase) {
      case 'talk': {
        m.obj = 'Talk about the Vipers...'; faceTo(player, mate.pos); faceTo(mate, player.pos);
        if (subsDone && m.t > 2) { m.phase = 'go'; m.t = 0; story.lock = false; story.camFocus = null; story.zoom = null;
          toast('The steelworks', 'Sneak in through the side door. ' + mate.name + ' comes with you'); }
        break;
      }
      case 'go': {
        const S = FACTORY.side, d = dist2(player.pos, S);
        const along = mateAlong(mate, dt);
        m.obj = along ? 'Go to the steelworks side door (marker). Leave the car outside.' : 'Wait for ' + mate.name + ' to get in the car.'; setMarker(S.x, S.z, 1.6);
        if (!player.car && d < 2.2) { clearMarker(); m6Sneak(m); }
        break;
      }
      case 'sneak': {
        m5Guards(m, dt); if (mission !== m) return;
        if (dist2(mate.pos, player.pos) > 2.2) crewStep(mate, player.pos.x - Math.sin(player.angle) * 1.4, player.pos.z - Math.cos(player.angle) * 1.4, crouching ? 2.8 : 5, dt); else mate.moving = false;
        const H = M6_HIDE, d = dist2(player.pos, H);
        m.obj = 'Sneak to the hiding spot behind the machines (green marker). Stay out of the guards\' sight cones. Take them down from behind with <span class="hl">F</span>.';
        setMarker(H.x, H.z, 1.1, 0x6aff8a);
        if (d < 1.4) { clearMarker(); m6Meeting(m); }
        break;
      }
      case 'hide': { m.obj = 'Get down...'; if (m.t > 0.55) m6Hidden(m); break; }
      case 'meet': {
        m.obj = 'Listen...'; const C = m.cross, V = m.voss, P = M6_MEET;
        faceTo(player, P); faceTo(mate, P);
        if (m.step === 0 && m.t > 1.2) { m.step = 1; m.way = M6_WALK.slice(); }
        if (m.step === 1 && m.way.length && (C.state !== 'goto' || dist2(C.pos, C.goal) < 0.5)) { C.goal = m.way.shift(); C.state = 'goto'; C.gotoSp = 4.2; } /* round the front of the machines: he never gets to look behind them */
        if (m.step === 1 && dist2(C.pos, { x: P.x + 1.3, z: P.z }) < 0.6) { m.step = 2; m.t = 0; C.state = 'idle'; C.face = V.pos; V.face = C.pos;
          cineSay(['<b>Captain Cross:</b> You had them, Voss. Both of them. Locked in a cage.', '<b>Voss:</b> And somebody walked in and let them out. Took down four of my guys like a pro.',
            '<b>Captain Cross:</b> Like a pro. Like a cop.', '<b>Voss:</b> You saying one of yours is helping them?', '<b>Captain Cross:</b> I\'m saying you let them go. That\'s on you.'], { noCrew: true }); }
        if (m.step === 2 && subsDone && m.t > 1) { m.step = 3; m.t = 0; C.punchT = PUNCH_T; sfx.punch(); shake(0.25, 0.3);
          V.down = true; V.downT = 0; V.fallDir = -1; V.state = 'down'; floatText('WHAM', V.pos, '#ff8a6a'); }
        if (m.step === 3 && m.t > 0.7 && !m.hit2) { m.hit2 = true; cineSay(['<b>Voss:</b> (groaning) Okay! Okay...', '<b>Captain Cross:</b> There\'s a cop behind this. Someone who knows how we work.',
          '<b>Captain Cross:</b> I\'ll find out who. You find those two convicts. Alive. Or don\'t come back at all.'], { noCrew: true }); }
        if (m.step === 3 && m.hit2 && subsDone && m.t > 2) { m.step = 4; m.t = 0; C.state = 'goto'; C.goal = M6_WALK[1]; C.gotoSp = 2.2;
          V.down = false; V.state = 'idle'; if (V.standUp) V.standUp(); }
        if (m.step === 4 && m.t > 2.5 && !m.seen) { m.seen = true; m6Escape(m); }
        break;
      }
      case 'escape': {
        if (m.cross && peds.includes(m.cross) && dist2(m.cross.pos, factIn.spots.exit) < 1.5) { removePed(m.cross); }
        if (dist2(mate.pos, player.pos) > 2.5) crewStep(mate, player.pos.x - 1.2, player.pos.z - 1.2, 5, dt);
        const ex = factIn.spots.exit; m.obj = 'You\'ve been spotted! Get out through the side door (yellow marker)!'; setMarker(ex.x, ex.z, 1.2);
        if (dist2(player.pos, ex) < 1.6) { clearMarker(); fade(true); m.phase = 'wait'; setTimeout(() => { if (mission === m) m6Away(m); }, 600); }
        break;
      }
      case 'away': {
        const P = PLACES.police, me = player.car ? player.car.pos : player.pos, dP = dist2(me, P);
        const safe = dP < 70; // the Vipers won't follow anyone into a street full of cops
        for (const g of m.chasers) { if (!g.alive || g.burnT > 0) continue;
          if (safe || g.backOff) { if (!g.backOff) { g.backOff = true; } const ax = g.pos.x - P.x, az = g.pos.z - P.z; g.angle += clamp(angDiff(g.angle, Math.atan2(ax, az)), -2.2 * dt, 2.2 * dt); g.speed += clamp(22 - g.speed, -26 * dt, 12 * dt); g.pos.x += Math.sin(g.angle) * g.speed * dt; g.pos.z += Math.cos(g.angle) * g.speed * dt; if (resolveStatic(g.pos, g.radius)) { g.speed *= 0.5; g.angle += 1.5 * dt; } }
          else gangChase(g, dt, m); }
        if (safe && !m.backSaid) { m.backSaid = true; toast('The Vipers back off', 'Too many cops around the station'); say(['<b>' + mate.name + ':</b> They\'re turning back! They won\'t come near the station.']); }
        const along = mateAlong(mate, dt, 8), left = dist2(mate.pos, me) > 16 && !along; /* he follows you into any car you take */
        const tail = m.chasers.filter(g => g.alive && g.burnT <= 0 && !g.backOff && dist2(g.pos, me) < 90).length;
        m.obj = 'Lose the Vipers! Head for the police station, they won\'t follow you there (blue marker). Don\'t go inside.' + (tail ? ` (${tail} on your tail)` : ''); setMarker(P.x, P.z, 4, 0x6ab8ff);
        if (left) { m.obj = mate.name + ' is not with you! Go back and pick him up (green marker).'; setMarker(mate.pos.x, mate.pos.z, 2.4, 0x6aff8a); }
        if (safe && !tail && m.backSaid && (along || !player.car)) { m.phase = 'call'; m.t = 0; clearMarker(); /* Reyes can't be seen with them: a phone call, he's somewhere else */
          say(['<b>' + player.name + ':</b> They\'re gone. I\'m calling Reyes.',
            '<b>Officer Reyes:</b> (phone) Reyes. Where are you?', '<b>' + player.name + ':</b> Outside your station. The Vipers chased us here.',
            '<b>Officer Reyes:</b> (phone) Do NOT come inside. Half that building is on Cross\'s payroll. I\'m across town.',
            '<b>' + player.name + ':</b> We were in the steelworks. Cross was there with Voss, the Viper boss.',
            '<b>' + mate.name + ':</b> Cross beat him half to death for letting us go. And he knows a cop broke us out.',
            '<b>Officer Reyes:</b> (phone) Then he\'s already looking at his own people. If anyone sees me with you two, I\'m done.',
            '<b>Officer Reyes:</b> (phone) Get away from the station and lay low. I\'ll call you when I have a plan.']); }
        break;
      }
      case 'call': {
        m.obj = 'On the phone with Reyes...';
        for (const g of m.chasers) if (g.alive && g.burnT <= 0) { const P = PLACES.police, ax = g.pos.x - P.x, az = g.pos.z - P.z; g.angle += clamp(angDiff(g.angle, Math.atan2(ax, az)), -2.2 * dt, 2.2 * dt); g.pos.x += Math.sin(g.angle) * g.speed * dt; g.pos.z += Math.cos(g.angle) * g.speed * dt; resolveStatic(g.pos, g.radius); }
        if (subsDone && m.t > 2) pass();
        break;
      }
    }
  },
  done(m) {
    checkpoint = null; resetStory(); factReset();
    for (const p of m.peds) if (peds.includes(p)) removePed(p);
    for (const v of m.objs) if (v.alive && v !== player.car) v.remove();
    for (const c of crew) { c.hidden = c.car ? c.hidden : false; c.standUp(); }
    COP.hidden = false; COP.car = null; COP.pos.set(PLACES.police.x, 0, PLACES.police.z + 2);
    if (m.mate && m.mate.car && m.mate.car !== player.car) { m.mate.car = null; m.mate.hidden = false; }
    viperCd = 90;
  },
  cleanup(m) {
    resetStory(); factReset();
    for (const p of m.peds) if (peds.includes(p)) removePed(p);
    for (const v of m.objs) if (v.alive) v.remove();
    for (const c of crew) { c.car = null; c.standUp(); c.hidden = false; }
    COP.pos.set(PLACES.police.x, 0, PLACES.police.z + 2);
    if (player.pos.x > 260) player.pos.set(FACTORY.side.x + 2, 0, FACTORY.side.z);
  },
}, {
  title: 'Mission 7: The Drop', reward: 12000, retry: true,
  trigger: 'lockup',
  start(m) {
    m.objs = []; m.peds = []; m.lostT = 0; m.closeT = 0;
    for (const c of crew) { c.standUp(); c.car = null; c.hidden = false; c.cuffed = false; c.hp = 100; c.armor = 0; c.heat = 0; c.moving = false; c.call = null; }
    COP.hidden = true; resetStory(); story.noCops = true; state.heat = 0; callOffCops(); viperEnd();
    if (checkpoint === 'tail') return m7Tail(m);
    if (checkpoint === 'fight') return m7Deal(m, true);
    if (checkpoint === 'heat') return m7Heat(m);
    const L = PLACES.lockup; setPlayer(SMALL); SMALL.pos.set(L.x + 1.5, 0, L.z - 3); BIG.pos.set(L.x - 1.5, 0, L.z - 3);
    cam.tx = L.x; cam.tz = L.z; story.lock = true; story.camFocus = { pos: new THREE.Vector3(L.x, 0, L.z - 3) }; story.zoom = 15; faceTo(BIG, SMALL.pos); faceTo(SMALL, BIG.pos);
    say(['<b>Officer Reyes:</b> (phone) Listen. Voss is selling a shipment of drugs tonight, to a dealer called Salazar. Cross paid for every gram of it.', '<b>Officer Reyes:</b> (phone) I put the tip in through dispatch, but Cross sits on every call that comes in. Our guys will show up late. On purpose.',
      '<b>Moose:</b> So nobody stops it.', '<b>Officer Reyes:</b> (phone) Unless you do. Voss drives a green sports car. He\'s heading out from the docks right now.',
      '<b>Rico:</b> I\'ll drive. Nobody tails like me.', '<b>Moose:</b> And when we get there, I do the talking. With these.']);
    m.phase = 'brief'; m.t = 0;
  },
  tick(m, dt) {
    m.t += dt; const subsDone = subT <= 0 && subQ.length === 0;
    switch (m.phase) {
      case 'brief': {
        m.obj = 'Reyes is calling...';
        if (subsDone && m.t > 2) m7Tail(m);
        break;
      }
      case 'tocar': {
        const v = m.car; if (!v.alive || v.burnT > 0) return fail('Rico\'s car was wrecked.');
        m.obj = 'Get in your car (E). Moose rides with you.'; setMarker(v.pos.x, v.pos.z, 2.2);
        if (player.car === v) { clearMarker(); BIG.car = v; BIG.hidden = true; m.phase = 'wait'; m.t = 0; story.noExit = true;
          const vs = m.voss = new Vehicle('sports-car', 200, 120 + LANE, -Math.PI / 2, 'script'); vs.special = true; vs.tough = true; vs.parts.paint.color.setHex(0x1f6a1f); m.objs.push(vs);
          vs.route = { route: M7_ROUTE.map(q => ({ ...q })), i: 0 };
          say(['<b>Moose:</b> There. Green sports car. That\'s Voss.', '<b>Rico:</b> Hang on, big guy.']); }
        break;
      }
      case 'wait': case 'tail': {
        const v = m.car, vs = m.voss;
        if (!v.alive || v.burnT > 0) return fail('Rico\'s car was wrecked.');
        const done = driveRoute(vs, vs.route, dt); vs.speed = Math.min(vs.speed, vs.route.i >= vs.route.route.length - 1 ? 9 : 23);
        if (m.phase === 'wait' && dist2(vs.pos, v.pos) < 45) m.phase = 'tail';
        const d = dist2(vs.pos, player.car ? player.car.pos : player.pos);
        if (m.phase === 'tail') {
          m.lostT = d > 90 ? m.lostT + dt : 0; if (m.lostT > 6) return fail('You lost Voss.');
          m.closeT = d < 8 ? m.closeT + dt : Math.max(0, m.closeT - dt); if (m.closeT > 3) return fail('Too close! Voss spotted you.');
          m.obj = d > 70 ? '<span class="hl">Too far!</span> Keep up with Voss\'s green car.' : d < 12 ? '<span class="hl">Too close!</span> Back off a little.' : 'Follow Voss\'s speeding green car. Don\'t lose him, don\'t get too close.';
        } else m.obj = 'Wait for Voss to drive past...';
        setMarker(vs.pos.x, vs.pos.z, 2.6, 0x6aff8a);
        if (done) { vs.speed = 0; vs.mode = 'parked'; clearMarker(); m.phase = 'park'; m.t = 0; m7DealSetup(m); say(['<b>Rico:</b> He\'s pulling into the old lot.', '<b>Moose:</b> Stop here. Not too close.']); }
        break;
      }
      case 'park': {
        const D = M7_DEAL, me = player.car ? player.car.pos : player.pos, d = dist2(me, D);
        m.obj = 'Stop the car near the lot and watch (stay at least 25 m back).'; setMarker(D.x, D.z, 9, 0x6aff8a);
        if (d < 22) { m.closeT += dt; if (m.closeT > 2) return fail('Too close! The deal crew spotted you.'); } else m.closeT = 0;
        const still = !player.car || Math.abs(player.car.speed) < 1.5;
        m.stillT = d < 70 && still ? (m.stillT || 0) + dt : 0;
        if (m.stillT > 1) { clearMarker(); m.phase = 'watch'; m.t = 0; if (player.car) player.car.speed = 0; story.lock = true; story.camFocus = { pos: new THREE.Vector3(D.x, 0, D.z) }; story.zoom = 17;
          cineSay(['<b>Salazar:</b> Voss. You brought my money?', '<b>Voss:</b> Every cent. Your product better be as good as last time.',
            '<b>Salazar:</b> And the police? I don\'t like surprises.', '<b>Voss:</b> Relax. This is Captain Cross\'s money on the table. His dispatch gets the call twenty minutes late. Every time.',
            '<b>Salazar:</b> (laughing) I love this city.',
            '<b>Rico:</b> (whispering) The cops aren\'t coming. Cross made sure of it.', '<b>Moose:</b> Then I\'ll stop it myself. Switch to me.']); }
        break;
      }
      case 'watch': {
        m.obj = 'Watch the deal...'; faceTo(m.cross, m.vossP.pos); faceTo(m.vossP, m.cross.pos);
        if (subsDone && m.t > 1 && !m.ask) { m.ask = true; story.lockSwitch = true; story.allow = 0; story.camFocus = null; story.zoom = null;
          if (BIG.car) { const v = BIG.car, sd = v.angle + Math.PI / 2; BIG.car = null; BIG.hidden = false; BIG.pos.set(v.pos.x + Math.sin(sd) * 2.4, 0, v.pos.z + Math.cos(sd) * 2.4); resolveStatic(BIG.pos, 0.4); sfx.door(); } // Moose climbs out, ready
          story.onSwitch = c => { if (c === BIG) { story.onSwitch = null; m7Deal(m); } }; toast('Switch to Moose', 'Press 1'); }
        if (m.ask) m.obj = 'Press <span class="hl">1</span> to switch to Moose';
        break;
      }
      case 'fight': {
        const alive = m.gang.filter(g => !g.down && peds.includes(g));
        if (dist2(SMALL.pos, player.pos) > 4 || !alive.length) { if (!SMALL.car) crewStep(SMALL, player.pos.x + 1.6, player.pos.z - 1.4, 4.6, dt); }
        SMALL.aiCd = (SMALL.aiCd || 0) - dt; { let best = null, bd = 16; for (const g of alive) { const dd = dist2(g.pos, SMALL.pos); if (dd < bd && !segBlocked(SMALL.pos.x, SMALL.pos.z, g.pos.x, g.pos.z)) { bd = dd; best = g; } }
          if (best && !SMALL.car) { faceTo(SMALL, best.pos); if (SMALL.aiCd <= 0) { SMALL.aiCd = rand(1, 1.5); SMALL.punchT = PUNCH_T; sfx.pistol(); const hit = Math.random() < 0.5; tracer(new THREE.Vector3(SMALL.pos.x, 1.2, SMALL.pos.z), new THREE.Vector3(best.pos.x + (hit ? 0 : rand(-1.5, 1.5)), 1.1, best.pos.z + (hit ? 0 : rand(-1.5, 1.5)))); if (hit) hurtPed(best, 14, false, Math.sign(best.pos.x - SMALL.pos.x) || 1); } } }
        for (const b of m.bosses) { if (!b.v.alive) continue; if (driveRoute(b.v, b.v.route, dt)) { b.v.remove(); } } // Salazar and Voss get away
        m.obj = `Beat down Voss's crew! (${m.gang.length - alive.length}/${m.gang.length})`;
        if (!alive.length && m.t > 1) { m.phase = 'sirens'; m.t = 0;
          say(['<b>Moose:</b> That\'s the last of them.', '<b>Officer Reyes:</b> (radio) Dispatch, Officer Reyes! Shots fired at the old lot. The two escaped convicts just hit a drug deal. Tell Captain Cross!',
            '<b>Rico:</b> Wait, what? He just gave us up!', '<b>Officer Reyes:</b> (phone) Sorry, guys. Cross has to believe I\'m on his side. Now drive. Get away from the cops!']); }
        break;
      }
      case 'sirens': {
        m.obj = 'Listen...';
        if (m.t > 4 && !m.heatOn) { m.heatOn = true; m7Heat(m, true); }
        break;
      }
      case 'heat': {
        const v = m.car;
        if (player === SMALL) mateAlong(BIG, dt, 8); /* Moose changes cars with you */
        BIG.heat = 0; // Moose rides with Rico: the chase is on whoever you play
        const s = stars();
        m.obj = s ? `Lose the cops! (${s} star${s > 1 ? 's' : ''})` + (player.car ? '' : ' Get in a car.') : 'Clear!';
        if (!s && m.t > 4) { m.phase = 'end'; m.t = 0;
          say(['<b>Officer Reyes:</b> (phone) You lost them? Good.', '<b>Officer Reyes:</b> (phone) Cross just called me himself. Thanked me for "spotting those animals."',
            '<b>Officer Reyes:</b> (phone) He trusts me now. And that shipment was bought with his own money. He just lost all of it.', '<b>Moose:</b> Next time, warn us before you sell us out.', '<b>Rico:</b> Yeah. My heart nearly stopped!']); }
        break;
      }
      case 'end': {
        m.obj = 'On the phone with Reyes...';
        if (subsDone && m.t > 2) pass();
        break;
      }
    }
  },
  done(m) {
    checkpoint = null; resetStory();
    for (const p of m.peds) if (peds.includes(p)) removePed(p);
    for (const v of m.objs) if (v.alive && v !== player.car && v !== m.car) v.remove();
    if (m.car && m.car.alive) { m.car.special = false; }
    for (const c of crew) { if (c.car && c.car !== player.car) c.car = null; c.hidden = !!(c.car && c !== player); c.standUp(); }
    COP.hidden = false; COP.car = null; COP.pos.set(PLACES.police.x, 0, PLACES.police.z + 2); SMALL.heat = 0;
  },
  cleanup(m) {
    resetStory(); state.heat = 0; SMALL.heat = 0; BIG.heat = 0; callOffCops();
    for (const p of m.peds) if (peds.includes(p)) removePed(p);
    for (const v of m.objs) if (v.alive) v.remove();
    for (const c of crew) { c.car = null; c.standUp(); c.hidden = false; }
    COP.pos.set(PLACES.police.x, 0, PLACES.police.z + 2);
  },
}, {
  title: 'Mission 8: Old Friends', reward: 9000, retry: true, trigger: 'm8', only: 0,
  start(m) {
    m.objs = []; m.peds = []; m.vipers = [];
    for (const c of crew) { c.standUp(); c.car = null; c.hidden = false; c.cuffed = false; c.hp = 100; c.heat = 0; c.call = null; c.escortT = 0; }
    resetStory(); story.noCops = true; story.lockSwitch = true; story.allow = 0; state.heat = 0; callOffCops(); viperEnd();
    setPlayer(BIG); state.hp = 100; const P = PLACES.m8; BIG.pos.set(P.x, 0, P.z); BIG.angle = Math.PI / 2; cam.tx = P.x; cam.tz = P.z;
    SMALL.pos.set(PLACES.lockup.x, 0, PLACES.lockup.z); COP.pos.set(PLACES.police.x, 0, PLACES.police.z + 2);
    const v = m.vcar = new Vehicle('sports-car', P.x - 40, 120 + LANE, Math.PI / 2, 'script'); v.special = true; v.tough = true; v.parts.paint.color.setHex(0x1f6a1f); m.objs.push(v);
    m.phase = 'arrive'; m.t = 0; story.lock = true;
    say(['<b>Moose:</b> Quiet night. Just walk home, big man.']);
  },
  tick(m, dt) {
    m.t += dt; const subsDone = subT <= 0 && subQ.length === 0, A = { x: ALLEY_X, z: 127.5 }, END = { x: ALLEY_X, z: 168 };
    switch (m.phase) {
      case 'arrive': {
        const v = m.vcar; m.obj = '...';
        if (v.pos.x < player.pos.x - 6) { v.speed = 16; v.pos.x += v.speed * dt; } else { v.speed = 0;
          if (!m.out) { m.out = true; sfx.door();
            for (let i = 0; i < 5; i++) { const g = spawnPed('gang', v.pos.x - 1 + (i % 3) * 1.2, v.pos.z + 2 + Math.floor(i / 3) * 1.2, pick(LOOKS.vipers)); g.state = 'idle'; g.face = player.pos; g.melee = true; g.dmg = 4; g.hp = g.maxHp = 40; g.speed = 3.2; g.noDrop = true; m.vipers.push(g); m.peds.push(g); }
            say(['<b>Viper:</b> There he is! Voss wants the big man\'s head!', '<b>Moose:</b> Five of them... Too many. The alley!']); } }
        if (m.out && subsDone) { story.lock = false; m.phase = 'run'; m.t = 0; for (const g of m.vipers) g.state = 'hostile'; }
        v.render();
        break;
      }
      case 'run': {
        if (!m.inAlley) { m.obj = 'Run! Get into the alley (yellow marker). Don\'t stop to fight.'; setMarker(A.x, A.z, 2.5); if (dist2(player.pos, A) < 3.5) { m.inAlley = true; } }
        else { m.obj = 'Keep running! To the end of the alley.'; setMarker(END.x, END.z, 2.5);
          if (dist2(player.pos, END) < 3) { clearMarker(); m.phase = 'meet'; m.t = 0; story.lock = true;
            const d = m.dex = spawnPed('vee', ALLEY_X + 0.8, 176, LOOKS.dex); d.name = 'Dex'; d.state = 'goto'; d.goal = { x: ALLEY_X + 0.8, z: 170.5 }; d.gotoSp = 2.2; d.face = player.pos; m.peds.push(d);
            for (const g of m.vipers) if (!g.down) { g.state = 'idle'; g.face = player.pos; if (dist2(g.pos, player.pos) < 5) g.pos.z = Math.min(g.pos.z, player.pos.z - 5); }
            cineSay(['<b>Dex:</b> Hey! Five on one? That\'s not a fair fight.', '<b>Moose:</b> ...Dex? Dex Turner? Lincoln High?', '<b>Dex:</b> Moose! Big Moose! Grab a side, man. Let\'s even it up.']); } }
        break;
      }
      case 'meet': {
        m.obj = '...'; faceTo(player, m.dex.pos);
        if (subsDone && m.t > 1.5) { story.lock = false; m.phase = 'fight'; m.t = 0; for (const g of m.vipers) if (!g.down) g.state = 'hostile'; }
        break;
      }
      case 'fight': {
        allyFight(m.dex, dt, 1.0);
        const left = m.vipers.filter(g => !g.down).length;
        m.obj = `Fight the Vipers with Dex (${m.vipers.length - left}/${m.vipers.length})`;
        if (!left) { m.phase = 'talk'; m.t = 0; story.lock = true; m.dex.state = 'goto'; m.dex.goal = { x: player.pos.x + 1.4, z: player.pos.z + 0.4 }; m.dex.gotoSp = 2;
          cineSay(['<b>Moose:</b> Dex. Twenty years, and you still punch like a truck.', '<b>Dex:</b> And you still find trouble everywhere you go. Vipers, huh?',
            '<b>Dex:</b> My crew calls itself the Wardens. We keep the Vipers and their drug money off these streets. Pushers, loan sharks, Voss. We don\'t let them breathe.',
            '<b>Moose:</b> Then we want the same thing.', '<b>Dex:</b> Then call me when you need us. Now, give an old friend a ride? There\'s a car at the end of the alley.']); }
        break;
      }
      case 'talk': {
        m.obj = '...'; faceTo(player, m.dex.pos); m.dex.face = player.pos;
        if (subsDone && m.t > 1) { story.lock = false; m.phase = 'car'; m.t = 0;
          const c = m.car = new Vehicle('sedan', ALLEY_X + 4, 180 + LANE, Math.PI / 2, 'parked'); c.special = true; m.objs.push(c); }
        break;
      }
      case 'car': {
        const c = m.car; if (!c.alive || c.burnT > 0) return fail('The car was wrecked.');
        m.obj = 'Get in the car (E). Dex rides with you.'; setMarker(c.pos.x, c.pos.z, 2.2);
        if (m.dex && !m.dexIn) { m.dex.state = 'goto'; m.dex.goal = { x: c.pos.x - 1, z: c.pos.z - 2 }; m.dex.gotoSp = 3; }
        if (player.car === c) { clearMarker(); m.dexIn = true; removePed(m.dex); m.dex = null; m.phase = 'drive'; m.t = 0; sfx.door(); say(['<b>Dex:</b> The Lantern. West side, by the water. You can\'t miss it.']); }
        break;
      }
      case 'drive': {
        const c = m.car, L = SHOPS.club[0]; if (!c.alive || c.burnT > 0) return fail('The car was wrecked.');
        m.obj = player.car === c ? 'Drive Dex to his club, THE LANTERN (yellow marker).' : 'Get back in the car.'; setMarker(L.x, L.z + 4, 4);
        if (player.car === c && dist2(c.pos, { x: L.x, z: L.z + 4 }) < 9 && Math.abs(c.speed) < 4) { clearMarker(); m.phase = 'club'; m.t = 0; fade(true); story.lock = true; setTimeout(() => { if (mission === m) m8Club(m); }, 700); }
        break;
      }
      case 'club': { m.obj = 'At the Lantern'; for (const w of m.wardens || []) w.face = player.pos; if (m.intro && subsDone && m.t > 1.5) pass(); break; }
    }
  },
  done(m) { resetStory(); state.gang = state.gang || { respect: 0, i: 0 }; for (const p of m.peds) if (peds.includes(p)) removePed(p); for (const v of m.objs) if (v.alive && v !== player.car) v.remove(); else v.special = false;
    big('THE WARDENS', 'passed', 'G: gang mission  ·  H: call the Wardens', 4); toast('Gang unlocked: the Wardens', 'Gang missions earn respect. More respect, more Wardens come when you call (H).'); },
  cleanup(m) { resetStory(); for (const p of m.peds) if (peds.includes(p)) removePed(p); for (const v of m.objs) if (v.alive) v.remove(); },
}];
// ---- Mission 9 (Rico): Kade, a fixer who watched Rico drive, wants the Harbor Bank armored van
const KADE = { x: 90, z: -90 };
function armoredVan(x, z, a) { const v = new Vehicle('delivery-van', x, z, a, 'script'); v.special = true; v.tough = true; v.parts.paint.color.setHex(0x5a6068); v.maxHp = v.hp = 260; v.armored = true; return v; }
function vanDrive(v, st, dt) { // the van does its rounds: drive to a far crossing, then another
  if (!st.route || driveRoute(v, st.route, dt)) { const c = { x: pick(ROADS.slice(1, -1)), z: pick(ROADS.slice(1, -1)) }; st.route = { route: roadRoute(v.pos, c), i: 0 }; }
  v.speed = Math.min(v.speed, st.fast ? 19 : 14);
}
function vanStall(v, list) { v.mode = 'parked'; v.speed = 0; v.driverSeat = null; sfx.crash(); const out = [];
  for (const s2 of [-1, 1]) { const sd = v.angle + s2 * Math.PI / 2, g = spawnPed('gang', v.pos.x + Math.sin(sd) * (v.radius + 1.2), v.pos.z + Math.cos(sd) * (v.radius + 1.2), LOOKS.guard); g.state = 'hostile'; g.armed = true; g.hp = g.maxHp = 50; g.voice = 'thug'; list.push(g); out.push(g); }
  return out; }
function kadeMeet(m, lines) { const k = m.kade = spawnPed('vee', KADE.x + 1.5, KADE.z - 2, LOOKS.kade); k.name = 'Kade'; k.state = 'idle'; k.face = player.pos; m.peds.push(k); cineSay(lines); }
function m9Brief(m) {
  const k = m.kade = spawnPed('vee', player.pos.x + 7, player.pos.z + 3, LOOKS.kade); k.name = 'Kade'; k.state = 'goto'; k.goal = { x: player.pos.x + 1.6, z: player.pos.z + 0.6 }; k.gotoSp = 2.2; k.face = player.pos; m.peds.push(k);
  cineSay(['<b>Kade:</b> That was some fine driving, kid. I\'ve been watching you for a week.', '<b>Rico:</b> Who\'s asking?', '<b>Kade:</b> Call me Kade. I hand out work. Real work, not this small-time stuff.',
    '<b>Kade:</b> Every night an armored van leaves Harbor Bank with the day\'s cash. Stop it, take it, lose the cops, and bring it to me. The big parking lot, east side.', '<b>Rico:</b> An armored van. Sure. Why not.', '<b>Kade:</b> Don\'t scratch the money.']);
}
function m8Club(m) {
  const L = SHOPS.club[0]; if (player.car) { const c = player.car; c.speed = 0; c.mode = 'parked'; c.driverSeat = null; player.car = null; player.setVisible(true); c.pos.set(L.x + 10, 0, L.z + 5); c.angle = Math.PI / 2; c.render(); }
  player.pos.set(L.x - 1.2, 0, L.z + 2.2); player.angle = Math.PI; m.dex = spawnPed('vee', L.x + 1.2, L.z + 2.2, LOOKS.dex); m.dex.name = 'Dex'; m.dex.state = 'idle'; m.dex.face = player.pos; m.peds.push(m.dex);
  m.wardens = []; for (const [dx, dz] of [[-4, 0.5], [-2.5, -0.8], [3, -0.6], [4.5, 0.8], [-5, 3], [5.5, 3.2]]) { const w = spawnPed('vee', L.x + dx, L.z + dz, pick(LOOKS.wardens)); w.state = 'idle'; w.face = player.pos; m.wardens.push(w); m.peds.push(w); }
  cam.tx = L.x; cam.tz = L.z + 2; story.camFocus = { pos: new THREE.Vector3(L.x, 0, L.z + 1.5) }; story.zoom = 14; fade(false); m.intro = true; m.t = 0;
  cineSay(['<b>Dex:</b> Wardens! Listen up. This is Moose. We grew up on the same block. He\'s with us now.', '<b>Warden:</b> Any friend of Dex is a friend of ours.',
    '<b>Dex:</b> There\'s always work here, Moose. Vipers to push out, their money to take. Do it with us and the crew will respect you.', '<b>Dex:</b> And when the Vipers corner you, call. The more the crew respects you, the more of us show up.']);
}
// ---- the Wardens: Moose's gang after Mission 8. G starts a gang mission (G again: a different one), H calls Wardens to fight at your side
MISSIONS.push({
  title: 'Mission 9: The Van', reward: 15000, retry: true, manual: true, only: 1,
  start(m) {
    m.objs = []; m.peds = []; m.guards = [];
    for (const c of crew) { c.call = null; c.escortT = 0; c.cuffed = false; } if (player.car && player !== SMALL) { player.car = null; }
    resetStory(); story.noCops = true; story.lockSwitch = true; story.allow = 1; state.heat = 0; callOffCops(); viperEnd();
    setPlayer(SMALL); state.hp = 100; if (player.car) { const v = player.car; v.speed = 0; v.mode = 'parked'; v.driverSeat = null; player.car = null; player.setVisible(true); }
    story.lock = true; m.phase = 'brief'; m.t = 0; m9Brief(m);
  },
  tick(m, dt) {
    m.t += dt; const subsDone = subT <= 0 && subQ.length === 0;
    switch (m.phase) {
      case 'brief': { m.obj = 'A stranger in a suit walks up...'; if (m.kade) faceTo(player, m.kade.pos);
        if (subsDone && m.t > 2) { story.lock = false; m.kade.state = 'goto'; m.kade.goal = { x: m.kade.pos.x + 14, z: m.kade.pos.z + 6 }; m.kade.gotoSp = 2; setTimeout(() => { if (m.kade && peds.includes(m.kade)) removePed(m.kade); m.kade = null; }, 6000);
          const v = m.van = armoredVan(30 + 12, -60 - LANE, -Math.PI / 2); m.objs.push(v); m.vs = {}; m.phase = 'van'; m.t = 0; } break; }
      case 'van': { const v = m.van; vanDrive(v, m.vs, dt); if (m.hit) m.vs.fast = true; if (v.hp < v.maxHp) m.hit = true;
        const pct = Math.round(100 * (v.hp - v.maxHp * 0.45) / (v.maxHp * 0.55));
        m.obj = `Stop the armored van (green marker): ram it or shoot it until it stalls. Armor <span class="hl">${Math.max(0, pct)}%</span>`; setMarker(v.pos.x, v.pos.z, 2.8, 0x6aff8a);
        if (v.hp <= v.maxHp * 0.45) { vanStall(v, m.guards).forEach(g => m.peds.push(g)); m.phase = 'grab'; say(['<b>Rico:</b> It stalled! Now grab it before they call it in.']); }
        break; }
      case 'grab': { const v = m.van; m.obj = 'Take the van (E). The guards will shoot.'; setMarker(v.pos.x, v.pos.z, 2.8, 0x6aff8a);
        if (player.car === v) { clearMarker(); story.noCops = false; addHeat(0, STAR_AT[2]); m.phase = 'heat'; m.t = 0; say(['<b>Rico:</b> Got it! Every cop in the city is coming. Lose them.']); } break; }
      case 'heat': { const v = m.van, s2 = stars();
        m.obj = player.car !== v ? 'Get back in the van!' : s2 ? `Lose the cops! (${s2} star${s2 > 1 ? 's' : ''}) The van is slow, use the alleys and side streets.` : 'Clear!';
        if (player.car !== v) setMarker(v.pos.x, v.pos.z, 2.8, 0x6aff8a); else clearMarker();
        if (!s2 && player.car === v && m.t > 3) { m.phase = 'deliver'; say(['<b>Rico:</b> Lost them. Now, Kade\'s parking lot.']); } break; }
      case 'deliver': { const v = m.van, s2 = stars();
        if (s2) { m.phase = 'heat'; break; }
        m.obj = player.car === v ? 'Bring the van to Kade at the big parking lot (yellow marker).' : 'Get back in the van!'; setMarker(player.car === v ? KADE.x : v.pos.x, player.car === v ? KADE.z : v.pos.z, player.car === v ? 4 : 2.8);
        if (player.car === v && dist2(v.pos, KADE) < 7 && Math.abs(v.speed) < 4) { clearMarker(); v.speed = 0; m.phase = 'paid'; m.t = 0; story.lock = true; story.noCops = true;
          kadeMeet(m, ['<b>Kade:</b> Every dollar still inside. Not bad, kid. Not bad at all.', '<b>Kade:</b> Here\'s your cut. When you want real work, my jobs are on your list now. They pay better. They\'re also harder.', '<b>Rico:</b> Harder? Good. I was getting bored.']); }
        break; }
      case 'paid': { m.obj = 'Getting paid...'; if (m.kade) { m.kade.face = player.pos; } if (subsDone && m.t > 2) pass(); break; }
    }
  },
  done(m) { resetStory(); for (const p of m.peds) if (peds.includes(p)) removePed(p); for (const v of m.objs) { if (v === player.car) { v.special = false; v.tough = false; } else if (v.alive) v.remove(); }
    addBossJobs(true); toast('Kade\'s jobs unlocked', 'Press 2 twice as Rico: the BOSS jobs pay more and are harder'); },
  cleanup(m) { resetStory(); state.heat = 0; callOffCops(); for (const p of m.peds) if (peds.includes(p)) removePed(p); for (const v of m.objs) if (v.alive) { if (v === player.car) { player.car = null; player.setVisible(true); } v.remove(); } },
});
// ---- Mission 10 (Reyes): a foot chase, Officer Tate steps in, and the cops who hate Cross
const M10 = { start: { x: -114, z: -127.5 }, car: { x: -66, z: -124.7 }, door: { x: -66, z: -127.6 }, tate: { x: -61, z: -133 }, cruiser: { x: -84, z: -124.7 } };
MISSIONS.push({
  title: 'Mission 10: Thin Blue Line', reward: 7000, retry: true, trigger: 'm10', only: 2,
  start(m) {
    m.objs = []; m.peds = [];
    for (const c of crew) { c.call = null; c.escortT = 0; c.cuffed = false; }
    resetStory(); story.noCops = true; story.lockSwitch = true; story.allow = 2; story.noBust = true; state.heat = 0; callOffCops(); viperEnd();
    setPlayer(COP); state.hp = 100; if (player.car) { const v = player.car; v.speed = 0; v.mode = 'parked'; v.driverSeat = null; player.car = null; player.setVisible(true); }
    player.pos.set(PLACES.m10.x, 0, PLACES.m10.z); player.angle = Math.PI / 2;
    for (const o of [...vehicles]) if (!o.driverSeat && o.mode === 'parked' && (dist2(o.pos, M10.car) < 6 || dist2(o.pos, M10.cruiser) < 6)) o.remove();
    const getaway = m.getaway = new Vehicle('sedan', M10.car.x, M10.car.z, Math.PI / 2, 'parked'); getaway.special = true; m.objs.push(getaway);
    const cr = m.crim = spawnPed('vee', M10.start.x, M10.start.z, LOOKS.gang[0]); cr.name = 'Suspect'; cr.state = 'idle'; cr.face = player.pos; m.peds.push(cr);
    m.phase = 'call'; m.t = 0; story.lock = true;
    say(['<b>Dispatch:</b> Officer Reyes, a corner store was just robbed one block east of the station. Suspect is on foot, red jacket.', '<b>Officer Reyes:</b> I see him. Stop! Police!']);
  },
  tick(m, dt) {
    m.t += dt; const subsDone = subT <= 0 && subQ.length === 0, cr = m.crim;
    switch (m.phase) {
      case 'call': { m.obj = 'Dispatch is calling...'; faceTo(player, cr.pos); if (subsDone && m.t > 1) { story.lock = false; m.phase = 'chase'; m.t = 0; } break; }
      case 'chase': { // he always stays a step ahead and makes for his car
        const d = dist2(player.pos, cr.pos); cr.state = 'goto'; cr.goal = { x: M10.door.x, z: M10.door.z }; cr.gotoSp = d < 6 ? 7.5 : 5.2; cr.face = null;
        m.obj = 'Chase the robbery suspect (red marker)!'; setMarker(cr.pos.x, cr.pos.z, 1.4, 0xff4040);
        if (dist2(cr.pos, M10.door) < 1.2) { clearMarker(); m.phase = 'tackle'; m.t = 0; story.lock = true; cr.state = 'idle'; cr.face = { x: M10.car.x, z: M10.car.z };
          const t = m.tate = spawnPed('vee', M10.tate.x, M10.tate.z, LOOKS.cop[0]); t.name = 'Officer Tate'; t.state = 'idle'; m.peds.push(t);
          const D = M10.door, rx = clamp(player.pos.x, D.x - 9, D.x - 3), rz = D.z;
          cinema({ mus: 'plan', at: D, wideAng: 0.4, wideR: 9, who: { 'Officer Tate': 'tate', 'Officer Reyes': 'reyes' }, hideCars: [],
            cast: { suspect: { x: D.x, z: D.z, ang: 0, anim: 'idle', look2: 'tate' }, tate: { x: D.x + 4.5, z: D.z - 4, ang: -0.8 }, reyes: { x: rx, z: rz, ang: Math.PI / 2, anim: 'idle', look2: 'suspect' } },
            steps: [{ shot: 'wide', d: 0.5, m: { tate: [D.x + 0.95, D.z + 0.2, true] }, wait: false },
              { a: { suspect: 'idle' }, f: { suspect: 'surprised' }, on: 'suspect', shot: 'close', d: 0.9 },
              { f: { tate: 'determined' }, on: 'tate', shot: 'low', d: 0.6, m: { tate: [D.x + 0.95, D.z + 0.2, true] } },
              { a: { suspect: 'guard', tate: 'guard' }, l: { tate: 'suspect' }, f: { suspect: 'angry' }, fight: ['suspect', 'tate'], orbit: 1.2, shot: 'action', d: 0.9 },
              { a: { suspect: 'punch' }, d: 0.55 }, { a: { suspect: 'guard', tate: 'punch' }, d: 0.3 }, { a: { suspect: 'hit', tate: 'guard' }, f: { suspect: 'hurt' }, d: 0.5 },
              { a: { tate: 'kick' }, d: 0.3 }, { a: { suspect: 'fall', tate: 'guard' }, d: 1.0 }, { a: { suspect: 'down', tate: 'idle' }, d: 0.4 },
              { s: '<b>Officer Tate:</b> Going somewhere? Not today.', a: { tate: 'point' }, f: { tate: 'smirk' }, on: 'tate', shot: 'low' },
              { m: { reyes: [D.x - 1.7, D.z + 1.2] }, l: { reyes: 'tate', tate: 'reyes' }, a: { tate: 'idle' }, shot: 'two', on: 'reyes', to: 'tate', d: 0.4 },
              { s: '<b>Officer Reyes:</b> Nice tackle. I owe you one.', f: { reyes: 'happy' } },
              { s: '<b>Officer Tate:</b> Tate. Officer Tate. Help me get him to the station?', a: { tate: 'talk' }, f: { tate: 'happy' } },
              { a: { reyes: 'nod' }, on: 'reyes', shot: 'close', d: 1.0 }] },
            () => { if (mission !== m) return; cr.pos.set(D.x, 0, D.z); cr.down = true; cr.downT = 0; cr.fallDir = -1; cr.state = 'down'; m.down = true;
              t.pos.set(D.x + 0.95, 0, D.z + 0.2); t.face = cr.pos; player.pos.set(D.x - 1.7, 0, D.z + 1.2); story.lock = false; m.phase = 'cuff'; }); }
        break; }
      case 'tackle': { const t = m.tate; m.obj = '...';
        if (!m.down && dist2(t.pos, cr.pos) < 1.3) { m.down = true; t.punchT = PUNCH_T; sfx.thud(); sfx.punch(); shake(0.25, 0.3); cr.down = true; cr.downT = 0; cr.fallDir = -1; cr.state = 'down'; t.state = 'idle'; t.face = cr.pos;
          say(['<b>Officer Tate:</b> Going somewhere? Not today.', '<b>Officer Reyes:</b> Nice tackle. I owe you one.', '<b>Officer Tate:</b> Tate. Officer Tate. Help me get him to the station?']); }
        if (m.down) { cr.downT = 0; if (subsDone && m.t > 2) { story.lock = false; m.phase = 'cuff'; } }
        break; }
      case 'cuff': { cr.downT = 0; m.obj = 'Cuff the suspect (walk up to him and press F).'; setMarker(cr.pos.x, cr.pos.z, 1.3, 0x6ab8ff);
        const near = dist2(player.pos, cr.pos) < 2; if (near) story.prompt = 'Press <span class="key">F</span> to cuff him';
        story.onF = near ? () => { story.onF = null; story.prompt = ''; clearMarker(); sfx.beep(); cr.standUp(); cr.down = false; cr.state = 'idle'; m.phase = 'tocar'; m.t = 0;
          const v = m.cruiser = new Vehicle('police', M10.cruiser.x, M10.cruiser.z, Math.PI / 2, 'parked'); v.special = true; m.objs.push(v);
          say(['<b>Officer Tate:</b> My partner dropped me off. Is that your cruiser? I\'ll put him in the back.']); return true; } : null;
        break; }
      case 'tocar': { const v = m.cruiser, t = m.tate;
        if (cr && peds.includes(cr)) { cr.state = 'goto'; cr.goal = { x: v.pos.x - 1, z: v.pos.z - 2.6 }; cr.gotoSp = 2.4; }
        if (t && peds.includes(t)) { t.state = 'goto'; t.goal = { x: v.pos.x + 0.6, z: v.pos.z - 2.6 }; t.gotoSp = 2.4; }
        m.obj = 'Get in your patrol car (E). Tate brings the suspect.'; setMarker(v.pos.x, v.pos.z, 2.2, 0x6ab8ff);
        if (player.car === v) { clearMarker(); sfx.door(); removePed(cr); m.crim = null; removePed(t); m.tate = null; m.phase = 'drive'; m.t = 0; say(['<b>Officer Tate:</b> Station\'s right back there. Funny, Cross never sends anyone to these calls.']); }
        break; }
      case 'drive': { const v = m.cruiser, P = PLACES.police; if (!v.alive || v.burnT > 0) return fail('The patrol car was wrecked.');
        m.obj = player.car === v ? 'Take the suspect to the police station (blue marker).' : 'Get back in the patrol car.'; setMarker(player.car === v ? P.x : v.pos.x, player.car === v ? P.z + 3 : v.pos.z, 3, 0x6ab8ff);
        if (player.car === v && dist2(v.pos, { x: P.x, z: P.z + 3 }) < 8 && Math.abs(v.speed) < 4) { clearMarker(); m.phase = 'talk'; m.t = 0; story.lock = true; fade(true); setTimeout(() => { if (mission === m) m10Talk(m); }, 700); }
        break; }
      case 'talk': { m.obj = 'Behind the station'; if (m.tate) { m.tate.face = player.pos; faceTo(player, m.tate.pos); } if (m.talked && subsDone && !CINE.on) pass(); break; }
    }
  },
  done(m) { resetStory(); state.bribe = state.bribe || 0; for (const p of m.peds) if (peds.includes(p)) removePed(p); for (const v of m.objs) if (v.alive && v !== player.car) v.remove(); else v.special = false;
    toast('Tate\'s list unlocked', 'As Reyes, press E at the police station door to pay the cops who hate Cross'); },
  cleanup(m) { resetStory(); for (const p of m.peds) if (peds.includes(p)) removePed(p); for (const v of m.objs) if (v.alive) { if (v === player.car) { player.car = null; player.setVisible(true); } v.remove(); } },
});
function m10Talk(m) {
  const P = PLACES.police; if (player.car) { const v = player.car; v.speed = 0; v.mode = 'parked'; v.driverSeat = null; player.car = null; player.setVisible(true); v.pos.set(P.x + 8, 0, P.z + 6); v.angle = Math.PI / 2; v.render(); }
  player.pos.set(P.x - 1.2, 0, P.z + 2.5); m.tate = spawnPed('vee', P.x + 1.2, P.z + 2.5, LOOKS.cop[0]); m.tate.name = 'Officer Tate'; m.tate.state = 'idle'; m.tate.face = player.pos; m.peds.push(m.tate);
  cam.tx = P.x; cam.tz = P.z + 2.5; story.camFocus = { pos: new THREE.Vector3(P.x, 0, P.z + 2.5) }; story.zoom = 14; fade(false); m.t = 0;
  const T = '<b>Officer Tate:</b> ', R = '<b>Officer Reyes:</b> ';
  cinema({ mus: 'plan', at: { x: P.x, z: P.z + 2.5 }, wideAng: 0.2, wideR: 8, who: { 'Officer Tate': 'tate', 'Officer Reyes': 'reyes' },
    cast: { reyes: { x: P.x - 1.1, z: P.z + 3, ang: Math.PI / 2, look2: 'tate' }, tate: { x: P.x + 1.1, z: P.z + 3, ang: -Math.PI / 2, look2: 'reyes' } },
    steps: [{ shot: 'wide', d: 1.4 },
      { s: T + 'Booked. You know what the sergeant said when I made my last big bust? Paperwork error. Suspect released.', a: { tate: 'shrug' }, f: { tate: 'sad' }, shot: 'close' },
      { s: R + 'Cross.', f: { reyes: 'angry' }, a: { reyes: 'cross' }, shot: 'ecu' },
      { s: T + 'Cross. He took my narcotics badge because I got too close to his friends. The Vipers.', a: { tate: 'angry' }, f: { tate: 'angry' }, shot: 'ots' },
      { s: R + 'Then we want the same man behind bars.', a: { reyes: 'point' }, f: { reyes: 'determined' }, shot: 'low' },
      { s: T + 'You\'re not alone, Reyes. Half this station hates him. He takes the money, they take the blame.', a: { tate: 'talk', reyes: 'idle' }, f: { tate: 'determined', reyes: 'neutral' }, shot: 'two' },
      { s: T + 'And most of them are broke. Put some cash in the right pockets, and they\'ll look the other way when your friends run past.', a: { tate: 'think' }, f: { tate: 'smirk' }, shot: 'close' },
      { s: R + 'Moose and Rico.', a: { reyes: 'think' }, f: { reyes: 'worried' }, shot: 'close' },
      { s: T + 'I don\'t know those names. The more you pay, the less anybody else will know them either.', a: { tate: 'talk', reyes: 'idle' }, f: { tate: 'laugh', reyes: 'smirk' }, shot: 'ots' },
      { a: { tate: 'shake', reyes: 'shake' }, f: { tate: 'happy', reyes: 'happy' }, shot: 'two', d: 1.8 }] },
    () => { if (mission === m) { m.talked = true; m.t = 9; } });
}
// ---- Mission 11 (Rico): Kade's next job is on the water, so Rico takes the motorboat license test
/* the course: straight line, slalom, a narrow channel, then back to the slip. Red and green buoys mark each gate */
const LIC_STAGES = [
  { name: 'Straight line', gates: [[38.2, 238], [38.2, 254], [38.2, 270]], w: 3.2 },
  { name: 'Turning', gates: [[54, 284], [70, 272], [86, 284], [102, 272]], w: 3 },
  { name: 'The channel', gates: [[118, 292], [100, 304], [80, 304], [60, 304], [40, 304], [20, 304]], w: 3.6, channel: true },
  { name: 'Back to the pier', gates: [[2, 290], [2, 266], [6, 242]], w: 3.2 },
];
const LIC_LINES = [
  ['<b>Instructor Marlow:</b> Stage one. Straight through the gates. Red buoys on your left, green on your right. Easy on the throttle.'],
  ['<b>Instructor Marlow:</b> Stage two, turning. Weave through the gates. Ease off before you turn. Boats slide, they don\'t grip.'],
  ['<b>Instructor Marlow:</b> Stage three, the channel. Round the far buoy, then stay between the yellow lines. Every buoy you touch is a fault.'],
  ['<b>Instructor Marlow:</b> Last part. Bring her home, and stop gently in the slip next to the pier.'],
];
let marinaBoat = null;
function marinaTick() { /* once Rico has his license a boat waits at the marina pier */
  if (!state.boatLicense || (mission && mission.def.boat)) return;
  if (marinaBoat && (!vehicles.includes(marinaBoat) || !marinaBoat.alive)) marinaBoat = null;
  if (!marinaBoat) { if (dist2(player.pos, MARINA.slip) < 90) { marinaBoat = new Vehicle('boat', MARINA.slip.x, MARINA.slip.z, 0, 'parked'); marinaBoat.special = true; } return; }
  if (player.car !== marinaBoat && !marinaBoat.driverSeat && dist2(player.pos, marinaBoat.pos) > 120 && dist2(marinaBoat.pos, MARINA.slip) > 4) { marinaBoat.pos.set(MARINA.slip.x, 0, MARINA.slip.z); marinaBoat.angle = 0; marinaBoat.speed = 0; marinaBoat.hp = marinaBoat.maxHp; }
}
function buoy(x, z, col) {
  const g = new THREE.Group(), m = lam(col, { emissive: col, emissiveIntensity: 0.25 });
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.9, 10), m); b.position.y = 0.35; g.add(b);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.14, 10), lam(0xf4f4f4)); band.position.y = 0.55; g.add(band);
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.5, 8), m); top.position.y = 1.05; g.add(top);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.position.set(x, -1.6, z); scene.add(g);
  return { g, x, z, hitT: 0 };
}
function licBuild(m) { /* lay the buoys out; gates get a red and a green buoy, the channel gets two yellow lines */
  m.gates = []; m.buoys = []; let px = MARINA.slip.x, pz = MARINA.slip.z;
  LIC_STAGES.forEach((st, si) => st.gates.forEach(([x, z], gi) => {
    const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz) || 1, nx = dz / d, nz = -dx / d; px = x; pz = z;
    const inChan = st.channel && gi > 0; m.gates.push({ x, z, w: st.w, stage: si, first: gi === 0 });
    if (!inChan) { m.buoys.push(buoy(x + nx * st.w, z + nz * st.w, 0xd82a2a), buoy(x - nx * st.w, z - nz * st.w, 0x2ab84a)); }
  }));
  for (let x = 106; x >= 22; x -= 6) for (const sz of [-1, 1]) m.buoys.push(buoy(x, 304 + sz * 4.3, 0xf2c218));
}
function licClear(m) { for (const b of m.buoys || []) scene.remove(b.g); m.buoys = []; }
MISSIONS.push({
  title: 'Mission 11: Sea Legs', reward: 3000, retry: true, trigger: 'm11', only: 1, boat: true,
  start(m) {
    m.objs = []; m.peds = [];
    for (const c of crew) { c.call = null; c.escortT = 0; c.cuffed = false; }
    resetStory(); story.noCops = true; story.lockSwitch = true; story.allow = 1; story.noBust = true; state.heat = 0; callOffCops(); viperEnd();
    setPlayer(SMALL); state.hp = 100; if (player.car) { const v = player.car; v.speed = 0; v.mode = 'parked'; v.driverSeat = null; player.car = null; player.setVisible(true); }
    player.pos.set(PIER.x, 0, PIER.z0 - 3); player.angle = 0;
    if (marinaBoat) { if (vehicles.includes(marinaBoat)) marinaBoat.remove(); marinaBoat = null; }
    for (const o of [...vehicles]) if (o.boat) o.remove();
    const b = m.boat = new Vehicle('boat', MARINA.slip.x, MARINA.slip.z, 0, 'parked'); b.special = true; m.objs.push(b);
    const ins = m.ins = spawnPed('vee', PIER.x + 0.7, PIER.z0 + 2.5, LOOKS.marlow); ins.name = 'Instructor Marlow'; ins.state = 'idle'; ins.face = player.pos; m.peds.push(ins);
    licBuild(m); m.phase = 'call'; m.t = 0; m.faults = 0; m.gi = 0; m.stage = -1; story.lock = true;
    cam.tx = PIER.x; cam.tz = PIER.z0 + 4;
    const X = PIER.x, Z = PIER.z0;
    cinema({ mus: 'plan', at: { x: X, z: Z }, wideAng: 2.3, wideR: 8, who: { 'Instructor Marlow': 'marlow' }, cast: { rico: { x: X, z: Z - 2.4, ang: 0, anim: 'phone' }, marlow: { x: X + 0.4, z: Z + 6, ang: Math.PI, look2: 'rico' } },
      steps: [{ shot: 'wide', d: 1.6 },
        { s: '<b>Kade:</b> (phone) My next job is on the water, kid. And you can\'t drive a boat.', on: 'rico', shot: 'close', f: { rico: 'neutral' } },
        { s: '<b>Rico:</b> I can drive anything.', a: { rico: 'phone' }, f: { rico: 'smirk' }, shot: 'ecu' },
        { s: '<b>Kade:</b> (phone) Not on my water without a license. I paid for your test at the marina. Pass it.', on: 'rico', shot: 'low', f: { rico: 'surprised' } },
        { a: { rico: 'idle' }, f: { rico: 'neutral' }, l: { rico: 'marlow' }, m: { marlow: [X, Z - 0.9] }, shot: 'two', on: 'marlow', to: 'rico', d: 0.5 },
        { a: { marlow: 'wave' }, f: { marlow: 'happy' }, d: 1.1, shot: 'ots', on: 'marlow', to: 'rico' },
        { s: '<b>Instructor Marlow:</b> You must be Rico. I\'m Marlow. Get in the boat and let\'s see what you\'ve got.', a: { marlow: 'talk' }, shot: 'close' },
        { a: { rico: 'nod' }, f: { rico: 'smirk' }, on: 'rico', shot: 'close', d: 1.3 }] },
      () => { if (mission !== m) return; ins.pos.set(X + 0.8, 0, Z + 1); player.pos.set(X, 0, Z - 2.4); m.t = 9; });
  },
  tick(m, dt) {
    m.t += dt; const subsDone = subT <= 0 && subQ.length === 0, b = m.boat, ins = m.ins;
    for (const q of m.buoys) q.g.position.y = -1.6 + Math.sin(now * 2 + q.x * 0.7) * 0.06;
    if (!b.alive || b.burnT > 0) return fail('You wrecked the school\'s boat.');
    switch (m.phase) {
      case 'call': { m.obj = 'At the marina'; if (subsDone && m.t > 1) { story.lock = false; m.phase = 'board'; } break; }
      case 'board': {
        if (ins && peds.includes(ins)) { ins.state = 'goto'; ins.goal = { x: PIER.x - 0.9, z: MARINA.slip.z + 2.2 }; ins.gotoSp = 2.6; }
        m.obj = 'Get in the boat at the end of the pier (E).'; setMarker(b.pos.x, b.pos.z, 2.4); ringM.position.y = -1.45;
        if (player.car === b) { clearMarker(); sfx.door(); if (ins) { removePed(ins); m.ins = null; } b.guest = true; story.noExit = true; m.phase = 'course'; m.t = 0; m.clock = 0; licNextStage(m); }
        break; }
      case 'course': {
        m.clock += dt; const g = m.gates[m.gi], st = LIC_STAGES[g.stage], left = Math.max(0, 240 - m.clock);
        licBuoys(m, b, dt); if (m.faults > 3) return fail('Four buoys hit. Marlow fails the test.'); if (left <= 0) return fail('Too slow. The test is over.');
        const inStage = m.gates.filter(q => q.stage === g.stage), k = inStage.indexOf(g) + 1;
        m.obj = `Stage ${g.stage + 1}/4: ${st.name} · gate ${k}/${inStage.length} · faults ${m.faults}/3 · ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
        setMarker(g.x, g.z, g.w, 0xffcc33); ringM.position.y = -1.45;
        if (dist2(b.pos, g) < g.w + 0.4) { sfx.beep(); m.gi++; if (m.gi >= m.gates.length) { m.phase = 'dock'; say(LIC_LINES[3]); } else if (m.gates[m.gi].first) licNextStage(m); }
        break; }
      case 'dock': {
        m.clock += dt; licBuoys(m, b, dt); const S = MARINA.slip, d = dist2(b.pos, S);
        m.obj = `Stop gently in the slip by the pier (green ring) · faults ${m.faults}/3`; setMarker(S.x, S.z, 2.6, 0x3aff7a); ringM.position.y = -1.45;
        if (m.faults > 3) return fail('Four buoys hit. Marlow fails the test.');
        if (d < 2.6 && Math.abs(b.speed) < 1.6) { clearMarker(); b.speed = 0; b.pos.x = S.x; story.lock = true; m.phase = 'result'; m.t = 0; licResult(m); }
        else if (d < 4 && Math.abs(b.speed) > 6 && !(m.fastT > now)) { m.fastT = now + 5; toast('Too fast!', 'Slow right down before the slip'); }
        break; }
      case 'result': { m.obj = 'Test results'; b.speed = 0; if (m.cineDone && !CINE.on && m.t > 0.5) pass(); break; }
    }
  },
  done(m) { resetStory(); licClear(m); state.boatLicense = true; for (const p of m.peds) if (peds.includes(p)) removePed(p);
    const b = m.boat; if (b && b.alive) { b.guest = false; b.special = true; marinaBoat = b; }
    toast('Boat license earned', 'As Rico, take the boat at the marina pier any time'); },
  cleanup(m) { resetStory(); licClear(m); for (const p of m.peds) if (peds.includes(p)) removePed(p);
    for (const v of m.objs) { if (v === player.car) { player.car = null; player.setVisible(true); player.pos.set(MARINA.walk.x, 0, MARINA.walk.z); } if (vehicles.includes(v)) v.remove(); } },
});
function licNextStage(m) { m.stage = m.gates[m.gi].stage; say(LIC_LINES[m.stage]); big('STAGE ' + (m.stage + 1), 'passed', LIC_STAGES[m.stage].name, 2); }
function licBuoys(m, b) { /* bow and stern bump buoys: each touch is a fault */
  const s = Math.sin(b.angle), c = Math.cos(b.angle);
  for (const q of m.buoys) for (const off of [1.7, -1.5]) {
    const px = b.pos.x + s * off, pz = b.pos.z + c * off, dx = px - q.x, dz = pz - q.z, d = Math.hypot(dx, dz), R = 1.45;
    if (d < R && d > 1e-3) { b.pos.x += dx / d * (R - d); b.pos.z += dz / d * (R - d); b.speed *= 0.6;
      if (now > q.hitT) { q.hitT = now + 2; m.faults++; sfx.thud(); shake(0.15, 0.2); toast('Buoy hit!', `Fault ${m.faults} of 3 allowed`); if (m.faults === 1) say(['<b>Instructor Marlow:</b> Careful! That\'s a fault.']); else if (m.faults === 3) say(['<b>Instructor Marlow:</b> One more and you fail.']); } }
  }
}
function licResult(m) {
  const t = Math.round(m.clock), grade = m.faults === 0 ? ['<b>Instructor Marlow:</b> Not a single buoy. I don\'t see that very often.'] : m.faults === 1 ? ['<b>Instructor Marlow:</b> One fault. Clean enough.'] : ['<b>Instructor Marlow:</b> You touched too many buoys, but you made it. Barely.'];
  big('LICENSE TEST PASSED', 'passed', `Time ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} · faults ${m.faults}`, 3.5);
  const X = MARINA.walk.x, Z = MARINA.slip.z, mood = m.faults === 0 ? 'happy' : m.faults === 1 ? 'neutral' : 'worried';
  setTimeout(() => { if (mission !== m) return; const b = m.boat; if (player.car === b) { player.car = null; b.driverSeat = null; b.mode = 'parked'; b.guest = false; b.speed = 0; player.setVisible(true); story.noExit = false; } player.pos.set(X, 0, Z - 1.2); player.angle = 0;
    cinema({ mus: 'happy', at: { x: X, z: Z }, wideAng: -2.2, wideR: 8, who: { 'Instructor Marlow': 'marlow' }, cast: { rico: { x: X, z: Z - 1.2, ang: 0, look2: 'marlow' }, marlow: { x: X, z: Z + 1.1, ang: Math.PI, look2: 'rico' } },
      steps: [{ shot: 'wide', d: 1.4 },
        { s: grade[0], f: { marlow: mood }, a: { marlow: m.faults > 1 ? 'shrug' : 'talk' }, shot: 'close' },
        { s: '<b>Instructor Marlow:</b> Congratulations. Here\'s your motorboat license. Try not to sink anything.', a: { marlow: 'handout' }, f: { marlow: 'happy' }, shot: 'two', do: S => { S.cast.marlow.card = true; } },
        { a: { rico: 'shake', marlow: 'shake' }, f: { rico: 'happy' }, shot: 'ots', on: 'rico', to: 'marlow', d: 1.4 },
        { s: '<b>Rico:</b> Told you. I can drive anything.', a: { rico: 'fistpump', marlow: 'cross' }, f: { rico: 'laugh', marlow: 'smirk' }, shot: 'low' },
        { s: '<b>Kade:</b> (phone) I heard. Good. Keep your phone on, kid. Next time you\'re on the water, you\'re working for me.', a: { rico: 'phone' }, f: { rico: 'smirk' }, on: 'rico', shot: 'close' },
        { a: { rico: 'idle' }, shot: 'wide', d: 1.5 }] }, () => { if (mission === m) { m.cineDone = true; m.t = 0; } }); }, 1200);
}
// ---- Mission 12 (Rico): sneak onto the container ship at night, search the red-striped containers for Kade's case
const M12_JUNK = ['Empty. Just dust and pallets.', 'Washing machines.', 'Car tires. Hundreds of them.', 'Bags of rice.', 'Boxes of plastic toys.', 'Flat-pack furniture.', 'Rolls of carpet.'];
const M12_MISS = ['<b>Rico:</b> (whispering) Not this one.', '<b>Rico:</b> (whispering) Nothing. Next.', '<b>Rico:</b> (whispering) Come on, where is it?', '<b>Rico:</b> (whispering) Junk. Keep moving.'];
const M12_ROUTES = () => { const S = SHIP; return [
  [{ x: S.x1 - 4, z: S.z0 + 1.5 }, { x: S.x0 + 16, z: S.z0 + 1.5 }],
  [{ x: S.x0 + 16, z: S.cz - 2.6 }, { x: S.x1 - 4, z: S.cz - 2.6 }],
  [{ x: S.x1 - 4, z: S.cz + 2.6 }, { x: S.x0 + 16, z: S.cz + 2.6 }],
  [{ x: S.x0 + 43.6, z: S.z0 + 1.6 }, { x: S.x0 + 43.6, z: S.z1 - 2.3 }, { x: S.x0 + 64, z: S.z1 - 2.3 }, { x: S.x0 + 43.6, z: S.z1 - 2.3 }, { x: S.x0 + 18, z: S.z1 - 2.3 }]]; };
function shipCone(m) {
  const grp = new THREE.Group(); const mesh = new THREE.Mesh(new THREE.CircleGeometry(8, 18, -0.6, 1.2), new THREE.MeshBasicMaterial({ color: 0xffd040, transparent: true, opacity: 0.25, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2; grp.add(mesh); scene.add(grp); m.cones.push(grp); return grp;
}
function shipDoorsReset() { for (const c of SHIP.cont) { c.open = false; c.searched = false; c.door.rotation.y = 0; } }
function onShip(p) { return p.x > SHIP.x0 - 1 && p.x < SHIP.x1 + 1 && p.z > SHIP.z0 - 1 && p.z < SHIP.z1 + 1; }
function m12Alarm(m, why) {
  if (m.alarm) return; m.alarm = true; m.alarmed = true; m.copT = 4;
  big('SPOTTED', 'wasted', why, 2); tone(880, 0.25, 'square', 0.05); tone(660, 0.25, 'square', 0.05, 0, 0.27); bark('thug', 'shout', player.pos, 1, 0);
  addHeat(0, STAR_AT[2]); toast('The guards called the harbor police', 'Get to your boat and lose them');
  for (const g of m.guards) { if (g.cone) g.cone.visible = false; if (!g.down) { g.state = 'hostile'; g.armed = true; } }
}
function m12Guards(m, dt) {
  const near = dist2(player.pos, { x: (SHIP.x0 + SHIP.x1) / 2, z: SHIP.cz }) < 75;
  for (const g of m.guards) {
    if (!peds.includes(g)) continue;
    if (g.down || m.alarm || !near) { g.cone.visible = false; if (g.down || m.alarm) continue; }
    if (g.state === 'idle') { g.wait -= dt; if (g.wait <= 0) { g.ri = (g.ri + 1) % g.route.length; g.goal = g.route[g.ri]; g.state = 'goto'; g.gotoSp = 1.6; g.wait = rand(1.4, 2.8); g.face = null; } }
    else if (g.state !== 'goto') g.state = 'idle';
    if (g.state === 'idle') g.angle += g.heardUntil > now ? angDiff(g.angle, g.heardAng) * Math.min(1, dt * 9) : Math.sin(now * 1.3 + g.ri) * 0.6 * dt;
    if (!near) continue;
    const P = player.car ? player.car.pos : player.pos, dx = P.x - g.pos.x, dz = P.z - g.pos.z, d = Math.hypot(dx, dz), ang = Math.abs(angDiff(g.angle, Math.atan2(dx, dz)));
    const sees = !player.car && d < 8 && ang < 0.6 && !segBlocked(g.pos.x, g.pos.z, P.x, P.z);
    const body = m.guards.find(o => o !== g && o.down && peds.includes(o) && Math.hypot(o.pos.x - g.pos.x, o.pos.z - g.pos.z) < 8 && Math.abs(angDiff(g.angle, Math.atan2(o.pos.x - g.pos.x, o.pos.z - g.pos.z))) < 0.6 && !segBlocked(g.pos.x, g.pos.z, o.pos.x, o.pos.z));
    g.bodyT = body ? (g.bodyT || 0) + dt : Math.max(0, (g.bodyT || 0) - dt * 0.5);
    g.sus = clamp(g.sus + (sees ? dt * (2.4 - d * 0.18) : -dt * 0.4) + heard(g, d, dt), 0, 1);
    g.cone.visible = true; g.cone.position.set(g.pos.x, 0.06, g.pos.z); g.cone.rotation.y = g.angle - Math.PI / 2;
    g.cone.children[0].material.color.setRGB(1, 0.85 - g.sus * 0.85, 0.2 - g.sus * 0.2); g.cone.children[0].material.opacity = 0.25 + g.sus * 0.3;
    if (g.bodyT > 0.6) return m12Alarm(m, 'A guard found a knocked-out body');
    if (g.sus >= 1) return m12Alarm(m, 'A guard saw Rico');
  }
}
function pboatSpawn(m, i) {
  const S = SHIP, x = i ? S.x1 + 40 : S.x0 - 30, z = i ? S.z1 + 30 : S.z0 - 22;
  const v = new Vehicle('boat', x, z, i ? -Math.PI * 0.75 : Math.PI * 0.6, 'pboat'); v.special = true; v.siren = true; v.driver = true; v.guest = true; v.hp = v.maxHp = 220;
  v.parts.paint.color.setHex(0x1a2a6a);
  const bar = [0xff2a2a, 0x2a6aff].map((c, k) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.2), new THREE.MeshBasicMaterial({ color: c })); b.position.set(k ? 0.22 : -0.22, 1.62, 0.6); v.model.add(b); return b; }); v.pbar = bar;
  m.pboats.push(v); m.objs.push(v); return v;
}
function shipWay(a, T) { /* steer round the anchored ship: head for a corner of it when the ship is in the way */
  const R = [SHIP.x0 - 1.5, SHIP.x1 + 11.5, SHIP.z0 - 1.5, SHIP.z1 + 1.5], C = [SHIP.x0 - 8, SHIP.x1 + 18, SHIP.z0 - 7, SHIP.z1 + 7], cuts = (p, q) => { let t0 = 0, t1 = 1; const dx = q.x - p.x, dz = q.z - p.z;
    for (const [d0, lo, hi, o] of [[dx, R[0], R[1], p.x], [dz, R[2], R[3], p.z]]) { if (Math.abs(d0) < 1e-6) { if (o < lo || o > hi) return false; continue; } let u = (lo - o) / d0, w = (hi - o) / d0; if (u > w) [u, w] = [w, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, w); if (t0 > t1) return false; } return true; };
  if (!cuts(a, T)) return T; let best = T, bd = 1e9;
  for (const c of [{ x: C[0], z: C[2] }, { x: C[1], z: C[2] }, { x: C[0], z: C[3] }, { x: C[1], z: C[3] }]) { if (cuts(a, c)) continue; const k = dist2(a, c) + dist2(c, T); if (k < bd) { bd = k; best = c; } }
  return best;
}
function pboatDrive(v, dt) {
  const P = player.car ? player.car.pos : player.pos, flash = Math.floor(now * 6) % 2;
  if (v.pbar) { v.pbar[0].visible = !!flash || v.leaving; v.pbar[1].visible = !flash || v.leaving; }
  if (stars() === 0 || v.leaving || !mission) { /* the chase is over: head back out to sea */
    v.leaving = true; v.siren = false; const want = Math.atan2(v.pos.x - P.x, v.pos.z - P.z); v.angle += clamp(angDiff(v.angle, want), -1.6 * dt, 1.6 * dt);
    v.speed += clamp(18 - v.speed, -20 * dt, 8 * dt); v.pos.x += Math.sin(v.angle) * v.speed * dt; v.pos.z += Math.cos(v.angle) * v.speed * dt; waterClamp(v);
    if (dist2(v.pos, P) > 130) { if (mission && mission.pboats) mission.pboats.splice(mission.pboats.indexOf(v), 1); v.remove(); } return; }
  let T = P; const onDeck = !player.car && onShip(P);
  if (onDeck) T = { x: clamp(P.x, SHIP.x0, SHIP.x1 + 6), z: P.z < SHIP.cz ? SHIP.z0 - 5 : SHIP.z1 + 5 }; /* wait beside the ship, under you */
  const d = dist2(v.pos, T), dP = dist2(v.pos, P), W = shipWay(v.pos, T);
  v.angle += clamp(angDiff(v.angle, Math.atan2(W.x - v.pos.x, W.z - v.pos.z)), -1.9 * dt, 1.9 * dt);
  const target = onDeck ? (d < 4 ? 0 : 14) : d < 5 ? 8 : 21; v.speed += clamp(target - v.speed, -24 * dt, 10 * dt);
  v.slip = v.angle; v.pos.x += Math.sin(v.angle) * v.speed * dt; v.pos.z += Math.cos(v.angle) * v.speed * dt;
  if (waterClamp(v)) { v.speed *= 0.7; v.stuckT += dt; if (v.stuckT > 1.5) { v.speed = -7; v.stuckT = -1; } } else v.stuckT = Math.max(0, v.stuckT - dt);
  if (player.car && dP < v.radius + player.car.radius + 0.4 && Math.abs(v.speed) > 6 && !(v.ramT > now)) { v.ramT = now + 1.6; damageCar(player.car, 7); v.speed *= 0.3; noiseSound(0.2, 420, 0.45); splashSound(0.5); shake(0.25, 0.3); }
  if (dP < 24 && !(v.shotT > now) && !segBlocked(v.pos.x, v.pos.z, P.x, P.z)) { /* the officer beside the pilot fires warning shots, some of them hit */
    v.shotT = now + rand(1.3, 2); const hit = Math.random() < 0.35; tracer(new THREE.Vector3(v.pos.x, 0.6, v.pos.z), new THREE.Vector3(P.x + (hit ? 0 : rand(-2, 2)), player.car ? 0 : 1.1, P.z + (hit ? 0 : rand(-2, 2)))); sfx.pistol();
    if (hit) { if (player.car) damageCar(player.car, 3); else hurtPlayer(6); } }
}
function m12Spots(m) { /* a small ring in front of each red-striped container that is not searched yet */
  for (const r of m.rings || []) scene.remove(r); m.rings = [];
  for (const c of SHIP.cont) if (c.marked && !c.searched) { const r = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 24), new THREE.MeshBasicMaterial({ color: 0xff5a3a, transparent: true, opacity: 0.8, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.set(c.spot.x, 0.05, c.spot.z); scene.add(r); m.rings.push(r); c.ring = r; }
}
function m12Search(m, c) {
  m.srch = { c, t: 0, at: { x: player.pos.x, z: player.pos.z } }; player.angle = c.side > 0 ? Math.PI : 0; sfx.thud();
}
function m12Opened(m, c) {
  c.searched = true; m.opened++; if (c.ring) { scene.remove(c.ring); c.ring = null; }
  const left = SHIP.cont.filter(q => q.marked && !q.searched).length;
  if (m.opened >= m.caseN || left === 0) { m.got = true; sfx.cash(); floatText('THE CASE', player.pos, '#6ab8ff'); big('GOT IT', 'passed', 'A steel case with a blue seal', 2.2); say(['<b>Rico:</b> (whispering) Blue seal. Got you.']);
    for (const r of m.rings) scene.remove(r); m.rings = []; m.phase = 'out'; return; }
  const junk = M12_JUNK[(m.opened * 3 + Math.abs(Math.floor(c.x))) % M12_JUNK.length]; toast('Not here: ' + junk, `${left} red-striped container${left > 1 ? 's' : ''} left`); say([M12_MISS[m.opened % M12_MISS.length]]);
}
MISSIONS.push({
  title: 'Mission 12: Cargo Night', reward: 12000, retry: true, trigger: 'm12', only: 1, boat: true,
  start(m) {
    m.objs = []; m.peds = []; m.cones = []; m.pboats = []; m.guards = []; m.rings = [];
    for (const c of crew) { c.call = null; c.escortT = 0; c.cuffed = false; }
    resetStory(); story.noCops = true; story.lockSwitch = true; story.allow = 1; story.noBust = true; state.heat = 0; callOffCops(); viperEnd();
    setPlayer(SMALL); state.hp = 100; if (player.car) { const v = player.car; v.speed = 0; v.mode = 'parked'; v.driverSeat = null; player.car = null; player.setVisible(true); }
    state.clock = 21 * 60 + 30; shipDoorsReset();
    if (marinaBoat) { if (vehicles.includes(marinaBoat)) marinaBoat.remove(); marinaBoat = null; }
    for (const o of [...vehicles]) if (o.boat) o.remove();
    const b = m.boat = new Vehicle('boat', MARINA.slip.x, MARINA.slip.z, 0, 'parked'); b.special = true; m.objs.push(b);
    const X = PIER.x + 1.4, Z = PIER.z0 - 2.2; player.pos.set(X + 1.6, 0, Z - 0.4); player.angle = -Math.PI / 2;
    const k = m.kade = spawnPed('vee', X, Z, LOOKS.kade); k.name = 'Kade'; k.state = 'idle'; k.face = player.pos; m.peds.push(k);
    M12_ROUTES().forEach((route, i) => { const g = spawnPed('gang', route[0].x, route[0].z, LOOKS.guard); g.name = 'Guard'; g.state = 'idle'; g.route = route; g.ri = 0; g.wait = rand(0.5, 2); g.sus = 0; g.noDrop = true; g.hp = g.maxHp = 60; g.dmg = 7; g.cone = shipCone(m); g.cone.visible = false; m.guards.push(g); m.peds.push(g); });
    m.phase = 'brief'; m.t = 0; m.opened = 0; m.caseN = 5 + Math.floor(Math.random() * 3); m.alarm = false; m.alarmed = false; story.lock = true; cam.tx = X; cam.tz = Z;
    cinema({ mus: 'plan', at: { x: X + 0.8, z: Z }, wideAng: 2.6, wideR: 8, cast: { kade: { x: X, z: Z, ang: Math.PI / 2, look2: 'rico' }, rico: { x: X + 1.6, z: Z - 0.4, ang: -Math.PI / 2, look2: 'kade' } },
      steps: [{ shot: 'wide', d: 1.6 },
        { s: '<b>Kade:</b> See that ship out there? She came in tonight, and she leaves at dawn.', a: { kade: 'point' }, f: { kade: 'neutral' }, on: 'kade', shot: 'ots', to: 'rico' },
        { s: '<b>Rico:</b> Let me guess. You want something off it.', a: { rico: 'shrug' }, f: { rico: 'smirk' }, on: 'rico', shot: 'close' },
        { s: '<b>Kade:</b> A steel case with a blue seal. It\'s in one of the containers with a red stripe. There are seven of them, and I don\'t know which one.', a: { kade: 'talk' }, f: { kade: 'neutral' }, on: 'kade', shot: 'two', to: 'rico' },
        { s: '<b>Rico:</b> Seven boxes, one case. Any guards?', a: { rico: 'think' }, f: { rico: 'worried' }, on: 'rico', shot: 'two', to: 'kade' },
        { s: '<b>Kade:</b> Four. Stay out of their sight. If they see you, the harbor police will be on you in a minute.', a: { kade: 'talk' }, f: { kade: 'angry' }, on: 'kade', shot: 'low' },
        { s: '<b>Rico:</b> In and out. Nobody sees me.', a: { rico: 'nod' }, f: { rico: 'determined' }, on: 'rico', shot: 'ecu' },
        { s: '<b>Kade:</b> Bring the case back here. Do it quietly and there\'s a bonus in it for you.', a: { kade: 'cross' }, f: { kade: 'smirk' }, on: 'kade', shot: 'ots', to: 'rico' },
        { shot: 'wide', d: 1.2 }] },
      () => { if (mission !== m) return; story.lock = false; m.phase = 'toboat'; m.t = 0; toast('Night job', 'Sneak aboard, search the red-striped containers (E). F behind a guard = takedown'); });
  },
  tick(m, dt) {
    m.t += dt; const b = m.boat, S = SHIP; story.prompt = '';
    if (!b.alive || b.burnT > 0) return fail('The boat sank. Rico is stuck out at sea.');
    if (m.phase === 'brief' || m.phase === 'end') return;
    m12Guards(m, dt); if (mission !== m) return;
    const deck = !player.car && onShip(player.pos); story.zoom = deck ? 22 : null;
    if (m.alarm) { if (deck && m.guards.some(g => !g.down && peds.includes(g) && dist2(g.pos, player.pos) < 22)) evadeT = 0;
      m.copT -= dt; if (m.copT <= 0 && !m.copsIn) { m.copsIn = true; pboatSpawn(m, 0); pboatSpawn(m, 1); toast('Harbor police!', 'Two police boats are coming'); }
      if (stars() === 0 && m.copsIn && !m.lost) { m.lost = true; big('LOST THEM', 'passed', 'The harbor police give up', 2); } }
    if (m.srch) { /* searching: Rico stays put while he opens the doors */
      const s = m.srch; s.t += dt; player.pos.x = s.at.x; player.pos.z = s.at.z; player.moving = false;
      m.obj = 'Searching the container' + '.'.repeat(1 + Math.floor(s.t * 3) % 3);
      if (s.t > 0.3) s.c.door.rotation.y = s.c.side * 1.9 * clamp((s.t - 0.3) / 0.6, 0, 1);
      if (s.t > 1.5) { m.srch = null; s.c.open = true; m12Opened(m, s.c); } return; }
    switch (m.phase) {
      case 'toboat': { m.obj = 'Take the boat at the end of the pier (E).'; setMarker(b.pos.x, b.pos.z, 2.4); ringM.position.y = -1.45;
        if (player.car === b) { clearMarker(); m.phase = 'sail'; m12Spots(m); } break; }
      case 'sail': {
        if (deck) { clearMarker(); m.phase = 'search'; toast('You\'re aboard', 'Red rings mark the containers to search'); break; }
        if (player.car !== b) { m.obj = 'Get back in the boat.'; setMarker(b.pos.x, b.pos.z, 2.4); ringM.position.y = -1.45; break; }
        m.obj = 'Sail out to the container ship. Stop at the ladder on its north side and press E to climb aboard.'; setMarker(S.ladderW.x, S.ladderW.z, 3, 0x6ab8ff); ringM.position.y = -1.45; break; }
      case 'search': {
        const left = S.cont.filter(q => q.marked && !q.searched).length;
        if (!deck) { m.obj = player.car === b ? 'Go back aboard at the ladder.' : 'Get back on the ship.'; if (player.car === b) { setMarker(S.ladderW.x, S.ladderW.z, 3, 0x6ab8ff); ringM.position.y = -1.45; } break; }
        clearMarker(); m.obj = `Search the red-striped containers for the case (${7 - left}/7 searched)` + (m.alarm ? ' · You\'ve been spotted!' : ' · Stay out of the guards\' sight');
        const c = S.cont.find(q => q.marked && !q.searched && dist2(q.spot, player.pos) < 1.7);
        if (c) { story.prompt = 'Press <span class="key">E</span> to open the container'; story.onE = () => { if (m.srch || c.searched) return false; m12Search(m, c); return true; }; } else story.onE = null;
        break; }
      case 'out': { story.onE = null;
        if (player.car === b) { m.phase = 'home'; break; }
        m.obj = (m.alarm ? 'Run! ' : '') + 'Get back to your boat at the ladder (north side).'; setMarker(S.ladderD.x, S.ladderD.z, 1.4, 0x6aff8a); break; }
      case 'home': {
        if (player.car !== b) { m.obj = 'Get back in the boat!'; setMarker(b.pos.x, b.pos.z, 2.4); ringM.position.y = -1.45; break; }
        const s2 = stars(); if (s2) { m.obj = `Lose the harbor police (${s2} star${s2 > 1 ? 's' : ''}): get out of their sight`; clearMarker(); break; }
        const M = MARINA.slip; m.obj = 'Bring the case to Kade at the marina. Stop in the slip by the pier.'; setMarker(M.x, M.z, 2.6, 0x3aff7a); ringM.position.y = -1.45;
        if (dist2(b.pos, M) < 3 && Math.abs(b.speed) < 2.5) { clearMarker(); b.speed = 0; m.phase = 'end'; m.t = 0; story.lock = true; m12End(m); }
        break; }
    }
  },
  done(m) { resetStory(); for (const r of m.rings) scene.remove(r); for (const c of m.cones) scene.remove(c); for (const p of m.peds) if (peds.includes(p)) removePed(p);
    for (const v of m.pboats) if (vehicles.includes(v)) v.remove();
    if (!m.alarmed) { state.money += 4000; toast('Ghost bonus +$4,000', 'Nobody saw Rico'); }
    const b = m.boat; if (b && b.alive) { b.guest = false; b.special = true; marinaBoat = b; } shipDoorsReset(); },
  cleanup(m) { resetStory(); for (const r of m.rings || []) scene.remove(r); for (const c of m.cones || []) scene.remove(c); for (const p of m.peds) if (peds.includes(p)) removePed(p); m.srch = null; state.heat = 0;
    for (const v of m.objs) { if (v === player.car) { player.car = null; player.setVisible(true); player.pos.set(MARINA.walk.x, 0, MARINA.walk.z); } if (vehicles.includes(v)) v.remove(); }
    if (onShip(player.pos)) player.pos.set(MARINA.walk.x, 0, MARINA.walk.z); shipDoorsReset(); },
});
function m12End(m) {
  const X = MARINA.walk.x, Z = MARINA.slip.z, b = m.boat;
  for (const v of m.pboats) v.leaving = true;
  if (player.car === b) { player.car = null; b.driverSeat = null; b.mode = 'parked'; b.speed = 0; player.setVisible(true); }
  player.pos.set(X, 0, Z - 1.2); player.angle = 0;
  const k = m.kade = spawnPed('vee', X, Z + 1.2, LOOKS.kade); k.name = 'Kade'; k.state = 'idle'; k.face = player.pos; m.peds.push(k);
  const clean = !m.alarmed;
  cinema({ mus: 'suspense', at: { x: X, z: Z }, wideAng: -2.2, wideR: 8, cast: { rico: { x: X, z: Z - 1.2, ang: 0, look2: 'kade' }, kade: { x: X, z: Z + 1.2, ang: Math.PI, look2: 'rico' } },
    steps: [{ shot: 'wide', d: 1.3 },
      { s: '<b>Rico:</b> One steel case. Blue seal. Like you ordered.', a: { rico: 'handout' }, f: { rico: 'smirk' }, on: 'rico', shot: 'two', to: 'kade', do: S => { S.cast.rico.card = true; } },
      { s: clean ? '<b>Kade:</b> And not a single alarm. You\'re a ghost, kid. Here\'s a little extra.' : '<b>Kade:</b> You brought half the harbor police with you. Next time, be a ghost.', a: { kade: clean ? 'nod' : 'no' }, f: { kade: clean ? 'happy' : 'angry' }, on: 'kade', shot: 'close' },
      { s: '<b>Rico:</b> So what\'s in it, anyway?', a: { rico: 'shrug' }, f: { rico: 'surprised' }, on: 'rico', shot: 'ots', to: 'kade', do: S => { S.cast.rico.card = false; } },
      { s: '<b>Kade:</b> Something that\'s worth more when nobody asks. Go home, Rico.', a: { kade: 'talk' }, f: { kade: 'smirk' }, on: 'kade', shot: 'low' },
      { shot: 'wide', d: 1.4 }] }, () => { if (mission === m) pass(); });
}
// ---- Mission 13 (Moose, then all three): Moose's wife and daughter are gone. Ask around, search every district, nothing.
const M13 = { home: { x: -101, z: -70.6 }, park: { x: -90, z: 90 }, station: { x: -150, z: -126 }, hosp: { x: 150, z: -126 }, pier: { x: 42, z: 223 } };
function m13Poster(x, z, rotY = 0) { /* a MISSING poster with Lena and Maya, stuck on a wall */
  const c = document.createElement('canvas'); c.width = 96; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#f4f0e2'; g.fillRect(0, 0, 96, 128); g.fillStyle = '#c42020'; g.font = 'bold 19px sans-serif'; g.textAlign = 'center'; g.fillText('MISSING', 48, 22);
  g.fillStyle = '#d8d0c0'; g.fillRect(10, 30, 76, 58); g.fillStyle = '#6a4a2a'; g.beginPath(); g.arc(36, 50, 9, 0, 7); g.fill(); g.fillRect(25, 59, 22, 29); g.fillStyle = '#c87a3a'; g.beginPath(); g.arc(62, 60, 7, 0, 7); g.fill(); g.fillRect(54, 67, 16, 21);
  g.fillStyle = '#222'; g.font = 'bold 11px sans-serif'; g.fillText('LENA & MAYA', 48, 102); g.font = '9px sans-serif'; g.fillText('Call Moose', 48, 116);
  const t = new THREE.CanvasTexture(c), m = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1), new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }));
  m.position.set(x, 1.8, z); m.rotation.y = rotY; scene.add(m); return m;
}
function m13Wit(m, x, z, name, female, line, lead) { /* someone to ask about Lena and Maya */
  const L = LOOKS.civ, i = female ? pick([1, 3, 5, 7]) : pick([0, 2, 4, 6]), p = spawnPed('civ', x, z, L[i]); p.name = name; p.state = 'idle'; p.speed = 0; p.noDrop = true; p.face = null;
  p.angle = rand(0, 6.28); p.m13 = { line, lead, asked: false }; m.peds.push(p); m.wits.push(p); return p;
}
function m13Spots() { /* one shop front in each district, for the city-wide search */
  const want = ['Downtown', 'Westend', 'Eastgate', 'Northside', 'The Docks', 'Greenway'], out = [];
  const all = [...SHOPS.diners, ...SHOPS.threads, ...SHOPS.cars, ...SHOPS.guns];
  for (const w of want) { const s = all.find(q => areaName(q.x, q.z) === w); if (s) out.push({ area: w, x: s.x, z: s.z + 1.2, wall: { x: s.x + 3.4, z: s.z - 1.48 }, done: false }); }
  return out;
}
const M13_CITY_LINES = {
  Downtown: '<b>Man:</b> Never seen them. Sorry, pal.', Westend: '<b>Woman:</b> Such a sweet little girl. No, I haven\'t seen her.',
  Eastgate: '<b>Man:</b> Nope. Have you tried the hospital?', Northside: '<b>Woman:</b> I\'ll keep an eye out for them. I promise.',
  'The Docks': '<b>Man:</b> Lots of people come and go at the docks. Not them.', Greenway: '<b>Woman:</b> No. I\'m sorry. I hope you find them.',
};
function m13LeadsLeft(m) { const L = m.leads; return { 0: !L.home || L.moose < 2, 1: L.rico < 3, 2: !L.station || !L.hosp }; }
function m13Ask(m, p) { /* the player shows the photo; the person answers */
  p.m13.asked = true; faceTo(p, player.pos); faceTo(player, p.pos); p.face = player.pos;
  const ask = player === BIG ? '<b>Moose:</b> Please. My wife and my little girl. Have you seen them?' : player === SMALL ? '<b>Rico:</b> Have you seen this woman and this girl? Lena and Maya.' : '<b>Officer Reyes:</b> Police. Have you seen these two? Lena and Maya.';
  say([ask, p.m13.line]); sfx.beep();
  const ld = p.m13.lead; if (ld === 'moose') m.leads.moose++; else if (ld === 'rico') m.leads.rico++; else if (ld === 'hosp') m.leads.hosp = true; else if (ld && ld.area) { ld.done = true; ld.poster = m13Poster(ld.wall.x, ld.wall.z); m.posters.push(ld.poster); m.found++; toast(ld.area + ' searched', m.found + ' of ' + m.spots.length + ' districts'); }
}
MISSIONS.push({
  title: 'Mission 13: Gone', reward: 2000, retry: true, trigger: 'm13', only: 0,
  start(m) {
    m.objs = []; m.peds = []; m.wits = []; m.posters = []; m.found = 0;
    for (const c of crew) { c.call = null; c.escortT = 0; c.cuffed = false; c.car = null; c.hidden = false; c.task = null; c.standUp(); }
    resetStory(); story.noCops = true; story.lockSwitch = true; story.allow = 0; story.noBust = true; state.heat = 0; callOffCops(); viperEnd();
    setPlayer(BIG); state.hp = 100; if (player.car) { const v = player.car; v.speed = 0; v.mode = 'parked'; v.driverSeat = null; player.car = null; player.setVisible(true); }
    const L = PLACES.lockup, X = L.x, Z = L.z - 5;
    BIG.pos.set(X, 0, Z - 1.4); BIG.angle = 0; SMALL.pos.set(X - 1.3, 0, Z + 0.4); SMALL.angle = 2.2; COP.pos.set(X + 1.3, 0, Z + 0.4); COP.angle = -2.2; loadCur();
    for (const o of [...vehicles]) if (!o.driverSeat && o.mode === 'parked' && Math.abs(o.pos.z - (L.z - 12)) < 4 && Math.abs(o.pos.x - L.x) < 16) o.remove();
    const cr = new Vehicle('police', X - 8, L.z - 12, Math.PI / 2, 'parked'); cr.special = true; m.objs.push(cr);
    const sd = new Vehicle('sedan', X + 8, L.z - 12, Math.PI / 2, 'parked'); sd.special = true; m.objs.push(sd);
    const bk = new Vehicle('bike', X + 1, L.z - 12, Math.PI / 2, 'parked'); bk.special = true; m.objs.push(bk);
    m.leads = { home: false, moose: 0, rico: 0, station: false, hosp: false }; m.phase = 'brief'; m.t = 0; story.lock = true; cam.tx = X; cam.tz = Z;
    const M = '<b>Moose:</b> ', R = '<b>Rico:</b> ', Y = '<b>Officer Reyes:</b> ';
    cinema({ mus: 'sad', at: { x: X, z: Z }, wideAng: 2.8, wideR: 8, cast: { moose: { x: X, z: Z - 1.4, ang: 0, anim: 'idle', expr: 'worried' }, rico: { x: X - 1.3, z: Z + 0.4, ang: 2.2, look2: 'moose' }, reyes: { x: X + 1.3, z: Z + 0.4, ang: -2.2, look2: 'moose' } },
      steps: [{ shot: 'wide', d: 1.8, m: { moose: [X, Z - 0.6] } },
        { s: R + 'Moose! Where have you been? You look like you haven\'t slept.', f: { rico: 'worried' }, on: 'rico', shot: 'close' },
        { s: M + 'I went home. To the apartment in Westend. The door wasn\'t even locked.', f: { moose: 'worried' }, a: { moose: 'idle' }, on: 'moose', shot: 'close' },
        { s: M + 'Lena and Maya are gone. Their clothes are still in the closet. Maya\'s drawings are still on the fridge.', f: { moose: 'sad' }, a: { moose: 'shrug' }, on: 'moose', shot: 'ecu' },
        { s: Y + 'Gone how? Did they move out? Did someone take them?', f: { reyes: 'worried' }, a: { reyes: 'talk' }, on: 'reyes', shot: 'ots', to: 'moose' },
        { s: M + 'I don\'t know! The neighbors wouldn\'t even open the door for me.', f: { moose: 'angry' }, a: { moose: 'angry' }, on: 'moose', shot: 'low' },
        { s: M + 'This is them. Please. I need your help.', f: { moose: 'sad' }, a: { moose: 'handout' }, on: 'moose', shot: 'two', to: 'reyes', do: S => { S.cast.moose.card = true; } },
        { s: Y + 'Okay. Breathe, big man. I\'ll check the station reports and the hospital.', f: { reyes: 'determined' }, a: { reyes: 'nod', moose: 'idle' }, on: 'reyes', shot: 'close', do: S => { S.cast.moose.card = false; } },
        { s: R + 'Maya\'s school is next to Greenway Park. I\'ll ask the parents there.', f: { rico: 'determined' }, a: { rico: 'point' }, on: 'rico', shot: 'ots', to: 'moose' },
        { s: M + 'I\'m going back to the apartment. Somebody saw something.', f: { moose: 'determined' }, a: { moose: 'nod' }, on: 'moose', shot: 'close' },
        { shot: 'wide', d: 1.2 }] },
      () => { if (mission !== m) return; m13Leads(m); });
  },
  tick(m, dt) {
    m.t += dt; const subsDone = subT <= 0 && subQ.length === 0; story.prompt = ''; story.onF = null;
    if (m.phase === 'brief' || m.phase === 'end') { m.obj = m.phase === 'end' ? '...' : 'Moose needs help'; return; }
    // anyone to ask nearby?
    const onFoot = !player.car, w = onFoot && m.wits.find(p => !p.m13.asked && peds.includes(p) && !p.down && dist2(p.pos, player.pos) < 2 && (m.phase === 'city' ? p.m13.lead && p.m13.lead.area : (p.m13.lead === 'moose' && player === BIG) || (p.m13.lead === 'rico' && player === SMALL) || (p.m13.lead === 'hosp' && player === COP && m.leads.station)));
    if (w && subsDone) { story.prompt = 'Press <span class="key">F</span> to ask about Lena and Maya'; story.onF = () => { m13Ask(m, w); return true; }; }
    for (const p of m.wits) if (!p.m13.asked && peds.includes(p) && p.state !== 'flee') { p.state = 'idle'; p.speed = 0; if (dist2(p.pos, player.pos) < 5) p.face = player.pos; }
    if (m.phase === 'leads') {
      const L = m.leads, left = m13LeadsLeft(m), me = crew.indexOf(player);
      if (player === BIG && !L.home && onFoot && dist2(player.pos, M13.home) < 2 && subsDone) { story.prompt = 'Press <span class="key">F</span> to go inside the apartment'; story.onF = () => { L.home = true; sfx.door(); say(['<b>Moose:</b> Lena? Maya? ... Nothing. Just dust.', '<b>Moose:</b> Her coat is gone. Maya\'s school bag too. They packed. Or somebody packed for them.']); m13HomeWits(m); return true; }; }
      if (player === COP && !L.station && onFoot && dist2(player.pos, M13.station) < 2.4 && subsDone) { story.prompt = 'Press <span class="key">F</span> to check the reports'; story.onF = () => { L.station = true; sfx.beep(); say(['<b>Officer Reyes:</b> No missing persons report. No arrest. No accident. Nothing with their names on it.', '<b>Officer Reyes:</b> The hospital, then.']); m13Nurse(m); return true; }; }
      const tag = (ok, s) => (ok ? '✓ ' : '') + s;
      m.obj = `Find out what happened to Lena and Maya. ${tag(!left[0], 'Moose: home' + (L.home ? ` ${L.moose}/2 neighbors` : ''))} · ${tag(!left[1], `Rico: park ${L.rico}/3`)} · ${tag(!left[2], 'Reyes: station' + (L.station ? ', hospital' : ''))}`;
      if (left[me]) { // this character's own lead
        let t = null; if (me === 0) t = !L.home ? M13.home : m.wits.find(p => p.m13.lead === 'moose' && !p.m13.asked);
        if (me === 1) t = m.wits.find(p => p.m13.lead === 'rico' && !p.m13.asked); if (me === 2) t = !L.station ? M13.station : m.wits.find(p => p.m13.lead === 'hosp' && !p.m13.asked);
        const tp = t && (t.pos || t); if (tp) setMarker(tp.x, tp.z, t.pos ? 1.2 : 1.8, me === 2 ? 0x6ab8ff : 0xffcc33);
      } else { clearMarker(); const k = [0, 1, 2].find(i => left[i]); if (k != null && !(m.nagT > now)) { m.nagT = now + 12; toast(player.name + ' is done here', 'Press ' + (k + 1) + ' to switch to ' + crew[k].name); } }
      if (!left[0] && !left[1] && !left[2] && subsDone) { clearMarker(); m.phase = 'regroup'; m.t = 0;
        say(['<b>Officer Reyes:</b> (phone) Station and hospital are clean. Nobody reported them, and nobody\'s hurt.', '<b>Rico:</b> (phone) The school hasn\'t seen Maya in weeks. Nobody knows where they went.', '<b>Moose:</b> (phone) Then we search the whole city. Every district. We show their photo to everybody.']); }
      return;
    }
    if (m.phase === 'regroup') { m.obj = 'Everyone checks in...'; if (subsDone && m.t > 1) m13City(m); return; }
    if (m.phase === 'city') {
      const left = m.spots.filter(s => !s.done);
      m.obj = `Search the whole city: show the photo in every district (${m.found}/${m.spots.length}). Anyone can go: press 1, 2 or 3 to switch.  ${m.spots.map(s => (s.done ? '✓ ' : '') + s.area).join(' · ')}`;
      if (left.length) { let best = null, bd = 1e9; for (const s of left) { const d = dist2(player.pos, s); if (d < bd) { bd = d; best = s; } } setMarker(best.x, best.z, 1.6); }
      else if (subsDone && m.t > 0.5) { clearMarker(); m.phase = 'end'; m.t = 0; story.lock = true; story.lockSwitch = true; story.allow = -1; fade(true); setTimeout(() => { if (mission === m) m13Night(m); }, 900); }
      else if (!left.length) clearMarker();
    }
  },
  done(m) { resetStory(); for (const p of m.peds) if (peds.includes(p)) removePed(p); for (const v of m.objs) if (v.alive && v !== player.car) v.remove(); else v.special = false;
    toast('Lena and Maya are still out there', 'The posters stay up all over the city'); },
  cleanup(m) { resetStory(); for (const p of m.peds) if (peds.includes(p)) removePed(p); for (const q of m.posters || []) scene.remove(q); m.posters = [];
    for (const v of m.objs) if (v.alive) { for (const c of crew) if (c.car === v) { c.car = null; c.setVisible(true); } if (v === player.car) { player.car = null; player.setVisible(true); } v.remove(); } },
});
function m13Leads(m) { /* free roam with three leads, one per character */
  const L = PLACES.lockup, P = M13.park; m.phase = 'leads'; m.t = 0; story.lock = false; story.lockSwitch = false; story.allow = -1; story.deny = null; story.quietSwitch = true;
  BIG.pos.set(L.x, 0, L.z - 6.4); SMALL.pos.set(L.x - 1.3, 0, L.z - 4.6); COP.pos.set(L.x + 1.3, 0, L.z - 4.6); loadCur();
  m13Wit(m, P.x - 6, P.z + 17.5, 'Woman', true, '<b>Woman:</b> A little girl named Maya? Sorry, I don\'t know her.', 'rico');
  m13Wit(m, P.x + 17.5, P.z + 4, 'Man', false, '<b>Man:</b> Haven\'t seen them. Is the girl in trouble?', 'rico');
  m13Wit(m, P.x + 3, P.z - 17.5, 'Woman', true, '<b>Woman:</b> Maya? She stopped coming to school a few weeks ago. The teachers were worried too.', 'rico');
  say(['<b>Moose:</b> Three of us, three places. Press 1, 2 or 3 to switch between us.']);
  toast('Split up', 'Moose: the apartment. Rico: Greenway Park. Reyes: the station. Press 1, 2, 3 to switch');
}
function m13HomeWits(m) { const H = M13.home;
  m13Wit(m, H.x + 5, H.z + 1.5, 'Neighbor', true, '<b>Neighbor:</b> Oh, Moose... I haven\'t seen them in weeks. One morning they were just gone.', 'moose');
  m13Wit(m, H.x - 5, H.z + 2, 'Old man', false, '<b>Old man:</b> A car came for them one night, I think. Or a taxi. My eyes aren\'t what they used to be.', 'moose');
  m.posters.push(m13Poster(H.x + 3.4, H.z - 2.28));
}
function m13Nurse(m) { const H = M13.hosp; m13Wit(m, H.x + 2, H.z + 1, 'Nurse', true, '<b>Nurse:</b> Nobody by those names has been admitted this year. I\'m sorry, officer.', 'hosp'); }
function m13City(m) {
  m.phase = 'city'; m.t = 0; m.spots = m13Spots();
  for (const s of m.spots) { const ln = M13_CITY_LINES[s.area], fem = ln.startsWith('<b>Woman'); m13Wit(m, s.x + 1.2, s.z, fem ? 'Woman' : 'Man', fem, ln, s); }
  toast('Search the whole city', 'One stop in each district. Anyone can go, so split up');
}
function m13Night(m) { /* the search is over. Night at the marina pier, and Moose breaks down */
  const X = M13.pier.x, Z = M13.pier.z; state.clock = 23 * 60 + 10;
  for (const c of crew) { if (c.car) { const v = c.car; if (v.driverSeat === c) { v.driverSeat = null; v.mode = 'parked'; v.speed = 0; } c.car = null; c.setVisible(true); } c.hidden = false; }
  if (player !== BIG) setPlayer(BIG);
  BIG.pos.set(X, 0, Z); BIG.angle = 0; SMALL.pos.set(X - 1.2, 0, Z - 6); COP.pos.set(X + 0.9, 0, Z - 7); loadCur(); cam.tx = X; cam.tz = Z; fade(false);
  const M = '<b>Moose:</b> ', R = '<b>Rico:</b> ', Y = '<b>Officer Reyes:</b> ';
  cinema({ mus: 'sad', at: { x: X, z: Z }, wideAng: 3.6, wideR: 9, cast: { moose: { x: X, z: Z, ang: 0, anim: 'sob', expr: 'cry' }, rico: { x: X - 1.2, z: Z - 7, ang: 0, look2: 'moose' }, reyes: { x: X + 0.9, z: Z - 7.5, ang: 0, look2: 'moose' } },
    steps: [{ shot: 'wide', d: 2.6 },
      { on: 'moose', shot: 'low', d: 2.6 },
      { s: R + 'Moose? Hey... big man.', f: { rico: 'worried' }, m: { rico: [X - 1.1, Z - 1.6], reyes: [X + 1.2, Z - 2] }, on: 'rico', shot: 'two', to: 'moose' },
      { s: M + 'Six years. Six years locked up, and every night I thought about walking through that door.', a: { moose: 'kneel' }, f: { moose: 'cry' }, on: 'moose', shot: 'close' },
      { s: M + 'Maya was seven when they took me. She\'s thirteen now. I don\'t even know what she looks like anymore.', f: { moose: 'cry' }, on: 'moose', shot: 'ecu' },
      { s: Y + 'We checked every street, every hospital, every report. They\'re not hurt, Moose. They\'re not in any file.', f: { reyes: 'sad' }, on: 'reyes', shot: 'ots', to: 'moose' },
      { s: M + 'Then where are they? Lena wouldn\'t just leave. Not without a word.', a: { moose: 'kneel' }, f: { moose: 'angry' }, on: 'moose', shot: 'low' },
      { s: M + 'Maybe she did. Maybe she was right to. Who wants a convict for a father?', a: { moose: 'sob' }, f: { moose: 'cry' }, on: 'moose', shot: 'two', to: 'rico' },
      { s: R + 'Hey. Look at me. You\'re not just a convict. You\'re the guy who never left me behind. Not once.', a: { rico: 'kneel' }, f: { rico: 'sad' }, on: 'rico', shot: 'two', to: 'moose' },
      { s: Y + 'Tomorrow I file it, officially. Every patrol car in this city will have their photo.', a: { reyes: 'nod' }, f: { reyes: 'determined' }, on: 'reyes', shot: 'close' },
      { s: M + 'I promised her I\'d come home.', a: { moose: 'photo', rico: 'idle' }, f: { moose: 'cry', rico: 'sad' }, on: 'moose', shot: 'ecu', do: S => { S.cast.moose.card = true; } },
      { s: R + 'And you did. Now we find them. Together.', a: { rico: 'idle' }, f: { rico: 'determined' }, on: 'rico', shot: 'ots', to: 'moose' },
      { a: { moose: 'photo', reyes: 'idle' }, f: { moose: 'sad' }, shot: 'wide', d: 3.2 }] },
    () => { if (mission === m) pass(); });
}
// ---- Mission 14 (Reyes, then Moose): Reyes files the report. The desk officer is Cross's spy. An urgent meeting is a trap,
// Reyes keeps his phone line open to Moose, gets knocked out and is driven off in the Vipers' van. Switch between them to find him.
const M14 = { meet: { x: 146, z: 45 }, cruiser: { x: -136, z: -117.2 } };
const M14_CORNERS = [[150, 60], [60, 60], [60, 120], [-60, 120], [-60, 0], [-120, 0], [-120, -120], [0, -120], [0, -200], [0, -252], [-94, -252]];
function m14Route() { /* road centres, moved onto the right-hand lane */
  const C = M14_CORNERS.map(([x, z]) => ({ x, z })), out = [];
  for (let i = 0; i < C.length; i++) {
    if (i >= C.length - 2) { out.push({ x: C[i].x, z: C[i].z }); continue; }
    const P = C[i - 1], Q = C[i], N = C[i + 1]; let ox = 0, oz = 0;
    for (const [a, b] of [[P, Q], [Q, N]]) { if (!a || !b) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1; ox += -dz / d * LANE; oz += dx / d * LANE; }
    out.push({ x: Q.x + ox, z: Q.z + oz });
  }
  return out;
}
const M14_CLUES = [ // what Reyes hears from the back of the van, by the nearest landmark
  { at: PLACES.hospital, r: 75, s: '<b>Officer Reyes:</b> (whispering) Sirens. Ambulances. We\'re passing the hospital.' },
  { at: PLACES.police, r: 75, s: '<b>Officer Reyes:</b> (whispering) Police radios. They drove right past my station.' },
  { at: PLACES.park, r: 70, s: '<b>Officer Reyes:</b> (whispering) Kids laughing. Birds. We\'re by Greenway Park.' },
  { at: PLACES.lockup, r: 75, s: '<b>Officer Reyes:</b> (whispering) Seagulls and ship horns. The docks, near the hideout.' },
  { at: { x: 30, z: -90 }, r: 55, s: '<b>Officer Reyes:</b> (whispering) A big clock chiming. That\'s the bank.' },
  { at: { x: -30, z: -30 }, r: 55, s: '<b>Officer Reyes:</b> (whispering) A fountain. Lots of people. The plaza, downtown.' },
  { at: PLACES.factory, r: 60, s: '<b>Officer Reyes:</b> (whispering) Machines pounding. We\'re still by the steelworks.' },
  { at: { x: 0, z: -215 }, r: 60, s: '<b>Officer Reyes:</b> (whispering) Jet engines. Too close. They\'re taking me to the airport!' },
];
const M14_AREA = { Downtown: '<b>Officer Reyes:</b> (whispering) Traffic everywhere. Tall buildings. Downtown, I think.', Westend: '<b>Officer Reyes:</b> (whispering) Quiet streets, small shops. Westend.',
  Eastgate: '<b>Officer Reyes:</b> (whispering) Trucks and warehouses. The east side.', Northside: '<b>Officer Reyes:</b> (whispering) Wide roads, fast cars. Northside.',
  'The Docks': '<b>Officer Reyes:</b> (whispering) I can smell the sea. Somewhere by the docks.', Greenway: '<b>Officer Reyes:</b> (whispering) Trees and grass. The west side, Greenway.', Airport: '<b>Officer Reyes:</b> (whispering) Jet engines. Too close. They\'re taking me to the airport!' };
function m14Clue(m) { const v = m.van.pos; let best = null, bd = 1e9; for (const c of M14_CLUES) { const d = dist2(c.at, v); if (d < c.r && d < bd) { bd = d; best = c; } } return best ? best.s : (M14_AREA[areaName(v.x, v.z)] || M14_AREA.Downtown); }
function drawListen(m) { /* the back of the Vipers' van, seen from Reyes on the floor */
  const c = $('van-cv'), x = c.getContext('2d'), W = c.width, H = c.height, sh = m.van.speed > 2 ? Math.sin(now * 23) * 1.2 : 0;
  x.save(); x.fillStyle = '#0d0e10'; x.fillRect(0, 0, W, H); x.translate(0, sh);
  const poly = (pts, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]); x.closePath(); x.fill(); };
  poly([0, 0, 120, 40, 120, 180, 0, 240], '#24272c'); poly([W, 0, W - 120, 40, W - 120, 180, W, 240], '#24272c'); x.fillStyle = '#30343a'; x.fillRect(120, 40, W - 240, 140);
  x.fillStyle = '#3a3218'; x.fillRect(W / 2 - 50, 56, 100, 22); x.fillStyle = (Math.floor(now * 2) % 2) ? '#ffd06a' : '#c89a40'; x.fillRect(W / 2 - 46, 60, 92, 14);
  drawFrame(x, LOOKS.vipers[0].idle, 'idle', 0, 0, W - 96, H - 30, 1.15);
  drawFrame(x, COP.look.idle, 'idle', 4, 0, 90, H - 20, 1.05);
  x.restore(); x.textAlign = 'center';
  const lis = clamp(m.lis / 3.5, 0, 1);
  x.fillStyle = '#000a'; x.fillRect(W / 2 - 110, H - 40, 220, 16); x.fillStyle = '#5ab0ff'; x.fillRect(W / 2 - 108, H - 38, 216 * lis, 12);
  x.fillStyle = '#cfe0ff'; x.font = 'bold 13px Arial'; x.fillText(m.lis < 3.5 ? 'Listening... keep still' : 'Moose knows where to look. Press 1 to switch to Moose', W / 2, H - 48);
  x.font = 'bold 11px Arial'; x.fillStyle = '#ff6a6a'; x.textAlign = 'right'; x.fillText('CALL ACTIVE  MOOSE  ' + timeMMSS(now - m.callT), W - 10, 16);
}
const timeMMSS = s => { s = Math.max(0, Math.floor(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
function m14Listen(m, on) { /* Reyes in the van: the screen goes dark and you only hear */
  m.listening = on; fade(on); $('vanbox').classList.toggle('hidden', !on); $('vanbox').classList.toggle('listen', on); $('minimap').style.visibility = on ? 'hidden' : '';
  const lb = document.querySelector('#vanbox .lbl'); if (lb) lb.textContent = on ? "INSIDE THE VIPERS' VAN" : 'INSIDE THE PRISON VAN';
  story.lock = on; story.noExit = on; if (on) { m.lis = 0; if (!m.woke) { m.woke = true; say(['<b>Officer Reyes:</b> (groggy) My head... I\'m in a van. Moose, if you can still hear me, I\'ll tell you what I hear.']); } }
}
MISSIONS.push({
  title: 'Mission 14: The Open Line', reward: 15000, retry: true, trigger: 'm14', only: 2,
  start(m) {
    m.objs = []; m.peds = []; m.vipers = []; m.rams = 0; m.ramCd = 0;
    for (const c of crew) { c.call = null; c.escortT = 0; c.cuffed = false; c.car = null; c.hidden = false; c.task = null; c.standUp(); }
    resetStory(); story.noCops = true; story.lockSwitch = true; story.allow = 2; story.noBust = true; state.heat = 0; callOffCops(); viperEnd(); jetReset();
    if (player.car) { const v = player.car; v.speed = 0; v.mode = 'parked'; v.driverSeat = null; player.car = null; player.setVisible(true); }
    state.hp = 100; state.clock = 20 * 60 + 40;
    if (checkpoint === 'm14hunt') { m14Hunt(m); toast('Checkpoint', 'The van has just left the steelworks'); return; }
    setPlayer(COP); const P = PLACES.police; COP.pos.set(P.x - 0.8, 0, P.z + 0.4); COP.angle = Math.PI * 0.75; loadCur();
    for (const o of [...vehicles]) if (!o.driverSeat && o.mode === 'parked' && dist2(o.pos, M14.cruiser) < 7) o.remove();
    const cr = m.cruiser = new Vehicle('police', M14.cruiser.x, M14.cruiser.z, Math.PI / 2, 'parked'); cr.special = true; m.objs.push(cr);
    const d = m.dale = spawnPed('vee', P.x + 0.8, P.z - 1.2, LOOKS.cop[0]); d.name = 'Officer Dale'; d.state = 'idle'; d.face = COP.pos; m.peds.push(d);
    m.phase = 'brief'; m.t = 0; story.lock = true; cam.tx = P.x; cam.tz = P.z;
    const Y = '<b>Officer Reyes:</b> ', D = '<b>Officer Dale:</b> ', X = P.x, Z = P.z;
    cinema({ mus: 'plan', at: { x: X, z: Z }, wideAng: 0.5, wideR: 8, who: { 'Officer Dale': 'dale', 'Officer Reyes': 'reyes' },
      cast: { reyes: { x: X - 0.8, z: Z + 0.4, ang: 2.2, look2: 'dale' }, dale: { x: X + 0.8, z: Z - 1.2, ang: -0.9, look: 'cop', look2: 'reyes', card: false } },
      steps: [{ shot: 'wide', d: 1.4 },
        { s: Y + 'I need to file a missing persons report. A woman and her daughter. Lena and Maya.', f: { reyes: 'worried' }, on: 'reyes', shot: 'ots', to: 'dale' },
        { s: D + 'Missing persons. Any relation to you, Officer?', f: { dale: 'neutral' }, on: 'dale', shot: 'close' },
        { s: Y + 'Family of a friend. Last seen in Westend, about three weeks ago.', a: { reyes: 'handout' }, on: 'reyes', shot: 'two', to: 'dale', do: S => { S.cast.reyes.card = true; } },
        { s: D + 'I\'ll put it through right away. Every patrol car will have it by tonight.', a: { dale: 'nod', reyes: 'idle' }, f: { dale: 'happy' }, on: 'dale', shot: 'close', do: S => { S.cast.reyes.card = false; } },
        { s: Y + 'Thanks, Dale.', a: { reyes: 'nod' }, f: { reyes: 'neutral' }, on: 'reyes', shot: 'close' },
        { m: { reyes: [X - 9, Z + 7] }, l: { dale: null }, on: 'dale', shot: 'two', to: 'reyes', d: 1.6, wait: false },
        { s: D + '(quietly) Captain? It\'s Dale. Reyes just filed a report on the convict\'s family.', a: { dale: 'phone' }, f: { dale: 'smirk' }, on: 'dale', shot: 'ecu' },
        { s: D + '(quietly) Yes, sir. He\'s alone.', f: { dale: 'smirk' }, on: 'dale', shot: 'low' }] },
      () => { if (mission !== m) return; COP.pos.set(X - 4, 0, Z + 4); if (m.dale && peds.includes(m.dale)) { removePed(m.dale); m.dale = null; } story.lock = false; m.phase = 'call'; m.t = 0;
        say(['<b>Captain Cross:</b> (phone) Reyes. It\'s Captain Cross. I need you at the old steelworks yard. Now. Come alone.', '<b>Officer Reyes:</b> (phone) The steelworks? What\'s this about, Captain?', '<b>Captain Cross:</b> (phone) Not on the phone. It\'s urgent.']); });
  },
  tick(m, dt) {
    m.t += dt; m.ramCd -= dt; const subsDone = subT <= 0 && subQ.length === 0; story.prompt = ''; if (!m.listening) story.onF = null;
    switch (m.phase) {
      case 'brief': case 'ambush': case 'hear': case 'end': m.obj = '...'; break;
      case 'call': m.obj = 'Captain Cross is calling...'; if (subsDone && m.t > 0.5) { m.phase = 'drive'; m.t = 0; } break;
      case 'drive': { const M = M14.meet; m.obj = 'Meet Captain Cross at the steelworks yard (yellow marker). Your patrol car is out front.'; setMarker(M.x, M.z, 3);
        if (dist2(player.car ? player.car.pos : player.pos, M) < 10 && (!player.car || Math.abs(player.car.speed) < 6)) { clearMarker(); m.phase = 'ambush'; m.t = 0; story.lock = true; m14Ambush(m); }
        break; }
      case 'hunt': m14HuntTick(m, dt, subsDone); break;
      case 'fight': { const left = m.vipers.filter(g => peds.includes(g) && !g.down); const v = m.van;
        m.obj = `Take out the Vipers (${m.vipers.length - left.length}/${m.vipers.length}), then get Reyes out of the van.`; setMarker(v.pos.x, v.pos.z, 2.6, 0xff4040);
        if (!left.length) { m.phase = 'free'; m.t = 0; } break; }
      case 'free': { const v = m.van, vl = (v.len || 2.8) + 1.3, bx = v.pos.x - Math.sin(v.angle) * vl, bz = v.pos.z - Math.cos(v.angle) * vl;
        m.obj = 'Open the back of the van (F) and get Reyes out.'; setMarker(bx, bz, 1.4, 0x6ab8ff);
        if (!player.car && Math.hypot(player.pos.x - bx, player.pos.z - bz) < 2.2) { story.prompt = 'Press <span class="key">F</span> to open the van'; story.onF = () => { story.onF = null; clearMarker(); sfx.door(); m.phase = 'end'; story.lock = true; m14End(m); return true; }; }
        break; }
    }
  },
  done(m) { checkpoint = null; m14Listen(m, false); resetStory(); COP.hidden = false; for (const p of m.peds) if (peds.includes(p)) removePed(p); for (const v of m.objs) if (v.alive && v !== player.car) v.remove(); else v.special = false;
    jetFly(() => { setTimeout(jetReset, 45000); }); toast('Cross\'s jet took off without Reyes', 'Next: Rico has to learn to fly'); },
  cleanup(m) { if (m.listening) m14Listen(m, false); $('minimap').style.visibility = ''; resetStory(); COP.hidden = false; COP.standUp(); for (const p of m.peds) if (peds.includes(p)) removePed(p);
    for (const v of m.objs) if (v.alive) { for (const c of crew) if (c.car === v) { c.car = null; c.setVisible(true); } if (v === player.car) { player.car = null; player.setVisible(true); } v.remove(); } jetReset(); },
});
function m14Ambush(m) {
  const M = M14.meet, X = M.x, Z = M.z, v = player.car; if (v) { v.speed = 0; v.mode = 'parked'; v.driverSeat = null; player.car = null; player.setVisible(true); }
  COP.pos.set(X, 0, Z + 2); COP.angle = Math.PI; cam.tx = X; cam.tz = Z;
  const Y = '<b>Officer Reyes:</b> ', C = '<b>Captain Cross:</b> ', V = '<b>Voss:</b> ';
  cinema({ mus: 'suspense', at: { x: X, z: Z }, wideAng: 0.9, wideR: 9, who: { 'Captain Cross': 'kane', 'Officer Reyes': 'reyes', Voss: 'viper' },
    cast: { reyes: { x: X, z: Z + 3, ang: Math.PI, anim: 'phone' }, kane: { x: X - 0.5, z: Z - 3.5, ang: 0, look2: 'reyes' }, viper: { x: X - 7, z: Z - 6, ang: 0.8 }, v1: { x: X + 6, z: Z - 5, ang: -0.8, look: 'vipers' }, v2: { x: X + 5, z: Z + 6, ang: -2.4, look: 'vipers' } },
    steps: [{ shot: 'wide', d: 1.2, m: { reyes: [X, Z + 1.2] } },
      { s: Y + '(whispering) Moose, it\'s me. I\'m at the steelworks. Something\'s not right. Stay on the line, and don\'t say a word.', a: { reyes: 'phone' }, f: { reyes: 'worried' }, on: 'reyes', shot: 'ecu' },
      { s: C + 'Officer Reyes. Right on time.', a: { reyes: 'idle', kane: 'idle' }, f: { kane: 'smirk' }, l: { reyes: 'kane' }, on: 'kane', shot: 'close' },
      { s: Y + 'Captain. What was so urgent it couldn\'t wait?', f: { reyes: 'neutral' }, on: 'reyes', shot: 'ots', to: 'kane' },
      { s: C + 'You filed a report today. A convict\'s wife and daughter. That was a mistake.', a: { kane: 'cross' }, f: { kane: 'angry' }, on: 'kane', shot: 'low' },
      { s: Y + 'How do you know about that?', f: { reyes: 'surprised' }, on: 'reyes', shot: 'close' },
      { s: C + 'I know everything that happens in my station.', f: { kane: 'smirk' }, m: { viper: [X - 1.6, Z - 0.4], v1: [X + 1.6, Z - 0.6], v2: [X + 1.2, Z + 2.6] }, on: 'kane', shot: 'two', to: 'reyes', wait: false },
      { s: V + 'Evening, officer.', a: { viper: 'point' }, f: { viper: 'smirk' }, l: { viper: 'reyes', v1: 'reyes', v2: 'reyes' }, on: 'viper', shot: 'ots', to: 'reyes' },
      { s: Y + 'So that\'s how it is.', a: { reyes: 'guard' }, f: { reyes: 'determined' }, on: 'reyes', shot: 'low' },
      { a: { v1: 'guard', viper: 'guard' }, f: { reyes: 'angry', v1: 'angry' }, fight: ['reyes', 'v1', 'viper'], orbit: 0.4, shot: 'action', d: 0.6 },
      { a: { reyes: 'punch' }, d: 0.55 }, { a: { reyes: 'guard', v1: 'hit' }, d: 0.45 }, { a: { viper: 'punch', v1: 'guard' }, d: 0.55 },
      { a: { reyes: 'hit', viper: 'guard' }, f: { reyes: 'hurt' }, d: 0.45 }, { a: { v2: 'kick' }, d: 0.35 }, { a: { reyes: 'fall' }, d: 1.0 }, { a: { reyes: 'down', v2: 'idle', v1: 'idle', viper: 'idle' }, d: 0.6 },
      { s: C + 'Put him in the van.', m: { kane: [X - 0.4, Z - 0.6] }, l: { kane: 'reyes' }, f: { kane: 'neutral' }, on: 'kane', shot: 'low', wait: false },
      { shot: 'wide', d: 1.2 }] },
    () => { if (mission !== m) return; m14Hear(m); });
}
function m14Hear(m) { /* the line is still open: Moose hears everything */
  const L = PLACES.lockup, X = L.x, Z = L.z - 5; m.phase = 'hear'; COP.hidden = true; COP.car = null; COP.down = false;
  BIG.hidden = false; BIG.car = null; BIG.pos.set(X, 0, Z); BIG.angle = 0; setPlayer(BIG); cam.tx = X; cam.tz = Z;
  const M = '<b>Moose:</b> ', C = '<b>Captain Cross:</b> ', V = '<b>Voss:</b> ';
  cinema({ mus: 'villain', at: { x: X, z: Z }, wideAng: 2.6, wideR: 7, who: { Moose: 'moose' }, main: 'moose', cast: { moose: { x: X, z: Z, ang: 0.3, anim: 'phone', expr: 'worried' } },
    steps: [{ shot: 'wide', d: 1.4 },
      { s: V + '(phone) His phone is still on, boss.', on: 'moose', shot: 'close' },
      { s: C + '(phone) Leave it. Nobody\'s listening. Take him where we agreed. After tonight, he disappears.', f: { moose: 'surprised' }, on: 'moose', shot: 'ecu' },
      { s: V + '(phone) And the big man\'s family?', f: { moose: 'worried' }, on: 'moose', shot: 'low' },
      { s: C + '(phone) Lena and the girl? I put them on a plane to another city three weeks ago. He\'ll never find them.', f: { moose: 'sad' }, on: 'moose', shot: 'close' },
      { s: C + '(phone) He should have stayed in his cell.', f: { moose: 'angry' }, on: 'moose', shot: 'ecu' },
      { s: M + '(quietly) Cross. It was you. All of it.', a: { moose: 'phone' }, f: { moose: 'angry' }, on: 'moose', shot: 'low' },
      { s: M + 'Hang on, Reyes. I\'m coming.', a: { moose: 'idle' }, f: { moose: 'determined' }, on: 'moose', shot: 'close' }] },
    () => { if (mission !== m) return; m14Hunt(m); });
}
function m14Hunt(m) {
  const L = PLACES.lockup; checkpoint = 'm14hunt'; m.phase = 'hunt'; m.t = 0; m.rams = 0; m.zone = null; m.seen = false; m.lis = 0; m.callT = now - 300;
  COP.hidden = true; COP.car = null; COP.standUp(); BIG.hidden = false; BIG.car = null; if (player !== BIG) setPlayer(BIG); BIG.pos.set(L.x, 0, L.z - 5.5); BIG.angle = 0; loadCur(); cam.tx = L.x; cam.tz = L.z - 5;
  if (!m.mcar || !m.mcar.alive) { for (const o of [...vehicles]) if (!o.driverSeat && o.mode === 'parked' && Math.abs(o.pos.z - (L.z - 12)) < 4 && Math.abs(o.pos.x - L.x - 4) < 8) o.remove();
    const c = m.mcar = new Vehicle('muscle-car', L.x + 4, L.z - 12, Math.PI / 2, 'parked'); c.special = true; m.objs.push(c); }
  m.route = m14Route(); const R = m.route, van = m.van = new Vehicle('delivery-van', R[0].x + 6, R[0].z, Math.atan2(R[1].x - R[0].x, R[1].z - R[0].z), 'script'); van.special = true; van.hp = van.maxHp = 99999; van.driver = true; van.speed = 0; m.objs.push(van); m.ri = 1;
  resetStory(); story.noCops = true; story.noBust = true; story.lockSwitch = false; story.allow = -1; story.deny = [1]; story.quietSwitch = true;
  story.onSwitch = c => { if (mission !== m) return; if (c === COP) m14Listen(m, true); else if (m.listening) m14Listen(m, false); };
  say(['<b>Moose:</b> They\'ve got Reyes in a van. His phone\'s still on. If I listen, I can hear where they are.']);
  toast('Find Reyes', 'Press 3 to listen through Reyes\'s phone. Press 1 to drive as Moose');
}
function m14HuntTick(m, dt, subsDone) {
  const v = m.van, R = m.route; COP.pos.set(v.pos.x, 0, v.pos.z); COP.hidden = true;
  // the van follows its route, faster once it knows it's being chased
  if (m.ri < R.length) { const q = R[m.ri], want = Math.atan2(q.x - v.pos.x, q.z - v.pos.z), d = angDiff(v.angle, want), sp = m.seen ? 13 : 8.5;
    v.angle += clamp(d, -2.4 * dt, 2.4 * dt); v.speed += clamp((Math.abs(d) > 0.5 ? sp * 0.45 : sp) - v.speed, -10 * dt, 5 * dt);
    v.pos.x += Math.sin(v.angle) * v.speed * dt; v.pos.z += Math.cos(v.angle) * v.speed * dt; v.render();
    if (Math.hypot(q.x - v.pos.x, q.z - v.pos.z) < 3) m.ri++;
    for (const o of [...vehicles]) if (o !== v && !o.special && !o.driverSeat && o.mode === 'traffic') { const dx = o.pos.x - v.pos.x, dz = o.pos.z - v.pos.z, ahead = dx * Math.sin(v.angle) + dz * Math.cos(v.angle); if (ahead > 0 && ahead < 14 && Math.abs(dx * Math.cos(v.angle) - dz * Math.sin(v.angle)) < 3) o.remove(); }
  } else { m14Listen(m, false); return fail('The Vipers flew Reyes out of the city.'); }
  if (player === COP) { /* listening from the floor of the van */
    m.lis += dt; drawListen(m); m.obj = 'Listening through the phone...';
    if (m.lis >= 3.5 && !m.heard) { m.heard = true; m.zone = { x: v.pos.x + rand(-14, 14), z: v.pos.z + rand(-14, 14) }; say([m14Clue(m)]); toast('Moose knows where to look', 'Press 1 to switch to Moose'); }
    if (m.lis >= 9) { m.lis = 0; m.heard = false; }
    return;
  }
  // Moose: search, then ram
  const vd = dist2(player.car ? player.car.pos : player.pos, v.pos);
  if (!m.seen && (vd < 12 || (vd < 30 && !segBlocked(player.pos.x, player.pos.z, v.pos.x, v.pos.z)))) { m.seen = true; say(['<b>Moose:</b> That\'s the van. I see you.']); }
  if (m.seen && vd > 75) { m.seen = false; m.zone = { x: v.pos.x + rand(-12, 12), z: v.pos.z + rand(-12, 12) }; toast('You lost the van', 'Switch to Reyes (3) to listen again'); }
  if (m.seen) { setMarker(v.pos.x, v.pos.z, 2.6, 0xff4040); m.obj = `Ram the Vipers' van to stop it! (${m.rams}/4)`; }
  else if (m.zone) { setMarker(m.zone.x, m.zone.z, 22, 0xff5a3a); m.obj = 'Search the red circle for the Vipers\' van. Press 3 to listen through Reyes\'s phone again.'; }
  else { clearMarker(); m.obj = 'Press 3 to switch to Reyes and listen for where the van is.'; }
  const pc = player.car;
  if (pc && m.ramCd <= 0 && dist2(pc.pos, v.pos) < 4.4 && Math.abs(pc.speed) > 7) { m.ramCd = 1.1; m.rams++; m.seen = true; sfx.crash(); shake(0.5, 0.5); v.speed *= 0.35; pc.speed *= 0.4;
    for (let i = 0; i < 6; i++) puff(v.pos.x + rand(-1.5, 1.5), rand(0.5, 1.5), v.pos.z + rand(-1.5, 1.5), 0x9a9a9a, rand(0.6, 1.1), 0.8, 1, 1.6);
    if (m.rams === 2) say(['<b>Voss:</b> He\'s on us! Shake him off!']);
    if (m.rams >= 4) { v.speed = 0; v.mode = 'parked'; v.driver = false; v.smoke = true; clearMarker(); m.phase = 'fight'; story.deny = [1, 2]; story.onSwitch = null;
      for (let k = 0; k < 3; k++) { const a = v.angle + Math.PI / 2 * (k === 1 ? -1 : 1), g = spawnPed('gang', v.pos.x + Math.sin(a) * 2.2 - Math.sin(v.angle) * k, v.pos.z + Math.cos(a) * 2.2 - Math.cos(v.angle) * k, k === 2 ? LOOKS.viper : LOOKS.vipers[k % LOOKS.vipers.length]);
        g.state = 'hostile'; g.armed = true; g.hp = g.maxHp = 55; g.voice = 'thug'; g.noDrop = false; m.vipers.push(g); m.peds.push(g); if (k === 2) g.name = 'Voss'; }
      say(['<b>Voss:</b> Get out! Kill the big one!']); } }
}
function m14End(m) {
  const v = m.van, vl = (v.len || 2.8) + 1.3, bx = v.pos.x - Math.sin(v.angle) * vl, bz = v.pos.z - Math.cos(v.angle) * vl;
  if (player.car) { const c = player.car; c.speed = 0; c.mode = 'parked'; c.driverSeat = null; player.car = null; player.setVisible(true); }
  COP.hidden = false; COP.pos.set(bx + Math.cos(v.angle) * 1.2, 0, bz - Math.sin(v.angle) * 1.2); BIG.pos.set(bx - Math.cos(v.angle) * 1.2, 0, bz + Math.sin(v.angle) * 1.2); cam.tx = bx; cam.tz = bz;
  const a = v.angle + Math.PI, M = '<b>Moose:</b> ', Y = '<b>Officer Reyes:</b> ', Rc = '<b>Rico:</b> ';
  const rx = bx + Math.cos(v.angle) * 0.9, rz = bz - Math.sin(v.angle) * 0.9, mx = bx - Math.cos(v.angle) * 0.9 + Math.sin(a) * 0.6, mz = bz + Math.sin(v.angle) * 0.9 + Math.cos(a) * 0.6;
  cinema({ mus: 'hope', at: { x: bx, z: bz }, wideAng: a + 0.6, wideR: 8, who: { Moose: 'moose', 'Officer Reyes': 'reyes' }, hideCars: [],
    cast: { moose: { x: mx, z: mz, ang: angTo(mx, mz, rx, rz), look2: 'reyes' }, reyes: { x: rx, z: rz, ang: angTo(rx, rz, mx, mz), anim: 'kneel', expr: 'hurt', look2: 'moose' } },
    steps: [{ shot: 'wide', d: 1.2 },
      { s: M + 'Reyes! Hey. Talk to me.', f: { moose: 'worried' }, on: 'moose', shot: 'ots', to: 'reyes' },
      { s: Y + 'Moose... You heard all of it?', a: { reyes: 'idle' }, f: { reyes: 'hurt' }, on: 'reyes', shot: 'close' },
      { s: M + 'Every word. Cross took Lena and Maya. He sent them to another city.', f: { moose: 'angry' }, a: { moose: 'angry' }, on: 'moose', shot: 'close' },
      { s: Y + 'And that jet was going to take me the same way.', a: { reyes: 'point' }, f: { reyes: 'worried' }, on: 'reyes', shot: 'two', to: 'moose' },
      { s: M + 'Rico. Can you fly a plane?', a: { moose: 'phone' }, f: { moose: 'determined' }, on: 'moose', shot: 'ecu' },
      { s: Rc + '(phone) A plane? I... I don\'t know. I\'ve never tried.', on: 'moose', shot: 'low' },
      { s: M + 'Then learn. Fast. We\'re going after them.', f: { moose: 'determined' }, on: 'moose', shot: 'close' },
      { a: { moose: 'idle', reyes: 'nod' }, f: { reyes: 'determined' }, shot: 'wide', d: 1.6 }] },
    () => { if (mission === m) pass(); });
}
const angTo = (ax, az, bx, bz) => Math.atan2(bx - ax, bz - az);
// ---- Mission 15 (Rico): flying lessons with Captain Ada. Taxi, take off, fly the rings over the city, land on the runway
const M15_RINGS = [[110, -150, 70], [160, 10, 80], [70, 130, 90], [-80, 150, 75], [-160, 10, 70], [-80, -140, 60]];
const M15_GATES = [[-430, -280, 55], [-300, -280, 30]];
function m15Ring(x, z, y, ang, col = 0xff8a2a) { const g = new THREE.Mesh(new THREE.TorusGeometry(9, 0.7, 8, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9 })); g.position.set(x, y, z); g.rotation.y = ang; scene.add(g); return g; }
MISSIONS.push({
  title: 'Mission 15: Wings', reward: 5000, retry: true, trigger: 'm15', only: 1, fly: true,
  start(m) {
    m.objs = []; m.peds = []; m.rings = []; m.said = {};
    for (const c of crew) { c.call = null; c.escortT = 0; c.cuffed = false; }
    resetStory(); story.noCops = true; story.lockSwitch = true; story.allow = 1; story.noBust = true; state.heat = 0; callOffCops(); viperEnd();
    setPlayer(SMALL); state.hp = 100; if (player.car) { const v = player.car; v.speed = 0; v.mode = 'parked'; v.driverSeat = null; player.car = null; player.setVisible(true); }
    state.clock = 15 * 60;
    const T = m.plane = flyables.find(p => p.kind === 'prop'); T.pos.set(T.home.x, 0, T.home.z); T.ang = T.home.ang; T.y = 0; T.speed = 0; T.g.visible = true; placePlane(T);
    const A = AIRPORT, X = PLACES.m15.x, Z = PLACES.m15.z; SMALL.pos.set(X - 0.9, 0, Z - 0.6); SMALL.angle = Math.PI / 2; loadCur(); cam.tx = X; cam.tz = Z;
    if (checkpoint === 'm15land') return m15Land(m);
    const ada = m.ada = spawnPed('vee', X + 0.9, Z - 0.6, LOOKS.marlow); ada.name = 'Captain Ada'; ada.state = 'idle'; ada.face = SMALL.pos; m.peds.push(ada);
    m.phase = 'brief'; m.t = 0; story.lock = true;
    const Ad = '<b>Captain Ada:</b> ', R = '<b>Rico:</b> ';
    cinema({ mus: 'happy', at: { x: X, z: Z }, wideAng: 0.3, wideR: 8, who: { 'Captain Ada': 'ada', Rico: 'rico' },
      cast: { rico: { x: X - 0.9, z: Z - 0.6, ang: Math.PI / 2, look2: 'ada' }, ada: { x: X + 0.9, z: Z - 0.6, ang: -Math.PI / 2, look: 'marlow', look2: 'rico' } },
      steps: [{ shot: 'wide', d: 1.4 },
        { s: Ad + 'You\'re Rico? Your big friend called. He said, and I quote, teach him fast.', a: { ada: 'cross' }, f: { ada: 'smirk' }, on: 'ada', shot: 'close' },
        { s: R + 'That\'s the plan. How fast can you do it?', f: { rico: 'determined' }, on: 'rico', shot: 'ots', to: 'ada' },
        { s: Ad + 'Most people take months. You get one afternoon. Crash my plane and you pay for it.', a: { ada: 'talk' }, f: { ada: 'neutral' }, on: 'ada', shot: 'two', to: 'rico' },
        { s: R + 'I passed my boat test first try.', a: { rico: 'shrug' }, f: { rico: 'smirk' }, on: 'rico', shot: 'close' },
        { s: Ad + 'Boats don\'t fall out of the sky. The yellow trainer, on the apron. Get in.', a: { ada: 'point' }, f: { ada: 'smirk' }, on: 'ada', shot: 'low' },
        { shot: 'wide', d: 1 }] },
      () => { if (mission !== m) return; story.lock = false; m.phase = 'board'; m.t = 0; if (m.ada && peds.includes(m.ada)) { removePed(m.ada); m.ada = null; } });
  },
  tick(m, dt) {
    m.t += dt; const subsDone = subT <= 0 && subQ.length === 0, A = AIRPORT, T = m.plane, F = fly && fly.p === T ? fly : null, radio = (k, lines) => { if (!m.said[k]) { m.said[k] = true; say(lines); } };
    const Ad = '<b>Captain Ada:</b> (radio) ';
    if (m.phase !== 'brief' && m.phase !== 'board' && m.phase !== 'end' && !F) { m.obj = 'Get back in the yellow trainer (E).'; setMarker(T.pos.x, T.pos.z, 3); return; }
    switch (m.phase) {
      case 'brief': case 'end': m.obj = '...'; break;
      case 'board': m.obj = 'Get in the yellow trainer on the apron (E next to it).'; setMarker(T.pos.x, T.pos.z, 3);
        if (F) { clearMarker(); m.phase = 'taxi'; m.ti = 0; m.t = 0; radio('taxi', [Ad + 'I\'m right here in the seat next to you. W opens the throttle, S closes it and brakes. A and D steer.', Ad + 'Taxi to the runway. Follow the markers, and keep it slow.']); } break;
      case 'taxi': { const pts = [{ x: -150, z: A.apron1 - 1 }, { x: -150, z: A.rw }], q = pts[m.ti]; m.obj = 'Taxi to the runway: follow the yellow markers. Keep it slow.'; setMarker(q.x, q.z, 3.5);
        if (T.speed > 16 && !m.said.slow) radio('slow', [Ad + 'Easy! This is a taxiway, not a racetrack.']);
        if (dist2(T.pos, q) < 6) { m.ti++; if (m.ti >= pts.length) { clearMarker(); m.phase = 'takeoff'; m.t = 0; radio('to', [Ad + 'Turn right, down the runway. Full throttle. When you pass sixty, hold Space to lift the nose.', Ad + 'Climb to sixty meters.']); } }
        break; }
      case 'takeoff': { m.obj = F.ground ? 'Line up east along the runway. Full throttle (W), then hold Space past 60 km/h.' : `Climb to 60 meters (${Math.round(T.y)} m).`; clearMarker();
        if (!F.ground && !m.said.air) radio('air', [Ad + 'You\'re flying! Don\'t pull too hard. If you go too slow, you stall.']);
        if (T.y >= 60) { m.phase = 'rings'; m.ri = 0; m.t = 0; for (let i = 0; i < M15_RINGS.length; i++) { const [x, z, y] = M15_RINGS[i], [nx, nz] = M15_RINGS[(i + 1) % M15_RINGS.length], [px, pz] = M15_RINGS[(i + M15_RINGS.length - 1) % M15_RINGS.length]; m.rings.push(m15Ring(x, z, y, Math.atan2(nx - px, nz - pz))); }
          radio('rings', [Ad + 'Nice climb. Now fly through the rings over the city. A and D bank the plane to turn. Space and Shift for the nose.']); }
        break; }
      case 'rings': { const rg = m.rings[m.ri], [x, z, y] = M15_RINGS[m.ri];
        m.rings.forEach((r, i) => { r.material.color.set(i === m.ri ? 0xff8a2a : i < m.ri ? 0x3a3a3a : 0xffe0a0); r.material.opacity = i < m.ri ? 0 : i === m.ri ? 0.95 : 0.35; r.scale.setScalar(i === m.ri ? 1 + Math.sin(now * 4) * 0.04 : 1); });
        m.obj = `Fly through the rings (${m.ri}/${M15_RINGS.length}). The next one is ${Math.round(y)} m high, you are at ${Math.round(T.y)} m.`; setMarker(x, z, 9, 0xff8a2a);
        if (Math.hypot(T.pos.x - x, T.pos.z - z, T.y - y) < 11) { sfx.cash(); m.ri++; floatText('Ring ' + m.ri + '/' + M15_RINGS.length, player.pos, '#ffcc33');
          if (m.ri === 2) radio('r2', [Ad + 'Good. Bank, then pull the nose up a little to make the turn tighter.']);
          if (m.ri === 4) radio('r4', [Ad + 'You\'re a natural. Don\'t tell anyone I said that.']);
          if (m.ri >= M15_RINGS.length) { for (const r of m.rings) scene.remove(r); m.rings = []; m.phase = 'land'; m.gi = 0; checkpoint = 'm15land'; M15_GATES.forEach(([gx, gz, gy]) => m.rings.push(m15Ring(gx, gz, gy, Math.PI / 2, 0x3aff7a))); toast('Checkpoint', 'If you crash now, you restart at the landing');
            radio('land', [Ad + 'Last thing, and the hardest. Landing. Swing out west of the airport and come in low, through the green gates.', Ad + 'Throttle down, nose level, and touch the runway gently. Then brake with S.']); } }
        if (fly && T.speed < PLANE_STATS.prop.stall && !F.ground) radio('stall', [Ad + 'You\'re stalling! Throttle up and push the nose down!']);
        break; }
      case 'land': { if (m.gi < M15_GATES.length) { const [x, z, y] = M15_GATES[m.gi]; m.obj = `Come in from the west through the green gates (${m.gi}/${M15_GATES.length}), then land on the runway.`; setMarker(x, z, 9, 0x3aff7a);
          m.rings.forEach((r, i) => { r.material.opacity = i < m.gi ? 0 : i === m.gi ? 0.95 : 0.4; });
          if (Math.hypot(T.pos.x - x, T.pos.z - z, T.y - y) < 13) { sfx.cash(); m.gi++; } }
        else { m.obj = F.ground ? 'Brake to a stop on the runway (S).' : 'Touch down gently on the runway: throttle down, nose level.'; setMarker((A.rwx0 + A.rwx1) / 2 - 60, A.rw, 9, 0x3aff7a); }
        if (F.ground && m.gi >= M15_GATES.length && onRunway(T.pos.x, T.pos.z) && T.speed < 3 && F.throttle < 0.1) { clearMarker(); for (const r of m.rings) scene.remove(r); m.rings = []; m.phase = 'end'; m.t = 0; story.lock = true; setTimeout(() => { if (mission === m) m15End(m); }, 600); }
        break; }
    }
  },
  done(m) { checkpoint = null; resetStory(); state.pilot = true; save(); for (const r of m.rings) scene.remove(r); for (const p of m.peds) if (peds.includes(p)) removePed(p);
    toast('Rico can fly now', 'Any plane at the airport: walk up to it as Rico and press E'); },
  cleanup(m) { resetStory(); for (const r of m.rings || []) scene.remove(r); m.rings = []; for (const p of m.peds) if (peds.includes(p)) removePed(p); if (fly) exitPlane(true); clearMarker(); },
});
function m15Land(m) { /* checkpoint: already in the air west of the airport, lined up with the green gates */
  const T = m.plane, S = PLANE_STATS.prop; m.phase = 'land'; m.gi = 0; m.t = 0; m.said = { taxi: 1, slow: 1, to: 1, air: 1, rings: 1, r2: 1, r4: 1 };
  T.pos.set(-560, 0, AIRPORT.rw); T.ang = Math.PI / 2; T.g.visible = true; SMALL.pos.set(T.pos.x, 0, T.pos.z);
  enterPlane(T); fly.ground = false; fly.throttle = 0.35; fly.vy = 0; T.y = 65; T.speed = S.stall * 1.35; T.pitch = 0; T.roll = 0; placePlane(T);
  cam.tx = T.pos.x; cam.tz = T.pos.z; fly.camP = null;
  M15_GATES.forEach(([gx, gz, gy]) => m.rings.push(m15Ring(gx, gz, gy, Math.PI / 2, 0x3aff7a)));
  toast('Checkpoint', 'Back on the landing approach');
  say(['<b>Captain Ada:</b> (radio) Throttle down, nose level, and touch the runway gently. Then brake with S.']);
}
function m15End(m) {
  const T = m.plane; exitPlane(true); T.speed = 0; const s = Math.sin(T.ang), c = Math.cos(T.ang), X = T.pos.x - c * 7, Z = T.pos.z + s * 7;
  SMALL.pos.set(X, 0, Z); cam.tx = X; cam.tz = Z; const ada = m.ada = spawnPed('vee', X + s * 1.6, Z + c * 1.6, LOOKS.marlow); ada.name = 'Captain Ada'; ada.state = 'idle'; m.peds.push(ada);
  const Ad = '<b>Captain Ada:</b> ', R = '<b>Rico:</b> ', M = '<b>Moose:</b> ';
  cinema({ mus: 'happy', at: { x: X, z: Z }, wideAng: T.ang + 2.2, wideR: 12, who: { 'Captain Ada': 'ada', Rico: 'rico' },
    cast: { rico: { x: X, z: Z, ang: T.ang, look2: 'ada' }, ada: { x: X + s * 1.6, z: Z + c * 1.6, ang: T.ang + Math.PI, look: 'marlow', look2: 'rico' } },
    steps: [{ shot: 'wide', d: 1.4 },
      { s: Ad + 'Smooth. I\'ve seen pilots with ten years in the air land worse than that.', a: { ada: 'nod' }, f: { ada: 'happy' }, on: 'ada', shot: 'close' },
      { s: R + 'So I passed?', f: { rico: 'surprised' }, on: 'rico', shot: 'ots', to: 'ada' },
      { s: Ad + 'You passed. The planes on the apron are yours to use. Try not to bring them back in pieces.', a: { ada: 'point' }, f: { ada: 'smirk' }, on: 'ada', shot: 'two', to: 'rico' },
      { s: R + 'Moose. I can fly.', a: { rico: 'phone' }, f: { rico: 'laugh' }, on: 'rico', shot: 'ecu' },
      { s: M + '(phone) Good. Now we find out where Cross sent that plane.', f: { rico: 'determined' }, on: 'rico', shot: 'low' },
      { a: { rico: 'fistpump' }, f: { rico: 'happy' }, shot: 'wide', d: 1.6 }] },
    () => { if (mission === m) pass(); });
}
const bribeChance = () => Math.min(0.9, (state.bribe || 0) / 30000 * 0.9);
let bribeRollT = 0, bribeSafeT = 0;
function bribeLook(c = player) { // does a paid cop look the other way? one roll every few seconds; a success covers you for a while
  if (c === COP || !state.bribe || mission) return false;
  if (now < bribeSafeT) return true; if (now < bribeRollT) return false; bribeRollT = now + 6;
  if (Math.random() < bribeChance()) { bribeSafeT = now + 8; toast('A cop on Reyes\' list looks the other way', c.name + ' walks free'); return true; }
  return false;
}
function payrollMenu() {
  const pct = () => Math.round(bribeChance() * 100), pay = n => { if (state.money < n) { toast('Not enough money', `You have $${Math.floor(state.money).toLocaleString()}`); return; } state.money -= n; state.bribe = (state.bribe || 0) + n; sfx.cash(); updateHud(); save(); payrollMenu(); };
  openMenu('TATE\'S LIST', `Cops who hate Cross, quietly on your payroll. Paid so far: $${(state.bribe || 0).toLocaleString()}. Chance a cop lets Moose or Rico go: ${pct()}% (max 90%). You have $${Math.floor(state.money).toLocaleString()}.`,
    [1000, 5000, 10000].map(n => ({ label: `Pay $${n.toLocaleString()}`, right: `+${Math.round(n / 30000 * 90)}%`, act: () => pay(n) })));
}
// Kade's BOSS jobs for Rico (after Mission 9): harder, better paid
const BOSS_JOBS = [
  { title: 'BOSS: Armored van', reward: 4000, start(j) { const sp = sidewalkPoint(70, 140), rp = roadPoint(sp); const v = j.van = armoredVan(rp.x, rp.z, rp.axis === 'x' ? 0 : Math.PI / 2); j.objs.push(v); j.vs = {}; j.guards = [];
      say(['<b>Kade:</b> (phone) Another armored van is on its rounds. Same deal. Stop it, lose the heat, bring it to me.']); },
    tick(j, dt) { const v = j.van; if (!v.alive || v.burnT > 0) return jobFail('The van was destroyed.');
      if (!j.stalled) { vanDrive(v, j.vs, dt); if (v.hp < v.maxHp) j.vs.fast = true; j.obj = `Stop the armored van: ram or shoot it. Armor ${Math.max(0, Math.round(100 * (v.hp - v.maxHp * 0.45) / (v.maxHp * 0.55)))}%`; setMarker(v.pos.x, v.pos.z, 2.8, 0x6aff8a);
        if (v.hp <= v.maxHp * 0.45) { j.stalled = true; vanStall(v, j.guards).forEach(g => j.peds.push(g)); } return; }
      bossDeliver(j, v, STAR_AT[2]); } },
  { title: 'BOSS: Hot wheels', reward: 3000, start(j) { const sp = sidewalkPoint(70, 140), rp = roadPoint(sp); const v = j.car = new Vehicle('sports-car', rp.axis === 'x' ? rp.x + RHW - 1.3 : rp.x, rp.axis === 'x' ? rp.z : rp.z + RHW - 1.3, rp.axis === 'x' ? 0 : Math.PI / 2, 'parked'); v.special = true; v.parts.paint.color.setHex(0xd8b030); j.objs.push(v); j.guards = [];
      for (let i = 0; i < 3; i++) { const g = spawnPed('gang', v.pos.x + rand(-4, 4), v.pos.z + rand(-4, 4), LOOKS.guard); g.state = 'idle'; g.armed = true; g.hp = g.maxHp = 50; j.guards.push(g); j.peds.push(g); }
      say(['<b>Kade:</b> (phone) A collector wants a gold sports car. It has three bodyguards. Take it, lose the cops, bring it in clean.']); },
    tick(j) { const v = j.car; if (!v.alive || v.burnT > 0) return jobFail('The car was wrecked.');
      if (!j.hot && dist2(player.pos, v.pos) < 18) { j.hot = true; for (const g of j.guards) if (!g.down) g.state = 'hostile'; }
      if (!j.got) { j.obj = 'Steal the gold sports car (green marker). Its bodyguards are armed.'; setMarker(v.pos.x, v.pos.z, 2.4, 0x6aff8a); if (player.car === v) j.got = true; else return; }
      bossDeliver(j, v, STAR_AT[1], () => { j.reward = Math.round(3000 * clamp(v.hp / v.maxHp, 0.4, 1)); }); } },
  { title: 'BOSS: Getaway driver', reward: 3500, start(j) { const shop = pick(SHOPS.diners.filter(q => !q.ps && dist2(q, player.pos) > 50)) || SHOPS.diners[0]; j.at = shop;
      if (!player.car) { const v = new Vehicle('muscle-car', player.pos.x + 3, player.pos.z, 0, 'parked'); resolveStatic(v.pos, v.radius); v.special = true; j.objs.push(v); }
      say(['<b>Kade:</b> (phone) Two of my people are robbing a diner. They need a driver. Pick them up, lose the cops, drop them with me.']); },
    tick(j) {
      if (!j.crew) { j.obj = player.car ? 'Drive to the diner and pick up Kade\'s robbers (green marker).' : 'Get a car first.'; setMarker(j.at.x, j.at.z + 4, 4, 0x6aff8a);
        if (player.car && !player.car.isBike && dist2(player.car.pos, j.at) < 12) { j.crew = true; clearMarker(); sfx.door(); toast('"Go, go, go!"', 'Two robbers jump in'); j.car = player.car; addHeat(0, STAR_AT[3]); } return; }
      if (player.car !== j.car) { j.obj = 'Get back in the car! The robbers are waiting.'; setMarker(j.car.pos.x, j.car.pos.z, 2.4); if (!j.car.alive || j.car.burnT > 0) jobFail('The getaway car was wrecked.'); return; }
      bossDeliver(j, j.car, 0); } },
];
function bossDeliver(j, v, heat, onDone) { // after the grab: N stars, lose them, drive to Kade
  if (!j.heatOn && player.car === v) { j.heatOn = true; if (heat) addHeat(0, heat); }
  if (player.car !== v) { j.obj = 'Get back in!'; setMarker(v.pos.x, v.pos.z, 2.4); return; }
  const s2 = stars(); if (s2) { j.obj = `Lose the cops (${s2} star${s2 > 1 ? 's' : ''})`; clearMarker(); return; }
  j.obj = 'Bring it to Kade at the big parking lot (yellow marker).'; setMarker(KADE.x, KADE.z, 4);
  if (dist2(v.pos, KADE) < 7 && Math.abs(v.speed) < 5) { if (onDone) onDone(); v.speed = 0; if (v.armored) { player.car = null; player.setVisible(true); v.driverSeat = null; } jobPass(); }
}
function addBossJobs(force) { if ((!force && state.mission < 9) || JOBS.rico.includes(BOSS_JOBS[0])) return; JOBS.rico.splice(1, 0, ...BOSS_JOBS); }
const gangOn = () => !!(state.gang && state.mission >= 8);
const gangSize = () => Math.min(5, 1 + Math.floor(((state.gang && state.gang.respect) || 0) / 20));
let allies = [], gangCd = 0;
function allyFight(a, dt, power = 1) { // a friendly fighter: walk up to the nearest enemy and punch (armed ones shoot)
  if (!a || !peds.includes(a)) return false;
  a.aiCd = (a.aiCd || 0) - dt; a.thinkT = (a.thinkT || 0) - dt;
  if (a.thinkT <= 0) { a.thinkT = 0.4; let best = null, bd = 22; for (const p of peds) { if (p.down || p === a || p.role === 'vee' || p.role === 'vip' || p.role === 'cop' || p.scripted) continue; if (!(p.role === 'gang' || (p.state === 'hostile'))) continue; const d = dist2(p.pos, a.pos); if (d < bd && dist2(p.pos, player.pos) < 26) { bd = d; best = p; } } a.foe = best; }
  const f = a.foe && !a.foe.down && peds.includes(a.foe) ? a.foe : null; if (!f) return false;
  const d = dist2(f.pos, a.pos);
  if (a.gun && d < 13) { a.state = 'idle'; a.face = f.pos; if (a.aiCd <= 0) { a.aiCd = rand(0.8, 1.2); const hit = Math.random() < 0.55; tracer(new THREE.Vector3(a.pos.x, 1.2, a.pos.z), new THREE.Vector3(f.pos.x + (hit ? 0 : rand(-1.5, 1.5)), 1.1, f.pos.z + (hit ? 0 : rand(-1.5, 1.5)))); if (dist2(a.pos, player.pos) < 60) sfx.pistol(); if (hit) hurtPed(f, 14 * power, false, Math.sign(f.pos.x - a.pos.x) || 1); } return true; }
  if (d > 1.4) { a.state = 'goto'; a.goal = { x: f.pos.x, z: f.pos.z }; a.gotoSp = 5; return true; }
  a.state = 'idle'; a.face = f.pos; if (a.aiCd <= 0) { a.aiCd = 0.75; a.punchT = PUNCH_T; sfx.punch(); hurtPed(f, 20 * power, false, Math.sign(f.pos.x - a.pos.x) || 1); } return true;
}
function gangCall() {
  if (!gangOn()) return false;
  if (legal()) return false;
  if (mission) { toast('Not during a story mission'); return true; }
  if (player !== BIG) return false; /* the Wardens are Moose's friends: H is just help for the others */
  if (gangCd > 0) { toast('The Wardens are busy', `Call again in ${Math.ceil(gangCd)} s`); return true; }
  const n = gangSize(); gangCd = 60; player.phoneOn = true; setTimeout(() => { player.phoneOn = false; }, 3500);
  say(['<b>' + player.name + ':</b> (phone) Dex, I need the Wardens. Now.', '<b>Dex:</b> (phone) Hang on. My people are on their way.']);
  for (let i = 0; i < n; i++) { const q = sidewalkPoint(16, 30); /* they come walking in along the sidewalks */ const w = spawnPed('vee', q.x, q.z, pick(LOOKS.wardens)); w.state = 'goto'; w.goal = { x: player.pos.x, z: player.pos.z }; w.gotoSp = 5; w.gun = i % 2 === 1; w.lifeT = 120; w.slot = i; w.name = 'Warden'; allies.push(w); }
  toast(`${n} Warden${n > 1 ? 's' : ''} on the way`, `Respect ${state.gang.respect}. Do gang missions (G) to get more help.`); return true;
}
function alliesTick(dt) {
  gangCd = Math.max(0, gangCd - dt); if (!allies.length) return;
  const P = player.car ? player.car.pos : player.pos;
  for (const a of [...allies]) {
    a.lifeT -= dt; const d = dist2(a.pos, P);
    if (!peds.includes(a) || a.lifeT < -12 || (a.lifeT <= 0 && d > 22) || d > 110 || mission) { if (peds.includes(a)) removePed(a); allies.splice(allies.indexOf(a), 1); if (!allies.length && !mission) toast('The Wardens head home'); continue; }
    if (a.lifeT <= 0) { a.state = 'goto'; a.goal = { x: a.pos.x + (a.pos.x - P.x) * 3, z: a.pos.z + (a.pos.z - P.z) * 3 }; a.gotoSp = 2; continue; }
    a.chkT = (a.chkT || 0) - dt; if (a.chkT <= 0) { /* stuck behind a building? step round to a sidewalk spot near you */ if (a.lastP && Math.hypot(a.pos.x - a.lastP.x, a.pos.z - a.lastP.z) < 0.6 && a.state === 'goto' && dist2(a.pos, a.goal) > 3) { const q = sidewalkPoint(4, 12); if (dist2(q, P) < 14) a.pos.set(q.x, 0, q.z); } a.lastP = { x: a.pos.x, z: a.pos.z }; a.chkT = 2; }
    if (allyFight(a, dt)) continue;
    const ang = (a.slot / 5) * TAU + 0.6, tx = P.x + Math.cos(ang) * 2.6, tz = P.z + Math.sin(ang) * 2.6;
    if (Math.hypot(a.pos.x - tx, a.pos.z - tz) > 1.2) { a.state = 'goto'; a.goal = { x: tx, z: tz }; a.gotoSp = d > 8 ? 5 : 2.6; } else { a.state = 'idle'; a.face = player.pos; }
  }
}
const GANG_JOBS = [
  { title: 'Clear the corner', reward: 500, respect: 10, start(j) {
      const sp = sidewalkPoint(50, 120); j.at = sp; j.foes = [];
      for (let i = 0; i < 4; i++) { const g = spawnPed('gang', sp.x + rand(-3, 3), sp.z + rand(-3, 3), pick(LOOKS.vipers)); g.state = 'idle'; g.melee = i !== 3; g.armed = i === 3; g.dmg = 5; g.hp = g.maxHp = 40; g.noDrop = true; j.foes.push(g); j.peds.push(g); }
      say(['<b>Dex:</b> (phone) Vipers are selling on one of our corners. Run them off it.']);
    }, tick(j) { const left = j.foes.filter(g => !g.down); if (!j.hot && dist2(player.pos, j.at) < 16) { j.hot = true; for (const g of left) g.state = 'hostile'; }
      j.obj = `Run the Viper dealers off the corner (${j.foes.length - left.length}/${j.foes.length})`; if (left.length) setMarker(left[0].pos.x, left[0].pos.z, 2, 0x6aff8a); else gangPass(); } },
  { title: 'Wreck the stash car', reward: 700, respect: 10, start(j) {
      const sp = sidewalkPoint(60, 130), rp = roadPoint(sp); const v = j.car = new Vehicle('delivery-van', rp.axis === 'x' ? rp.x + LANE * 1.4 : rp.x, rp.axis === 'x' ? rp.z : rp.z + LANE * 1.4, rp.axis === 'x' ? 0 : Math.PI / 2, 'parked'); v.special = true; v.parts.paint.color.setHex(0x1f6a1f); j.objs.push(v); j.foes = [];
      for (const s2 of [-1, 1]) { const g = spawnPed('gang', v.pos.x + s2 * 3, v.pos.z + 2.5, pick(LOOKS.vipers)); g.state = 'idle'; g.armed = true; g.hp = g.maxHp = 40; g.noDrop = true; j.foes.push(g); j.peds.push(g); }
      say(['<b>Dex:</b> (phone) The Vipers keep their drugs in a green van. Wreck it. Shoot it, ram it, whatever it takes.']);
    }, tick(j) { const v = j.car; if (!j.hot && dist2(player.pos, v.pos) < 20) { j.hot = true; for (const g of j.foes) if (!g.down) g.state = 'hostile'; }
      if (!v.alive || v.burnT > 0) return gangPass(); j.obj = `Wreck the Vipers' green stash van (${Math.max(0, Math.round(v.hp))} hp left)`; setMarker(v.pos.x, v.pos.z, 2.6, 0x6aff8a); } },
  { title: 'Shakedown', reward: 800, respect: 12, start(j) {
      const shop = pick(SHOPS.diners.filter(q => !q.ps && dist2(q, player.pos) > 40)) || SHOPS.diners[0]; j.at = shop; j.wave = 0; j.foes = [];
      j.keeper = spawnPed('vee', shop.x, shop.z + 1, pick(LOOKS.civ)); j.keeper.state = 'idle'; j.peds.push(j.keeper);
      for (let i = 0; i < 3; i++) { const g = spawnPed('gang', shop.x - 2 + i * 2, shop.z + 3, pick(LOOKS.vipers)); g.state = 'idle'; g.face = j.keeper.pos; g.melee = true; g.dmg = 5; g.hp = g.maxHp = 40; g.noDrop = true; j.foes.push(g); j.peds.push(g); }
      say(['<b>Dex:</b> (phone) The Vipers are squeezing a diner owner for protection money. Go teach them some manners.']);
    }, tick(j) { const left = j.foes.filter(g => !g.down); if (!j.hot && dist2(player.pos, j.at) < 16) { j.hot = true; for (const g of left) g.state = 'hostile'; }
      if (j.hot && !left.length && j.wave < 1) { j.wave++; toast('More Vipers!', 'They brought friends'); const a = j.at; for (let i = 0; i < 3; i++) { const g = spawnPed('gang', a.x + rand(-14, 14), a.z + 16, pick(LOOKS.vipers)); g.state = 'hostile'; g.melee = i !== 1; g.armed = i === 1; g.dmg = 5; g.hp = g.maxHp = 40; g.noDrop = true; j.foes.push(g); j.peds.push(g); } return; }
      j.obj = `Save the diner from the Vipers (${j.foes.length - left.length}/${j.foes.length})`; setMarker(j.at.x, j.at.z, 2, 0x6aff8a); if (j.hot && !left.length) gangPass(); } },
  { title: 'Dirty money', reward: 900, respect: 14, start(j) {
      const sp = sidewalkPoint(60, 130); j.at = sp; j.foes = [];
      const c = j.courier = spawnPed('gang', sp.x, sp.z, LOOKS.viper); c.state = 'idle'; c.melee = true; c.dmg = 6; c.hp = c.maxHp = 70; c.noDrop = true; j.foes.push(c); j.peds.push(c);
      for (const s2 of [-1, 1]) { const g = spawnPed('gang', sp.x + s2 * 2, sp.z + 1.5, pick(LOOKS.vipers)); g.state = 'idle'; g.melee = true; g.dmg = 5; g.hp = g.maxHp = 40; g.noDrop = true; j.foes.push(g); j.peds.push(g); }
      say(['<b>Dex:</b> (phone) A Viper courier is carrying a bag of drug money. Take it off him and bring it to the Lantern.']);
    }, tick(j, dt) { const c = j.courier;
      if (!j.bag) { if (!j.hot && dist2(player.pos, j.at) < 16) { j.hot = true; for (const g of j.foes) if (!g.down) g.state = 'hostile'; }
        if (c.down) { j.bag = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), new THREE.MeshLambertMaterial({ color: 0x4a6a3a })); j.bag.scale.set(1, 0.8, 1); j.bag.position.set(c.pos.x + 1, 0.36, c.pos.z); scene.add(j.bag); }
        j.obj = 'Take down the Viper courier (green marker) and grab his money bag.'; setMarker(c.pos.x, c.pos.z, 2, 0x6aff8a); return; }
      if (!j.got) { j.bag.rotation.y += dt * 2; j.obj = 'Grab the money bag.'; setMarker(j.bag.position.x, j.bag.position.z, 1.4, 0x6aff8a); if (Math.hypot(j.bag.position.x - player.pos.x, j.bag.position.z - player.pos.z) < 1.4) { j.got = true; scene.remove(j.bag); sfx.cash(); } return; }
      const L = SHOPS.club[0]; j.obj = 'Bring the money to the Lantern (yellow marker).'; setMarker(L.x, L.z + 3, 3);
      if (dist2(player.car ? player.car.pos : player.pos, { x: L.x, z: L.z + 3 }) < 6) gangPass(); },
    cleanup(j) { if (j.bag) scene.remove(j.bag); } },
];
function gangPass() { const j = job; if (!j) return; state.gang.respect += j.def.respect; jobPass(); setTimeout(() => toast(`Respect +${j.def.respect}  (now ${state.gang.respect})`, `${gangSize()} Warden${gangSize() > 1 ? 's' : ''} come when you call (H)`), 3200); }
function startGangJob() {
  if (!gangOn()) return false;
  if (legal()) { goingStraight('No more gang jobs. Press ' + (player === crew[0] ? '1' : '2') + ' twice for legal work'); return true; }
  if (mission) { toast('Not now', 'Finish the story mission first'); return true; }
  if (player !== BIG) { toast('Gang missions are Moose\'s', 'The Wardens only work with Moose. Switch to Moose (1)'); return true; }
  if (job && !job.gangJob) { toast('Job in progress', job.def.title); return true; }
  let i = state.gang.i || 0; if (job) { const old = job; job = null; jobCleanup(old); quietSubs(); }
  const def = GANG_JOBS[i % GANG_JOBS.length]; state.gang.i = (i + 1) % GANG_JOBS.length; lastSide = { i: crew.indexOf(player), def };
  job = { def, t: 0, obj: '', objs: [], peds: [], reward: def.reward, who: player, gangJob: true };
  initAudio(); sfx.hit(); toast('GANG MISSION: ' + def.title, `Pays $${def.reward} and +${def.respect} respect · G again for another`); def.start(job); updateHud(); return true;
}
// ---- Mission 16 (Moose, then all three): kidnap Captain Cross outside the station, a cop chase to an old factory, make him talk, then grab Voss at the steelworks
const M16 = { door: { x: -150, z: -126.5 }, crossCar: { x: -163, z: -117.2 }, moose: { x: -127, z: -112.5 }, carAt: { x: -150, z: -117.2 }, fac: { x: -96, z: -62.6 }, facWalk: { x: -96, z: -66.8 } };
const OLDF = { O: { x: 330, z: 540 } };
const oldfIn = (() => { /* the old factory where the crew takes Cross: a bare concrete room, one lamp, a chair */
  const O = OLDF.O, g = new THREE.Group(); scene.add(g);
  const mat = c => new THREE.MeshLambertMaterial({ color: c });
  const voidM = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshBasicMaterial({ color: 0x08090c })); voidM.rotation.x = -Math.PI / 2; voidM.position.set(O.x, 0.004, O.z); g.add(voidM);
  const conc = (() => { const c = canvas(128, 128), x = c.getContext('2d'); noiseFill(x, 128, 128, '#4e5054', 0.2); x.fillStyle = 'rgba(30,20,10,.25)'; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(Math.random() * 128, Math.random() * 128, rand(6, 18), 0, 7); x.fill(); } return ctex(c, 4, 3); })();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 14), new THREE.MeshLambertMaterial({ map: conc })); floor.rotation.x = -Math.PI / 2; floor.position.set(O.x, 0.02, O.z); g.add(floor);
  const box = (x, z, w, d, h, c, solid = true, y = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y + h / 2, z); g.add(m); if (solid) addBox(x, z, w, d, h + y); return m; };
  box(O.x, O.z - 7, 18, 0.5, 5, 0x5a4e46); box(O.x - 9, O.z, 0.5, 14, 5, 0x5a4e46); box(O.x + 9, O.z, 0.5, 14, 5, 0x5a4e46); box(O.x, O.z + 7, 18, 0.5, 5, 0x4e443e);
  const door = box(O.x + 4, O.z + 6.7, 6, 0.12, 4, 0x6a5a3a, false); for (let i = 0; i < 8; i++) box(O.x + 4, O.z + 6.6, 6, 0.04, 0.06, 0x3a3020, false, 0.3 + i * 0.5);
  for (const [x, z, w, d, h, c] of [[-7, -5.5, 2, 2, 1.6, 0x8a6a3a], [-7, -3.2, 1.6, 1.6, 1.2, 0x7a5a32], [6.5, -5, 3.5, 2.5, 2.4, 0x4a5a6a], [7.5, 3.5, 1.4, 3, 1, 0x6a6a6a], [-6.5, 4.5, 2.5, 1.2, 0.9, 0x5a3a24]]) box(O.x + x, O.z + z, w, d, h, c);
  // the chair in the middle, under the lamp
  const wood = mat(0x5a3a22), cx = O.x, cz = O.z - 1;
  box(cx, cz, 0.6, 0.6, 0.08, 0x6a4428, false, 0.44); box(cx, cz - 0.28, 0.6, 0.06, 0.62, 0x6a4428, false, 0.5);
  for (const [lx, lz] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.06), wood); l.position.set(cx + lx, 0.22, cz + lz); g.add(l); }
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 6, 16), mat(0xc8b080)); rope.rotation.x = Math.PI / 2; rope.position.set(cx, 0.95, cz - 0.1); g.add(rope);
  const cord = new THREE.Mesh(new THREE.BoxGeometry(0.02, 2.2, 0.02), mat(0x111111)); cord.position.set(cx, 3.9, cz + 0.3); g.add(cord);
  const bulb = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.3, 10, 1, true), new THREE.MeshLambertMaterial({ color: 0x2a2a2a, side: THREE.DoubleSide })); bulb.position.set(cx, 2.75, cz + 0.3); g.add(bulb);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff0c0 })); glow.position.set(cx, 2.65, cz + 0.3); g.add(glow);
  const lamp = new THREE.PointLight(0xffe2a8, 1.4, 16, 1.4); lamp.position.set(cx, 2.6, cz + 0.3); g.add(lamp);
  return { g, door, chair: { x: cx, z: cz } };
})();
function m16Crew(on) { for (const c of crew) { c.call = null; c.escortT = 0; c.cuffed = false; c.task = null; if (on) { c.car = null; c.hidden = false; c.standUp(); } } }
function m16Park(m) { if (player.car) { const v = player.car; v.speed = 0; v.mode = 'parked'; v.driverSeat = null; player.car = null; player.setVisible(true); } for (const c of crew) if (c.car) { c.car = null; c.hidden = false; } }
MISSIONS.push({
  title: 'Mission 16: Leverage', reward: 20000, retry: true, trigger: 'm16', only: 0,
  start(m) {
    m.objs = []; m.peds = []; m.guards = []; m.vipers = []; m16Crew(true);
    resetStory(); story.noCops = true; story.lockSwitch = true; story.allow = 0; story.noBust = true; story.quietSwitch = true; state.heat = 0; for (const c of crew) c.heat = 0; callOffCops(); viperEnd();
    m16Park(m); state.hp = 100; for (const c of crew) c.hp = 100; state.clock = 20 * 60;
    if (checkpoint === 'm16drive') { m16Drive(m); toast('Checkpoint', 'Cross is in the car. Lose the cops, then the factory'); return; }
    if (checkpoint === 'm16voss') { m16Voss(m); toast('Checkpoint', 'Cross talked. Now find Voss'); return; }
    setPlayer(BIG);
    const L = PLACES.lockup, X = L.x, Z = L.z - 5;
    BIG.pos.set(X, 0, Z - 1.4); BIG.angle = 0; SMALL.pos.set(X - 1.3, 0, Z + 0.4); SMALL.angle = 2.2; COP.pos.set(X + 1.3, 0, Z + 0.4); COP.angle = -2.2; loadCur(); cam.tx = X; cam.tz = Z;
    m.phase = 'brief'; m.t = 0; story.lock = true;
    const M = '<b>Moose:</b> ', R = '<b>Rico:</b> ', Y = '<b>Officer Reyes:</b> ';
    cinema({ mus: 'plan', at: { x: X, z: Z }, wideAng: 2.8, wideR: 8, cast: { moose: { x: X, z: Z - 1.4, ang: 0, expr: 'angry' }, rico: { x: X - 1.3, z: Z + 0.4, ang: 2.2, look2: 'moose' }, reyes: { x: X + 1.3, z: Z + 0.4, ang: -2.2, look2: 'moose' } },
      steps: [{ shot: 'wide', d: 1.4 },
        { s: M + 'Cross knows where Lena and Maya are. So we take Cross.', a: { moose: 'angry' }, f: { moose: 'angry' }, on: 'moose', shot: 'close' },
        { s: Y + 'He leaves the station at eight every night. Two bodyguards, and the whole night shift around him.', a: { reyes: 'talk' }, f: { reyes: 'worried' }, on: 'reyes', shot: 'ots', to: 'moose' },
        { s: R + 'So we need the cops somewhere else.', a: { rico: 'think' }, f: { rico: 'determined' }, on: 'rico', shot: 'close' },
        { s: Y + 'Leave that to me. I\'ll call in a fake emergency on the other side of town. Every patrol car will go.', a: { reyes: 'point' }, f: { reyes: 'determined' }, on: 'reyes', shot: 'two', to: 'moose' },
        { s: M + 'And I deal with the bodyguards.', a: { moose: 'fistpump' }, f: { moose: 'determined' }, on: 'moose', shot: 'low' },
        { s: R + 'And I\'ll have the engine running. Like old times.', a: { rico: 'idle' }, f: { rico: 'smirk' }, on: 'rico', shot: 'close' },
        { shot: 'wide', d: 1.2 }] },
      () => { if (mission !== m) return; m16Station(m); });
  },
  tick(m, dt) {
    m.t += dt; const subsDone = subT <= 0 && subQ.length === 0; story.prompt = ''; story.onF = null; const onFoot = !player.car;
    switch (m.phase) {
      case 'brief': case 'grabcine': case 'talk': case 'vosscine': m.obj = '...'; break;
      case 'call': { const C = M14.cruiser; m.obj = 'Reyes: call in a fake emergency from your patrol car radio (F next to the car).'; setMarker(C.x, C.z, 2.6);
        if (player === COP && onFoot && dist2(player.pos, C) < 3.6 && subsDone) { story.prompt = 'Press <span class="key">F</span> to use the radio'; story.onF = () => { story.onF = null; clearMarker(); sfx.beep(); m.phase = 'away'; m.t = 0;
          say(['<b>Officer Reyes:</b> (radio) Dispatch, shots fired at Harbor Bank! Officers down! I need every unit, now!', '<b>Dispatch:</b> All units, all units! Shots fired at Harbor Bank. Every available unit respond!']); return true; }; }
        break; }
      case 'away': m.obj = 'Every patrol car is racing to the other side of town...';
        if (subsDone && m.t > 1) { m.phase = 'switch'; m.t = 0; story.allow = 0; toast('The street is clear', 'Press 1 to switch to Moose'); story.onSwitch = c => { if (c === BIG) { story.onSwitch = null; story.allow = 0; m16Cross(m); } }; }
        break;
      case 'switch': m.obj = 'Press 1 to switch to Moose. He is waiting across the street from the station.'; break;
      case 'grab': { const cr = m.cross, left = m.guards.filter(g => peds.includes(g) && !g.down);
        if (!m.angry && (dist2(player.pos, cr.pos) < 13 || m.guards.some(g => g.hp < g.maxHp))) { m.angry = true; for (const g of left) { g.state = 'hostile'; } say(['<b>Bodyguard:</b> Hey! Stop right there, big guy!']); }
        if (left.length) { m.obj = `Take down Cross's bodyguards (${m.guards.length - left.length}/${m.guards.length}), then grab Cross.`; setMarker(cr.pos.x, cr.pos.z, 2, 0xff4040); }
        else { m.obj = 'Grab Captain Cross (F next to him).'; setMarker(cr.pos.x, cr.pos.z, 1.6, 0xff4040); cr.phoneOn = false; cr.state = 'idle'; cr.face = player.pos;
          if (!m.plead) { m.plead = true; say(['<b>Captain Cross:</b> Stay back! Do you know who I am?']); }
          if (onFoot && dist2(player.pos, cr.pos) < 2.4) { story.prompt = 'Press <span class="key">F</span> to grab Cross'; story.onF = () => { story.onF = null; clearMarker(); m.phase = 'grabcine'; story.lock = true; m16Grab(m); return true; }; } }
        break; }
      case 'drive': { m16Team(m, dt); const pc = player.car; if (pc && pc !== m.car && pc.alive && !pc.isBike && !pc.boat) m.car = pc; /* switch to any car: the crew and Cross come along */
        const v = m.car, hot = stars() > 0, aboard = [BIG, COP].every(c => c.car === player.car) && !!player.car;
        m.obj = hot ? `Lose the cops (${stars()} star${stars() > 1 ? 's' : ''}) before you take Cross to the old factory. Break their line of sight and keep moving.` : 'The cops lost you. Now get Cross to the old factory in Westend (yellow marker).';
        if (hot) clearMarker(); else setMarker(M16.fac.x, M16.fac.z, 4);
        if (!player.car) m.obj = 'Get a car (E). Moose and Reyes bring Cross and get in with you.' + (hot ? ` Lose the cops (${stars()} star${stars() > 1 ? 's' : ''}).` : '');
        else if (!aboard) m.obj = 'Wait for Moose and Reyes to get in with Cross.';
        if (!v.alive && [BIG, COP].some(c => c.car === v)) { fail('The getaway car was wrecked with everyone inside.'); return; }
        if (hot && player.car === v && dist2(v.pos, M16.fac) < 30 && (!m.hotT || now > m.hotT)) { m.hotT = now + 6; toast('Not with the cops on you!', 'Lose the wanted level first, or they find the hideout'); }
        if (!hot && !m.lostSaid) { m.lostSaid = true; say(['<b>Rico:</b> We lost them! Okay, the factory. Nice and easy.']); }
        if (!hot && aboard && player.car === v && dist2(v.pos, M16.fac) < 8 && Math.abs(v.speed) < 10) { clearMarker(); m.phase = 'talk'; story.lock = true; v.speed = 0; fade(true); setTimeout(() => { if (mission === m) m16Talk(m); }, 900); }
        break; }
      case 'voss': { const Y = FACTORY.yard; m.obj = 'Go to the Vipers\' steelworks and grab Voss. Anyone can go: press 1, 2 or 3 to switch.'; setMarker(Y.x, Y.z, 4);
        if (dist2(player.car ? player.car.pos : player.pos, Y) < 30) m16Fight(m); break; }
      case 'fight': { const left = m.vipers.filter(g => peds.includes(g) && !g.down), V = m.voss; if (V && V.down) V.downT = 0;
        if (left.length) { m.obj = `Beat the Vipers (${m.vipers.length - left.length}/${m.vipers.length}). Voss goes down last.`; setMarker(V.pos.x, V.pos.z, 2, 0xff4040); if (V.hp < 30 && left.length > 1) V.hp = 30; }
        else { m.phase = 'grabV'; say(['<b>Voss:</b> (groaning) Okay... okay. Enough.']); }
        break; }
      case 'grabV': { const V = m.voss; V.downT = 0; m.obj = 'Grab Voss (F next to him).'; setMarker(V.pos.x, V.pos.z, 1.6, 0xff4040);
        if (onFoot && dist2(player.pos, V.pos) < 2.4) { story.prompt = 'Press <span class="key">F</span> to grab Voss'; story.onF = () => { story.onF = null; clearMarker(); m.phase = 'vosscine'; story.lock = true; m16VossTalk(m); return true; }; }
        break; }
    }
  },
  done(m) { checkpoint = null; resetStory(); for (const p of m.peds) if (peds.includes(p)) removePed(p); for (const v of m.objs) if (v.alive && v !== player.car) v.remove(); else v.special = false;
    toast('Voss talked: Port Sable', 'Next: Rico flies the crew there. Mission 17 at the airport, as Rico'); },
  cleanup(m) { resetStory(); for (const c of crew) { c.hidden = false; c.standUp(); c.team = false; c.jobEsc = false; } for (const p of m.peds) if (peds.includes(p)) removePed(p);
    for (const v of m.objs) if (v.alive) { for (const c of crew) if (c.car === v) { c.car = null; c.setVisible(true); } if (v === player.car) { player.car = null; player.setVisible(true); } v.remove(); } clearMarker(); },
});
function m16Station(m) { /* after the plan: Reyes at the station, Moose across the street, Rico around the corner */
  const P = PLACES.police; m16Park(m);
  for (const o of [...vehicles]) if (!o.driverSeat && o.mode === 'parked' && (dist2(o.pos, M14.cruiser) < 7 || dist2(o.pos, M16.crossCar) < 7)) o.remove();
  const cr = m.cruiser = new Vehicle('police', M14.cruiser.x, M14.cruiser.z, Math.PI / 2, 'parked'); cr.special = true; m.objs.push(cr);
  const cc = m.crossCar = new Vehicle('sedan', M16.crossCar.x, M16.crossCar.z, -Math.PI / 2, 'parked'); cc.special = true; cc.locked = true; m.objs.push(cc);
  COP.pos.set(M14.cruiser.x - 3.2, 0, M14.cruiser.z - 3.6); COP.angle = Math.PI / 2; BIG.pos.set(M16.moose.x, 0, M16.moose.z); BIG.angle = -Math.PI / 2; SMALL.pos.set(-108, 0, -112.5); SMALL.angle = -Math.PI / 2; SMALL.hidden = true;
  setPlayer(COP); story.allow = 2; story.lock = false; m.phase = 'call'; m.t = 0; cam.tx = COP.pos.x; cam.tz = COP.pos.z;
  toast('Officer Reyes', 'Use your patrol car radio to clear the street');
}
function m16Cross(m) { /* Cross walks out of the station to his car with two bodyguards */
  const D = M16.door, C = M16.crossCar;
  const cr = m.cross = spawnPed('vee', D.x, D.z, LOOKS.kane); cr.name = 'Captain Cross'; cr.state = 'goto'; cr.goal = { x: C.x + 1.5, z: C.z - 3 }; cr.gotoSp = 1.5; m.peds.push(cr);
  setTimeout(() => { if (cr && peds.includes(cr) && cr.state === 'idle') cr.phoneOn = true; }, 9000);
  for (const [dx, dz] of [[-1.4, 0.8], [1.4, 0.8]]) { const g = spawnPed('gang', D.x + dx, D.z + dz, LOOKS.guard); g.name = 'Bodyguard'; g.state = 'goto'; g.goal = { x: C.x + 1.5 + dx * 1.6, z: C.z - 3 + dz * 1.5 }; g.gotoSp = 1.5; g.melee = true; g.dmg = 6; g.hp = g.maxHp = 60; g.speed = 3.2; g.noDrop = true; g.voice = 'thug'; m.guards.push(g); m.peds.push(g); }
  m.phase = 'grab'; m.t = 0; m.angry = false; cam.tx = BIG.pos.x; cam.tz = BIG.pos.z;
  say(['<b>Moose:</b> (quietly) There he is. Two bodyguards. Let\'s go.']);
}
function m16Grab(m) {
  const cr = m.cross, X = cr.pos.x, Z = cr.pos.z, a = angTo(X, Z, BIG.pos.x, BIG.pos.z), mx = X + Math.sin(a) * 2, mz = Z + Math.cos(a) * 2, px = X + Math.sin(a) * 0.95, pz = Z + Math.cos(a) * 0.95, M = '<b>Moose:</b> ', C = '<b>Captain Cross:</b> ', R = '<b>Rico:</b> ', Y = '<b>Officer Reyes:</b> ';
  const rx = X + 6, rz = M16.crossCar.z + 1.2;
  cinema({ mus: 'panic', at: { x: X, z: Z }, wideAng: a + 1.2, wideR: 8, who: { 'Captain Cross': 'kane', Moose: 'moose', Rico: 'rico', 'Officer Reyes': 'reyes' },
    cast: { kane: { x: X, z: Z, ang: a, look2: 'moose', expr: 'surprised' }, moose: { x: mx, z: mz, ang: a + Math.PI, look2: 'kane', expr: 'angry' }, rico: { x: rx + 6, z: rz, ang: -Math.PI / 2, look2: 'kane' }, reyes: { x: X - 9, z: Z + 6, ang: Math.PI / 2, look2: 'kane' } },
    steps: [{ shot: 'two', on: 'kane', to: 'moose', d: 1 },
      { s: C + 'You! You\'re supposed to be rotting in a cell!', a: { kane: 'point' }, f: { kane: 'angry' }, on: 'kane', shot: 'close' },
      { s: M + 'You took my family.', a: { moose: 'angry' }, f: { moose: 'angry' }, on: 'moose', shot: 'close' },
      { m: { moose: [px, pz, true] }, shot: 'two', on: 'moose', to: 'kane', d: 0.5 },
      { a: { moose: 'punch', kane: 'hit' }, f: { kane: 'hurt' }, shot: 'two', on: 'moose', to: 'kane', d: 0.6 },
      { a: { moose: 'idle', kane: 'fall' }, on: 'kane', shot: 'wide', d: 1.2, m: { rico: [rx, rz, true] }, wait: false },
      { s: R + 'Get in! Every cop in the city is about to turn around!', a: { kane: 'down' }, f: { rico: 'worried' }, on: 'rico', shot: 'close' },
      { s: Y + 'My fake call won\'t fool them for long. Go, go!', m: { reyes: [X - 2, Z + 2, true] }, f: { reyes: 'worried' }, on: 'reyes', shot: 'close', wait: false },
      { a: { moose: 'kneel' }, f: { moose: 'determined' }, on: 'moose', to: 'kane', shot: 'two', d: 1 }] },
    () => { if (mission !== m) return; if (peds.includes(cr)) removePed(cr); m.cross = null; for (const g of m.guards) if (peds.includes(g)) removePed(g); m.guards = []; checkpoint = 'm16drive'; m16Drive(m); });
}
function m16Drive(m) { /* Rico drives, Moose and Reyes ride along with Cross in the back; three stars of heat */
  m16Park(m); const A = M16.carAt;
  for (const o of [...vehicles]) if (!o.driverSeat && o !== m.cruiser && o !== m.crossCar && dist2(o.pos, A) < 7) o.remove();
  const v = m.car = new Vehicle('muscle-car', A.x, A.z, Math.PI / 2, 'parked'); v.special = true; m.objs.push(v);
  for (const c of [BIG, COP]) { c.hidden = false; c.car = v; c.heat = 0; c.pos.set(A.x, 0, A.z); }
  SMALL.hidden = false; SMALL.pos.set(A.x, 0, A.z); SMALL.heat = STAR_AT[2]; v.driverSeat = SMALL; SMALL.car = v; v.mode = 'player'; setPlayer(SMALL); state.heat = STAR_AT[2];
  story.lock = false; story.lockSwitch = true; story.allow = 1; story.deny = null; story.noExit = false; story.noCops = false; story.noBust = true; story.onSwitch = null;
  m.phase = 'drive'; m.t = 0; cam.tx = A.x; cam.tz = A.z; fade(false);
  say(['<b>Moose:</b> (in the car) Drive, Rico!', '<b>Rico:</b> Hold on to something. And hold on to him.']);
}
function m16Team(m, dt) { /* Moose and Reyes (with Cross) stay with Rico: out of the car with him, into the next one with him */
  for (const c of [BIG, COP]) { if (c === player) continue; c.team = true; c.jobEsc = true; if (c.hidden || c.down) continue;
    if (c.car && c.car !== player.car) { if (!c.car.alive || c.car.driverSeat !== c) { c.car = null; c.setVisible(true); } else continue; }
    if (!c.car && dist2(c.pos, player.pos) > 70) { const b = player.angle + Math.PI + (c === COP ? 0.5 : -0.5); c.pos.set(player.pos.x + Math.sin(b) * 3, 0, player.pos.z + Math.cos(b) * 3); resolveStatic(c.pos, 0.4); }
    if (!c.car) escortFollow(c, dt); }
}
function m16Talk(m) { /* inside the old factory: Cross in the chair */
  for (const c of crew) { c.team = false; c.jobEsc = false; }
  m16Park(m); state.heat = 0; for (const c of crew) c.heat = 0; callOffCops(); story.noCops = true;
  const O = OLDF.O, ch = oldfIn.chair, X = ch.x, Z = ch.z, M = '<b>Moose:</b> ', C = '<b>Captain Cross:</b> ', R = '<b>Rico:</b> ', Y = '<b>Officer Reyes:</b> ';
  for (const c of crew) c.pos.set(O.x + 3, 0, O.z + 3); fade(false);
  cinema({ mus: 'suspense', at: { x: X, z: Z + 1 }, wideAng: 0.7, wideR: 6, who: { 'Captain Cross': 'kane', Moose: 'moose', Rico: 'rico', 'Officer Reyes': 'reyes' }, hideCars: [],
    cast: { kane: { x: X, z: Z, ang: 0, anim: 'tied', expr: 'smirk', look2: 'moose' }, moose: { x: X + 0.9, z: Z + 2.1, ang: Math.PI, look2: 'kane', expr: 'angry' }, rico: { x: X - 2.4, z: Z + 2.6, ang: 2.4, look2: 'kane' }, reyes: { x: X + 2.6, z: Z + 1.2, ang: -2.0, look2: 'kane', expr: 'determined' } },
    steps: [{ shot: 'wide', d: 1.6 },
      { s: M + 'Where are they, Cross? Where did you send my family?', a: { moose: 'angry' }, on: 'moose', shot: 'ots', to: 'kane' },
      { s: C + 'Your family? I have no idea what you\'re talking about.', f: { kane: 'smirk' }, on: 'kane', shot: 'close' },
      { m: { moose: [X + 0.25, Z + 0.95] }, on: 'moose', to: 'kane', shot: 'two', d: 0.4 },
      { a: { moose: 'punch', kane: 'sithit' }, f: { kane: 'hurt' }, on: 'kane', shot: 'two', to: 'moose', d: 0.55 },
      { m: { moose: [X + 0.9, Z + 2.1] }, a: { kane: 'tied' }, on: 'moose', to: 'kane', shot: 'two', d: 0.3, wait: false },
      { s: C + 'I don\'t know where they are! I swear!', a: { kane: 'tied' }, f: { kane: 'hurt' }, on: 'kane', shot: 'close' },
      { s: Y + 'You put them on a plane. We heard you say it on the phone.', a: { reyes: 'point' }, on: 'reyes', shot: 'ots', to: 'kane' },
      { s: C + 'I paid for the plane. That\'s all. I never asked where it went.', a: { reyes: 'cross' }, f: { kane: 'worried' }, on: 'kane', shot: 'close' },
      { m: { moose: [X + 0.25, Z + 0.95] }, on: 'moose', to: 'kane', shot: 'two', d: 0.4 },
      { a: { moose: 'punch', kane: 'sithit' }, f: { kane: 'hurt' }, on: 'moose', to: 'kane', shot: 'two', d: 0.55 },
      { a: { kane: 'sithit' }, on: 'kane', shot: 'two', to: 'moose', d: 0.55, do: S => { S.cast.kane.at = 0; } },
      { m: { moose: [X + 0.9, Z + 2.1] }, a: { kane: 'tied' }, on: 'moose', to: 'kane', shot: 'two', d: 0.3, wait: false },
      { s: R + 'Easy, big guy. He can\'t talk if he can\'t breathe.', a: { kane: 'tied', rico: 'hands' }, f: { rico: 'worried' }, on: 'rico', shot: 'close' },
      { s: C + 'Voss! It was Voss! The Viper boss moved them. Ask him, not me!', f: { kane: 'hurt' }, a: { rico: 'idle' }, on: 'kane', shot: 'ecu' },
      { s: M + 'Where is Voss?', f: { moose: 'angry' }, on: 'moose', shot: 'close' },
      { s: C + 'The steelworks. He\'s there every night, counting my money.', f: { kane: 'sad' }, on: 'kane', shot: 'close' },
      { s: Y + 'He\'s not going anywhere. Let\'s go get Voss.', a: { reyes: 'nod' }, on: 'reyes', shot: 'two', to: 'moose' },
      { s: M + 'Cross. If they\'re hurt, I\'m coming back for you.', a: { moose: 'point' }, f: { moose: 'angry' }, on: 'moose', shot: 'low' },
      { shot: 'wide', d: 1.2 }] },
    () => { if (mission !== m) return; checkpoint = 'm16voss'; m16Voss(m); });
}
function m16Voss(m) { /* back on the street outside the old factory, free to switch */
  m16Park(m); state.heat = 0; for (const c of crew) { c.heat = 0; c.hidden = false; c.car = null; } callOffCops();
  const F = M16.fac, W = M16.facWalk;
  for (const o of [...vehicles]) if (!o.driverSeat && dist2(o.pos, F) < 6) o.remove();
  let v = m.car; if (!v || !v.alive) { v = m.car = new Vehicle('muscle-car', F.x, F.z, Math.PI / 2, 'parked'); v.special = true; m.objs.push(v); } else { v.pos.set(F.x, 0, F.z); v.angle = Math.PI / 2; v.speed = 0; v.mode = 'parked'; v.driverSeat = null; v.render(); }
  BIG.pos.set(W.x - 1.2, 0, W.z); BIG.angle = Math.PI; SMALL.pos.set(W.x, 0, W.z); SMALL.angle = Math.PI; COP.pos.set(W.x + 1.2, 0, W.z); COP.angle = Math.PI;
  setPlayer(BIG); story.lock = false; story.lockSwitch = false; story.allow = -1; story.deny = null; story.noExit = false; story.noCops = true; story.quietSwitch = true; story.onSwitch = null;
  m.phase = 'voss'; m.t = 0; cam.tx = W.x; cam.tz = W.z; fade(false);
}
function m16Fight(m) { /* Voss and his Vipers in the steelworks yard */
  const Y = FACTORY.yard; m.phase = 'fight'; m.vipers = [];
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, boss = k === 0, g = spawnPed('gang', Y.x + Math.sin(a) * (boss ? 1 : 4.5), Y.z + Math.cos(a) * (boss ? 1 : 4.5), boss ? LOOKS.viper : LOOKS.vipers[k % LOOKS.vipers.length]);
    g.state = 'hostile'; g.melee = k > 2 || boss; g.armed = !g.melee; g.dmg = boss ? 8 : 5; g.hp = g.maxHp = boss ? 160 : 50; g.speed = 3.2; g.voice = 'thug'; g.noDrop = true; if (boss) { g.name = 'Voss'; m.voss = g; } m.vipers.push(g); m.peds.push(g); }
  say(['<b>Voss:</b> The big man\'s crew? Here? Get them!']);
}
function m16VossTalk(m) {
  const V = m.voss, X = V.pos.x, Z = V.pos.z, a = angTo(X, Z, player.pos.x, player.pos.z), M = '<b>Moose:</b> ', S = '<b>Voss:</b> ', R = '<b>Rico:</b> ', Y = '<b>Officer Reyes:</b> ';
  const p = (da, r) => [X + Math.sin(a + da) * r, Z + Math.cos(a + da) * r];
  const [mx, mz] = p(0, 2), [rx, rz] = p(1.0, 2.5), [yx, yz] = p(-1.0, 2.5);
  if (peds.includes(V)) V.setVisible(false); for (const g of m.vipers) if (peds.includes(g)) g.setVisible(false);
  cinema({ mus: 'suspense', at: { x: X, z: Z }, wideAng: a + 1.5, wideR: 8, who: { Voss: 'voss', Moose: 'moose', Rico: 'rico', 'Officer Reyes': 'reyes' }, hideCars: [],
    cast: { voss: { x: X, z: Z, ang: a, look: 'viper', anim: 'kneel', expr: 'hurt', look2: 'moose' }, moose: { x: mx, z: mz, ang: a + Math.PI, look2: 'voss', expr: 'angry' }, rico: { x: rx, z: rz, ang: angTo(rx, rz, X, Z), look2: 'voss' }, reyes: { x: yx, z: yz, ang: angTo(yx, yz, X, Z), look2: 'voss' } },
    steps: [{ shot: 'wide', d: 1.2 },
      { s: M + 'Lena and Maya. Where are they?', a: { moose: 'angry' }, on: 'moose', to: 'voss', shot: 'two' },
      { s: S + 'Port Sable. Up the coast. Cross wanted them far away, so I sent them to my cousin Nico.', f: { voss: 'hurt' }, on: 'voss', to: 'moose', shot: 'two' },
      { s: Y + 'Where in Port Sable?', f: { reyes: 'determined' }, on: 'reyes', shot: 'close' },
      { s: S + 'I don\'t know the street! Nico moves around. A house with a blue door, that\'s all I know.', a: { voss: 'hands' }, f: { voss: 'worried' }, on: 'voss', to: 'rico', shot: 'two' },
      { s: R + 'Port Sable is an hour by plane. I can fly us there.', a: { rico: 'point', voss: 'kneel' }, f: { rico: 'determined' }, on: 'rico', shot: 'close' },
      { s: M + 'Then we leave at sunrise. And he\'s coming with us.', a: { moose: 'point', rico: 'idle' }, f: { moose: 'determined' }, on: 'moose', shot: 'two', to: 'voss' },
      { s: S + 'What? No! Nico will kill me!', f: { voss: 'surprised' }, a: { voss: 'hands' }, on: 'voss', to: 'reyes', shot: 'two' },
      { shot: 'wide', d: 1.4 }] },
    () => { if (mission === m) pass(); });
}

// ---- Mission 17 (Rico, then all three): fly the crew and Voss to Port Sable, search every street for the blue door, find Lena and Maya
const M17_GATES = [[PS.rw.x, PS.cz + 360, 48], [PS.rw.x, PS.cz + 230, 26]];
const M17_SPOTS = [{ st: 'Harbor Row', x: 75, z: -3107.8 }, { st: 'Market Street', x: 75, z: -3192.2 }, { st: 'Rose Avenue', x: 57.8, z: -3225 }, { st: 'Mill Street', x: -75, z: -3142.2 }, { st: 'Bell Avenue', x: -42.2, z: -3175 }, { st: 'North Road', x: 25, z: -3292.2 }];
const M17_ANSWERS = ['<b>Man:</b> Never seen them. Sorry, friend.', '<b>Woman:</b> A woman and a little girl? We get a lot of new faces in Port Sable.', '<b>Man:</b> A blue door? Half the old town has painted doors. Try up north.',
  '<b>Woman:</b> Nico? Everybody knows Nico. Be careful. He is not a nice man.', '<b>Man:</b> I saw a little girl crying at a window last week. In the old town, near the north end.', '<b>Woman:</b> Lantern Street. The house with the blue door. A big man sits outside it all day.'];
LOOKS.nico = look({ hue: 0.08, sat: 0.5, val: 0.42 }, 'civa');
function psCorner(bx, bz, ci) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]][ci]; return { x: PS.cx + bx + q[0] * 17.8, z: PS.cz + bz + q[1] * 17.8 }; }
function psLocal(m, near) { /* someone who lives in Port Sable: walks around their block, sometimes crosses the street */
  const nb = (v, c) => { const b = PS.blocks.reduce((a, q) => Math.abs(c + q - v) < Math.abs(c + a - v) ? q : a); return clamp(b + pick([-50, 0, 0, 50]), PS.blocks[0], PS.blocks[3]); };
  const bx = near ? nb(player.pos.x, PS.cx) : pick(PS.blocks), bz = near ? nb(player.pos.z, PS.cz) : pick(PS.blocks), ci = Math.floor(rand(0, 4)), c = psCorner(bx, bz, ci), t = rand(0, 1), n = psCorner(bx, bz, (ci + 1) % 4);
  const p = spawnPed('civ', c.x + (n.x - c.x) * t, c.z + (n.z - c.z) * t); p.ps = true; p.psb = { bx, bz, ci: (ci + 1) % 4 }; p.state = 'goto'; p.goal = n; p.gotoSp = p.speed; p.noDrop = true; m.peds.push(p); m.locals.push(p); return p;
}
function psLocalsTick(m, dt) {
  for (const p of m.locals) { if (!peds.includes(p) || p.down || p.state !== 'idle') continue;
    p.waitT = (p.waitT || rand(0.5, 3)) - dt; if (p.waitT > 0) continue; p.waitT = 0; const b = p.psb;
    if (Math.random() < 0.25) { /* cross the street to the next block, to its nearest corner */
      const opts = [[b.bx - 50, b.bz], [b.bx + 50, b.bz], [b.bx, b.bz - 50], [b.bx, b.bz + 50]].filter(([x, z]) => PS.blocks.includes(x) && PS.blocks.includes(z) && Math.hypot(PS.cx + x - p.pos.x, PS.cz + z - p.pos.z) < 45);
      if (opts.length) { const [nx, nz] = pick(opts); b.bx = nx; b.bz = nz; let bi = 0, bd = 1e9; for (let i = 0; i < 4; i++) { const c = psCorner(nx, nz, i), d = Math.hypot(c.x - p.pos.x, c.z - p.pos.z); if (d < bd) { bd = d; bi = i; } } b.ci = bi; }
      else b.ci = (b.ci + 1) % 4; }
    else b.ci = (b.ci + 1) % 4;
    p.goal = psCorner(b.bx, b.bz, b.ci); p.state = 'goto'; p.gotoSp = p.speed; }
}
/* ---- Port Sable is a living town whenever you are there: locals on the sidewalks, cars on its streets, a few parked */
const PSX = PS.offs.map(o => PS.cx + o), PSZ = PS.offs.map(o => PS.cz + o), psLife = { on: false, t: 0, peds: [], locals: [], cars: [] };
function psLaneSetup(v, axisX, line, sign, along) {
  v.psg = true; v.dirIdx = axisX ? (sign > 0 ? 0 : 2) : (sign > 0 ? 1 : 3); v.line = line; const D = DIRS[v.dirIdx];
  if (axisX) { v.pos.z = line + D[0] * LANE; v.pos.x = along; } else { v.pos.x = line - D[1] * LANE; v.pos.z = along; }
  const roads = axisX ? PSX : PSZ; let next = null; for (const r of (sign > 0 ? roads : [...roads].reverse())) if ((r - along) * sign > 0.5) { next = r; break; }
  if (next === null) return psLaneSetup(v, axisX, line, -sign, along);
  v.nextI = next; v.angle = Math.atan2(D[0], D[1]);
}
function psTraffic(far, type) {
  for (let k = 0; k < 20; k++) {
    const axisX = Math.random() < 0.5, line = pick(axisX ? PSZ : PSX), roads = axisX ? PSX : PSZ, along = rand(roads[0] + 6, roads[roads.length - 1] - 6);
    if (roads.some(r => Math.abs(r - along) < 9)) continue;
    const x = axisX ? along : line, z = axisX ? line : along;
    if (Math.hypot(x - player.pos.x, z - player.pos.z) < far || vehicles.some(o => Math.hypot(o.pos.x - x, o.pos.z - z) < 10)) continue;
    const v = new Vehicle(type || pick(['sedan', 'coupe', 'suv', 'compact-car', 'classic-car', 'delivery-van', 'sedan', 'compact-car']), x, z, 0, 'traffic'); psLaneSetup(v, axisX, line, Math.random() < 0.5 ? 1 : -1, along); v.cruise = rand(8, 11); v.render(); return v;
  }
  return null;
}
function psSidewalk(minD, maxD) { const P = player.pos, opts = []; for (const bx of PS.blocks) for (const bz of PS.blocks) for (let ci = 0; ci < 4; ci++) { const c = psCorner(bx, bz, ci), d = Math.hypot(c.x - P.x, c.z - P.z); if (d >= minD && d <= maxD) opts.push({ x: c.x, z: c.z, bx, bz, ci }); }
  if (opts.length) return pick(opts); const bx = pick(PS.blocks), bz = pick(PS.blocks), ci = 0, c = psCorner(bx, bz, ci); return { x: c.x, z: c.z, bx, bz, ci }; }
function psCop(hostile) { /* a Port Sable officer: walks the blocks like the locals, comes for you when you're wanted */
  const sp = psSidewalk(hostile ? 30 : 40, hostile ? 70 : 110), p = spawnPed('cop', sp.x, sp.z); p.ps = true; p.psb = { bx: sp.bx, bz: sp.bz, ci: sp.ci }; p.psCop = true;
  if (hostile) p.state = 'hostile'; else { p.state = 'idle'; p.waitT = rand(0.5, 2); } psLife.peds.push(p); psLife.locals.push(p); return p; }
function psPoliceCar(far, siren) { const v = psTraffic(far, 'police'); if (!v) return null; v.mode = 'police'; v.driver = true; v.cruise = siren ? 20 : 11; v.siren = !!siren; psLife.cars.push(v); return v; }
function psLifeOn() {
  psLife.on = true; psLife.t = 0; psSully();
  for (let i = 0; i < 60; i++) psLocal(psLife, i % 4 !== 0);
  for (let i = 0; i < 14; i++) { const v = psTraffic(18); if (v) psLife.cars.push(v); }
  for (let i = 0; i < 9; i++) { /* parked at the curb, out of the driving lane */
    const axisX = Math.random() < 0.5, line = pick(axisX ? PSZ : PSX), roads = axisX ? PSX : PSZ, along = rand(roads[0] + 8, roads[roads.length - 1] - 8), sd = Math.random() < 0.5 ? 1 : -1;
    if (roads.some(r => Math.abs(r - along) < 11)) continue; const off = sd * (RHW - 1.05), x = axisX ? along : line + off, z = axisX ? line + off : along;
    if (vehicles.some(o => Math.hypot(o.pos.x - x, o.pos.z - z) < 6)) continue;
    const v = new Vehicle(pick(['sedan', 'coupe', 'suv', 'compact-car', 'classic-car']), x, z, axisX ? Math.PI / 2 : 0, 'parked'); v.psg = true; v.render(); psLife.cars.push(v);
  }
}
function psLifeOff() {
  psLife.on = false; psLife.sully = null;
  for (const p of psLife.peds) if (peds.includes(p) && !p.m17) removePed(p);
  for (const v of psLife.cars) if (vehicles.includes(v) && v !== player.car && !crew.some(c => c.car === v)) v.remove();
  psLife.peds = []; psLife.locals = []; psLife.cars = [];
}
function psSully() { if (!state.exile || (psLife.sully && peds.includes(psLife.sully))) return; const s = psLife.sully = spawnPed('vee', SULLY.x, SULLY.z, LOOKS.sully); s.name = 'Sully'; s.state = 'idle'; s.face = { x: SULLY.x, z: SULLY.z - 5 }; s.angle = Math.PI; psLife.peds.push(s); }
function psLifeTick(dt) {
  const P = fly ? fly.p.pos : player.pos, near = P.z < PS.z1 + 650, far = P.z > PS.z1 + 900;
  if (near && !psLife.on) psLifeOn(); else if (far && psLife.on) psLifeOff();
  if (!psLife.on) return;
  psLife.t -= dt;
  if (psLife.t <= 0) { psLife.t = 1;
    psLife.peds = psLife.peds.filter(p => peds.includes(p)); psLife.locals = psLife.locals.filter(p => peds.includes(p)); psLife.cars = psLife.cars.filter(v => vehicles.includes(v));
    for (const p of [...psLife.peds]) if (p.down && p.downT > 12 && dist2(p.pos, player.pos) > 30) removePed(p);
    let rc = 0; for (const p of [...psLife.locals]) { if (rc >= 4) break; if (!p.m17 && dist2(p.pos, player.pos) > 95) { removePed(p); rc++; } } /* keep the town busy around you: far walkers move closer */
    if (rc) { psLife.peds = psLife.peds.filter(p => peds.includes(p)); psLife.locals = psLife.locals.filter(p => peds.includes(p)); for (let i = 0; i < rc + 2 && psLife.locals.length < 60; i++) { const p = psLocal(psLife, true); if (dist2(p.pos, player.pos) < 28) { removePed(p); psLife.peds.pop(); psLife.locals.pop(); } } }
    if (psLife.locals.length < 60) { const p = psLocal(psLife, Math.random() < 0.5); if (dist2(p.pos, player.pos) < 25) { removePed(p); psLife.peds.pop(); psLife.locals.pop(); } }
    if (!story.noCops && !mission && inPS(player.pos)) { /* the town's own patrols */
      if (psLife.locals.filter(p => p.psCop && peds.includes(p) && !p.down).length < 3) psCop(false);
      if (psLife.cars.filter(v => v.type === 'police' && vehicles.includes(v) && v.alive && (v.mode === 'police' || v.mode === 'chase')).length < 2) psPoliceCar(60, false); }
    if (!psLife.noTraffic && psLife.cars.filter(v => v.mode === 'traffic').length < 14) { const v = psTraffic(45); if (v) psLife.cars.push(v); }
  }
  if (stars() > 0) for (const c of psLife.locals) if (c.psCop && !c.down && c.state !== 'hostile' && dist2(c.pos, player.pos) < 25 && !segBlocked(c.pos.x, c.pos.z, player.pos.x, player.pos.z)) { c.state = 'hostile'; bark(c.voice, 'spot', c.pos, 1, 2); } /* a patrol that sees a wanted man comes for him */
  if (psLife.t === 1) psSully();
  psLocalsTick(psLife, dt);
}
function m17Ask(m, p) {
  p.m17.asked = true; faceTo(p, player.pos); faceTo(player, p.pos); p.face = player.pos;
  const ask = player === BIG ? '<b>Moose:</b> Please. My wife and my little girl. Have you seen them?' : player === SMALL ? '<b>Rico:</b> Have you seen this woman and this girl? Lena and Maya.' : '<b>Officer Reyes:</b> Police. Have you seen these two? Lena and Maya.';
  const ans = M17_ANSWERS[m.asked] || M17_ANSWERS[0]; m.asked++; sfx.beep(); p.m17.spot.done = true;
  say([ask, ans]); toast(p.m17.spot.st + ' searched', m.asked + ' of ' + M17_SPOTS.length + ' streets');
}
function m17Team(m, dt) { /* search as a team: the two you are not playing and Voss stay with you, in the car and on foot */
  const on = ['search', 'house', 'nico', 'door'].includes(m.phase) && !story.lock, v = player.car && !player.car.isBike ? player.car : null;
  for (const c of crew) { if (c === player) { c.team = false; continue; } c.team = on; c.jobEsc = on; if (!on || c.hidden || c.down || c.cuffed) continue;
    if (c.car && c.car !== player.car) { c.car = null; c.setVisible(true); }
    if (!c.car && dist2(c.pos, player.pos) > 70) { const b = player.angle + Math.PI + (c === COP ? 0.5 : -0.5); c.pos.set(player.pos.x + Math.sin(b) * 3, 0, player.pos.z + Math.cos(b) * 3); resolveStatic(c.pos, 0.4); }
    if (!c.car) escortFollow(c, dt); }
  const vs = m.voss; if (!vs || !peds.includes(vs) || vs.down) return;
  if (!on) { if (m.vossIn) { m.vossIn = false; vs.setVisible(true); } return; }
  if (v) { const d = dist2(vs.pos, v.pos);
    if (m.vossIn) vs.pos.set(v.pos.x, 0, v.pos.z);
    else if (d < v.radius + 9) { m.vossIn = true; vs.setVisible(false); vs.state = 'idle'; sfx.door(); }
    else { vs.state = 'goto'; vs.goal = { x: v.pos.x, z: v.pos.z }; vs.gotoSp = d > 8 ? 5.2 : 2.8; }
    return; }
  if (m.vossIn) { m.vossIn = false; const s2 = player.angle - Math.PI / 2; vs.pos.set(player.pos.x + Math.sin(s2) * 2.2, 0, player.pos.z + Math.cos(s2) * 2.2); resolveStatic(vs.pos, 0.4); vs.setVisible(true); }
  const d = dist2(vs.pos, player.pos);
  if (d > 60) { const b = player.angle + Math.PI; vs.pos.set(player.pos.x + Math.sin(b) * 3.5, 0, player.pos.z + Math.cos(b) * 3.5); resolveStatic(vs.pos, 0.4); }
  if (d > 3.2) { vs.state = 'goto'; vs.goal = { x: player.pos.x, z: player.pos.z }; vs.gotoSp = d > 9 ? 5.2 : 2.8; } else { vs.state = 'idle'; vs.face = player.pos; }
  carPush(vs.pos, 0.4); resolveStatic(vs.pos, 0.4);
}
function m17Hide(on) { for (const c of [BIG, COP]) { c.hidden = on; if (on) { c.car = null; } } }
MISSIONS.push({
  title: 'Mission 17: Port Sable', reward: 25000, retry: true, trigger: 'm17', only: 1, fly: true,
  start(m) {
    m.objs = []; m.peds = []; m.rings = []; m.locals = []; m.wits = []; m.thugs = []; m.said = {}; m.asked = 0; m16Crew(true);
    resetStory(); story.noCops = true; story.lockSwitch = true; story.allow = 1; story.noBust = true; story.quietSwitch = true; state.heat = 0; for (const c of crew) { c.heat = 0; c.hp = 100; } callOffCops(); viperEnd();
    setPlayer(SMALL); state.hp = 100; m16Park(m); state.clock = 9 * 60;
    const T = m.plane = flyables.find(p => p.kind === 'cargo'), A = AIRPORT;
    if (checkpoint === 'm17land') return m17Approach(m);
    if (checkpoint === 'm17search') { m17Search(m); toast('Checkpoint', 'Port Sable: search the streets'); return; }
    T.pos.set(-150, 0, A.rw); T.ang = Math.PI / 2; T.y = 0; T.speed = 0; T.pitch = 0; T.roll = 0; T.g.visible = true; T.respawnT = 0; placePlane(T);
    const X = -171, Z = A.rw + 3; BIG.pos.set(X + 1, 0, Z - 1.6); SMALL.pos.set(X + 1.6, 0, Z + 0.6); COP.pos.set(X - 0.6, 0, Z + 1.4); loadCur(); cam.tx = X; cam.tz = Z;
    m.phase = 'brief'; m.t = 0; story.lock = true;
    const M = '<b>Moose:</b> ', R = '<b>Rico:</b> ', Y = '<b>Officer Reyes:</b> ', S = '<b>Voss:</b> ';
    cinema({ mus: 'plan', at: { x: X, z: Z }, wideAng: 0.9, wideR: 9, who: { Voss: 'voss', Moose: 'moose', Rico: 'rico', 'Officer Reyes': 'reyes' }, hideCars: [],
      cast: { rico: { x: X + 1.6, z: Z + 0.6, ang: -2.2, look2: 'moose' }, moose: { x: X + 1, z: Z - 1.6, ang: -0.4, look2: 'rico' }, reyes: { x: X - 0.6, z: Z + 1.4, ang: 1.2, look2: 'voss' }, voss: { x: X - 1.4, z: Z - 0.6, ang: 0.9, look: 'viper', anim: 'cuffed', expr: 'angry', look2: 'moose' } },
      steps: [{ shot: 'wide', d: 1.4 },
        { s: R + 'The cargo plane. Room for all of us, and it\'s fueled up.', a: { rico: 'point' }, f: { rico: 'determined' }, on: 'rico', shot: 'close' },
        { s: M + 'You only learned to fly yesterday.', f: { moose: 'worried' }, on: 'moose', shot: 'ots', to: 'rico' },
        { s: R + 'And I only crashed once. In the simulator.', a: { rico: 'shrug' }, f: { rico: 'smirk' }, on: 'rico', shot: 'close' },
        { s: S + 'You\'re all dead men. Nico will feed you to the fish.', f: { voss: 'smirk' }, on: 'voss', shot: 'close' },
        { s: Y + 'Get in the plane, Voss.', a: { reyes: 'point' }, f: { reyes: 'angry' }, on: 'reyes', shot: 'two', to: 'voss' },
        { s: M + 'Hold on, Lena. Hold on, Maya. We\'re coming.', f: { moose: 'determined' }, on: 'moose', shot: 'low' },
        { shot: 'wide', d: 1.2 }] },
      () => { if (mission !== m) return; m17Hide(true); SMALL.pos.set(-160, 0, A.rw + 5); SMALL.angle = Math.PI; story.lock = false; m.phase = 'board'; m.t = 0; });
  },
  tick(m, dt) {
    m.t += dt; const subsDone = subT <= 0 && subQ.length === 0, T = m.plane, F = fly && fly.p === T ? fly : null, radio = (k, lines) => { if (!m.said[k]) { m.said[k] = true; say(lines); } };
    story.prompt = ''; story.onF = null; const onFoot = !player.car && !fly;
    const air = ['takeoff', 'cruise', 'land'];
    if (air.includes(m.phase) && !F) { m.obj = 'Get back in the cargo plane (E).'; setMarker(T.pos.x, T.pos.z, 3); return; }
    if (m.inPS) { state.heat = 0; for (const c of crew) if (c !== player && !c.hidden && !c.car && !inPS(c.pos)) { c.down = false; c.standUp(); c.pos.set(118, 0, PS.cz + 44 + rand(-2, 2)); } m17Team(m, dt); }
    switch (m.phase) {
      case 'brief': case 'arrive': case 'end': m.obj = '...'; break;
      case 'board': m.obj = 'Get in the cargo plane on the runway (E next to it).'; setMarker(T.pos.x, T.pos.z, 3);
        if (F) { clearMarker(); m.phase = 'takeoff'; m.t = 0; } break;
      case 'takeoff': m.obj = F.ground ? 'Full throttle (W) down the runway, then hold Space to lift off. The cargo plane is heavy: it needs speed.' : `Climb (${Math.round(T.y)} m).`;
        if (!F.ground && T.y > 25) { m.phase = 'cruise'; m.t = 0; say(['<b>Moose:</b> (in the plane) We\'re up. Port Sable is north. Keep the marker in front of us.']); } break;
      case 'cruise': { const [gx, gz] = M17_GATES[0]; m.obj = `Fly north to Port Sable (${Math.round(Math.hypot(T.pos.x - gx, T.pos.z - gz))} m). Follow the yellow marker.`; setMarker(gx, gz, 9);
        if (T.pos.z < PS.cz + 560) { m17LandPhase(m); radio('see', ['<b>Moose:</b> (in the plane) There it is. Port Sable.', '<b>Rico:</b> Coming in from the south. Second landing of my life. Nobody talk.']); } break; }
      case 'land': { if (m.gi < M17_GATES.length) { const [x, z, y] = M17_GATES[m.gi]; m.obj = `Line up with the airstrip: fly through the green gates (${m.gi}/${M17_GATES.length}).`; setMarker(x, z, 9, 0x3aff7a);
          m.rings.forEach((r, i) => { r.material.opacity = i < m.gi ? 0 : i === m.gi ? 0.95 : 0.4; });
          if (Math.hypot(T.pos.x - x, T.pos.z - z, T.y - y) < 14) { sfx.cash(); m.gi++; } }
        else { m.obj = F.ground ? 'Brake to a stop on the airstrip (S).' : 'Touch down gently on the Port Sable airstrip: throttle down, nose level.'; setMarker(PS.rw.x, PS.cz + 40, 9, 0x3aff7a); }
        if (F.ground && T.pos.z < -700 && onRunway(T.pos.x, T.pos.z) && T.speed < 3 && F.throttle < 0.1) { clearMarker(); for (const r of m.rings) scene.remove(r); m.rings = []; m.phase = 'arrive'; m.t = 0; story.lock = true; setTimeout(() => { if (mission === m) m17Arrive(m); }, 600); }
        break; }
      case 'search': {
        const w = m.wits.filter(p => !p.m17.asked && peds.includes(p)).sort((a, b) => dist2(a.pos, player.pos) - dist2(b.pos, player.pos))[0];
        m.obj = `Search every street of Port Sable for the blue door: ask people about Lena and Maya (${m.asked}/${M17_SPOTS.length}). Anyone can ask: 1, 2, 3 to switch. There's a car at the airstrip.`;
        if (w) { setMarker(w.pos.x, w.pos.z, 2); if (onFoot && dist2(player.pos, w.pos) < 2.4 && subsDone) { story.prompt = 'Press <span class="key">F</span> to ask about Lena and Maya'; story.onF = () => { m17Ask(m, w); return true; }; } }
        if (m.asked >= M17_SPOTS.length && subsDone) { m.phase = 'house'; m.t = 0; say(['<b>Moose:</b> Lantern Street. Hold on, Lena. I\'m coming.']); }
        break; }
      case 'house': { const H = m.house; m.obj = 'Lantern Street: find the house with the blue door.'; setMarker(H.x, H.z, 2.4, 0x5a8aff);
        if (dist2(player.car ? player.car.pos : player.pos, H) < 26) m17Nico(m); break; }
      case 'nico': { const left = m.thugs.filter(g => peds.includes(g) && !g.down); m.obj = `Beat Nico and his men (${m.thugs.length - left.length}/${m.thugs.length}).`; if (left.length) setMarker(left[0].pos.x, left[0].pos.z, 2, 0xff4040);
        if (!left.length) { m.phase = 'door'; m.t = 0; say(['<b>Rico:</b> That\'s all of them. Moose, the door is yours.']); } break; }
      case 'door': { const H = m.house; setMarker(H.x, H.z, 1.4, 0x5a8aff);
        if (player !== BIG) { m.obj = 'Switch to Moose (1). This door is his to open.'; break; }
        m.obj = 'Open the blue door (F).';
        if (onFoot && dist2(player.pos, H) < 2.2 && subsDone) { story.prompt = 'Press <span class="key">F</span> to open the blue door'; story.onF = () => { story.onF = null; clearMarker(); m.phase = 'end'; story.lock = true; fade(true); setTimeout(() => { if (mission === m) m17Reunion(m); }, 700); return true; }; }
        break; }
    }
  },
  done(m) { checkpoint = null; m17Leave(m); state.family = true; save(); toast('Lena and Maya are coming home', 'The crew flies back with them'); },
  cleanup(m) { m17Leave(m); },
});
function m17Leave(m) { /* back to the home city: everyone stands at the airport, the cargo plane goes back to its spot */
  resetStory(); if (fly) exitPlane(true); for (const r of m.rings || []) scene.remove(r); m.rings = [];
  for (const p of m.peds) if (peds.includes(p)) removePed(p); for (const v of m.objs) if (v.alive) { if (v === player.car) { player.car = null; player.setVisible(true); } v.remove(); }
  if (m.house && m.house.door) m.house.door.visible = true;
  for (const c of crew) { c.hidden = false; c.car = null; c.standUp(); c.heat = 0; c.team = false; c.jobEsc = false; }
  if (crew.some(c => inPS(c.pos))) { const X = 24, Z = AIRPORT.front; BIG.pos.set(X - 1.4, 0, Z); SMALL.pos.set(X, 0, Z); COP.pos.set(X + 1.4, 0, Z); cam.tx = X; cam.tz = Z; }
  const T = m.plane; if (T && T.home) { T.pos.set(T.home.x, 0, T.home.z); T.ang = T.home.ang; T.y = 0; T.speed = 0; T.pitch = 0; T.roll = 0; T.g.visible = true; placePlane(T); }
  m.inPS = false; clearMarker();
}
function m17LandPhase(m) { m.phase = 'land'; m.gi = 0; checkpoint = 'm17land'; for (const r of m.rings) scene.remove(r); m.rings = []; M17_GATES.forEach(([gx, gz, gy]) => m.rings.push(m15Ring(gx, gz, gy, 0, 0x3aff7a))); }
function m17Approach(m) { /* checkpoint: in the air south of Port Sable, lined up with the airstrip */
  const T = m.plane, S = PLANE_STATS.cargo; m17Hide(true); T.pos.set(PS.rw.x, 0, PS.cz + 640); T.ang = Math.PI; T.g.visible = true; SMALL.pos.set(T.pos.x, 0, T.pos.z);
  enterPlane(T); fly.ground = false; fly.throttle = 0.35; fly.vy = 0; T.y = 62; T.speed = S.stall * 1.3; T.pitch = 0; T.roll = 0; placePlane(T); fly.camP = null; cam.tx = T.pos.x; cam.tz = T.pos.z;
  m.said = { see: 1 }; m17LandPhase(m); toast('Checkpoint', 'Back on the approach to Port Sable');
  say(['<b>Rico:</b> Coming in from the south. Second landing of my life. Nobody talk.']);
}
function m17Arrive(m) {
  const T = m.plane; if (fly) exitPlane(true); T.speed = 0; m.inPS = true;
  const X = 124, Z = Math.min(PS.cz + 60, T.pos.z + 2), M = '<b>Moose:</b> ', R = '<b>Rico:</b> ', Y = '<b>Officer Reyes:</b> ', S = '<b>Voss:</b> ';
  m17Hide(false); BIG.pos.set(X, 0, Z); SMALL.pos.set(X + 1.4, 0, Z + 1); COP.pos.set(X - 1.4, 0, Z + 1); cam.tx = X; cam.tz = Z;
  cinema({ mus: 'suspense', at: { x: X, z: Z }, wideAng: 2.4, wideR: 9, who: { Voss: 'voss', Moose: 'moose', Rico: 'rico', 'Officer Reyes': 'reyes' }, hideCars: [],
    cast: { moose: { x: X, z: Z - 1.2, ang: Math.PI * 0.9, look2: 'voss' }, rico: { x: X + 1.4, z: Z + 0.4, ang: -2.4, look2: 'moose', expr: 'happy' }, reyes: { x: X - 1.4, z: Z + 0.6, ang: 2.2, look2: 'voss' }, voss: { x: X - 0.2, z: Z + 1.6, ang: Math.PI, look: 'viper', anim: 'cuffed', expr: 'worried', look2: 'moose' } },
    steps: [{ shot: 'wide', d: 1.4 },
      { s: R + 'We\'re down! All in one piece! Did everybody see that?', a: { rico: 'cheer' }, f: { rico: 'laugh' }, on: 'rico', shot: 'close' },
      { s: M + 'Voss. Which house?', a: { rico: 'idle' }, f: { moose: 'angry' }, on: 'moose', shot: 'ots', to: 'voss' },
      { s: S + 'I told you! A blue door. I never asked which street.', f: { voss: 'worried' }, on: 'voss', shot: 'close' },
      { s: M + 'Then we knock on every door in this town.', f: { moose: 'determined' }, on: 'moose', shot: 'low' },
      { s: Y + 'We split up and ask everyone. Somebody has seen them. There\'s a car by the hangar.', a: { reyes: 'point' }, f: { reyes: 'determined' }, on: 'reyes', shot: 'two', to: 'moose' },
      { shot: 'wide', d: 1 }] },
    () => { if (mission !== m) return; checkpoint = 'm17search'; m17Search(m, true); });
}
function m17Search(m, keep) { /* Port Sable: locals, six people to ask, a car, Voss cuffed at the airstrip */
  if (fly) exitPlane(true); m17Hide(false); m.inPS = true; const T = m.plane;
  T.pos.set(PS.rw.x, 0, PS.cz + 40); T.ang = Math.PI; T.y = 0; T.speed = 0; T.pitch = 0; T.roll = 0; T.g.visible = true; placePlane(T);
  if (!keep) { const X = 124, Z = PS.cz + 60; BIG.pos.set(X, 0, Z - 1.2); SMALL.pos.set(X + 1.4, 0, Z + 0.4); COP.pos.set(X - 1.4, 0, Z + 0.6); }
  setPlayer(BIG); cam.tx = BIG.pos.x; cam.tz = BIG.pos.z;
  const vs = m.voss = spawnPed('vee', 121, PS.cz + 54, LOOKS.viper); vs.name = 'Voss'; vs.state = 'idle'; vs.noDrop = true; m.vossIn = false; m.peds.push(vs);
  for (const [t, x, z] of [['suv', 117, PS.cz + 45], ['coupe', 117, PS.cz + 52]]) { const v = new Vehicle(t, x, z, Math.PI, 'parked'); v.special = true; m.objs.push(v); }
  M17_SPOTS.forEach((s, i) => { s.done = false; const p = spawnPed('civ', s.x, s.z, LOOKS.civ[i % 2 ? 1 : 0]); p.ps = true; p.state = 'idle'; p.speed = 0; p.noDrop = true; p.face = null; p.angle = rand(0, TAU); p.m17 = { asked: false, spot: s }; m.peds.push(p); m.wits.push(p); });
  m.house = PS.houses.find(h => h.blue); m.asked = 0; m.thugs = [];
  story.lock = false; story.lockSwitch = false; story.allow = -1; story.deny = null; story.noExit = false; story.noCops = true; story.quietSwitch = true;
  m.phase = 'search'; m.t = 0; fade(false);
}
function m17Nico(m) {
  const H = m.house; m.phase = 'nico'; m.thugs = [];
  for (let k = 0; k < 4; k++) { const boss = k === 0, g = spawnPed('gang', H.x + (k - 1.5) * 1.6, H.z + 1.5 + (boss ? 0 : 1.2), boss ? LOOKS.nico : pick(LOOKS.gang));
    g.state = 'hostile'; g.melee = boss || k > 1; g.armed = !g.melee; g.dmg = boss ? 8 : 5; g.hp = g.maxHp = boss ? 130 : 50; g.speed = 3.2; g.voice = 'thug'; g.noDrop = true; if (boss) g.name = 'Nico'; m.thugs.push(g); m.peds.push(g); }
  say(['<b>Nico:</b> Voss said nobody would ever come looking. Get them!']);
}
function m17Reunion(m) {
  const H = m.house, D = H.door, X = D.position.x, Z = D.position.z, M = '<b>Moose:</b> ', Le = '<b>Lena:</b> ', My = '<b>Maya:</b> ', R = '<b>Rico:</b> ', Y = '<b>Officer Reyes:</b> ';
  for (const g of m.thugs) if (peds.includes(g)) g.setVisible(false); fade(false);
  cinema({ mus: 'hope', at: { x: X, z: Z + 1.5 }, wideAng: 0.5, wideR: 8, who: { Moose: 'moose', Lena: 'lena', Maya: 'maya', Rico: 'rico', 'Officer Reyes': 'reyes' }, hideCars: [],
    cast: { moose: { x: X, z: Z + 1.6, ang: Math.PI, look2: null, expr: 'worried' }, lena: { x: X + 0.4, z: Z - 0.6, ang: 0, look2: 'moose', expr: 'surprised' }, maya: { x: X - 0.3, z: Z - 0.5, ang: 0, look2: 'moose', expr: 'surprised' },
      rico: { x: X - 1.8, z: Z + 3.8, ang: Math.PI * 0.85, look2: 'moose' }, reyes: { x: X + 1.8, z: Z + 3.9, ang: -Math.PI * 0.85, look2: 'moose' } },
    steps: [{ shot: 'wide', d: 1.2 },
      { s: M + 'Lena? Maya? It\'s me.', f: { moose: 'worried' }, on: 'moose', to: 'lena', shot: 'ots', do: () => { D.visible = false; } },
      { s: My + 'Daddy!', m: { maya: [X, Z + 1.0, true] }, f: { maya: 'happy' }, on: 'maya', shot: 'two', to: 'moose', wait: false },
      { a: { moose: 'kneelhug', maya: 'hug' }, f: { moose: 'cry', maya: 'cry' }, on: 'moose', to: 'maya', shot: 'two', d: 1.6 },
      { s: M + 'I\'ve got you. I\'ve got you, baby girl.', f: { moose: 'cry' }, on: 'moose', shot: 'close' },
      { s: Le + 'I knew you would come. They told us you would never find us.', m: { lena: [X + 0.6, Z + 0.5] }, f: { lena: 'cry' }, on: 'lena', shot: 'close', wait: false },
      { s: M + 'Nobody keeps me from my family. Nobody.', f: { moose: 'determined' }, on: 'moose', to: 'lena', shot: 'ots' },
      { a: { moose: 'hug', lena: 'hug', maya: 'idle' }, f: { moose: 'happy', lena: 'happy' }, on: 'lena', to: 'moose', shot: 'two', d: 1.4, do: S => { S.cast.maya.x = X - 0.7; S.cast.maya.z = Z + 1.1; S.cast.maya.ang = 0.6; } },
      { s: Y + 'Cross is going to prison for this. I\'ll make sure of it.', a: { reyes: 'nod' }, f: { reyes: 'happy' }, on: 'reyes', shot: 'close' },
      { s: R + 'So... who wants to fly home?', a: { rico: 'shrug' }, f: { rico: 'smirk' }, on: 'rico', shot: 'close' },
      { s: My + 'Can I sit in the front?', f: { maya: 'happy' }, on: 'maya', to: 'moose', shot: 'two' },
      { s: M + '(laughing) Anything you want, baby girl.', f: { moose: 'laugh' }, on: 'moose', shot: 'two', to: 'maya' },
      { s: Le + 'Take us home, Moose.', f: { lena: 'happy' }, on: 'lena', shot: 'close' },
      { shot: 'wide', d: 2.2 }] },
    () => { if (mission === m) pass(); });
}
// ---------------------------------------------------------------- after the reunion: exile in Port Sable, Sully's contracts, Reyes's badge
const SULLY = { x: -62, z: PS.cz + 108.8 }, FUND_GOAL = 50000, PS_SPAWN = { x: -42.8, z: PS.cz + 7.2 };
LOOKS.sully = look({ hue: 0.6, sat: 0.3, val: 0.55 }, 'civa');
LOOKS.hood = look({ hue: 0.62, sat: 0.12, val: 0.32 }, 'reyes'); /* plain dark clothes, used in Mission 20 */
LOOKS.crooked = look({ hue: 0.0, sat: 0.6, val: 0.7 }, 'cop');
function sullyAt() { return !mission && state.exile && psLife.sully && peds.includes(psLife.sully) && (player === BIG || player === SMALL) && !player.car && dist2(player.pos, psLife.sully.pos) < 2.8; }
function contractsMenu() {
  const fund = state.fund || 0, done = state.cdone || [];
  openMenu('SULLY\'S CONTRACTS', `Reyes's badge fund: $${fund.toLocaleString()} of $${FUND_GOAL.toLocaleString()}. ` + (fund >= FUND_GOAL ? 'The fund is full: Rico can fly the money home (Mission 19 at the Port Sable airstrip). Contracts now pay you.' : 'Every contract pays into the fund until it is full.'),
    CONTRACTS.map(d => ({ label: d.title + (done.includes(d.id) ? ' &#10003;' : ''), right: '$' + d.reward.toLocaleString(), act: () => { closeMenu(); startContract(d); } })));
}
function startContract(def) {
  if (state.mission >= 23 && !(mission && !mission.contract)) { goingStraight('No more contracts from crooks'); return; }
  if (mission || job || callout) { toast('Not now', 'Finish what you are doing first'); return; }
  mission = { def, obj: '', contract: true, idx: -1 }; subQ = []; subT = 0; nextSub(); def.start(mission); updateHud();
  initAudio(); sfx.hit(); toast(def.title.toUpperCase(), `Sully pays $${def.reward.toLocaleString()}`);
}
function contractPass() {
  const def = mission.def, m = mission; let into = 'into your pocket';
  if ((state.fund || 0) < FUND_GOAL) { state.fund = (state.fund || 0) + def.reward; into = 'into Reyes\'s badge fund'; } else state.money += def.reward;
  state.cdone = state.cdone || []; if (!state.cdone.includes(def.id)) state.cdone.push(def.id);
  big('CONTRACT DONE', 'passed', `${def.title}  +$${def.reward.toLocaleString()} ${into}`, 4); sfx.pass();
  contractEnd(m); mission = null; clearMarker(); save(); updateHud();
  if (state.fund >= FUND_GOAL && into !== 'into your pocket') setTimeout(() => toast('The badge fund is full!', 'Rico can fly the money home: Mission 19 at the Port Sable airstrip'), 4300);
}
function contractMate(dt) { /* the partner you are not playing works the contract with you: follows, rides along, fights */
  const c = player === BIG ? SMALL : player === SMALL ? BIG : null; if (!c || c.hidden || c.cuffed || !inPS(c.pos) && dist2(c.pos, player.pos) > 300) return;
  c.team = true; c.jobEsc = true; if (c.down) { c.down = false; c.standUp(); c.hp = 100; }
  if (c.car && c.car !== player.car) { if (!c.car.alive || c.car.driverSeat !== c) { c.car = null; c.setVisible(true); } else return; }
  if (c.car) return; /* riding with you */
  if (dist2(c.pos, player.pos) > 70) { const b = player.angle + Math.PI - 0.5; c.pos.set(player.pos.x + Math.sin(b) * 3, 0, player.pos.z + Math.cos(b) * 3); resolveStatic(c.pos, 0.4); }
  c.escortT = 9999; crewAI(c, dt); /* fights anyone hostile close by, otherwise sticks with you and gets in your car */
}
function contractEnd(m) { /* everything a contract put in the world goes away */
  for (const c of [BIG, SMALL]) { c.team = false; c.jobEsc = false; c.escortT = 0; }
  resetStory(); clearMarker(); psLife.noTraffic = false; state.heat = 0; for (const c of crew) c.heat = 0;
  for (const p of m.peds || []) if (peds.includes(p)) removePed(p);
  for (const v of m.objs || []) if (vehicles.includes(v)) { if (v === player.car) { v.special = false; v.mode = 'player'; continue; } for (const c of crew) if (c.car === v) { c.car = null; c.setVisible(true); } v.remove(); }
  for (const b of m.crates || []) { scene.remove(b.mesh); const i = boxes.indexOf(b.box); if (i >= 0) boxes.splice(i, 1); }
  for (const o of m.props || []) scene.remove(o);
  if (m.def.cleanup) m.def.cleanup(m);
}
function cStart(m) { m.objs = []; m.peds = []; m.crates = []; m.props = []; m.t = 0; resetStory(); story.noCops = true; story.noBust = true; story.lockSwitch = true; story.allow = -1; state.heat = 0; }
function thug(x, z, o = {}) { /* an armed (or not) Port Sable gangster who comes for you */
  const g = spawnPed('gang', x, z, o.look || pick(LOOKS.gang)); g.state = 'hostile'; g.melee = !!o.melee; g.armed = !o.melee; g.dmg = o.dmg || 6; g.hp = g.maxHp = o.hp || 70; g.speed = 3.2; g.voice = 'thug'; g.noDrop = true; if (o.name) g.name = o.name; return g;
}
function hunter(m, x, z, type, crewN = 2) { /* a car full of gunmen that hunts you down, rams you and shoots from the windows */
  const v = new Vehicle(type || pick(['sedan', 'suv', 'muscle-car']), x, z, Math.atan2(player.pos.x - x, player.pos.z - z), 'hunt'); v.special = true; v.crewN = crewN; v.huntSp = rand(21, 25); v.parts.paint && v.parts.paint.color.setHex(pick([0x1a1a1e, 0x3a1010, 0x2a2a30])); m.objs.push(v); v.owner = m; return v;
}
function huntSpot(minD = 70) { /* a Port Sable intersection out of sight */
  const opts = []; for (const a of PSX) for (const b of PSZ) { const d = Math.hypot(a - player.pos.x, b - player.pos.z); if (d > minD && d < minD + 90) opts.push({ x: a, z: b }); }
  return opts.length ? pick(opts) : { x: PSX[0], z: PSZ[0] };
}
function huntDrive(v, dt) {
  const T = player.car ? player.car.pos : player.pos, tx = T.x - v.pos.x, tz = T.z - v.pos.z, d = Math.hypot(tx, tz);
  if (v.stuckT < 0) { v.stuckT += dt; v.speed += clamp(-7 - v.speed, -20 * dt, 20 * dt); }
  else { const want = Math.atan2(tx, tz); v.angle += clamp(angDiff(v.angle, want), -2.3 * dt, 2.3 * dt);
    const target = d < 8 ? (player.car ? Math.abs(player.car.speed) + 4 : 0) : v.huntSp; v.speed += clamp(target - v.speed, -26 * dt, 11 * dt); }
  v.pos.x += Math.sin(v.angle) * v.speed * dt; v.pos.z += Math.cos(v.angle) * v.speed * dt;
  if (resolveStatic(v.pos, v.radius)) { v.speed *= 0.6; v.stuckT = (v.stuckT || 0) + dt; if (v.stuckT > 1.4) v.stuckT = -1.1; }
  else if (v.stuckT > 0) v.stuckT = Math.max(0, v.stuckT - dt);
  if (player.car && d < v.radius + player.car.radius + 0.4 && Math.abs(v.speed) > 6 && !(v.ramT > now)) { v.ramT = now + 0.8; damageCar(player.car, 7); shake(0.25, 0.3); sfx.crash(); v.speed *= 0.4; }
  v.shootCd = (v.shootCd ?? 1.5) - dt;
  if (v.crewN > 0 && d < 24 && v.shootCd <= 0 && !segBlocked(v.pos.x, v.pos.z, T.x, T.z)) { /* drive-by */
    v.shootCd = rand(0.8, 1.4); const from = new THREE.Vector3(v.pos.x, 1.3, v.pos.z), hit = Math.random() < 0.4;
    tracer(from, new THREE.Vector3(T.x + (hit ? 0 : rand(-2, 2)), 1.1, T.z + (hit ? 0 : rand(-2, 2)))); sfx.pistol();
    if (hit) { if (player.car) damageCar(player.car, 4); else hurtPlayer(6); } }
  if (v.crewN > 0 && d < 13 && (!player.car || Math.abs(player.car.speed) < 3) && Math.abs(v.speed) < 4) { /* you stopped: they jump out */
    for (let i = 0; i < v.crewN; i++) { const s = v.angle + (i % 2 ? 1 : -1) * Math.PI / 2, g = thug(v.pos.x + Math.sin(s) * (v.radius + 1), v.pos.z + Math.cos(s) * (v.radius + 1)); if (v.owner) v.owner.peds.push(g); }
    v.crewN = 0; v.mode = 'parked'; v.speed = 0; }
}
function raceDrive(v, dt) { /* a rival racer: corner to corner around the course */
  const m = v.owner, W = m.route, P = W[v.ri]; if (!P) { v.speed *= Math.pow(0.2, dt); v.pos.x += Math.sin(v.angle) * v.speed * dt; v.pos.z += Math.cos(v.angle) * v.speed * dt; return; }
  if (m.count > 0) { v.speed = 0; return; }
  const tx = P.x - v.pos.x, tz = P.z - v.pos.z, d = Math.hypot(tx, tz), N = W[v.ri + 1];
  let target = v.sp; const lead = v.ri - m.pi; if (lead >= 2) target -= 5; else if (lead <= -1) target += 5;
  if (N && d < 22) { const a1 = Math.atan2(tx, tz), a2 = Math.atan2(N.x - P.x, N.z - P.z); if (Math.abs(angDiff(a1, a2)) > 0.6) target = Math.min(target, 13 + (22 - d) * 0.1); }
  v.angle += clamp(angDiff(v.angle, Math.atan2(tx, tz)), -2.6 * dt, 2.6 * dt);
  v.speed += clamp(target - v.speed, -24 * dt, 9 * dt); v.pos.x += Math.sin(v.angle) * v.speed * dt; v.pos.z += Math.cos(v.angle) * v.speed * dt;
  if (resolveStatic(v.pos, v.radius)) v.speed *= 0.7;
  if (d < 7) v.ri++;
}
function escortDrive(v, dt) { /* convoy escorts keep their place behind the van until somebody starts trouble */
  const L = v.lead; if (!L || !vehicles.includes(L)) { v.mode = 'hunt'; return; }
  const bx = L.pos.x - Math.sin(L.angle) * v.gap, bz = L.pos.z - Math.cos(L.angle) * v.gap, tx = bx - v.pos.x, tz = bz - v.pos.z, d = Math.hypot(tx, tz);
  if (d > 0.5) v.angle += clamp(angDiff(v.angle, Math.atan2(tx, tz)), -3 * dt, 3 * dt);
  const target = clamp(Math.abs(L.speed) + (d - 1) * 1.2, 0, 26); v.speed += clamp(target - v.speed, -24 * dt, 10 * dt);
  v.pos.x += Math.sin(v.angle) * v.speed * dt; v.pos.z += Math.cos(v.angle) * v.speed * dt; resolveStatic(v.pos, v.radius);
}
function crate(m, x, z, w = 2.2, d = 2.2, h = 1.8, col = 0x8a6a3a) { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: col })); mesh.position.set(x, h / 2, z); mesh.castShadow = true; scene.add(mesh); const box = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h }; boxes.push(box); m.crates.push({ mesh, box }); return mesh; }
function cTimer(m) { const s = Math.max(0, Math.ceil(m.limit - m.t)); return `<b style="color:${s < 20 ? '#ff5a4a' : '#ffd23a'}">${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</b>`; }
function cCar(m, type, x, z, a) { const v = new Vehicle(type, x, z, a, 'parked'); v.special = true; m.objs.push(v); return v; }
const say1 = s => say([s]);
const SU = '<b>Sully:</b> ';
const CONTRACTS = [
  { id: 'parcel', title: 'Contract: Hot Parcel', reward: 8000, contract: true, retry: true,
    start(m) { cStart(m); m.limit = 150; m.drops = [{ x: 66.5, z: PS.cz - 8.1, n: 'the gun shop on Market Street' }, { x: -66.5, z: PS.cz - 57.6, n: 'the old town on Lantern Street' }, { x: 16.5, z: PS.cz + 41.9, n: 'the diner on Mill Street' }]; m.di = 0;
      m.car = cCar(m, 'coupe', SULLY.x + 14, PS.cz + 100 + LANE, Math.PI / 2);
      say([SU + 'Three packages, three addresses, two and a half minutes. Somebody else wants these packages, so don\'t stop for coffee.']); },
    tick(m, dt) { m.t += dt; state.heat = 0; const D = m.drops[m.di];
      if (m.t > m.limit) return fail('Too slow. The customers walked.');
      m.obj = `Deliver the parcels (${m.di}/3): ${D.n}. Time left ${cTimer(m)}.` + (m.di ? ' The Harbor Boys are after you!' : ''); setMarker(D.x, D.z, 3);
      if (dist2(player.car ? player.car.pos : player.pos, D) < 6 && (!player.car || Math.abs(player.car.speed) < 6)) { sfx.cash(); m.di++; toast('Parcel delivered', m.di + ' of 3');
        if (m.di >= 3) return contractPass();
        for (let i = 0; i < m.di; i++) { const s = huntSpot(); hunter(m, s.x, s.z); }
        if (m.di === 1) say(['<b>Harbor Boy:</b> (radio) That\'s Sully\'s courier. Run him off the road!']); } } },
  { id: 'debt', title: 'Contract: Debt Run', reward: 9000, contract: true, retry: true,
    start(m) { cStart(m); m.limit = 180;
      const v = m.debtCar = new Vehicle('sports-car', 0, 0, 0, 'traffic'); psLaneSetup(v, true, PS.cz - 50, 1, -60); v.special = true; v.tough = true; v.flee = true; v.cruise = 17; v.maxHp = v.hp = 150; v.driver = false; v.parts.paint && v.parts.paint.color.setHex(0xe8e8e8); m.objs.push(v);
      m.car = cCar(m, 'muscle-car', SULLY.x + 14, PS.cz + 100 + LANE, Math.PI / 2);
      const s = huntSpot(40); hunter(m, s.x, s.z, 'suv', 2);
      say([SU + 'Frankie Lugo owes me forty grand and drives around like he doesn\'t. White sports car. Stop it, shake him down, bring me the cash.']); },
    tick(m, dt) { m.t += dt; state.heat = 0; const v = m.debtCar;
      if (m.phase === 'cash') { m.obj = 'Bring Frankie\'s cash back to Sully at the harbor office.'; setMarker(SULLY.x, SULLY.z, 2.4); if (dist2(player.car ? player.car.pos : player.pos, SULLY) < 6) return contractPass(); return; }
      if (m.t > m.limit && !m.frank) return fail('Frankie got away.');
      if (!m.frank) { m.obj = `Stop Frankie's white sports car: ram it or shoot it until it breaks down (${Math.round(v.hp / v.maxHp * 100)}%). Time left ${cTimer(m)}.`; setMarker(v.pos.x, v.pos.z, 2.4, 0xff4040);
        if (dist2(v.pos, player.pos) < 30) v.cruise = 21;
        if (v.hp < v.maxHp * 0.4) { v.mode = 'parked'; v.flee = false; v.speed *= 0.3; const f = m.frank = spawnPed('crim', v.pos.x + 2, v.pos.z, LOOKS.vip[0]); f.name = 'Frankie'; f.hp = f.maxHp = 40; f.state = 'flee'; f.fleeT = 9999; f.threat = player.pos; f.noDrop = true; m.peds.push(f); say(['<b>Frankie:</b> Not today, Sully!']); }
        return; }
      const f = m.frank; if (!peds.includes(f)) return fail('Frankie got away.');
      if (!f.down) { f.fleeT = 9999; f.threat = player.pos; m.obj = 'Frankie is running! Catch him and knock him down.'; setMarker(f.pos.x, f.pos.z, 1.6, 0xff4040); if (dist2(f.pos, player.pos) > 90) return fail('Frankie got away.'); return; }
      f.downT = 0; m.obj = 'Take Sully\'s money from Frankie (F).'; setMarker(f.pos.x, f.pos.z, 1.4, 0xff4040);
      if (!player.car && dist2(player.pos, f.pos) < 2.4) { story.prompt = 'Press <span class="key">F</span> to take the money'; story.onF = () => { story.onF = null; story.prompt = ''; sfx.cash(); m.phase = 'cash'; say(['<b>Frankie:</b> (groaning) Tell Sully... I was going to pay.']); const s = huntSpot(); hunter(m, s.x, s.z); return true; }; } } },
  { id: 'race', title: 'Contract: Harbor Race', reward: 10000, contract: true, retry: true,
    start(m) { cStart(m); psLife.noTraffic = true; for (const v of [...psLife.cars]) if (v.mode === 'traffic' && vehicles.includes(v)) v.remove();
      const Z = PS.cz + 100, lap = [[100, 100], [100, 0], [0, 0], [0, -100], [-100, -100], [-100, 100]].map(([x, z]) => ({ x: PS.cx + x, z: PS.cz + z }));
      m.route = [...lap, ...lap, { x: -60, z: Z }]; m.pi = 0; m.count = 3.5; m.rivals = [];
      if (player.car) enterExit();
      const me = m.car = cCar(m, 'sports-car', -80, Z + LANE, Math.PI / 2); me.parts.paint && me.parts.paint.color.setHex(0xff8a1a);
      player.pos.set(-80, 0, Z + LANE + 2); enterExit(); me.mode = 'player';
      [[-80, Z - LANE, 26], [-88, Z + LANE, 25.5], [-88, Z - LANE, 25]].forEach(([x, z, sp], i) => { const v = new Vehicle(['muscle-car', 'coupe', 'sports-car'][i], x, z, Math.PI / 2, 'race'); v.special = true; v.ri = 0; v.sp = sp; v.owner = m; v.parts.paint && v.parts.paint.color.setHex([0x2a6aff, 0x2aaa4a, 0xc82a2a][i]); m.objs.push(v); m.rivals.push(v); });
      const postG = new THREE.BoxGeometry(0.5, 6, 0.5), banG = new THREE.BoxGeometry(14, 1.2, 0.3);
      m.gates = m.route.map((P, i) => { const Q = m.route[i - 1] || { x: -80, z: Z }, a = Math.atan2(P.x - Q.x, P.z - Q.z), last = i === m.route.length - 1, g = new THREE.Group();
        const mat = new THREE.MeshBasicMaterial({ color: last ? 0xffffff : 0xffd23a, transparent: true, opacity: 0.9 });
        for (const sx of [-1, 1]) { const po = new THREE.Mesh(postG, mat); po.position.set(sx * 7, 3, 0); g.add(po); }
        const ban = new THREE.Mesh(banG, mat); ban.position.y = 6; g.add(ban); g.position.set(P.x, 0, P.z); g.rotation.y = a; /* posts across the road */
        g.visible = false; g.userData.mat = mat; scene.add(g); m.props.push(g); return g; });
      const arr = m.arrow = new THREE.Mesh(new THREE.ConeGeometry(1, 2.6, 4), new THREE.MeshBasicMaterial({ color: 0xffd23a })); arr.rotation.order = 'YXZ'; scene.add(arr); m.props.push(arr);
      story.noExit = true; say([SU + 'Two laps around town. Beat my nephew and his friends and the money is yours. Lose, and you buy everyone dinner.']); },
    tick(m, dt) { m.t += dt; state.heat = 0; const v = player.car;
      if (m.count > 0) { m.count -= dt; m.obj = `Get ready... <b>${Math.ceil(m.count)}</b>`; if (v) v.speed = 0; if (m.count <= 0) { sfx.cash(); toast('GO!'); } return; }
      if (!v || !v.alive) return fail('Your race car is wrecked.');
      const P = m.route[m.pi], ahead = m.rivals.filter(r => r.ri > m.pi).length, last = m.pi === m.route.length - 1;
      m.obj = `Harbor Race: lap ${m.pi < 6 ? 1 : 2}/2, checkpoint ${m.pi + 1}/${m.route.length}. Position <b>${ahead + 1}/4</b>. Follow the yellow arrow through the gates.`; setMarker(P.x, P.z, last ? 5 : 4, last ? 0xffffff : 0xffd23a, m.route[m.pi + 1] || null);
      m.gates.forEach((g, i) => { g.visible = i >= m.pi && i < m.pi + 5; g.userData.mat.opacity = i === m.pi ? 0.95 : 0.35; g.scale.setScalar(i === m.pi ? 1 + Math.sin(now * 6) * 0.04 : 1); });
      { const A = m.arrow, d = Math.atan2(P.x - v.pos.x, P.z - v.pos.z); A.position.set(v.pos.x, 4.2 + Math.sin(now * 5) * 0.2, v.pos.z); A.rotation.set(Math.PI / 2, d, 0, 'YXZ'); A.scale.set(1, 1, 0.35); } /* the arrow over your car points at the next gate */
      if (dist2(v.pos, P) < 10) { m.pi++; sfx.beep(); if (m.pi >= m.route.length) { if (m.rivals.some(r => r.ri >= m.route.length)) return fail('You lost the race.'); return contractPass(); } }
      if (m.rivals.some(r => r.ri >= m.route.length)) return fail('A rival crossed the line first.'); } },
  { id: 'hangar', title: 'Contract: Hangar Clearout', reward: 12000, contract: true, retry: true,
    start(m) { cStart(m); const X = 122, Z = PS.cz + 62; m.X = X; m.Z = Z; m.wave = 0; m.foes = [];
      for (const [dx, dz, w, d] of [[-6, -14, 2.4, 2.4], [5, -9, 3.6, 2], [-5, -2, 2, 3.4], [6, 4, 2.4, 2.4], [-4, 10, 3.6, 2], [5, 15, 2.2, 2.2]]) crate(m, X + dx, Z + dz, w, d, 1.8);
      m.cargo = crate(m, X, Z + 22, 1.6, 1.6, 1.2, 0x3a5a2a);
      m.car = cCar(m, 'suv', SULLY.x + 14, PS.cz + 100 + LANE, Math.PI / 2);
      say([SU + 'Smugglers took over the airstrip apron and they are sitting on a crate that belongs to me. Clear them out, all of them, and bring my crate back.']); },
    tick(m, dt) { m.t += dt; state.heat = 0; const X = m.X, Z = m.Z, left = m.foes.filter(g => peds.includes(g) && !g.down);
      if (m.phase === 'van') { const v = m.van; if (!v.alive) return fail('The van with the crate was wrecked.');
        m.obj = player.car === v ? 'Drive the van to Sully at the harbor office. They want the crate back!' : 'Get in the van (E).'; setMarker(player.car === v ? SULLY.x : v.pos.x, player.car === v ? SULLY.z : v.pos.z, 3);
        if (player.car === v && dist2(v.pos, SULLY) < 9 && Math.abs(v.speed) < 8) return contractPass(); return; }
      if (m.phase === 'grab') { m.obj = 'Take Sully\'s crate (F at the green crate).'; setMarker(X, Z + 22, 1.6);
        if (!player.car && dist2(player.pos, { x: X, z: Z + 22 }) < 2.6) { story.prompt = 'Press <span class="key">F</span> to load the crate'; story.onF = () => { story.onF = null; story.prompt = ''; sfx.door(); m.cargo.visible = false;
          const v = m.van = cCar(m, 'delivery-van', X + 9, Z + 22, Math.PI); v.parts.paint && v.parts.paint.color.setHex(0x3a5a2a); m.phase = 'van';
          for (let i = 0; i < 2; i++) { const s = huntSpot(60); hunter(m, s.x, s.z, 'muscle-car', 2); } say(['<b>Smuggler:</b> (radio) They took the crate! Stop that van!']); return true; }; }
        return; }
      if (!left.length && m.t > 1) {
        if (m.wave === 3) { m.phase = 'grab'; say(['<b>Moose:</b> That\'s the last of them.']); return; }
        const W = [[5, X, Z - 6], [5, 142, PS.cz + 100], [3, 138, PS.cz - 30]][m.wave], n = W[0];
        for (let i = 0; i < n; i++) { const g = thug(W[1] + rand(-5, 5), W[2] + rand(-5, 5), { hp: 80, dmg: 7 }); m.peds.push(g); m.foes.push(g); }
        if (m.wave === 2) { const b = thug(138, PS.cz - 26, { hp: 240, dmg: 10, look: LOOKS.guard, name: 'Kessler' }); m.peds.push(b); m.foes.push(b); say(['<b>Kessler:</b> Sully sends a fat man and a kid? Kill them!']); }
        if (m.wave === 1) say(['<b>Smuggler:</b> More of us coming from the runway! Get them!']);
        m.wave++; }
      m.obj = m.wave === 0 ? 'Go to the airstrip apron (yellow marker) and clear out the smugglers.' : `Clear out the smugglers: wave ${m.wave}/3, ${left.length} left.` + (m.wave === 3 ? ' Kessler carries a shotgun.' : '');
      if (m.wave === 0) setMarker(X, Z, 4); else if (left[0]) setMarker(left[0].pos.x, left[0].pos.z, 2, 0xff4040);
      if (m.wave === 0 && dist2(player.car ? player.car.pos : player.pos, { x: X, z: Z }) > 45) m.t = 0; /* the first wave waits for you */ } },
  { id: 'convoy', title: 'Contract: Armored Convoy', reward: 15000, contract: true, retry: true,
    start(m) { cStart(m); const v = m.van = armoredVan(0, 0, 0); v.mode = 'traffic'; psLaneSetup(v, false, PS.cx + 100, -1, PS.cz + 80); v.flee = true; v.cruise = 11; v.tough = true; v.driver = false; m.objs.push(v);
      m.esc = [9, 17].map(gap => { const e = new Vehicle('suv', v.pos.x, v.pos.z + gap, v.angle, 'escort'); e.special = true; e.lead = v; e.gap = gap; e.crewN = 2; e.huntSp = 23; e.owner = m; e.parts.paint && e.parts.paint.color.setHex(0x1a1a1e); m.objs.push(e); return e; });
      m.car = cCar(m, 'muscle-car', SULLY.x + 14, PS.cz + 100 + LANE, Math.PI / 2); m.guards = [];
      say([SU + 'The bank moves its cash on Thursdays. One armored van, two cars of guards behind it. Stop the van, crack it open, bring me the bags.']); },
    tick(m, dt) { m.t += dt; state.heat = 0; const v = m.van;
      if (!m.alert && (v.hp < v.maxHp || m.esc.some(e => e.hp < e.maxHp) || (!player.car && dist2(player.pos, v.pos) < 10))) { m.alert = true; for (const e of m.esc) if (vehicles.includes(e) && e.alive && e.mode === 'escort') e.mode = 'hunt'; v.cruise = 17; say(['<b>Guard:</b> (radio) We\'re hit! Escorts, take them out!']); }
      if (m.phase === 'bags') { m.obj = 'Get the cash bags to Sully at the harbor office. More guards are coming!'; setMarker(SULLY.x, SULLY.z, 2.4); if (dist2(player.car ? player.car.pos : player.pos, SULLY) < 7) return contractPass(); return; }
      if (!m.stopped) { m.obj = `Stop the armored van: ram it and shoot it (${Math.round(v.hp / v.maxHp * 100)}%). It has two escort cars.`; setMarker(v.pos.x, v.pos.z, 3, 0xff4040);
        if (v.hp < v.maxHp * 0.3) { m.stopped = true; v.mode = 'parked'; v.flee = false; v.speed *= 0.3;
          for (let i = 0; i < 4; i++) { const s = v.angle + Math.PI + (i - 1.5) * 0.5, g = thug(v.pos.x + Math.sin(s) * 4, v.pos.z + Math.cos(s) * 4, { hp: 90, dmg: 8, look: LOOKS.guard }); m.peds.push(g); m.guards.push(g); }
          say(['<b>Guard:</b> Out! Out! Protect the cash!']); }
        return; }
      const left = m.guards.filter(g => peds.includes(g) && !g.down);
      if (left.length) { m.obj = `Take down the guards (${m.guards.length - left.length}/${m.guards.length}).`; setMarker(left[0].pos.x, left[0].pos.z, 2, 0xff4040); return; }
      const B = { x: v.pos.x - Math.sin(v.angle) * (v.halfL + 1), z: v.pos.z - Math.cos(v.angle) * (v.halfL + 1) };
      m.obj = 'Open the back of the van and grab the cash (F).'; setMarker(B.x, B.z, 1.6);
      if (!player.car && dist2(player.pos, B) < 2.6) { story.prompt = 'Press <span class="key">F</span> to grab the cash bags'; story.onF = () => { story.onF = null; story.prompt = ''; sfx.cash(); m.phase = 'bags'; for (let i = 0; i < 2; i++) { const s = huntSpot(60); hunter(m, s.x, s.z, 'suv', 2); } say(['<b>Rico:</b> Bags! So many bags! Go, go, go!']); return true; }; } } },
];
// Moose and Rico, wherever they are not played, live in Port Sable now: walk its blocks
function psCrewWander(c, dt) {
  if (c.pauseT > 0) { c.pauseT -= dt; return; }
  if (!c.psb) { const nb = (v, o) => PS.blocks.reduce((a, q) => Math.abs(o + q - v) < Math.abs(o + a - v) ? q : a); c.psb = { bx: nb(c.pos.x, PS.cx), bz: nb(c.pos.z, PS.cz), ci: 0 }; }
  const T = psCorner(c.psb.bx, c.psb.bz, c.psb.ci);
  if (crewStep(c, T.x, T.z, 1.8, dt) < 0.7) { if (Math.random() < 0.3) c.pauseT = rand(2, 6); c.psb.ci = (c.psb.ci + 1) % 4; }
}
// ---- Mission 18: the welcome home goes wrong; Mission 19: the badge money
const M18 = { x: 36, z: AIRPORT.front - 3 }; PLACES.m18 = M18; PLACES.m19 = { x: 116, z: PS.cz + 66 };
function crewTeam(list, dt) { for (const c of list) { if (c === player) continue; c.team = true; c.jobEsc = true; if (c.hidden || c.down) continue;
  if (c.car && c.car !== player.car) { if (!c.car.alive || c.car.driverSeat !== c) { c.car = null; c.setVisible(true); } else continue; }
  if (!c.car && dist2(c.pos, player.pos) > 70) { const b = player.angle + Math.PI - 0.5; c.pos.set(player.pos.x + Math.sin(b) * 3, 0, player.pos.z + Math.cos(b) * 3); resolveStatic(c.pos, 0.4); }
  if (!c.car) escortFollow(c, dt); } }
function m18Plane() { return flyables.find(p => p.kind === 'prop'); }
const M18_PLANE = { x: 60, z: AIRPORT.rw, ang: -Math.PI / 2 };
function m18Air(m, fresh) { /* the cops are coming: run for the trainer on the runway and take off (also the checkpoint) */
  const T = m.plane; T.pos.set(M18_PLANE.x, 0, M18_PLANE.z); T.ang = M18_PLANE.ang; T.y = 0; T.speed = 0; T.pitch = 0; T.roll = 0; T.g.visible = true; T.respawnT = 0; placePlane(T);
  if (!fresh) { if (player.car) enterExit(); for (const v of m.objs) if (vehicles.includes(v)) v.remove(); m.objs = []; SMALL.pos.set(M18_PLANE.x - 34, 0, M18_PLANE.z + 14); BIG.pos.set(M18_PLANE.x - 35.5, 0, M18_PLANE.z + 15); cam.tx = SMALL.pos.x; cam.tz = SMALL.pos.z;
    for (const [dx, dz] of [[-80, 20], [-95, 35]]) { const pv = new Vehicle('police', M18_PLANE.x + dx, M18_PLANE.z + dz, Math.PI / 2, 'chase'); pv.siren = true; pv.driver = true; } }
  BIG.hidden = false; BIG.car = null; COP.hidden = true; setPlayer(SMALL);
  state.heat = STAR_AT[3]; SMALL.heat = BIG.heat = STAR_AT[3]; story.noCops = false; story.noBust = true;
  checkpoint = 'm18air'; m.phase = 'plane'; m.t = 0; story.lock = false; story.deny = [2]; story.lockSwitch = true; story.allow = -1;
}
function m18Land(m) { /* checkpoint: on the approach to Port Sable */
  const T = m.plane, S = PLANE_STATS[T.kind]; BIG.hidden = true; BIG.car = null; COP.hidden = true; T.pos.set(PS.rw.x, 0, PS.cz + 640); T.ang = Math.PI; T.g.visible = true; SMALL.pos.set(T.pos.x, 0, T.pos.z); setPlayer(SMALL);
  enterPlane(T); fly.ground = false; fly.throttle = 0.55; fly.vy = 0; T.y = 62; T.speed = S.stall * 1.6; T.pitch = 0; T.roll = 0; placePlane(T); fly.camP = null; cam.tx = T.pos.x; cam.tz = T.pos.z;
  m.phase = 'land'; m.gi = 0; checkpoint = 'm18land'; for (const r of m.rings || []) scene.remove(r); m.rings = []; M17_GATES.forEach(([gx, gz, gy]) => m.rings.push(m15Ring(gx, gz, gy, 0, 0x3aff7a)));
  story.lock = false; story.noCops = true; state.heat = 0;
}
function m18Phone(m) { /* landed in Port Sable: Reyes calls */
  const T = m.plane; if (fly) exitPlane(true); T.speed = 0; BIG.hidden = false; BIG.car = null; for (const r of m.rings) scene.remove(r); m.rings = [];
  const X = 124, Z = Math.min(PS.cz + 60, T.pos.z + 2), M = '<b>Moose:</b> ', R = '<b>Rico:</b> ', Y = '<b>Officer Reyes:</b> ';
  BIG.pos.set(X, 0, Z); SMALL.pos.set(X + 1.6, 0, Z + 0.6); cam.tx = X; cam.tz = Z;
  cinema({ mus: 'plan', at: { x: X, z: Z }, wideAng: 2.2, wideR: 8, who: { Moose: 'moose', Rico: 'rico', 'Officer Reyes': 'reyes' }, hideCars: [],
    cast: { moose: { x: X, z: Z, ang: 1.9, look2: 'rico', anim: 'phone' }, rico: { x: X + 2.2, z: Z + 0.6, ang: -1.6, look2: 'moose' } },
    steps: [{ shot: 'wide', d: 1.2 },
      { s: R + 'We made it. Again. I\'m getting good at this.', a: { rico: 'shrug' }, f: { rico: 'smirk' }, on: 'rico', shot: 'close' },
      { s: Y + '(phone) Moose. Lena and Maya are safe at my place. But I have bad news.', f: { moose: 'worried' }, on: 'moose', shot: 'close' },
      { s: Y + '(phone) Cross\'s friends at the station suspended me. No badge, no gun. I can\'t clear your names like this.', f: { moose: 'angry' }, on: 'moose', shot: 'low' },
      { s: M + 'How do we fix it?', f: { moose: 'determined' }, on: 'moose', shot: 'two', to: 'rico' },
      { s: Y + '(phone) Fifty thousand dollars. Tate knows which desks to put it on. Then my suspension goes away.', f: { moose: 'worried' }, on: 'moose', shot: 'close' },
      { s: R + 'Fifty grand? We just got here!', a: { rico: 'point' }, f: { rico: 'surprised' }, on: 'rico', shot: 'close' },
      { s: M + 'Then we work. Whatever it takes.', f: { moose: 'determined' }, on: 'moose', shot: 'low' },
      { s: R + 'There\'s an old guy at the harbor office. Sully. People say he pays well and asks no questions.', f: { rico: 'determined' }, on: 'rico', shot: 'ots', to: 'moose' },
      { s: Y + '(phone) Be careful. Send me the money when you have it. I\'ll keep your family safe.', f: { moose: 'determined' }, on: 'moose', shot: 'close' },
      { shot: 'wide', d: 1.2 }] },
    () => { if (mission === m) pass(); });
}
MISSIONS.push({
  title: 'Mission 18: Welcome Home', reward: 10000, retry: true, trigger: 'm18', only: 1, fly: true,
  start(m) {
    m.objs = []; m.peds = []; m.rings = []; m.said = {}; m.plane = m18Plane(); resetStory(); setPlayer(SMALL); state.hp = 100; for (const c of crew) { c.hp = 100; c.car = null; c.hidden = false; c.standUp(); }
    if (checkpoint === 'm18land') return m18Land(m);
    if (checkpoint === 'm18air') { m18Air(m); toast('Checkpoint', 'Run for the trainer plane and take off'); return; }
    const X = M18.x, Z = M18.z, M = '<b>Moose:</b> ', R = '<b>Rico:</b> ', Y = '<b>Officer Reyes:</b> ', Le = '<b>Lena:</b> ', My = '<b>Maya:</b> ';
    BIG.pos.set(X, 0, Z); SMALL.pos.set(X + 2, 0, Z + 0.5); COP.pos.set(X - 2, 0, Z + 0.5); cam.tx = X; cam.tz = Z; story.lock = true; m.phase = 'brief';
    cinema({ mus: 'hope', at: { x: X, z: Z }, wideAng: 0.3, wideR: 9, who: { Moose: 'moose', Rico: 'rico', 'Officer Reyes': 'reyes', Lena: 'lena', Maya: 'maya' }, hideCars: [],
      cast: { moose: { x: X, z: Z, ang: 0.2, look2: 'maya' }, maya: { x: X + 0.7, z: Z + 1.2, ang: Math.PI, look2: 'moose', expr: 'happy' }, lena: { x: X - 0.8, z: Z + 1.3, ang: Math.PI - 0.3, look2: 'moose', expr: 'happy' },
        rico: { x: X + 2.6, z: Z - 0.4, ang: -1.4, look2: 'moose' }, reyes: { x: X - 2.6, z: Z - 0.3, ang: 1.4, look2: 'moose' } },
      steps: [{ shot: 'wide', d: 1.4 },
        { s: My + 'Is this our city, Daddy? It\'s so big!', f: { maya: 'happy' }, on: 'maya', shot: 'close' },
        { s: M + 'This is home, baby girl. No more running.', f: { moose: 'happy' }, on: 'moose', shot: 'two', to: 'maya' },
        { s: Y + 'Wait. Listen.', f: { reyes: 'worried' }, on: 'reyes', shot: 'close', do: () => { sfx.beep(); } },
        { s: R + 'Sirens. Coming this way. A lot of them.', f: { rico: 'worried' }, on: 'rico', shot: 'close' },
        { s: Y + 'Cross\'s friends. The warrants for you two never went away. Every cop in this city still wants Moose and Rico.', f: { reyes: 'angry' }, on: 'reyes', shot: 'two', to: 'moose' },
        { s: Le + 'Moose... they\'ll take you away from us again.', f: { lena: 'cry' }, on: 'lena', shot: 'close' },
        { s: Y + 'Go. Get back to Port Sable. Lena and Maya stay with me. Nobody touches a cop\'s guests.', a: { reyes: 'point' }, f: { reyes: 'determined' }, on: 'reyes', shot: 'close' },
        { s: M + 'Maya. I\'ll come back for you. I promise.', a: { moose: 'kneelhug', maya: 'hug' }, f: { moose: 'cry', maya: 'cry' }, on: 'moose', to: 'maya', shot: 'two' },
        { s: My + 'Promise, Daddy?', f: { maya: 'cry' }, on: 'maya', shot: 'close' },
        { s: M + 'Promise.', a: { moose: 'idle', maya: 'idle' }, f: { moose: 'determined' }, on: 'moose', shot: 'close' },
        { s: R + 'Big guy! Now! There\'s a car by the terminal!', a: { rico: 'point' }, f: { rico: 'worried' }, on: 'rico', shot: 'low' },
        { shot: 'wide', d: 1 }] },
      () => { if (mission !== m) return; COP.hidden = true; COP.pos.set(X - 2, 0, Z); story.lock = false; story.deny = [2]; story.lockSwitch = true; story.allow = -1; story.noCops = false; story.noBust = false;
        const v = m.car = new Vehicle('muscle-car', X + 12, Z + 1.5, Math.PI / 2, 'parked'); v.special = true; m.objs.push(v);
        state.heat = STAR_AT[3]; SMALL.heat = BIG.heat = STAR_AT[3];
        for (const [dx, a] of [[-40, Math.PI / 2], [46, -Math.PI / 2]]) { const pv = new Vehicle('police', X + dx, Z + 3, a, 'police'); pv.siren = true; pv.driver = true; pv.mode = 'chase'; }
        m18Air(m, true); say(['<b>Dispatch:</b> All units, the escaped convicts Moose and Rico are at the airport. Bring them in!', '<b>Rico:</b> The yellow trainer on the runway! Run, big guy, we fly out of here!']); });
  },
  tick(m, dt) {
    m.t += dt; const subsDone = subT <= 0 && subQ.length === 0, T = m.plane, F = fly && fly.p === T ? fly : null;
    if (m.phase === 'plane') crewTeam([BIG], dt);
    if (m.phase === 'plane') { if (F) { BIG.hidden = true; BIG.car = null; BIG.team = false; m.phase = 'takeoff'; clearMarker(); toast('Moose jumps in behind you', 'Now go! Full throttle!'); return; }
      m.obj = 'The cops are closing in! Get to the yellow trainer on the airport runway (E next to it) and take off. Moose comes with you.'; setMarker(T.pos.x, T.pos.z, 3); return; }
    const air = ['takeoff', 'cruise', 'land']; if (air.includes(m.phase) && !F) { m.obj = 'Get back in the trainer (E).'; setMarker(T.pos.x, T.pos.z, 3); return; }
    if (m.phase === 'takeoff') { m.obj = F.ground ? 'Full throttle (W) down the runway, then pull up (Space). The cops are right behind you!' : `Climb (${Math.round(T.y)} m).`; if (!F.ground && T.y > 6 && !m.away) { m.away = true; break18(); toast('You got away!', 'The cops can only watch you fly'); } if (!F.ground && T.y > 25) { m.phase = 'cruise'; checkpoint = 'm18air'; say(['<b>Moose:</b> (in the plane) Bye, Lena. Bye, Maya. I\'ll be back.']); } return; }
    if (m.phase === 'cruise') { const [gx, gz] = M17_GATES[0]; m.obj = `Fly north to Port Sable (${Math.round(Math.hypot(T.pos.x - gx, T.pos.z - gz))} m). Follow the yellow marker.`; setMarker(gx, gz, 9); state.heat = 0;
      if (T.pos.z < PS.cz + 560) { m.phase = 'land'; m.gi = 0; checkpoint = 'm18land'; M17_GATES.forEach(([x, z, y]) => m.rings.push(m15Ring(x, z, y, 0, 0x3aff7a))); } return; }
    if (m.phase === 'land') { if (m.gi < M17_GATES.length) { const [x, z, y] = M17_GATES[m.gi]; m.obj = `Line up with the airstrip: fly through the green gates (${m.gi}/${M17_GATES.length}).`; setMarker(x, z, 9, 0x3aff7a); m.rings.forEach((r, i) => { r.material.opacity = i < m.gi ? 0 : i === m.gi ? 0.95 : 0.4; }); if (Math.hypot(T.pos.x - x, T.pos.z - z, T.y - y) < 14) { sfx.cash(); m.gi++; } }
      else { m.obj = F.ground ? 'Brake to a stop on the airstrip (S).' : 'Touch down on the Port Sable airstrip.'; setMarker(PS.rw.x, PS.cz + 40, 9, 0x3aff7a); }
      if (F.ground && inPS(T.pos) && onRunway(T.pos.x, T.pos.z) && T.speed < 3 && F.throttle < 0.1) { clearMarker(); m.phase = 'phone'; story.lock = true; setTimeout(() => { if (mission === m) m18Phone(m); }, 600); } }
    function break18() { callOffCops(); state.heat = 0; for (const c of crew) c.heat = 0; story.noCops = true; }
  },
  done(m) { checkpoint = null; m18Leave(m); state.exile = true; state.suspended = true; state.fund = state.fund || 0; save(); toast('Moose and Rico live in Port Sable now', 'Talk to Sully at the harbor office (E) for contracts'); },
  cleanup(m) { m18Leave(m); },
});
function m18Leave(m) {
  resetStory(); if (fly) exitPlane(true); for (const r of m.rings || []) scene.remove(r); m.rings = []; clearMarker();
  for (const v of m.objs) if (vehicles.includes(v)) { if (v === player.car) { player.car = null; player.setVisible(true); } v.remove(); }
  for (const c of crew) { c.hidden = false; c.car = null; c.team = false; c.jobEsc = false; c.standUp(); c.heat = 0; }
  if (!inPS(player.pos)) { const T = m.plane; if (T && T.home) { T.pos.set(T.home.x, 0, T.home.z); T.ang = T.home.ang; T.y = 0; T.speed = 0; T.g.visible = true; placePlane(T); } }
  COP.pos.set(HOME.out.x + 2, 0, HOME.out.z);
}
// ---- Mission 19: Rico drops the money over the park, Reyes buys his badge back
const M19 = { drop: { x: -90, z: 90, y: 30 }, plane: { x: PS.rw.x, z: PS.cz - 80 } };
MISSIONS.push({
  title: 'Mission 19: Clean Badge', reward: 10000, retry: true, trigger: 'm19', only: 1, fly: true, ready: () => (state.fund || 0) >= FUND_GOAL,
  start(m) {
    m.objs = []; m.peds = []; m.rings = []; m.plane = m18Plane(); resetStory(); setPlayer(SMALL); state.hp = 100; story.noCops = true; story.lockSwitch = true; story.allow = -1;
    for (const c of crew) { c.car = null; c.hidden = false; c.standUp(); c.hp = 100; }
    if (checkpoint === 'm19reyes') return m19Reyes(m);
    const T = m.plane; T.pos.set(M19.plane.x, 0, M19.plane.z); T.ang = 0; T.y = 0; T.speed = 0; T.pitch = 0; T.roll = 0; T.g.visible = true; placePlane(T);
    const X = PLACES.m19.x, Z = PLACES.m19.z, M = '<b>Moose:</b> ', R = '<b>Rico:</b> ';
    BIG.pos.set(X - 1.4, 0, Z); SMALL.pos.set(X + 1, 0, Z); cam.tx = X; cam.tz = Z; story.lock = true; m.phase = 'brief';
    cinema({ mus: 'plan', at: { x: X, z: Z }, wideAng: 2.0, wideR: 8, who: { Moose: 'moose', Rico: 'rico' }, hideCars: [],
      cast: { moose: { x: X - 1.2, z: Z, ang: 1.6, look2: 'rico' }, rico: { x: X + 1.2, z: Z, ang: -1.6, look2: 'moose' } },
      steps: [{ shot: 'wide', d: 1.2 },
        { s: R + 'Fifty thousand. Every dollar Sully paid us.', f: { rico: 'happy' }, on: 'rico', shot: 'close' },
        { s: M + 'We can\'t land at home. Every cop at that airport knows our faces.', f: { moose: 'worried' }, on: 'moose', shot: 'ots', to: 'rico' },
        { s: R + 'So we don\'t land. I fly low over the park, drop the bag, Reyes catches it. Easy.', a: { rico: 'point' }, f: { rico: 'smirk' }, on: 'rico', shot: 'close' },
        { s: M + 'I\'m coming with you. I\'ll call Reyes from the plane and tell him to wait in the park.', f: { moose: 'determined' }, on: 'moose', shot: 'two', to: 'rico' },
        { shot: 'wide', d: 1 }] },
      () => { if (mission !== m) return; story.lock = false; m.phase = 'board'; });
  },
  tick(m, dt) {
    m.t += dt; const subsDone = subT <= 0 && subQ.length === 0, T = m.plane, F = fly && fly.p === T ? fly : null, D = M19.drop; state.heat = 0;
    const air = ['takeoff', 'fly']; if (air.includes(m.phase) && !F) { m.obj = 'Get back in the trainer (E).'; setMarker(T.pos.x, T.pos.z, 3); return; }
    switch (m.phase) {
      case 'brief': case 'cut': case 'talk': m.obj = '...'; break;
      case 'board': crewTeam([BIG], dt); m.obj = 'Take the trainer at the north end of the airstrip (E next to it). Moose comes with you.'; setMarker(T.pos.x, T.pos.z, 3);
        if (F) { m.phase = 'takeoff'; clearMarker(); BIG.hidden = true; BIG.car = null; BIG.team = false; BIG.jobEsc = false; BIG.moving = false; toast('Moose climbs in behind you', 'Now take off'); } break;
      case 'takeoff': m.obj = F.ground ? 'Full throttle (W) down the runway, then pull up (Space).' : `Climb (${Math.round(T.y)} m).`; if (!F.ground && T.y > 20) { m.phase = 'fly'; m.ring = m15Ring(D.x, D.z, D.y, 0, 0x3aff7a); m.rings.push(m.ring); } break;
      case 'fly': { const d = Math.hypot(T.pos.x - D.x, T.pos.z - D.z); m.ring.rotation.y = Math.atan2(T.pos.x - D.x, T.pos.z - D.z);
        m.obj = d > 400 ? `Fly south to the city park (${Math.round(d)} m), where Reyes waits.` : `Fly low through the green ring over the park to drop the money (${Math.round(T.y)} m high).`; setMarker(D.x, D.z, 9, 0x3aff7a);
        if (Math.hypot(T.pos.x - D.x, T.pos.z - D.z, T.y - D.y) < 11) { sfx.cash(); m.phase = 'cut'; say(['<b>Rico:</b> (in the plane) Bombs away! Fifty grand, special delivery!']); setTimeout(() => { if (mission === m) { checkpoint = 'm19reyes'; m19Reyes(m, true); } }, 1600); }
        break; }
      case 'bag': { const B = m.bagAt; m.obj = 'Reyes: pick up the money bag in the park (F).'; setMarker(B.x, B.z, 1.6);
        if (!player.car && dist2(player.pos, B) < 2.4) { story.prompt = 'Press <span class="key">F</span> to pick up the bag'; story.onF = () => { story.onF = null; story.prompt = ''; sfx.cash(); scene.remove(m.bag); m.phase = 'station'; say(['<b>Officer Reyes:</b> Got it. Now let\'s go buy my badge back.']); return true; }; }
        break; }
      case 'station': { const P = PLACES.police; m.obj = 'Take the money to Officer Tate at the police station.'; setMarker(P.x, P.z, 2.4);
        if (!player.car && dist2(player.pos, P) < 3 && subsDone) { m.phase = 'talk'; story.lock = true; m19Tate(m); } break; }
      case 'fight': { const left = m.foes.filter(g => peds.includes(g) && !g.down); m.obj = `Cross's crooked cops ambush you! Take them down (${m.foes.length - left.length}/${m.foes.length}).`; if (left[0]) setMarker(left[0].pos.x, left[0].pos.z, 2, 0xff4040);
        if (!left.length && subsDone) { m.phase = 'talk'; say(['<b>Officer Reyes:</b> Cross is in prison and his friends are on the ground. It\'s over.', '<b>Officer Tate:</b> Welcome back, Reyes.']); setTimeout(() => { if (mission === m) pass(); }, 4500); }
        break; }
    }
  },
  done(m) { checkpoint = null; m19Leave(m); state.fund = Math.max(0, (state.fund || 0) - FUND_GOAL); state.suspended = false; save(); toast('Reyes is back on duty', 'Callouts and the patrol car are his again (press 3 twice)'); },
  cleanup(m) { m19Leave(m); },
});
function m19Reyes(m, fromAir) { /* the bag lands in the park; Rico flies back to Port Sable; play Reyes */
  if (fly) exitPlane(true); for (const r of m.rings) scene.remove(r); m.rings = [];
  const T = m.plane; T.pos.set(M19.plane.x, 0, M19.plane.z); T.ang = 0; T.y = 0; T.speed = 0; T.pitch = 0; T.roll = 0; T.g.visible = true; placePlane(T);
  SMALL.pos.set(PS.rw.x - 14, 0, PS.cz - 70); SMALL.hidden = false; BIG.pos.set(PS.rw.x - 16, 0, PS.cz - 70); BIG.hidden = false;
  const B = m.bagAt = { x: M19.drop.x + 3, z: M19.drop.z + 2 }; const bag = m.bag = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.6), new THREE.MeshLambertMaterial({ color: 0x2a4a2a })); bag.position.set(B.x, 0.3, B.z); scene.add(bag);
  COP.hidden = false; COP.car = null; COP.pos.set(B.x - 6, 0, B.z + 4); story.lockSwitch = false; setPlayer(COP); story.lockSwitch = true; story.allow = -1; cam.tx = COP.pos.x; cam.tz = COP.pos.z;
  m.phase = 'bag'; story.lock = false; fade(false); if (fromAir) toast('Rico and Moose fly back to Port Sable', 'Now play Officer Reyes');
}
function m19Tate(m) {
  const P = PLACES.police, X = P.x, Z = P.z + 3, Y = '<b>Officer Reyes:</b> ', Ta = '<b>Officer Tate:</b> ';
  cinema({ mus: 'plan', at: { x: X, z: Z }, wideAng: 0.4, wideR: 8, who: { 'Officer Reyes': 'reyes', 'Officer Tate': 'tate' }, hideCars: [],
    cast: { reyes: { x: X - 1.1, z: Z, ang: 1.6, look2: 'tate' }, tate: { x: X + 1.1, z: Z, ang: -1.6, look: 'tate', look2: 'reyes' } },
    steps: [{ shot: 'wide', d: 1.2 },
      { s: Ta + 'Reyes. You\'ve got it?', f: { tate: 'worried' }, on: 'tate', shot: 'close' },
      { s: Y + 'Fifty thousand. Every dollar of it.', a: { reyes: 'point' }, f: { reyes: 'determined' }, on: 'reyes', shot: 'two', to: 'tate' },
      { s: Ta + 'Then it\'s done. The complaint disappears, the captain signs, and you\'re back on duty tomorrow.', a: { tate: 'nod' }, f: { tate: 'happy' }, on: 'tate', shot: 'close' },
      { s: Y + 'And Moose and Rico?', f: { reyes: 'worried' }, on: 'reyes', shot: 'close' },
      { s: Ta + 'Their files might get lost. Give it time. One more thing: Cross still has friends here. Watch your back.', f: { tate: 'worried' }, on: 'tate', shot: 'two', to: 'reyes' },
      { shot: 'wide', d: 1 }] },
    () => { if (mission !== m) return; story.lock = false; m.phase = 'fight'; m.foes = [];
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4, g = thug(X + Math.sin(a) * 16, Z + 10 + Math.cos(a) * 9, { hp: 80, dmg: 7, look: LOOKS.crooked }); g.name = 'Crooked cop'; m.peds.push(g); m.foes.push(g); }
      say(['<b>Crooked cop:</b> Cross says hello, Reyes!']); });
}
function m19Leave(m) {
  resetStory(); if (fly) exitPlane(true); for (const r of m.rings || []) scene.remove(r); m.rings = []; if (m.bag) scene.remove(m.bag); clearMarker();
  for (const p of m.peds) if (peds.includes(p)) removePed(p);
  for (const c of crew) { c.hidden = false; c.car = null; c.standUp(); c.heat = 0; }
  const T = m.plane; if (T && !(fly && fly.p === T)) { T.pos.set(M19.plane.x, 0, M19.plane.z); T.ang = 0; T.y = 0; T.speed = 0; T.g.visible = true; placePlane(T); }
}
// ---- Mission 20 (Moose, then Rico): Sully's boat takes them home. Sully's "favor" is a chase through the alleys, and the man in the hood
//      is Reyes. Sully was behind Cross all along. All three are taken; Moose cuts the van's tire, the van hits a tree, Rico and Reyes get away.
PLACES.m20 = { x: SULLY.x + 6, z: SULLY.z };
const M20 = { pier: { x: 41.2, z: 212 }, hood: { x: -30, z: 187 }, van: { x: -163, z: ROAD_Z - 60 + LANE }, tree: { x: -100, z: 67.6 } };
/* the runner's path: into the alley, out along Dock Road, through Greenway Park and round again */
const M20_RUN = [[-30, 170], [-30, 130], [-34, 123], [-56, 123], [-74, 106], [-100, 104], [-106, 72], [-114, 64], [-66, 64], [-56, 70], [-56, 116], [-34, 126], [-30, 132], [-30, 170], [-30, 186], [-56, 186], [-56, 128]].map(([x, z]) => ({ x, z }));
const M20_LOOP = 4; /* after the last point he runs on from this one */
function m20Tree() { const g = new THREE.Group(), T = M20.tree;
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 2.6, 7), new THREE.MeshLambertMaterial({ color: 0x6a4a30 })); tr.position.y = 1.3;
  const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 0), new THREE.MeshLambertMaterial({ color: 0x3f7a34, flatShading: true })); cr.position.y = 3.8;
  tr.castShadow = cr.castShadow = true; g.add(tr, cr); g.position.set(T.x, 0, T.z); scene.add(g); return g; }
function m20Chains(ch) { /* heavy chains on Moose in the cutscenes: round his chest, his wrists and his ankles */
  const mat = new THREE.MeshLambertMaterial({ color: 0x8c8c94 }), ring = (r, t) => new THREE.Mesh(new THREE.TorusGeometry(r, t, 6, 18), mat);
  for (const y of [0.32, 0.48]) { const c = ring(ch.H * 0.15, 0.035); c.rotation.x = Math.PI / 2; c.position.y = y; c.scale.z = 0.8; ch.torso.add(c); }
  for (const l of ch.lg) { const c = ring(0.12, 0.03); c.rotation.x = Math.PI / 2; c.position.y = -ch.H * 0.47 * 0.4; l.knee.add(c); }
  for (const a of ch.ar) { const c = ring(0.09, 0.03); c.rotation.x = Math.PI / 2; c.position.y = -0.25; a.el.add(c); }
}
function m20Clear(x0, x1, z0, z1) { for (const v of [...vehicles]) if (!v.special && (v.mode === 'traffic' || v.mode === 'parked') && v.pos.x > x0 && v.pos.x < x1 && v.pos.z > z0 && v.pos.z < z1) v.remove(); }
MISSIONS.push({
  title: 'Mission 20: The Favor', reward: 0, retry: true, trigger: 'm20', only: 0, ready: () => !!state.exile,
  start(m) {
    m.objs = []; m.peds = []; m.props = []; m.t = 0; resetStory(); setPlayer(BIG); state.hp = 100; story.noCops = true;
    for (const c of crew) { c.car = null; c.hidden = false; c.standUp(); c.hp = 100; c.cuffed = false; }
    COP.hidden = true;
    if (checkpoint === 'm20run') return m20Run(m, true);
    if (checkpoint === 'm20chase') { m20Docks(m, true); return; }
    const X = SULLY.x, Z = SULLY.z - 2.4, M = '<b>Moose:</b> ', R = '<b>Rico:</b> ', S = '<b>Sully:</b> ';
    BIG.pos.set(X - 1.2, 0, Z - 1.4); SMALL.pos.set(X + 1.2, 0, Z - 1.4); cam.tx = X; cam.tz = Z; story.lock = true; m.phase = 'brief';
    if (psLife.sully) psLife.sully.setVisible(false);
    cinema({ mus: 'suspense', at: { x: X, z: Z }, wideAng: Math.PI + 0.5, wideR: 8, who: { Moose: 'moose', Rico: 'rico', Sully: 'sully' }, hideCars: [],
      cast: { sully: { x: X, z: Z + 1.6, ang: Math.PI, look2: 'moose' }, moose: { x: X - 1.1, z: Z - 0.4, ang: 0.4, look2: 'sully' }, rico: { x: X + 1.2, z: Z - 0.3, ang: -0.4, look2: 'sully' } },
      steps: [{ shot: 'wide', d: 1.2 },
        { s: S + 'Moose. Rico. I hear your friend Reyes got his badge back. Good for him.', f: { sully: 'happy' }, on: 'sully', shot: 'close' },
        { s: M + 'Reyes says our files got lost. I want to see my daughter, Sully. Just for one night.', f: { moose: 'sad' }, on: 'moose', shot: 'ots', to: 'sully' },
        { s: S + 'Then go. My boat leaves for Harbor City tonight. No airport, no cops. Nobody sees you.', a: { sully: 'handout' }, f: { sully: 'happy' }, on: 'sully', shot: 'close' },
        { s: R + 'What\'s the catch?', f: { rico: 'suspicious' }, on: 'rico', shot: 'close' },
        { s: S + 'No catch. Well... maybe a small favor when you get there. I\'ll call you.', a: { sully: 'shrug' }, f: { sully: 'smirk' }, on: 'sully', shot: 'close' },
        { s: M + 'Deal.', a: { moose: 'nod' }, f: { moose: 'determined' }, on: 'moose', shot: 'low' },
        { shot: 'wide', d: 1 }] },
      () => { if (mission !== m) return; fade(true); setTimeout(() => { if (mission === m) m20Docks(m); }, 900); });
  },
  tick(m, dt) {
    m.t += dt; const subsDone = subT <= 0 && subQ.length === 0, g = m.runner;
    switch (m.phase) {
      case 'brief': case 'cut': case 'ride': case 'doors': case 'end': if (m.phase === 'ride') m20RideTick(m, dt); else m.obj = '...'; break;
      case 'find': { crewTeam([BIG, SMALL], dt); const d = dist2(player.pos, g.pos); m.obj = 'Find Sully\'s man in the dark hoodie, north of the docks by the old alley (red marker).'; setMarker(g.pos.x, g.pos.z, 2, 0xff4040);
        if (d < 15 || (d < 30 && !segBlocked(player.pos.x, player.pos.z, g.pos.x, g.pos.z) && m.t > 1)) { m.phase = 'chase'; m.t = 0; m.wi = 0; m.seen = { x: g.pos.x, z: g.pos.z }; m.seenT = 0; m.pauseT = 7; m.lostT = 0; m.chkT = 0; m.last = { x: g.pos.x, z: g.pos.z };
          say(['<b>Rico:</b> Hey! You! Sully wants a word!', '<b>Moose:</b> He\'s running! Into the alley!']); toast('CATCH HIM!', 'Hold Shift to sprint. Run into him to grab him'); }
        break; }
      case 'chase': { crewTeam([BIG, SMALL], dt); m20Chase(m, dt); break; }
      case 'run': { crewTeam([SMALL, COP], dt); const s = stars();
        if (s > 0) { m.obj = `Lose the police (${s} star${s > 1 ? 's' : ''}). Reyes runs with you. Take a car if you can.`; clearMarker(); m.calmT = 0; break; }
        const H = M13.home; m.obj = 'You lost them. Get to the apartment where Lena and Maya live (yellow marker).'; setMarker(H.x, H.z, 2);
        if (dist2(player.pos, H) < (player.car ? 7 : 3) && (!player.car || Math.abs(player.car.speed) < 3)) { if (player.car) enterExit(); m.phase = 'end'; story.lock = true; clearMarker(); m20Home(m); }
        break; }
    }
  },
  done(m) { checkpoint = null; m20Leave(m); state.taken = true; state.exile = false; state.sullyBad = true; BIG.hidden = true; BIG.car = null; save();
    toast('Sully has Moose', 'Rico and Reyes look after Lena and Maya now. Moose can\'t be played until you get him back'); },
  cleanup(m) { m20Leave(m); },
});
function m20Docks(m, retry) { /* off Sully's boat at the marina pier; Sully calls with the favor */
  fade(false); story.lock = true; m.phase = 'cut'; setPlayer(SMALL); COP.hidden = true;
  const P = M20.pier, M = '<b>Moose:</b> ', R = '<b>Rico:</b> ', S = '<b>Sully:</b> ';
  SMALL.pos.set(P.x + 0.6, 0, P.z); BIG.pos.set(P.x - 0.9, 0, P.z + 0.6); cam.tx = P.x; cam.tz = P.z;
  const go = () => { if (mission !== m) return; checkpoint = 'm20chase'; story.lock = false; story.noCops = true; story.deny = [2]; m.phase = 'find'; m.t = 0;
    const g = m.runner = spawnPed('vee', M20.hood.x, M20.hood.z, LOOKS.hood); g.name = '???'; g.state = 'idle'; g.scripted = true; g.noDrop = true; g.hp = g.maxHp = 9999; g.face = { x: M20.hood.x, z: M20.hood.z - 5 }; g.voice = 'thug';
    g.mat.transparent = true; g.mat.color.setHex(0x8a8a9a); m.peds.push(g); };
  if (retry) { toast('Checkpoint', 'Back at the pier. Find the man in the hoodie'); go(); return; }
  cinema({ mus: 'plan', at: { x: P.x, z: P.z }, wideAng: 0.6, wideR: 8, who: { Moose: 'moose', Rico: 'rico' }, hideCars: [],
    cast: { rico: { x: P.x + 1.2, z: P.z, ang: -1.5, look2: 'moose', anim: 'phone' }, moose: { x: P.x - 1.2, z: P.z + 0.3, ang: 1.6, look2: 'rico' } },
    steps: [{ shot: 'wide', d: 1.2 },
      { s: M + 'Harbor City. It smells like home.', f: { moose: 'happy' }, on: 'moose', shot: 'close' },
      { s: S + '(phone) Welcome home, boys. Now, about that favor. A man owes me a lot of money.', a: { rico: 'phone' }, f: { rico: 'neutral' }, on: 'rico', shot: 'close' },
      { s: S + '(phone) Dark hoodie. He hides by the old alley north of the docks. He\'s fast, and he knows every corner.', f: { rico: 'suspicious' }, on: 'rico', shot: 'ots', to: 'moose' },
      { s: S + '(phone) Catch him and hold him. My people will pick him up. Twenty thousand for your trouble.', on: 'rico', shot: 'close' },
      { s: R + 'Twenty grand for one guy? Easy.', a: { rico: 'idle' }, f: { rico: 'smirk' }, on: 'rico', shot: 'close' },
      { s: M + 'Quick, then. After this, we go and see Maya.', f: { moose: 'determined' }, on: 'moose', shot: 'two', to: 'rico' },
      { shot: 'wide', d: 1 }] }, go);
}
function m20Chase(m, dt) { /* he runs the route; you only ever see a shadow of him, and the marker shows where you last saw him */
  const g = m.runner; if (!g || !peds.includes(g)) return;
  const d = dist2(player.pos, g.pos), see = d < 45 && !segBlocked(player.pos.x, player.pos.z, g.pos.x, g.pos.z);
  g.mat.opacity = d < 9 ? 1 : see ? 0.55 + Math.sin(now * 9) * 0.25 : 0.2; /* hard to see him properly */
  m.seenT -= dt; if (see && m.seenT <= 0) { m.seenT = 1.1; m.seen = { x: g.pos.x, z: g.pos.z }; }
  setMarker(m.seen.x, m.seen.z, 2.2, 0xff4040);
  m.obj = see ? `Catch the man in the hoodie! ${Math.round(d)} m. Sprint (Shift) and run into him.` : 'You lost sight of him. Run to the red marker, where you last saw him.';
  if (g.down || g.hp < g.maxHp || d < 1.6 && !player.car || player.car && d < player.car.radius + 1) { if (player.car) enterExit(); return m20Caught(m); }
  /* run: a little slower than your sprint, with a breather now and then, and a burst when you get close */
  m.pauseT -= dt; let sp = d < 6 ? 8.8 : d > 32 ? 6.2 : 8.2;
  if (m.pauseT < 0) { sp = 0; if (m.pauseT < -0.8) m.pauseT = rand(6, 9); }
  const w = M20_RUN[m.wi]; if (dist2(g.pos, w) < 1.2) { m.wi++; if (m.wi >= M20_RUN.length) m.wi = M20_LOOP; }
  const W = M20_RUN[m.wi]; if (sp > 0) { g.state = 'goto'; g.goal = { x: W.x, z: W.z }; g.gotoSp = sp; } else { g.state = 'idle'; g.face = player.pos; }
  m.chkT -= dt; if (m.chkT <= 0) { m.chkT = 1; if (sp > 0 && Math.hypot(g.pos.x - m.last.x, g.pos.z - m.last.z) < 0.5) { g.pos.x += (W.x - g.pos.x) * 0.3; g.pos.z += (W.z - g.pos.z) * 0.3; } m.last = { x: g.pos.x, z: g.pos.z }; }
  if (d > 80) { m.lostT += dt; if (m.lostT > 6) fail('He got away.'); } else m.lostT = 0;
}
function m20Caught(m) { /* the tackle; the hood comes off: it's Reyes. Then Sully shows his real face */
  const g = m.runner, X = g.pos.x, Z = g.pos.z; m.phase = 'cut'; story.lock = true; clearMarker(); sfx.punch(); shake(0.3, 0.4);
  const W = M20_RUN[m.wi], ux0 = W.x - X, uz0 = W.z - Z, ul = Math.hypot(ux0, uz0) || 1, ux = ux0 / ul, uz = uz0 / ul, px = uz, pz = -ux, at = (k, s) => ({ x: X + ux * k + px * s, z: Z + uz * k + pz * s });
  removePed(g); m.runner = null; const M = '<b>Moose:</b> ', R = '<b>Rico:</b> ', Y = '<b>Officer Reyes:</b> ', S = '<b>Sully:</b> ', mo = at(-4, 0.8), ri = at(-1.5, 0.4);
  const angTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), ry = { x: X, z: Z }, su = at(9, 0), c1 = at(7, 1.2), c2 = at(7, -1.2), c3 = at(-9, 0);
  cinema({ mus: 'suspense', at: { x: X, z: Z }, wideAng: Math.atan2(px, pz), wideR: 7, who: { Moose: 'moose', Rico: 'rico', 'Officer Reyes': 'reyes', Sully: 'sully', Guard: 'c1' }, hideCars: [],
    cast: { reyes: { x: X, z: Z, ang: angTo(ry, ri), anim: 'sit', look: 'reyesplain', look2: 'rico' }, rico: { x: ri.x, z: ri.z, ang: angTo(ri, ry), anim: 'kneel', look2: 'reyes' }, moose: { x: mo.x, z: mo.z, ang: angTo(mo, ry), look2: 'reyes' },
      sully: { x: su.x + ux * 8, z: su.z + uz * 8, ang: angTo(su, ry), look2: 'moose' }, c1: { x: c1.x + ux * 8, z: c1.z + uz * 8, ang: angTo(c1, ry), look: 'crooked' }, c2: { x: c2.x + ux * 8, z: c2.z + uz * 8, ang: angTo(c2, ry), look: 'crooked' }, c3: { x: c3.x - ux * 8, z: c3.z - uz * 8, ang: angTo(c3, ry), look: 'crooked' } },
    steps: [{ shot: 'wide', d: 1, do: S2 => { for (const k of ['sully', 'c1', 'c2', 'c3']) S2.cast[k].ch.root.visible = false; } },
      { s: R + 'Got you! Nobody outruns me. Now let\'s see that face.', f: { rico: 'smirk' }, on: 'rico', shot: 'two', to: 'reyes' },
      { s: R + 'Wait... Reyes?!', f: { rico: 'surprised', reyes: 'hurt' }, on: 'reyes', shot: 'two', to: 'rico' },
      { s: Y + 'Rico? Moose? What are you doing here?', f: { reyes: 'surprised' }, on: 'reyes', shot: 'two', to: 'rico', m: { moose: [ri.x - ux * 1.4 + px * 1.2, ri.z - uz * 1.4 + pz * 1.2] } },
      { s: M + 'Sully sent us. He said you owed him money.', f: { moose: 'suspicious' }, on: 'moose', shot: 'two', to: 'reyes' },
      { s: Y + 'Sully called me this morning. He said Cross\'s men were coming to kill me. Plain clothes, he said. Run if anybody comes.', f: { reyes: 'worried' }, on: 'reyes', shot: 'two', to: 'moose' },
      { s: R + 'So he sent us to catch you... and told you to run from us.', a: { rico: 'idle' }, f: { rico: 'worried' }, on: 'rico', shot: 'two', to: 'reyes' },
      { s: M + 'He wanted all three of us in one place. Sully works for Cross.', f: { moose: 'angry' }, on: 'moose', shot: 'low' },
      { s: S + 'Works for Cross? Oh, Moose. Cross works for me.', f: { sully: 'smirk' }, on: 'sully', shot: 'close', m: { sully: [su.x, su.z], c1: [c1.x, c1.z], c2: [c2.x, c2.z], c3: [c3.x, c3.z] }, do: S2 => { sfx.beep(); for (const k of ['sully', 'c1', 'c2', 'c3']) S2.cast[k].ch.root.visible = true; } },
      { s: S + 'Who do you think told Cross to send Lena and Maya away? Who do you think paid for every crooked badge in this city?', a: { sully: 'point' }, f: { sully: 'smirk' }, on: 'sully', shot: 'close' },
      { s: M + 'You. It was you the whole time.', a: { moose: 'angry' }, f: { moose: 'angry' }, on: 'moose', shot: 'ots', to: 'sully' },
      { s: S + 'And you three just did my last job for free. Take them. All of them.', a: { sully: 'cross' }, f: { sully: 'happy' }, on: 'sully', shot: 'close' },
      { s: R + 'Over my dead body!', a: { rico: 'punch' }, f: { rico: 'angry' }, on: 'rico', shot: 'action', fight: ['rico', 'c3'], m: { c3: [ri.x - ux * 1.2, ri.z - uz * 1.2] } },
      { a: { c3: 'punch', rico: 'fall' }, d: 1.1, shot: 'action', fight: ['rico', 'c3'] },
      { s: S + 'And chain the big one. Hands, feet, everything. I don\'t want him rocking the van like last time.', a: { rico: 'down', reyes: 'cuffed', moose: 'cuffed' }, f: { moose: 'angry' }, on: 'sully', shot: 'close' },
      { shot: 'wide', d: 1.2 }] },
    () => { if (mission !== m) return; fade(true); setTimeout(() => { if (mission === m) m20Load(m); }, 900); });
}
function m20Shell(van, inside) { /* the back of the prison van as a set: floor, walls, benches, roof and doors, so the camera can see in */
  const g = new THREE.Group(), L = van.len * 2, W = 2.2, Lb = L - 1.7, z0 = -L / 2, side = inside ? THREE.BackSide : THREE.DoubleSide;
  const white = new THREE.MeshLambertMaterial({ color: 0xe4e6e8, side }), grey = new THREE.MeshLambertMaterial({ color: 0x5a5e66, side: THREE.DoubleSide }), dark = new THREE.MeshLambertMaterial({ color: 0x2a2c30, side: THREE.DoubleSide }), blue = new THREE.MeshLambertMaterial({ color: 0x1a3a7a });
  const box = (w, h, d, mat, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.set(x, y, z); g.add(b); return b; };
  box(W, 0.1, Lb, grey, 0, 0.5, z0 + Lb / 2);
  if (inside) { /* walls as one-sided panels that face in: from outside the camera looks straight through them */
    const wm = new THREE.MeshLambertMaterial({ color: 0xd8dade }), pl = (w, h, x, y, z, ry, rx = 0) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wm); q.position.set(x, y, z); q.rotation.set(rx, ry, 0, 'YXZ'); g.add(q); };
    pl(Lb, 1.9, W / 2, 1.5, z0 + Lb / 2, -Math.PI / 2); pl(Lb, 1.9, -W / 2, 1.5, z0 + Lb / 2, Math.PI / 2); pl(W, 1.9, 0, 1.5, z0 + Lb, Math.PI); pl(W, 1.9, 0, 1.5, z0, 0);
    const rf = new THREE.Mesh(new THREE.PlaneGeometry(W, Lb), wm); rf.rotation.x = Math.PI / 2; rf.position.set(0, 2.45, z0 + Lb / 2); g.add(rf);
    for (const sx of [-1, 1]) box(0.45, 0.4, Lb - 0.5, dark, sx * (W / 2 - 0.3), 0.75, z0 + Lb / 2 + 0.1);
    g.position.set(van.pos.x, 0, van.pos.z); g.rotation.y = van.angle; g.scale.setScalar(van.k || 1); scene.add(g); return g; }
  for (const sx of [-1, 1]) { box(0.08, 1.9, Lb, white, sx * (W / 2 - 0.04), 1.5, z0 + Lb / 2); box(0.45, 0.4, Lb - 0.5, dark, sx * (W / 2 - 0.3), 0.75, z0 + Lb / 2 + 0.1);
    if (!inside) box(0.02, 0.22, Lb, blue, sx * (W / 2 + 0.01), 1.4, z0 + Lb / 2); }
  box(W, 1.9, 0.08, white, 0, 1.5, z0 + Lb); box(W, 0.08, Lb, white, 0, 2.45, z0 + Lb / 2);
  const grate = box(W * 0.6, 0.4, 0.1, dark, 0, 1.9, z0 + Lb - 0.06); grate.position.z -= 0.01;
  box(0.06, 0.06, Lb - 0.4, dark, W / 2 - 0.12, 2.2, z0 + Lb / 2); box(0.06, 0.06, Lb - 0.4, dark, -W / 2 + 0.12, 2.2, z0 + Lb / 2); /* grab rails */
  if (!inside) { const cab = box(W, 1.6, 1.7, new THREE.MeshLambertMaterial({ color: 0xe4e6e8 }), 0, 1.3, L / 2 - 0.85); box(W * 0.9, 0.55, 0.02, new THREE.MeshLambertMaterial({ color: 0x223040 }), 0, 1.7, L / 2 + 0.005);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 14), new THREE.MeshLambertMaterial({ color: 0x1a1a1a })); w.rotation.z = Math.PI / 2; w.position.set(sx * 0.98, 0.36, sz * (L / 2 - 0.85)); if (sx < 0 && sz < 0) { w.scale.set(1, 1, 0.6); w.position.y = 0.24; } g.add(w); }
    for (const sx of [-1, 1]) { box(0.6, 1.9, 0.14, white, sx * (W / 2 - 0.3), 1.5, z0 + 0.07); box(0.62, 1.9, 0.02, white, sx * (W / 2 - 0.3), 1.5, z0 + 0.15); } /* the door frame: you can't see into the corners behind it */
    box(W, 0.3, 0.14, white, 0, 2.3, z0 + 0.07);
    for (const sx of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(sx * W / 2, 1.5, z0); const d = new THREE.Mesh(new THREE.BoxGeometry(W / 2, 1.9, 0.06), white); d.position.x = -sx * W / 4; piv.add(d); piv.rotation.y = sx * -1.9; g.add(piv); } }
  g.position.set(van.pos.x, 0, van.pos.z); g.rotation.y = van.angle; g.scale.setScalar(van.k || 1); scene.add(g); return g;
}
function m20Local(van, lx, lz) { const a = van.angle, k = van.k || 1; lx *= k; lz *= k; return { x: van.pos.x + lx * Math.cos(a) + lz * Math.sin(a), z: van.pos.z - lx * Math.sin(a) + lz * Math.cos(a) }; }
function m20Knife(ch, on) { const A = ch.ar[1]; if (!A.knife) { const k = new THREE.Group(); const bl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.26), new THREE.MeshLambertMaterial({ color: 0xd8dce4 })); bl.position.z = 0.17;
    const hd = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.12), new THREE.MeshLambertMaterial({ color: 0x2a1a10 })); k.add(bl, hd); k.position.set(0, -A.fore - ch.H * 0.04, 0.02); k.rotation.x = Math.PI / 2; A.el.add(k); A.knife = k; } A.knife.visible = on; }
const M20_K = 1.3; /* Sully's van is a big one: Moose has to fit standing up */
function m20Big(v) { v.k = M20_K; v.model.scale.setScalar(M20_K); }
function m20Flat(van, k) { const w = van.parts.wheels[0]; if (!w) return; w.scale.set(1, k, 1); w.position.y = 0.36 * k; }
function m20Load(m) { /* by Sully's van: Moose "stumbles" at the back wheel, pulls a knife from his boot and stabs the tire */
  fade(false); m.phase = 'cut'; story.lock = true; checkpoint = null; m20Clear(-200, -60, 50, 76);
  const V = M20.van, van = m.van = new Vehicle('prison-van', V.x, V.z, Math.PI / 2, 'script'); van.special = true; van.tough = true; van.hp = van.maxHp = 99999; van.speed = 0; m.objs.push(van); m20Big(van); van.render(); /* place the model now: nothing moves while the cutscene runs */
  if (!m.tree) { m.tree = m20Tree(); m.props.push(m.tree); }
  const M = '<b>Moose:</b> ', G = '<b>Guard:</b> ', S = '<b>Sully:</b> ', wh = m20Local(van, -0.98, -2.15), kn = m20Local(van, -1.75, -1.5), tc = m20Local(van, -2.4, -3.7), tl = m20Local(van, -1.25, -1.85), X = V.x - 2, Z = V.z + 3;
  const tireCam = { p: [tc.x, 0.6, tc.z], l: [tl.x, 0.5, tl.z], fov: 42 }, sc = m20Local(van, -2.7, -3.4), sideCam = { p: [sc.x, 1.4, sc.z], l: [kn.x, 0.95, kn.z], fov: 40 }, nc = m20Local(van, -1.35, -3.8), nearCam = { p: [nc.x, 1.3, nc.z], l: [kn.x, 1.25, kn.z], fov: 26 };
  BIG.pos.set(X, 0, Z); SMALL.hidden = true; BIG.hidden = true; cam.tx = X; cam.tz = Z;
  cinema({ mus: 'suspense', at: { x: X, z: Z }, wideAng: 0.2, wideR: 9, who: { Moose: 'moose', Guard: 'guard', Sully: 'sully' }, hideCars: [],
    cast: { moose: { x: wh.x - 1.2, z: wh.z + 1.8, ang: Math.PI / 2, anim: 'cuffed', look2: 'guard' }, guard: { x: wh.x - 3.4, z: wh.z + 1.8, ang: Math.PI / 2, look: 'crooked', look2: 'moose' }, sully: { x: V.x + 3, z: V.z + 5.2, ang: -2.4, look2: 'moose' } },
    steps: [{ shot: 'wide', d: 1, do: S2 => m20Chains(S2.cast.moose.ch) },
      { s: S + 'Rico and the cop are already inside. Now the big one.', a: { sully: 'point' }, f: { sully: 'smirk' }, on: 'sully', shot: 'close' },
      { s: G + 'Move it, big man. In the back.', a: { guard: 'point' }, f: { guard: 'angry' }, on: 'guard', shot: 'close', m: { moose: [kn.x, kn.z] } },
      { s: M + 'Ugh! These chains... I can\'t even walk.', a: { moose: 'kneel' }, f: { moose: 'angry' }, cam: sideCam, do: S2 => { S2.cast.moose.look = null; S2.cast.moose.ang = Math.atan2(wh.x - kn.x, wh.z - kn.z); } },
      { s: M + '(whispering) Nobody ever checks the big guy\'s boot.', f: { moose: 'smirk' }, cam: nearCam, do: S2 => m20Knife(S2.cast.moose.ch, true) },
      { a: { moose: 'stab' }, cam: tireCam, d: 1.6, do: () => { setTimeout(() => sfx.punch(), 260); setTimeout(() => sfx.punch(), 1010); } },
      { a: { moose: 'kneel' }, cam: tireCam, d: 1.6, do: S2 => { m20Knife(S2.cast.moose.ch, false); m20Flat(van, 0.82); noiseSound(1.4, 2600, 0.12); for (let i = 0; i < 6; i++) puff(wh.x + rand(-0.2, 0.2), 0.35, wh.z + 0.3, 0xe8e8e8, 0.25, 0.7, 0.4, 1.5); } },
      { s: G + 'Get up! Now!', f: { guard: 'angry' }, on: 'guard', shot: 'close' },
      { s: M + 'Okay. Okay. I\'m going.', a: { moose: 'cuffed' }, f: { moose: 'neutral' }, on: 'moose', shot: 'two', to: 'guard' },
      { shot: 'wide', d: 0.8 }] },
    () => { if (mission !== m) return; m20Inside(m); });
}
function m20Inside(m) { /* in the back of the van: a cutaway so you see the three of them, rocking along */
  const van = m.van, sh = m.shell = m20Shell(van, true); m.props.push(sh); const at = (lx, lz) => m20Local(van, lx, lz), ri = at(0.62, -1.7), ry = at(-0.62, -1.7), mo = at(0.62, -0.45), c = at(0, -1.3);
  const angTo = (p, q) => Math.atan2(q.x - p.x, q.z - p.z), R = '<b>Rico:</b> ', Y = '<b>Officer Reyes:</b> ', M = '<b>Moose:</b> ', G = '<b>Guard:</b> ', D = '<b>Driver:</b> ', rock = S2 => { S2.shake = 0.25; };
  const cam = (cx, cy, cz, lx, ly, lz, fov = 50) => { const p = at(cx, cz), l = at(lx, lz); return { p: [p.x, cy * M20_K, p.z], l: [l.x, ly * M20_K, l.z], fov }; }, fromBack = cam(0, 2.05, -2.85, 0, 1.15, -0.3, 58), fromSide = cam(-2.9, 1.55, -1.3, 0.3, 1.25, -1.2, 48), fromFront = cam(0, 2.0, 1.15, 0, 1.1, -2.2, 58);
  cinema({ mus: 'panic', at: c, wideAng: van.angle - Math.PI / 2, wideR: 5, who: { Moose: 'moose', Rico: 'rico', 'Officer Reyes': 'reyes', Guard: 'guard', Driver: 'driver' }, hideCars: [van],
    cast: { rico: { x: ri.x, z: ri.z, y: 0.55 * M20_K, ang: angTo(ri, ry), anim: 'sit', look2: 'reyes' }, reyes: { x: ry.x, z: ry.z, y: 0.55 * M20_K, ang: angTo(ry, ri), anim: 'sit', look: 'reyesplain', look2: 'rico' }, moose: { x: mo.x, z: mo.z, y: 0.55 * M20_K, ang: angTo(mo, at(-0.62, -0.45)), anim: 'tied', look2: 'reyes' } },
    steps: [{ cam: fromBack, d: 1.4, do: S2 => { m20Chains(S2.cast.moose.ch); rock(S2); } },
      { s: R + '(whispering) Reyes. You okay?', f: { rico: 'worried' }, cam: fromFront, do: rock },
      { s: Y + '(whispering) I\'m fine. Listen. When those doors open, press yourself against the walls. They can\'t see the corners from outside.', f: { reyes: 'determined' }, cam: cam(2.9, 1.6, -3.1, -0.6, 1.3, -1.7, 44), do: rock },
      { s: G + 'Quiet back there!', cam: fromBack, do: rock },
      { s: M + '(whispering) Get ready. That tire won\'t last long.', f: { moose: 'smirk' }, cam: cam(-2.6, 1.6, -0.45, 0.6, 1.45, -0.45, 40), do: rock },
      { s: D + 'What was that? The back tire!', a: { rico: 'hit', reyes: 'hit', moose: 'sithit' }, f: { rico: 'surprised', reyes: 'surprised' }, cam: fromBack, do: S2 => { S2.shake = 0.9; noiseSound(1.2, 1800, 0.35); } },
      { s: G + 'Hold it straight!', a: { rico: 'sit', reyes: 'sit', moose: 'tied' }, cam: fromFront, do: S2 => { S2.shake = 0.6; } },
      { cam: fromSide, d: 0.6, do: rock }] },
    () => { if (mission !== m) return; scene.remove(sh); m20Ride(m); });
}
function m20Ride(m) { /* outside: the van with the flat swerves down the road and into a tree */
  const van = m.van; m.phase = 'ride'; m.rt = 0; m.flat = true; m.crash = 0; story.lock = true; story.noExit = true; story.camFocus = van; story.zoom = 24;
  van.pos.set(-150, 0, M20.van.z); van.angle = Math.PI / 2; van.speed = 9; m20Flat(van, 0.6);
  for (const c of [BIG, SMALL, COP]) { c.hidden = false; c.car = van; c.setVisible(false); } player.pos.copy(van.pos);
}
function m20RideTick(m, dt) {
  const van = m.van, T = M20.tree; m.rt += dt; m.obj = 'In Sully\'s van...'; m20Clear(van.pos.x - 10, -60, 50, 76); player.pos.copy(van.pos);
  if (!m.crash) {
    van.speed = Math.min(van.speed + 5 * dt, 10);
    const rx = van.pos.x - Math.sin(van.angle) * 2.1, rz = van.pos.z - Math.cos(van.angle) * 2.1 + 1; if (Math.random() < dt * 16) puff(rx, 0.3, rz, 0x9a9a9a, 0.6, 0.5, 0.4, 1.6); van.roll = Math.sin(m.rt * 18) * 0.05 + 0.06;
    let want = Math.PI / 2 + Math.sin(m.rt * 5) * 0.18; if (van.pos.x > -124) want = Math.atan2(T.x - van.pos.x, T.z - van.pos.z);
    van.angle += clamp(angDiff(van.angle, want), -1.6 * dt, 1.6 * dt);
    van.pos.x += Math.sin(van.angle) * van.speed * dt; van.pos.z += Math.cos(van.angle) * van.speed * dt;
    const fx = van.pos.x + Math.sin(van.angle) * van.len * (van.k || 1), fz = van.pos.z + Math.cos(van.angle) * van.len * (van.k || 1);
    if (Math.hypot(fx - T.x, fz - T.z) < 1.0 || van.pos.x > T.x) { m.crash = 0.001; van.speed = 0; sfx.crash(); setTimeout(sfx.crash, 110); shake(0.8, 1.0); say(['<b>Driver:</b> Look out!']);
      for (let i = 0; i < 12; i++) puff(fx + rand(-1.5, 1.5), rand(0.4, 2.4), fz + rand(-1.5, 1.5), pick([0x3f7a34, 0xaaaaaa, 0x777777]), rand(0.8, 1.8), rand(0.5, 1.2), rand(0.4, 1.6), 2);
      if (m.tree) m.tree.rotation.set(Math.cos(van.angle) * 0.22, 0, -Math.sin(van.angle) * 0.22); van.roll = 0.05; }
  } else {
    m.crash += dt; if (Math.random() < dt * 4) puff(van.pos.x + Math.sin(van.angle) * van.len * 0.45, 1.2, van.pos.z + Math.cos(van.angle) * van.len * 0.45, 0x888888, 1.2, 1.6, 1.2, 2);
    if (m.crash > 1.6 && !m.faded) { m.faded = true; fade(true); }
    if (m.crash > 2.4 && m.phase === 'ride') { m.phase = 'doors'; m20Doors(m); }
  }
}
function m20Doors(m) { /* the doors open: Rico and Reyes flat against the side walls, out of sight. Moose throws himself on the guards; Moose can't run in those chains */
  fade(false); story.camFocus = null; story.zoom = null; story.noExit = false; const van = m.van, a = van.angle, L = van.len * 2, back = a + Math.PI;
  const sh = m20Shell(van, false); m.props.push(sh); van.roll = 0;
  const at = (lx, lz) => m20Local(van, lx, lz), rz = -L / 2, mo = at(0, rz + 0.75), ri = at(0.8, rz + 0.42), ry = at(-0.8, rz + 0.42), mid = at(0, rz + 0.42), g1 = at(0.9, rz - 2.6), g2 = at(-0.9, rz - 2.6), riOut = at(-4, rz - 9), ryOut = at(-2.3, rz - 9.5), moHit = at(0, rz - 1.9);
  for (const c of [BIG, SMALL, COP]) { c.car = null; c.hidden = true; }
  const M = '<b>Moose:</b> ', Rr = '<b>Rico:</b> ', Y = '<b>Officer Reyes:</b> ', G = '<b>Guard:</b> ', D = '<b>Driver:</b> ', down = (S2, ...ids) => { for (const k of ids) S2.cast[k].ch.root.position.y = 0; };
  m.out = { rico: riOut, reyes: ryOut, at: at(0, rz - 3) };
  cinema({ mus: 'panic', at: at(0, rz), wideAng: back, wideR: 8, who: { Moose: 'moose', Rico: 'rico', 'Officer Reyes': 'reyes', Guard: 'guard', Driver: 'driver' }, hideCars: [van],
    cast: { moose: { x: mo.x, z: mo.z, y: 0.55 * M20_K, ang: back, anim: 'cuffed' }, rico: { x: ri.x, z: ri.z, y: 0.55 * M20_K, ang: Math.atan2(mid.x - ri.x, mid.z - ri.z), expr: 'worried' }, reyes: { x: ry.x, z: ry.z, y: 0.55 * M20_K, ang: Math.atan2(mid.x - ry.x, mid.z - ry.z), look: 'reyesplain', expr: 'worried' },
      guard: { x: g1.x, z: g1.z, ang: a, look: 'crooked', look2: 'moose' }, driver: { x: g2.x, z: g2.z, ang: a, look: 'crooked', look2: 'moose' } },
    steps: [{ shot: 'wide', d: 1.4, do: S2 => m20Chains(S2.cast.moose.ch) },
      { s: G + 'Everybody out! The other van is two minutes away.', a: { guard: 'point' }, f: { guard: 'angry' }, on: 'guard', shot: 'close' },
      { s: D + 'Wait. Where are the other two? I only see the big one.', f: { driver: 'suspicious' }, on: 'driver', shot: 'two', to: 'guard' },
      { s: G + 'They have to be in there. Get in and look.', on: 'guard', shot: 'wide', m: { guard: [at(0.6, rz - 1.2).x, at(0.6, rz - 1.2).z], driver: [at(-0.6, rz - 1.2).x, at(-0.6, rz - 1.2).z] } },
      { s: M + 'Here! Look at THIS!', f: { moose: 'angry' }, on: 'moose', shot: 'low', m: { moose: [moHit.x, moHit.z, true] }, do: S2 => down(S2, 'moose') },
      { a: { guard: 'fall', driver: 'fall', moose: 'fall' }, d: 1.0, shot: 'action', fight: ['moose', 'guard', 'driver'], do: () => { sfx.crash(); } },
      { m: { rico: [at(0.3, rz + 0.4).x, at(0.3, rz + 0.4).z, true], reyes: [at(-0.3, rz + 0.4).x, at(-0.3, rz + 0.4).z, true] }, d: 0.1, shot: 'wide' },
      { m: { rico: [at(0.3, rz - 0.8).x, at(0.3, rz - 0.8).z, true], reyes: [at(-0.3, rz - 0.8).x, at(-0.3, rz - 0.8).z, true] }, d: 0.1, do: S2 => setTimeout(() => down(S2, 'rico', 'reyes'), 150) },
      { s: Y + 'Rico! Now! Go, go!', f: { reyes: 'determined' }, on: 'reyes', shot: 'wide', m: { rico: [riOut.x, riOut.z, true], reyes: [ryOut.x, ryOut.z, true] } },
      { s: M + 'Ugh... these chains. I can\'t get up. I can\'t run in these.', a: { moose: 'kneel' }, f: { moose: 'sad' }, on: 'moose', shot: 'low', l: { rico: 'moose', reyes: 'moose' } },
      { s: Rr + 'Big guy! Come on! We\'ll carry you!', a: { rico: 'point' }, f: { rico: 'cry' }, on: 'rico', shot: 'close', to: 'moose' },
      { s: M + 'No! You can\'t carry me and run. Go!', a: { moose: 'kneel' }, f: { moose: 'angry' }, on: 'moose', shot: 'close' },
      { s: M + 'Rico. Look after Maya. Look after my little girl. Promise me.', f: { moose: 'cry' }, on: 'moose', shot: 'ecu' },
      { s: Rr + 'I promise, Moose. I promise.', a: { rico: 'idle' }, f: { rico: 'cry' }, on: 'rico', shot: 'close' },
      { s: G + 'Freeze! Both of you!', a: { guard: 'point' }, f: { guard: 'angry' }, on: 'guard', shot: 'wide' },
      { s: Y + 'Rico, run!', a: { reyes: 'point' }, f: { reyes: 'worried' }, on: 'reyes', shot: 'wide' },
      { shot: 'wide', d: 0.6 }] },
    () => { if (mission !== m) return; scene.remove(sh); m20Run(m); });
}
function m20Run(m, retry) { /* play Rico; Reyes runs with him. Lose the cops, then get to Lena and Maya */
  checkpoint = 'm20run'; m.phase = 'run'; m.t = 0; story.lock = false; story.noExit = false; story.camFocus = null; story.zoom = null; story.noCops = false; story.noBust = false;
  story.lockSwitch = false; story.deny = [0]; BIG.hidden = true; BIG.car = null; BIG.cuffed = true; setLook(COP, LOOKS.hood);
  if (!m.van || !vehicles.includes(m.van)) { m20Clear(-200, -60, 50, 76); const v = m.van = new Vehicle('prison-van', -105, 65.6, Math.PI / 2 + 0.45, 'parked'); m20Big(v); v.special = true; v.tough = true; v.hp = v.maxHp = 99999; m.objs.push(v); }
  m.van.mode = 'parked'; m.van.speed = 0; if (!m.tree) { m.tree = m20Tree(); m.tree.rotation.z = -0.2; m.props.push(m.tree); }
  const o = m.out || { rico: { x: -112, z: 72 }, reyes: { x: -113, z: 70 }, at: { x: -108, z: 66 } };
  SMALL.hidden = false; SMALL.car = null; SMALL.pos.set(o.rico.x, 0, o.rico.z); resolveStatic(SMALL.pos, 0.4); COP.hidden = false; COP.car = null; COP.pos.set(o.reyes.x, 0, o.reyes.z); resolveStatic(COP.pos, 0.4);
  setPlayer(SMALL); state.hp = 100; cam.tx = SMALL.pos.x; cam.tz = SMALL.pos.z;
  state.heat = STAR_AT[2]; SMALL.heat = COP.heat = STAR_AT[2];
  for (const [dx, dz] of [[1, 0.8], [1, -0.8]]) { const g = spawnPed('cop', o.at.x + dx, o.at.z + dz, LOOKS.crooked); g.state = 'hostile'; g.chase = player; m.peds.push(g); }
  for (const [x, z, a] of [[-176, 60 - LANE, Math.PI / 2], [-40, 60 + LANE, -Math.PI / 2]]) { const pv = new Vehicle('police', x, z, a, 'police'); pv.siren = true; pv.driver = true; pv.mode = 'chase'; }
  fade(false);
  if (retry) toast('Checkpoint', 'Run! Lose the police with Reyes');
  else say(['<b>Dispatch:</b> All units, two prisoners escaped from a transport by Greenway Park. Find them!', '<b>Officer Reyes:</b> Moose bought us this chance. Don\'t waste it. Run!']);
}
function m20Home(m) { /* Lena and Maya at the door */
  const H = M13.home, X = H.x, Z = H.z + 2.2, R = '<b>Rico:</b> ', Y = '<b>Officer Reyes:</b> ', Le = '<b>Lena:</b> ', My = '<b>Maya:</b> ';
  cinema({ mus: 'sad', at: { x: X, z: Z }, wideAng: 0.3, wideR: 8, who: { Rico: 'rico', 'Officer Reyes': 'reyes', Lena: 'lena', Maya: 'maya' }, hideCars: [],
    cast: { maya: { x: X + 0.5, z: Z - 1.0, ang: 0, look2: 'rico' }, lena: { x: X - 0.7, z: Z - 1.2, ang: 0.2, look2: 'rico' }, rico: { x: X + 0.4, z: Z + 1.5, ang: Math.PI, look2: 'maya' }, reyes: { x: X - 1.7, z: Z + 1.6, ang: Math.PI - 0.4, look: 'reyesplain', look2: 'lena' } },
    steps: [{ shot: 'wide', d: 1.2 },
      { s: My + 'Rico! Officer Reyes! Where\'s Daddy? He said he was coming tonight!', f: { maya: 'happy' }, on: 'maya', shot: 'close' },
      { s: R + 'Maya... your dad saved us tonight. Some bad men took him. But he made me promise something.', a: { rico: 'kneel' }, f: { rico: 'sad' }, on: 'rico', shot: 'two', to: 'maya' },
      { s: My + 'What did you promise?', f: { maya: 'cry' }, on: 'maya', shot: 'close' },
      { s: R + 'That I look after you. Every single day, until he comes home.', a: { rico: 'kneelhug', maya: 'hug' }, f: { rico: 'cry', maya: 'cry' }, on: 'rico', shot: 'two', to: 'maya', m: { rico: [X + 0.5, Z - 0.15] } },
      { s: Le + 'Who took him, Rico?', f: { lena: 'cry' }, on: 'lena', shot: 'close' },
      { s: Y + 'A man named Sully. He was behind Cross the whole time. And he knows where you live.', f: { reyes: 'angry' }, on: 'reyes', shot: 'close' },
      { s: Le + 'Then we can\'t stay here.', f: { lena: 'worried' }, on: 'lena', shot: 'close' },
      { s: R + 'We move you tonight. Then we find Moose. And Sully is going to pay for this.', a: { rico: 'idle', maya: 'idle' }, f: { rico: 'determined' }, on: 'rico', shot: 'low' },
      { shot: 'wide', d: 1.2 }] },
    () => { if (mission === m) pass(); });
}
function m20Leave(m) {
  resetStory(); clearMarker(); for (const p of m.peds || []) if (peds.includes(p)) removePed(p); if (m.runner && peds.includes(m.runner)) removePed(m.runner);
  for (const o of m.props || []) scene.remove(o); m.props = []; m.tree = null;
  for (const v of m.objs || []) if (vehicles.includes(v)) { if (v === player.car) { player.car = null; player.setVisible(true); } v.remove(); } m.objs = [];
  for (const c of crew) { c.car = null; c.hidden = false; c.cuffed = false; c.standUp(); c.team = false; c.jobEsc = false; c.escortT = 0; }
  applyAllOutfits(); if (psLife.sully) psLife.sully.setVisible(true);
}
// ---- Mission 21: Safe House. Sully's men hit the apartment; Rico drives Lena and Maya to the old hideout, leads the hunters away, and is taken
PLACES.m21 = { x: M13.home.x + 1, z: M13.home.z + 2.5 };
const M21 = { car: { x: M13.home.x + 5, z: -60 - LANE, a: Math.PI / 2 }, drop: { x: 90, z: 120 + LANE }, far: 170,
  waves: [[[30, 3.2, 3], [-30, 3.2, 2]], [[34, 6, 3], [-34, 6, 2]]] };
function m21Spot(minD = 70) { /* a Harbor City intersection out of sight, for the hunters to come from */
  const opts = []; for (const a of ROADS) for (const b of ROADS) { const d = Math.hypot(a - player.pos.x, b - player.pos.z); if (d > minD && d < minD + 80) opts.push({ x: a, z: b }); }
  return opts.length ? pick(opts) : { x: ROADS[0], z: ROADS[0] };
}
function m21Wave(m) { /* black cars pull up at both ends of the street and Sully's men pour out */
  const H = M13.home, W = M21.waves[m.wave]; m.left = 0;
  for (const [dx, dz, n] of W) { const x = H.x + dx, z = -60 + (dz > 0 ? LANE : -LANE), v = new Vehicle('suv', x - Math.sign(dx) * 4, z, dx > 0 ? -Math.PI / 2 : Math.PI / 2, 'parked'); v.special = true; v.parts.paint && v.parts.paint.color.setHex(0x1a1a1e); m.objs.push(v);
    for (let i = 0; i < n; i++) { const g = thug(x + rand(-1.5, 1.5), z + rand(-1.5, 1.5), { melee: m.wave === 1 && i === 0, hp: m.wave === 1 && i === 0 ? 140 : 70, dmg: m.wave === 1 && i === 0 ? 10 : 5, name: m.wave === 1 && i === 0 ? 'Bruiser' : null }); m.peds.push(g); m.left++; } }
  if (m.wave) { addPickup('health', H.x - 3, H.z + 3.5); addPickup('armor', H.x + 3, H.z + 3.5); } /* Lena throws a first-aid kit and a vest out of the window */
  sfx.crash && sfx.crash(); toast(m.wave ? 'MORE OF THEM!' : 'SULLY\'S MEN!', 'Keep them away from the apartment door');
}
function m21Car(m) { /* Reyes's car at the curb: tough, because Lena and Maya ride in it */
  const C = M21.car; for (const o of [...vehicles]) if (!o.special && Math.hypot(o.pos.x - C.x, o.pos.z - C.z) < 8) o.remove();
  const v = m.car = new Vehicle('sedan', C.x, C.z, C.a, 'parked'); v.special = true; v.hp = v.maxHp = 320; v.parts.paint && v.parts.paint.color.setHex(0x2a3a5a); m.objs.push(v); v.render(); return v;
}
function m21Drive(m, retry) { /* checkpoint: Lena and Maya are in the back of Reyes's car; drive to the old hideout at the docks */
  checkpoint = 'm21drive'; m.phase = 'drive'; m.t = 0; story.lock = false; story.noCops = true; story.noBust = true; story.lockSwitch = true; story.allow = -1;
  if (retry || !m.car || !vehicles.includes(m.car)) { if (player.car) enterExit(); for (const v of m.objs) if (vehicles.includes(v)) v.remove(); m.objs = []; m21Car(m); setPlayer(SMALL); SMALL.hidden = false; SMALL.car = null; SMALL.pos.set(M21.car.x - 1, 0, M21.car.z - 2.4); cam.tx = SMALL.pos.x; cam.tz = SMALL.pos.z; }
  COP.hidden = true; COP.car = null; m.hunters = []; m.extra = false; state.hp = 100; state.armor = Math.max(state.armor, 50); fade(false);
  if (retry) toast('Checkpoint', 'Lena and Maya are in Reyes\'s car. Get them to the hideout');
}
function m21Hunt(m, n, minD) { for (let i = 0; i < n; i++) { const s = m21Spot(minD + i * 15), h = hunter(m, s.x, s.z, pick(['suv', 'sedan', 'muscle-car']), 2); h.huntSp = rand(20, 23); m.hunters.push(h); } }
function m21Drop(m) { /* at the hideout: Lena and Maya go inside; Rico goes back out to lead the cars away */
  m.phase = 'cut'; story.lock = true; clearMarker(); const v = m.car; v.speed = 0; v.mode = 'parked';
  for (const h of m.hunters) if (vehicles.includes(h)) h.remove(); m.hunters = []; for (const p of m.peds) if (peds.includes(p)) removePed(p); m.peds = [];
  if (player.car) enterExit(); const X = v.pos.x, Z = v.pos.z + 2.6, D = HOME.out, R = '<b>Rico:</b> ', Le = '<b>Lena:</b> ', My = '<b>Maya:</b> ';
  SMALL.pos.set(X, 0, Z); cam.tx = X; cam.tz = Z; v.render();
  cinema({ mus: 'sad', at: { x: X, z: Z + 1 }, wideAng: 0.4, wideR: 9, who: { Rico: 'rico', Lena: 'lena', Maya: 'maya' }, hideCars: [],
    cast: { rico: { x: X + 1.2, z: Z, ang: -0.3, look2: 'maya' }, maya: { x: X - 0.6, z: Z + 0.2, ang: 0.6, look2: 'rico' }, lena: { x: X - 1.6, z: Z - 0.1, ang: 0.4, look2: 'rico' } },
    steps: [{ shot: 'wide', d: 1.2 },
      { s: R + 'This is it. Moose and I hid here for months. Sully doesn\'t know about it.', f: { rico: 'neutral' }, on: 'rico', shot: 'two', to: 'lena' },
      { s: R + 'Lock the door. Don\'t open it for anybody but me, Reyes or Moose.', a: { rico: 'point' }, f: { rico: 'determined' }, on: 'rico', shot: 'close' },
      { s: My + 'Rico, come inside too! Please!', f: { maya: 'cry' }, on: 'maya', shot: 'close' },
      { s: R + 'Those cars are still out there, kiddo. If I stay, they find you. I\'m going to take them for a little drive.', a: { rico: 'kneel' }, f: { rico: 'sad' }, on: 'rico', shot: 'two', to: 'maya' },
      { s: Le + 'Be careful, Rico. Maya can\'t lose you too.', a: { rico: 'idle' }, f: { lena: 'worried' }, on: 'lena', shot: 'close' },
      { s: R + 'Nobody outdrives me. Go!', f: { rico: 'smirk' }, on: 'rico', shot: 'low', m: { lena: [D.x - 0.5, D.z], maya: [D.x + 0.5, D.z] } },
      { shot: 'wide', d: 1.6 }] },
    () => { if (mission !== m) return; m21Decoy(m); });
}
function m21Decoy(m, retry) { /* lead Sully's men away from the hideout */
  checkpoint = 'm21decoy'; m.phase = 'decoy'; m.t = 0; story.lock = false; story.noCops = true; story.noBust = true; story.lockSwitch = true; story.allow = -1; COP.hidden = true; m.hunters = m.hunters || [];
  if (retry || !m.car || !vehicles.includes(m.car)) { if (player.car) enterExit(); for (const v of m.objs) if (vehicles.includes(v)) v.remove(); m.objs = []; m.hunters = [];
    const v = m.car = new Vehicle('sedan', M21.drop.x, M21.drop.z, Math.PI / 2, 'parked'); v.special = true; v.hp = v.maxHp = 320; v.parts.paint && v.parts.paint.color.setHex(0x2a3a5a); m.objs.push(v);
    setPlayer(SMALL); SMALL.hidden = false; SMALL.car = null; SMALL.pos.set(M21.drop.x - 1, 0, M21.drop.z + 2.4); cam.tx = SMALL.pos.x; cam.tz = SMALL.pos.z; state.hp = 100; }
  m21Hunt(m, 2, 55); fade(false);
  say([retry ? '<b>Rico:</b> Here they come again. Away from the hideout. Follow me, boys.' : '<b>Rico:</b> There they are. Come on, follow me. Away from the girls.']);
}
function m21Taken(m) { /* boxed in: two black cars, a fight, a hit from behind, and Sully */
  m.phase = 'cut'; story.lock = true; clearMarker(); const car = player.car; let a = player.angle;
  if (car) { a = car.angle; car.speed = 0; car.mode = 'parked'; enterExit(); }
  for (const h of m.hunters) if (vehicles.includes(h)) h.remove(); m.hunters = []; for (const p of m.peds) if (peds.includes(p)) removePed(p); m.peds = [];
  const P = car ? car.pos : player.pos, fx = Math.sin(a), fz = Math.cos(a), sx = Math.cos(a), sz = -Math.sin(a), at = (f, s) => ({ x: P.x + fx * f + sx * s, z: P.z + fz * f + sz * s });
  const ri = at(0, 2.2), b1 = at(10, 0), b2 = at(-10, 0), t1 = at(4.5, 2.6), t2 = at(5.5, 1.0), cc = at(-6, 3), su = at(8, 2.8), R = '<b>Rico:</b> ', S = '<b>Sully:</b> ', angTo = (p, q) => Math.atan2(q.x - p.x, q.z - p.z);
  for (const [q, ang] of [[b1, a + Math.PI], [b2, a]]) { for (const o of [...vehicles]) if (o !== car && !o.special && Math.hypot(o.pos.x - q.x, o.pos.z - q.z) < 6) o.remove(); const v = new Vehicle('suv', q.x, q.z, ang, 'parked'); v.special = true; v.parts.paint && v.parts.paint.color.setHex(0x1a1a1e); m.objs.push(v); v.render(); }
  if (car) car.render(); SMALL.pos.set(ri.x, 0, ri.z); cam.tx = ri.x; cam.tz = ri.z; sfx.crash && sfx.crash(); shake(0.3, 0.4);
  cinema({ mus: 'villain', at: { x: ri.x, z: ri.z }, wideAng: a + Math.PI / 2 + 0.5, wideR: 9, who: { Rico: 'rico', Sully: 'sully', 'Harbor Boy': 't1' }, hideCars: [],
    cast: { rico: { x: ri.x, z: ri.z, ang: angTo(ri, t1), look2: 't1' }, t1: { x: t1.x, z: t1.z, ang: angTo(t1, ri), look: 'kade' }, t2: { x: t2.x, z: t2.z, ang: angTo(t2, ri), look: 'kade' },
      cop: { x: cc.x, z: cc.z, ang: angTo(cc, ri), look: 'crooked' }, sully: { x: su.x, z: su.z, ang: angTo(su, ri), look2: 'rico' } },
    steps: [{ shot: 'wide', d: 1, do: S2 => { S2.cast.sully.ch.root.visible = false; } },
      { s: R + 'Two cars? That\'s all Sully could send?', f: { rico: 'smirk' }, on: 'rico', shot: 'two', to: 't1' },
      { a: { rico: 'punch', t1: 'hit' }, f: { rico: 'angry' }, on: 'rico', to: 't1', shot: 'two', d: 0.7, m: { rico: [t1.x - fx * 1.1 - sx * 0.6, t1.z - fz * 1.1 - sz * 0.6] }, do: () => { sfx.punch(); } },
      { a: { rico: 'idle', t1: 'fall' }, on: 't1', shot: 'action', d: 1.0, do: () => { sfx.punch(); shake(0.2, 0.25); } },
      { s: R + 'Who\'s next?', a: { t1: 'down', rico: 'guard' }, f: { rico: 'smirk' }, on: 'rico', shot: 'close', m: { cop: [t1.x - fx * 2.2 - sx * 0.6, t1.z - fz * 2.2 - sz * 0.6] } },
      { a: { cop: 'punch', rico: 'fall' }, f: { rico: 'hurt' }, on: 'rico', shot: 'action', d: 1.1, do: () => { sfx.punch(); shake(0.4, 0.4); } },
      { a: { rico: 'down', cop: 'idle' }, shot: 'wide', d: 1.0, m: { sully: [t1.x + fx * 0.6, t1.z + fz * 0.6] }, do: S2 => { S2.cast.sully.ch.root.visible = true; } },
      { s: S + 'The best driver in Harbor City. And still, the road ends.', f: { sully: 'smirk' }, on: 'sully', shot: 'close' },
      { s: R + 'You\'ll never find them.', f: { rico: 'hurt' }, on: 'rico', shot: 'low' },
      { s: S + 'I don\'t need to. I have Moose, and now I have you. Tomorrow morning, a judge decides what happens to you both. I already know what he will say.', a: { sully: 'point' }, f: { sully: 'smirk' }, on: 'sully', shot: 'close' },
      { s: S + 'Put him in the car.', a: { sully: 'idle', cop: 'point' }, on: 'sully', shot: 'wide' },
      { shot: 'wide', d: 1.2, do: () => fade(true) }] },
    () => { if (mission !== m) return; setTimeout(() => { if (mission === m) m21Phone(m); }, 700); });
}
function m21Phone(m) { /* Reyes, back at the empty apartment, gets the call */
  for (const v of m.objs) if (vehicles.includes(v)) v.remove(); m.objs = []; for (const p of m.peds) if (peds.includes(p)) removePed(p); m.peds = [];
  const H = M13.home, X = H.x, Z = H.z + 2.4, Y = '<b>Officer Reyes:</b> ', S = '<b>Sully:</b> ';
  SMALL.hidden = true; SMALL.car = null; COP.hidden = false; COP.car = null; COP.pos.set(X, 0, Z); setPlayer(COP); cam.tx = X; cam.tz = Z; fade(false);
  cinema({ mus: 'villain', at: { x: X, z: Z }, wideAng: 0.4, wideR: 8, who: { 'Officer Reyes': 'reyes' }, hideCars: [],
    cast: { reyes: { x: X, z: Z, ang: 0.3, anim: 'phone' } },
    steps: [{ shot: 'wide', d: 1.2 },
      { s: S + '(phone) Officer Reyes. Your friend drove very well. Not well enough.', f: { reyes: 'worried' }, on: 'reyes', shot: 'close' },
      { s: Y + 'Where is Rico, Sully?', f: { reyes: 'angry' }, on: 'reyes', shot: 'close' },
      { s: S + '(phone) With Moose. Tomorrow they stand in front of Judge Hale. Two escaped killers. You know what that means.', f: { reyes: 'angry' }, on: 'reyes', shot: 'low' },
      { s: Y + 'They never killed anybody. You did.', f: { reyes: 'angry' }, on: 'reyes', shot: 'close' },
      { s: S + '(phone) Then prove it, officer. If you can.', on: 'reyes', shot: 'close' },
      { s: Y + 'Lena and Maya are safe. Now I get you two out. Whatever it takes.', a: { reyes: 'idle' }, f: { reyes: 'determined' }, on: 'reyes', shot: 'low' },
      { shot: 'wide', d: 1.2 }] },
    () => { if (mission === m) pass(); });
}
function m21Leave(m) {
  resetStory(); clearMarker(); for (const p of m.peds || []) if (peds.includes(p)) removePed(p); m.peds = [];
  for (const v of m.objs || []) if (vehicles.includes(v)) { if (v === player.car) { player.car = null; player.setVisible(true); } v.remove(); } m.objs = []; m.hunters = [];
  for (const c of crew) { c.car = null; c.hidden = false; c.cuffed = false; c.standUp(); c.team = false; c.jobEsc = false; c.escortT = 0; }
}
MISSIONS.push({
  title: 'Mission 21: Safe House', reward: 0, retry: true, trigger: 'm21', only: 1, ready: () => !!state.taken,
  start(m) {
    m.objs = []; m.peds = []; m.hunters = []; m.t = 0; resetStory(); story.noCops = true; story.noBust = true; story.lockSwitch = true; story.allow = -1; state.heat = 0;
    for (const c of crew) { c.car = null; c.hidden = false; c.standUp(); c.hp = 100; c.cuffed = false; }
    BIG.hidden = true; setPlayer(SMALL); state.hp = 100; state.clock = Math.max(state.clock % 1440, 1290); /* night falls */
    if (!state.weapons.pistol) state.weapons.pistol = { mag: 12, res: 48 }; state.weapons.pistol.res = Math.max(state.weapons.pistol.res, 60); state.cur = 'pistol';
    if (checkpoint === 'm21drive') return m21Drive(m, true);
    if (checkpoint === 'm21decoy') return m21Decoy(m, true);
    const H = M13.home, X = H.x, Z = H.z + 2.2, R = '<b>Rico:</b> ', Y = '<b>Officer Reyes:</b> ', Le = '<b>Lena:</b> ', My = '<b>Maya:</b> ';
    SMALL.pos.set(X + 0.6, 0, Z + 1.4); COP.pos.set(X - 1.4, 0, Z + 1.6); cam.tx = X; cam.tz = Z; story.lock = true; m.phase = 'brief'; m21Car(m);
    cinema({ mus: 'sad', at: { x: X, z: Z }, wideAng: 0.3, wideR: 8, who: { Rico: 'rico', 'Officer Reyes': 'reyes', Lena: 'lena', Maya: 'maya' }, hideCars: [],
      cast: { maya: { x: X + 0.5, z: Z - 1.0, ang: 0, look2: 'rico' }, lena: { x: X - 0.7, z: Z - 1.2, ang: 0.2, look2: 'reyes' }, rico: { x: X + 0.4, z: Z + 1.5, ang: Math.PI, look2: 'maya' }, reyes: { x: X - 1.7, z: Z + 1.6, ang: Math.PI - 0.4, look2: 'lena' } },
      steps: [{ shot: 'wide', d: 1.2 },
        { s: Y + 'My car is out front. Rico and Moose had an old hideout at the docks. Sully doesn\'t know it exists.', f: { reyes: 'neutral' }, on: 'reyes', shot: 'two', to: 'lena' },
        { s: Le + 'One bag each. That\'s all we have left.', f: { lena: 'sad' }, on: 'lena', shot: 'close' },
        { s: My + 'Will Daddy know where to find us?', f: { maya: 'worried' }, on: 'maya', shot: 'close' },
        { s: R + 'I\'ll make sure he does. Promise.', a: { rico: 'kneel' }, f: { rico: 'happy' }, on: 'rico', shot: 'two', to: 'maya' },
        { s: R + 'Reyes... those cars at the end of the street. Black. No plates.', a: { rico: 'idle' }, f: { rico: 'suspicious' }, on: 'rico', shot: 'close', do: () => { sfx.door(); } },
        { s: Y + 'Sully\'s men. Lena, Maya, inside! Lock the door!', a: { reyes: 'point' }, f: { reyes: 'angry', lena: 'surprised', maya: 'surprised' }, on: 'reyes', shot: 'close', m: { lena: [H.x - 0.3, H.z + 0.2], maya: [H.x + 0.3, H.z + 0.2] } },
        { s: R + 'Nobody gets through this door.', f: { rico: 'determined' }, on: 'rico', shot: 'low' },
        { shot: 'wide', d: 1 }] },
      () => { if (mission !== m) return; story.lock = false; m.phase = 'defend'; m.wave = 0; m.waveT = 0; m21Wave(m); state.armor = Math.max(state.armor, 50); });
  },
  tick(m, dt) {
    m.t += dt; const H = M13.home;
    switch (m.phase) {
      case 'brief': case 'cut': m.obj = '...'; break;
      case 'defend': { COP.team = true; COP.jobEsc = true; if (!COP.down && !COP.hidden) { COP.escortT = 9999; crewAI(COP, dt); } /* Reyes shoots back */ m.left = m.peds.filter(p => peds.includes(p) && !p.down && p.role === 'gang').length;
        m.obj = `Protect the apartment! Sully's men left: <span class="hl">${m.left}</span>. Reyes fights with you.`; clearMarker();
        for (const p of m.peds) if (peds.includes(p) && !p.down && dist2(p.pos, H) < 1.6) return fail('Sully\'s men got through the door.');
        if (m.left === 0) { m.waveT += dt; if (m.waveT > 2.5) { m.waveT = 0; if (m.wave < M21.waves.length - 1) { m.wave++; m21Wave(m); }
          else { m.phase = 'cut'; story.lock = true; const R = '<b>Rico:</b> ', Y = '<b>Officer Reyes:</b> ', X = H.x, Z = H.z + 2.2, C = m.car.pos;
            for (const p of m.peds) if (peds.includes(p)) removePed(p); m.peds = []; if (player.car) enterExit();
            cinema({ mus: 'panic', at: { x: X, z: Z }, wideAng: 0.3, wideR: 8, who: { Rico: 'rico', 'Officer Reyes': 'reyes' }, hideCars: [],
              cast: { rico: { x: X + 0.8, z: Z + 1.2, ang: -2.6, look2: 'reyes' }, reyes: { x: X - 0.9, z: Z + 1.4, ang: 2.4, look2: 'rico' }, lena: { x: H.x - 0.3, z: H.z + 0.2, ang: 0, look2: 'rico' }, maya: { x: H.x + 0.3, z: H.z + 0.2, ang: 0, look2: 'rico' } },
              steps: [{ shot: 'wide', d: 1, do: S2 => { S2.cast.lena.ch.root.visible = false; S2.cast.maya.ch.root.visible = false; } },
                { s: Y + 'That was only the first wave. Sully will send everything he has. Rico, take my car. Get them to the hideout.', a: { reyes: 'handout' }, f: { reyes: 'worried' }, on: 'reyes', shot: 'two', to: 'rico' },
                { s: R + 'And you?', f: { rico: 'worried' }, on: 'rico', shot: 'close' },
                { s: Y + 'I\'m a cop. I\'ll hold the street and slow them down. Go!', a: { reyes: 'point' }, f: { reyes: 'determined' }, on: 'reyes', shot: 'close' },
                { s: R + 'Lena! Maya! Come on, in the car, now!', f: { rico: 'determined' }, on: 'rico', shot: 'low', m: { lena: [C.x - 1, C.z - 1.6], maya: [C.x + 0.2, C.z - 1.6] }, do: S2 => { S2.cast.lena.ch.root.visible = true; S2.cast.maya.ch.root.visible = true; } },
                { shot: 'wide', d: 1.6, do: S2 => { S2.cast.lena.ch.root.visible = false; S2.cast.maya.ch.root.visible = false; sfx.door(); } }] },
              () => { if (mission !== m) return; SMALL.pos.set(m.car.pos.x - 1, 0, m.car.pos.z - 2.4); m21Drive(m); });
          } } }
        break; }
      case 'drive': { const v = m.car, D = M21.drop;
        if (!v.alive || v.burnT > 0) return fail('Lena and Maya were in that car!');
        if (player.car !== v) { m.obj = m.t < 1 || !m.started ? 'Get in Reyes\'s car. Lena and Maya are in the back.' : 'Get back in the car! Lena and Maya are in it.'; setMarker(v.pos.x, v.pos.z, 2.6);
          if (m.started && dist2(player.pos, v.pos) > 30) return fail('You left Lena and Maya behind.'); break; }
        if (!m.started) { m.started = true; m.t = 0; m21Hunt(m, 2, 75); say(['<b>Maya:</b> Rico, they\'re following us!', '<b>Rico:</b> Heads down, both of you. Hold on tight.']); }
        if (!m.extra && m.t > 35) { m.extra = true; m21Hunt(m, 1, 60); toast('Another car!', 'Sully\'s men are closing in'); }
        const dmg = Math.round(clamp(1 - v.hp / v.maxHp, 0, 1) * 100);
        m.obj = `Drive Lena and Maya to the old hideout at the docks (yellow marker). Lose or outrun Sully's cars. Car damage ${dmg}%`; setMarker(D.x, D.z + 1.4, 4);
        if (dist2(v.pos, D) < 9 && Math.abs(v.speed) < 3) m21Drop(m);
        break; }
      case 'decoy': { const v = m.car, P = player.car ? player.car.pos : player.pos, d = dist2(P, HOME.door), onRoad = ROADS.some(r => Math.abs(P.x - r) < RHW - 0.5 || Math.abs(P.z - r) < RHW - 0.5) && Math.abs(P.x) < 182 && Math.abs(P.z) < 182;
        m.hunters = m.hunters.filter(h => vehicles.includes(h) && h.alive);
        if (m.hunters.length < 2 && m.t > 3) { m.t = 0; m21Hunt(m, 1, 50); }
        m.obj = d < M21.far ? `Lead Sully's men away from the hideout: ${Math.round(d)} / ${M21.far} m. Keep them on your tail.` : 'Far enough. Keep driving on the road...'; clearMarker();
        if (d >= M21.far && onRoad && m.t > 1) m21Taken(m);
        break; }
    }
  },
  done(m) { checkpoint = null; m21Leave(m); state.ricoTaken = true; SMALL.hidden = true; SMALL.car = null; BIG.hidden = true; setPlayer(COP); save();
    toast('Sully has Rico too', 'Only Officer Reyes is free now. Lena and Maya hide at the old hideout at the docks'); },
  cleanup(m) { m21Leave(m); },
});
// ---- Mission 22: The Verdict. Reyes races Tate's transport logs to the courthouse... and then chooses not to use them
PLACES.m22 = { x: 93, z: 140.4 }; /* just outside the old hideout (HOME.out is 90, 143.4) */
const M22 = { car: { x: 98, z: 120 + LANE, a: -Math.PI / 2 }, hosp: { x: 150, z: -126 }, door: COURT_DOOR, limit: 50 };
const courtIn = (() => { /* the courtroom, out in the far corner like the other interiors */
  const O = COURT_O, g = new THREE.Group(); scene.add(g); const mat = c => new THREE.MeshLambertMaterial({ color: c });
  const voidM = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshBasicMaterial({ color: 0x0b0c10 })); voidM.rotation.x = -Math.PI / 2; voidM.position.set(O.x, 0.004, O.z); g.add(voidM);
  const wood = (() => { const c = canvas(128, 128), x = c.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#6a4a30' : '#7a5838'; x.fillRect(0, i * 16, 128, 15); x.fillStyle = '#3a2618'; x.fillRect(0, i * 16 + 15, 128, 1); } return ctex(c, 5, 4); })();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 18), new THREE.MeshLambertMaterial({ map: wood })); floor.rotation.x = -Math.PI / 2; floor.position.set(O.x, 0.02, O.z); g.add(floor);
  const box = (x, z, w, d, h, c, y = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(O.x + x, y + h / 2, O.z + z); g.add(m); return m; };
  box(0, -9, 20, 0.5, 5.5, 0xd8cfbc); box(-10, 0, 0.5, 18, 5.5, 0xd8cfbc); box(10, 0, 0.5, 18, 5.5, 0xd8cfbc); box(0, 9, 20, 0.5, 5.5, 0xd8cfbc); box(0, -7.6, 4, 1.8, 0.5, 0x3a2416); /* walls, and the judge's dais */
  for (const x of [-7, -3.5, 3.5, 7]) box(x, -8.6, 0.6, 0.6, 5.5, 0xeee6d4); /* pillars on the back wall */
  box(0, -6.3, 6.4, 1.4, 1.5, 0x4a2e1e); box(0, -6.3, 6.6, 1.6, 0.1, 0x6a4428, 1.5);  /* the bench, and the judge's chair */
  const seal = new THREE.Mesh(new THREE.CircleGeometry(1.1, 28), new THREE.MeshLambertMaterial({ color: 0xd8b040, emissive: 0x3a2a08 })); seal.position.set(O.x, 3.7, O.z - 8.72); g.add(seal);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.2), new THREE.MeshBasicMaterial({ map: signTex('HARBOR CITY COURT', '#ffd23a'), transparent: true })); sign.position.set(O.x, 5, O.z - 8.72); g.add(sign);
  box(-5.2, -5.6, 1.8, 1.4, 1.1, 0x5a3a24); /* witness box */
  for (const sx of [-1, 1]) { box(sx * 3.5, -2.3, 3.6, 1.2, 0.8, 0x5a3a24); box(sx * 5.8, 0.6, 7.6, 0.15, 0.95, 0x4a2e1e); }
  for (const z of [2.6, 4.9, 7.1]) for (const sx of [-1, 1]) { box(sx * 5.4, z, 7, 0.7, 0.5, 0x6a4428); box(sx * 5.4, z + 0.4, 7, 0.15, 1.0, 0x5a3a24); }
  const light = new THREE.PointLight(0xfff0d0, 0.9, 30); light.position.set(O.x, 4.5, O.z); g.add(light);
  return { g };
})();
function m22Hunt(m, n, minD) { for (let i = 0; i < n; i++) { const s = m21Spot(minD + i * 12), h = hunter(m, s.x, s.z, pick(['suv', 'sedan']), 1); h.huntSp = rand(22, 25); m.hunters.push(h); } }
function m22Race(m, retry) { /* checkpoint: Tate's logs in hand; the court is about to start */
  checkpoint = 'm22race'; m.phase = 'race'; m.t = 0; m.left = M22.limit; story.lock = false; story.noCops = true; story.noBust = true; story.lockSwitch = true; story.allow = -1; m.hunters = []; m.extra = false;
  if (retry) { if (player.car) enterExit(); for (const v of m.objs) if (vehicles.includes(v)) v.remove(); m.objs = [];
    const v = m.car = new Vehicle('police', M22.hosp.x - 8, -120 - LANE, -Math.PI / 2, 'parked'); v.special = true; v.hp = v.maxHp = 260; m.objs.push(v); COP.pos.set(M22.hosp.x - 6, 0, M22.hosp.z); cam.tx = COP.pos.x; cam.tz = COP.pos.z; }
  setPlayer(COP); state.hp = 100; m22Hunt(m, 2, 70); fade(false);
  say(['<b>Dispatch:</b> All units, Judge Hale\'s court is now in session.', '<b>Officer Reyes:</b> Fifty seconds. Come on, come on...']);
}
function m22Fire(m, x, z) { /* the logs burning on the steps */
  const g = new THREE.Group(), mk = (c, r, h, y) => { const f = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85 })); f.position.y = y; g.add(f); return f; };
  const fl = [mk(0xff5a14, 0.4, 1.1, 0.55), mk(0xffa020, 0.26, 0.8, 0.45), mk(0xffe060, 0.13, 0.5, 0.3)];
  const paper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.32), new THREE.MeshLambertMaterial({ color: 0x2a2420 })); paper.position.y = 0.02; g.add(paper);
  const L = new THREE.PointLight(0xff8a30, 1.2, 6); L.position.y = 0.6; g.add(L); g.position.set(x, 0.05, z); scene.add(g);
  g.userData.iv = setInterval(() => { const t = performance.now() / 1000; fl.forEach((f, i) => { f.scale.set(1, 0.8 + Math.sin(t * (9 + i * 3)) * 0.25, 1); f.rotation.y = t * (2 + i); }); L.intensity = 1 + Math.sin(t * 17) * 0.3; }, 33);
  m.fire = g; return g;
}
function m22FireOff(m) { if (m.fire) { clearInterval(m.fire.userData.iv); scene.remove(m.fire); m.fire = null; } }
function m22Burn(m) { /* the courthouse steps: Sully's men take the logs and burn them */
  m.phase = 'cut'; story.lock = true; clearMarker(); if (player.car) enterExit();
  for (const h of m.hunters) if (vehicles.includes(h)) h.remove(); m.hunters = []; for (const p of m.peds) if (peds.includes(p)) removePed(p); m.peds = [];
  const D = M22.door, X = D.x, Z = D.z - 1.6, Y = '<b>Officer Reyes:</b> ', T = '<b>Thug:</b> ';
  COP.pos.set(X, 0, Z); cam.tx = X; cam.tz = Z;
  const side = { p: [X + 3.2, 1.6, Z + 2.6], l: [X, 1.0, Z + 2.4], fov: 46 }, fireCam = { p: [X - 3.0, 1.3, Z + 2.8], l: [X, 0.7, Z + 2.3], fov: 46 }, thugCam = { p: [X + 0.5, 1.7, Z + 4.7], l: [X + 0.9, 1.6, Z + 1.6], fov: 34 }, reyCam = { p: [X, 1.65, Z + 1.1], l: [X, 1.55, Z + 3.0], fov: 34 };
  cinema({ mus: 'villain', at: { x: X, z: Z + 0.6 }, wideAng: Math.PI + 0.5, wideR: 8, who: { 'Officer Reyes': 'reyes', Thug: 't1' }, hideCars: [],
    cast: { reyes: { x: X, z: Z + 3.0, ang: Math.PI }, t1: { x: X + 3, z: Z - 1, ang: 0, look: 'kade', look2: 'reyes' }, t2: { x: X - 3, z: Z - 1, ang: 0, look: 'kade', look2: 'reyes' } },
    steps: [{ shot: 'wide', d: 1.6, m: { t1: [X + 0.9, Z + 1.7], t2: [X - 0.9, Z + 1.5] } },
      { s: T + 'Going somewhere, officer?', f: { t1: 'smirk' }, cam: thugCam },
      { s: Y + 'Out of my way. These logs go straight to Judge Hale.', a: { reyes: 'point' }, f: { reyes: 'angry' }, cam: reyCam },
      { a: { t1: 'punch', reyes: 'hit' }, f: { reyes: 'hurt' }, cam: side, d: 0.9, do: () => { sfx.punch(); shake(0.3, 0.25); } },
      { a: { t1: 'idle', reyes: 'kneel' }, f: { reyes: 'hurt' }, cam: side, d: 1.0, m: { t1: [X + 0.7, Z + 1.9], t2: [X - 1.2, Z + 2.0] } },
      { s: T + 'Sully says hi.', a: { t2: 'point' }, f: { t1: 'smirk' }, cam: fireCam, do: () => { m22Fire(m, X - 0.3, Z + 2.3); sfx.crash && sfx.crash(); } },
      { s: Y + 'No... NO! That was the only proof!', a: { t2: 'idle' }, f: { reyes: 'cry' }, cam: fireCam },
      { s: T + 'Go on in, officer. Tell the judge what you\'ve got. Nothing.', f: { t1: 'smirk' }, cam: thugCam },
      { f: { reyes: 'sad' }, cam: fireCam, d: 2.2, m: { t1: [X + 5, Z + 8], t2: [X - 5, Z + 8] } }] },
    () => { if (mission !== m) return; m22Steps(m); });
}
function m22Steps(m) { /* the courthouse steps: a guard has a note from Moose */
  m.phase = 'cut'; story.lock = true;
  const D = M22.door, X = D.x, Z = D.z - 1.6, Y = '<b>Officer Reyes:</b> ', G = '<b>Court guard:</b> ';
  COP.pos.set(X, 0, Z); cam.tx = X; cam.tz = Z;
  const twoCam = { p: [X - 3.3, 1.7, Z + 0.5], l: [X + 0.35, 1.35, Z + 0.15], fov: 38 }, reyCam = { p: [X - 0.5, 1.6, Z + 0.8], l: [X, 1.5, Z - 0.6], fov: 34 }, readCam = { p: [X - 0.55, 2.15, Z - 1.6], l: [X + 0.1, 1.25, Z - 0.1], fov: 36 }, guardCam = { p: [X - 1.2, 1.65, Z - 0.4], l: [X + 0.7, 1.55, Z + 0.9], fov: 34 };
  cinema({ mus: 'suspense', at: { x: X, z: Z + 0.6 }, wideAng: Math.PI + 0.5, wideR: 8, who: { 'Officer Reyes': 'reyes', 'Court guard': 'guard' }, hideCars: [],
    cast: { reyes: { x: X, z: Z - 0.6, ang: 0, look2: 'guard' }, guard: { x: X + 0.7, z: Z + 0.9, ang: Math.PI + 0.4, look: 'guard', look2: 'reyes' } },
    steps: [{ shot: 'wide', d: 1.1 },
      { s: G + 'Officer Reyes? The big prisoner asked me to give you this. He said you\'d come running up these steps.', a: { guard: 'handout' }, f: { guard: 'neutral' }, cam: twoCam },
      { s: Y + 'A note? From Moose?', a: { guard: 'idle', reyes: 'photo' }, f: { reyes: 'surprised' }, cam: reyCam },
      { s: Y + '(reading) "If Sully takes the proof, let him. Don\'t fight it in court. Let them sentence us. I have a plan. Trust me. Moose."', a: { reyes: 'photo' }, f: { reyes: 'worried' }, cam: readCam },
      { s: Y + '(quietly) Are you sure about this, big guy?', a: { reyes: 'idle' }, f: { reyes: 'determined' }, cam: reyCam },
      { s: G + 'Court\'s starting. You coming in?', f: { guard: 'neutral' }, cam: guardCam },
      { s: Y + 'Yeah. I\'m coming.', cam: twoCam, m: { reyes: [X, Z + 1.4] } },
      { shot: 'wide', d: 1, do: () => fade(true) }] },
    () => { m22FireOff(m); if (mission !== m) return; setTimeout(() => { if (mission === m) m22Court(m); }, 700); });
}
function m22Court(m) { /* the verdict */
  const O = COURT_O, J = '<b>Judge Hale:</b> ', M = '<b>Moose:</b> ', R = '<b>Rico:</b> ', S = '<b>Sully:</b> ', Y = '<b>Officer Reyes:</b> ', P = (x, z) => ({ x: O.x + x, z: O.z + z });
  COP.pos.set(O.x, 0, O.z + 6); cam.tx = O.x; cam.tz = O.z; fade(false);
  const j = P(0, -7.3), mo = P(-4.3, -1.0), ri = P(-2.7, -1.0), ry = P(0.4, 6.2), su = P(4.6, 1.9), g1 = P(-6.8, -1.2), g2 = P(-1.0, -0.3), pr = P(3.6, -1.0), ex = P(-9, -3.5);
  const angTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), judgeCam = { p: [O.x + 1.4, 2.5, O.z - 2.8], l: [j.x, 2.25, j.z], fov: 36 };
  cinema({ mus: 'suspense', at: { x: O.x, z: O.z - 1 }, wideAng: 0.25, wideR: 11, who: { 'Judge Hale': 'judge', Moose: 'moose', Rico: 'rico', Sully: 'sully', 'Officer Reyes': 'reyes' }, hideCars: [],
    cast: { judge: { x: j.x, z: j.z, y: 0.5, ang: 0, look: 'judge', look2: 'moose' }, moose: { x: mo.x, z: mo.z, ang: Math.PI, look2: 'judge', anim: 'cuffed' }, rico: { x: ri.x, z: ri.z, ang: Math.PI, look2: 'judge', anim: 'cuffed' },
      reyes: { x: ry.x, z: ry.z, ang: Math.PI, look2: 'judge' }, sully: { x: su.x, z: su.z, ang: angTo(su, mo), look2: 'moose' }, tate: { x: g1.x, z: g1.z, ang: Math.PI / 2, look: 'tate', look2: 'moose' }, guard: { x: g2.x, z: g2.z, ang: Math.PI - 0.6, look: 'crooked' }, lawyer: { x: pr.x, z: pr.z, ang: Math.PI, look: 'kade', look2: 'judge' } },
    steps: [{ cam: { p: [O.x, 4.6, O.z + 8.4], l: [O.x, 1.3, O.z - 6], fov: 52 }, d: 1.8 },
      { s: J + 'Moose and Rico. You broke out of Harbor Prison. You fled this city. You fought officers of the law.', f: { judge: 'angry' }, cam: judgeCam },
      { s: J + 'Before I decide: does anyone in this court have evidence to the contrary?', a: { judge: 'talk' }, f: { judge: 'neutral' }, on: 'judge', shot: 'close' },
      { s: Y + '(whispering) The proof is ashes. I\'ve got nothing...', a: { judge: 'idle' }, f: { reyes: 'sad' }, on: 'reyes', shot: 'close' },
      { a: { moose: 'nod' }, f: { moose: 'determined' }, on: 'moose', shot: 'close', d: 1.8, do: S2 => { S2.cast.moose.ang = angTo(mo, ry); S2.cast.moose.look = 'reyes'; } },
      { f: { sully: 'smirk' }, on: 'sully', shot: 'close', d: 1.4 },
      { f: { reyes: 'sad' }, on: 'reyes', shot: 'ecu', d: 1.6, do: S2 => { S2.cast.moose.ang = Math.PI; S2.cast.moose.look = 'judge'; S2.cast.moose.anim = 'cuffed'; } },
      { s: J + 'No one? Then this court finds you both guilty.', f: { judge: 'angry' }, on: 'judge', shot: 'close' },
      { s: J + 'Moose and Rico, you are sentenced to death. Take them away.', a: { judge: 'point' }, f: { judge: 'angry' }, cam: judgeCam, do: () => { sfx.punch(); shake(0.15, 0.2); } },
      { s: R + 'Reyes...? Reyes, say something!', a: { judge: 'idle' }, f: { rico: 'cry' }, on: 'rico', shot: 'close', do: S2 => { S2.cast.rico.ang = angTo(ri, ry); S2.cast.rico.look = 'reyes'; } },
      { s: M + 'It\'s okay, Rico. Trust me.', f: { moose: 'determined', rico: 'sad' }, on: 'moose', shot: 'two', to: 'rico', do: S2 => { S2.cast.moose.ang = angTo(mo, ri); S2.cast.moose.look = 'rico'; } },
      { cam: { p: [O.x + 6, 4.2, O.z + 8], l: [O.x - 3, 1.0, O.z - 2], fov: 50 }, d: 2.2, m: { moose: [ex.x + 1.2, ex.z], rico: [ex.x + 1.2, ex.z + 1.2], tate: [ex.x + 0.6, ex.z - 1], guard: [ex.x + 2.6, ex.z + 0.6] } },
      { s: S + 'Smart choice, officer. Keep your badge. Keep your head down.', f: { sully: 'smirk', reyes: 'angry' }, on: 'sully', shot: 'two', to: 'reyes', m: { sully: [ry.x + 0.9, ry.z - 0.9] },
        do: S2 => { for (const k of ['moose', 'rico', 'tate', 'guard']) S2.cast[k].ch.root.visible = false; } },
      { s: Y + '(quietly) I hope you know what you\'re doing, big guy.', f: { reyes: 'determined' }, on: 'reyes', shot: 'low', m: { sully: [ry.x + 1, ry.z + 2.6] } },
      { cam: { p: [O.x, 4.6, O.z + 8.4], l: [O.x, 1.3, O.z - 6], fov: 52 }, d: 1.4 }] },
    () => { if (mission === m) pass(); });
}
function m22Leave(m) {
  m22FireOff(m); resetStory(); clearMarker(); for (const p of m.peds || []) if (peds.includes(p)) removePed(p); m.peds = [];
  for (const v of m.objs || []) if (vehicles.includes(v)) { if (v === player.car) { player.car = null; player.setVisible(true); } v.remove(); } m.objs = []; m.hunters = [];
  if (COP.pos.x > 480) { COP.pos.set(M22.door.x, 0, M22.door.z - 2.5); if (player === COP) { cam.tx = COP.pos.x; cam.tz = COP.pos.z; } }
}
MISSIONS.push({
  title: 'Mission 22: The Verdict', reward: 0, retry: true, trigger: 'm22', only: 2, ready: () => !!state.ricoTaken,
  start(m) {
    m.objs = []; m.peds = []; m.hunters = []; m.t = 0; resetStory(); story.noCops = true; story.noBust = true; story.lockSwitch = true; story.allow = -1; state.heat = 0;
    BIG.hidden = true; SMALL.hidden = true; COP.hidden = false; COP.car = null; setPlayer(COP); state.hp = 100; state.clock = 660; /* late morning: court at noon */
    if (checkpoint === 'm22race') return m22Race(m, true);
    const H = HOME.out, X = H.x, Z = H.z - 1.4, Y = '<b>Officer Reyes:</b> ', Le = '<b>Lena:</b> ', My = '<b>Maya:</b> ';
    COP.pos.set(X + 0.6, 0, Z - 1.2); cam.tx = X; cam.tz = Z; story.lock = true; m.phase = 'brief';
    const C = M22.car, v = m.car = new Vehicle('police', C.x, C.z, C.a, 'parked'); v.special = true; v.hp = v.maxHp = 260; m.objs.push(v); v.render();
    cinema({ mus: 'hope', at: { x: X, z: Z }, wideAng: Math.PI + 0.3, wideR: 8, who: { 'Officer Reyes': 'reyes', Lena: 'lena', Maya: 'maya' }, hideCars: [],
      cast: { maya: { x: X - 0.4, z: Z + 1.0, ang: Math.PI, look2: 'reyes' }, lena: { x: X - 1.3, z: Z + 1.3, ang: Math.PI - 0.3, look2: 'reyes' }, reyes: { x: X + 0.5, z: Z - 1.0, ang: -0.3, look2: 'maya' } },
      steps: [{ shot: 'wide', d: 1.2 },
        { s: My + 'Officer Reyes, is today the day Daddy comes home?', f: { maya: 'happy' }, on: 'maya', shot: 'close' },
        { s: Y + 'Today a judge hears their story, Maya. And I\'m bringing the proof.', a: { reyes: 'kneel' }, f: { reyes: 'happy' }, on: 'reyes', shot: 'two', to: 'maya' },
        { s: Le + 'What proof?', f: { lena: 'worried' }, on: 'lena', shot: 'close' },
        { s: Y + 'Officer Tate kept the transport logs from the night Moose was taken. Sully\'s van, Sully\'s men, Sully\'s name. He\'s waiting for me at the hospital.', a: { reyes: 'idle' }, f: { reyes: 'determined' }, on: 'reyes', shot: 'two', to: 'lena' },
        { s: Le + 'Then go. Hurry.', f: { lena: 'determined' }, on: 'lena', shot: 'close' },
        { shot: 'wide', d: 1 }] },
      () => { if (mission !== m) return; story.lock = false; m.phase = 'tate'; m.t = 0; });
  },
  tick(m, dt) {
    m.t += dt;
    switch (m.phase) {
      case 'brief': case 'cut': m.obj = '...'; break;
      case 'tate': { const T = M22.hosp; m.obj = 'Drive to the hospital. Officer Tate has the transport logs (yellow marker).'; setMarker(T.x, T.z, 3);
        const P = player.car ? player.car.pos : player.pos;
        if (dist2(P, T) < (player.car ? 9 : 3) && (!player.car || Math.abs(player.car.speed) < 3)) {
          if (player.car) enterExit(); m.phase = 'cut'; story.lock = true; clearMarker(); const X = T.x - 9, Z = T.z, Y = '<b>Officer Reyes:</b> ', Ta = '<b>Officer Tate:</b> ';
          COP.pos.set(X - 1, 0, Z); cam.tx = X; cam.tz = Z;
          cinema({ mus: 'panic', at: { x: X, z: Z }, wideAng: 0.5, wideR: 8, who: { 'Officer Reyes': 'reyes', 'Officer Tate': 'tate' }, hideCars: [],
            cast: { reyes: { x: X - 0.9, z: Z, ang: Math.PI / 2, look2: 'tate' }, tate: { x: X + 0.9, z: Z, ang: -Math.PI / 2, look: 'tate', look2: 'reyes' } },
            steps: [{ shot: 'wide', d: 1 },
              { s: Ta + 'Everything\'s in here. The logs, the photos, the plate of Sully\'s van.', a: { tate: 'handout' }, f: { tate: 'determined' }, on: 'tate', shot: 'two', to: 'reyes' },
              { s: Ta + 'Court starts in less than a minute, Reyes. And Sully\'s people know you\'re coming.', a: { tate: 'idle', reyes: 'photo' }, f: { tate: 'worried' }, on: 'tate', shot: 'close' },
              { s: Y + 'Then I\'d better drive fast.', a: { reyes: 'idle' }, f: { reyes: 'determined' }, on: 'reyes', shot: 'low' },
              { shot: 'wide', d: 0.8 }] },
            () => { if (mission === m) m22Race(m); });
        }
        break; }
      case 'race': { const D = M22.door; m.left -= dt;
        if (m.left <= 0) return fail('Too late. The trial went on without you.');
        if (!m.extra && m.left < 30) { m.extra = true; m22Hunt(m, 1, 50); toast('Another car!', 'Sully\'s men want that folder'); }
        m.obj = `Get to the courthouse on the plaza before the verdict (yellow marker). <span class="hl">${Math.ceil(m.left)}s</span> left.` + (player.car ? ' Park, then run up the steps.' : '');
        setMarker(D.x, D.z - 1, 2.2);
        if (!player.car && dist2(player.pos, D) < 2.6) m22Burn(m);
        break; }
    }
  },
  done(m) { checkpoint = null; m22Leave(m); state.verdict = true; save();
    toast('Moose and Rico are on death row', 'Reyes kept Tate\'s logs. What did Moose\'s note say?'); },
  cleanup(m) { m22Leave(m); },
});
// ---- Mission 23: Lights On. The news says Moose and Rico are dead. Sully comes for Lena and Maya. The lights come on.
PLACES.m23 = { x: 87, z: 140.4 }; /* just outside the old hideout */
const M23 = { car: { x: 70, z: 120 + LANE, a: Math.PI / 2 }, guards: [[72, 124, true], [80, 123, false], [100, 123, true], [108, 124, true], [90, 122, false]] };
let m23TVm = null; const m23TV = { set visible(v) { if (v && !m23TVm) m23TVm = m23TVMake(); if (m23TVm) m23TVm.visible = v; } };
function m23TVMake() { /* the news on the hideout TV, only shown in the last scene (built on first use: the hideout interior comes later in the file) */
  const c = canvas(512, 256), x = c.getContext('2d'); x.fillStyle = '#0a1a3a'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#c8202a'; x.fillRect(0, 160, 512, 60);
  x.fillStyle = '#fff'; x.font = 'bold 30px Arial'; x.fillText('BREAKING NEWS', 20, 200); x.font = 'bold 26px Arial'; x.fillText('SULLY KILLED IN', 20, 60); x.fillText('POLICE ENCOUNTER', 20, 100); x.font = '18px Arial'; x.fillText('HARBOR CITY 24/7', 20, 245);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.45), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) })); m.position.set(HOME.O.x + 2, 1.42, HOME.O.z + 4.1); m.rotation.y = Math.PI; m.visible = false; homeIn.g.add(m); return m;
}
function m23TVText(a, b) { /* a news screen for the hideout TV */
  const c = canvas(512, 256), x = c.getContext('2d'); x.fillStyle = '#0a1a3a'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#c8202a'; x.fillRect(0, 160, 512, 60);
  x.fillStyle = '#fff'; x.font = 'bold 30px Arial'; x.fillText('BREAKING NEWS', 20, 200); x.font = 'bold 26px Arial'; x.fillText(a, 20, 60); x.fillText(b, 20, 100); x.font = '18px Arial'; x.fillText('HARBOR CITY 24/7', 20, 245);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.45), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) })); m.position.set(HOME.O.x + 2, 1.425, HOME.O.z + 4.09); m.rotation.y = Math.PI; m.visible = false; homeIn.g.add(m); return m;
}
let m23TVxm = null; const m23TVx = { set visible(v) { if (v && !m23TVxm) m23TVxm = m23TVText('MOOSE AND RICO', 'EXECUTED AT DAWN'); if (m23TVxm) m23TVxm.visible = v; } };
function m23Run(m) { /* dawn on Blackrock: Reyes runs for the execution block */
  m.phase = 'run'; m.t = 0; story.lock = false; story.noCops = true; story.noBust = true; story.lockSwitch = true; story.allow = -1; state.clock = 330;
  const D = ISLE.dock; COP.pos.set(D.x, 0, D.z + 2); COP.angle = Math.PI / 2; cam.tx = COP.pos.x; cam.tz = COP.pos.z; fade(false);
  big('BLACKROCK ISLAND', 'passed', 'Dawn', 2.2);
  say(['<b>Officer Reyes:</b> (panting) Five minutes to dawn. Come on, come on...']);
}
function m23Flicker() { /* the lights of the whole prison dip, three times */
  const cv = renderer.domElement, seq = [[0, 'brightness(0.45)'], [180, ''], [520, 'brightness(0.4)'], [760, ''], [1150, 'brightness(0.35)'], [1500, '']];
  for (const [t, f] of seq) setTimeout(() => { cv.style.filter = f; if (f) noiseSound(0.3, 140, 0.5, 6); }, t);
}
function m23Exec(m) { /* too late */
  m.phase = 'cut'; story.lock = true; clearMarker();
  const R = ROW_O, Dr = ISLE.door, Y = '<b>Officer Reyes:</b> ', G = '<b>Guard:</b> ', c = rowIn.cell, mo = c(1), ri = c(2);
  rowHi(true); cam.tx = Dr.x; cam.tz = Dr.z; fade(false);
  const door = { p: [Dr.x + 3.4, 1.7, Dr.z + 6.6], l: [Dr.x, 1.3, Dr.z + 1.4], fov: 46 }, rey = { p: [Dr.x + 1.7, 1.75, Dr.z + 2.0], l: [Dr.x + 0.1, 1.5, Dr.z + 4.2], fov: 40 };
  const hall = { p: [R.x + 13, 2.4, R.z + 8.4], l: [R.x - 4, 1.2, R.z - 3.6], fov: 48 };
  cinema({ mus: 'panic', at: { x: Dr.x, z: Dr.z + 3 }, wideAng: 0.3, wideR: 9, who: { 'Officer Reyes': 'reyes', Guard: 'guard' }, hideCars: [],
    cast: { reyes: { x: Dr.x + 1, z: Dr.z + 12, ang: Math.PI, expr: 'worried' }, guard: { x: Dr.x - 0.6, z: Dr.z + 2.6, ang: 0, look: 'guard' }, g3: { x: Dr.x + 0.6, z: Dr.z + 2.6, ang: 0, look: 'guard' },
      tank: { x: mo.x, z: R.z - 4.8, ang: Math.PI / 2, look: 'tankhood', anim: 'cuffed' }, cross: { x: ri.x, z: R.z - 4.8, ang: Math.PI / 2, look: 'crosshood', anim: 'cuffed' }, g1: { x: mo.x - 1, z: R.z - 3.8, ang: Math.PI / 2, look: 'guard' }, g2: { x: ri.x - 1, z: R.z - 3.8, ang: Math.PI / 2, look: 'crooked' } },
    steps: [{ cam: door, d: 1.6, m: { reyes: [Dr.x + 0.1, Dr.z + 4.0, true] } },
      { s: Y + 'STOP THE EXECUTION! I\'m Harbor City police! I have new evidence!', a: { reyes: 'point' }, f: { reyes: 'angry' }, cam: rey },
      { s: G + 'Back off, Officer. Orders from the top. It\'s already started.', a: { reyes: 'idle' }, f: { guard: 'angry' }, on: 'guard', shot: 'close' },
      { cam: hall, d: 3.2, m: { tank: [R.x + 9, R.z - 3.2], cross: [R.x + 10.6, R.z - 2.2], g1: [R.x + 8, R.z - 2.4], g2: [R.x + 9.6, R.z - 1.4] } },
      { s: Y + 'Let me through! They\'re innocent! MOOSE! RICO!', a: { reyes: 'hands' }, f: { reyes: 'angry' }, cam: rey },
      { cam: hall, d: 2.0, m: { tank: [R.x + 13, R.z + 4.4], cross: [R.x + 13.4, R.z + 5.6], g1: [R.x + 12, R.z + 3.8], g2: [R.x + 12.4, R.z + 6] }, do: () => sfx.door() },
      { cam: door, d: 2.2, do: () => m23Flicker() },
      { s: Y + '(quietly) No... Moose... Rico... I\'m so sorry.', a: { reyes: 'kneel' }, f: { reyes: 'sad' }, cam: rey },
      { cam: door, d: 1.2, do: () => fade(true) }] },
    () => { if (mission !== m) return; renderer.domElement.style.filter = ''; setTimeout(() => { if (mission === m) m23Mourn(m); }, 800); });
}
function m23Mourn(m) { /* the hideout, that morning: the TV */
  const O = HOME.O, N = '<b>TV News:</b> ', My = '<b>Maya:</b> ', L = '<b>Lena:</b> ', Y = '<b>Officer Reyes:</b> ', dr = { x: O.x, z: O.z + 6.4 };
  rowHi(false); m23TVx.visible = true; state.clock = 480; COP.pos.set(O.x, 0, O.z); cam.tx = O.x; cam.tz = O.z; fade(false);
  const tvCam = { p: [O.x + 2.0, 2.3, O.z - 3.0], l: [O.x + 1.2, 1.2, O.z + 3.4], fov: 58 }, famCam = { p: [O.x + 1.6, 1.5, O.z + 3.4], l: [O.x + 1.4, 1.15, O.z + 0.6], fov: 44 }, hugCam = { p: [O.x + 3.1, 1.25, O.z + 2.1], l: [O.x + 1.2, 0.85, O.z + 1.65], fov: 46 }, hugCam2 = { p: [O.x + 2.0, 1.05, O.z + 0.35], l: [O.x + 1.2, 0.9, O.z + 1.6], fov: 44 };
  cinema({ mus: 'tragic', at: { x: O.x + 1, z: O.z + 1.5 }, wideAng: 0.3, wideR: 9, who: { Maya: 'maya', Lena: 'lena', 'Officer Reyes': 'reyes' }, hideCars: [],
    cast: { maya: { x: O.x + 1.4, z: O.z + 1.4, ang: 0, look2: null }, lena: { x: O.x + 0.4, z: O.z + 1.0, ang: 0.2, look2: null }, reyes: { x: dr.x, z: dr.z + 0.8, ang: Math.PI, look2: 'lena' } },
    steps: [{ cam: tvCam, d: 1.4 },
      { s: N + 'This is Harbor City 24/7. Moose and Rico, convicted for the Fifth Street murder, were executed at dawn on Blackrock Island.', cam: tvCam },
      { s: N + 'A Harbor City officer tried to stop the execution at the prison door. He was turned away.', cam: tvCam },
      { s: My + 'No... Mommy, that\'s not true. Daddy promised. He PROMISED he\'d come back!', f: { maya: 'cry' }, cam: famCam, do: S2 => { S2.cast.maya.ang = Math.PI; S2.cast.maya.x = O.x + 1.0; } },
      { s: L + '(crying) Come here, baby. Come here.', a: { lena: 'kneelhug', maya: 'hug' }, f: { lena: 'cry', maya: 'cry' }, cam: hugCam, do: S2 => { /* mother kneels right in front of her girl and holds her */ const Ln = S2.cast.lena, My2 = S2.cast.maya; My2.x = O.x + 1.2; My2.z = O.z + 1.4; My2.ang = 0; Ln.x = O.x + 1.2; Ln.z = O.z + 1.95; Ln.ang = Math.PI; Ln.look = null; My2.look = null; } },
      { s: My + '(sobbing) He promised...', f: { maya: 'cry' }, cam: hugCam2 },
      { cam: { p: [O.x - 1.5, 2.0, O.z + 2.0], l: [dr.x, 1.3, dr.z], fov: 48 }, d: 1.6, m: { reyes: [dr.x, dr.z - 1.2] }, do: S2 => { sfx.door(); for (const k of ['lena', 'maya']) { S2.cast[k].look = 'reyes'; S2.cast[k].turn = true; } S2.cast.maya.x = O.x + 0.85; S2.cast.maya.z = O.z + 1.9; }, a: { lena: 'idle', maya: 'idle' }, f: { lena: 'cry', maya: 'cry' } },
      { s: Y + 'Lena. Maya. I\'m so sorry. I couldn\'t stop it.', f: { reyes: 'sad' }, on: 'reyes', shot: 'close' },
      { s: Y + 'Pack a bag. Sully will come here tonight. You two are staying at my place.', f: { reyes: 'determined' }, on: 'reyes', shot: 'close' },
      { s: L + '(crying) Why does it matter now? They\'re gone.', f: { lena: 'cry' }, on: 'lena', shot: 'close' },
      { s: Y + 'Because Moose would want you safe. Please. Trust me.', f: { reyes: 'sad' }, on: 'reyes', shot: 'close' },
      { cam: famCam, d: 1.2, do: () => fade(true) }] },
    () => { if (mission !== m) return; m23TVx.visible = false; setTimeout(() => { if (mission === m) m23Brief(m); }, 800); });
}
function m23Brief(m) { /* night: Reyes outside the hideout */
  state.clock = 1320; m23TVx.visible = false;
  const X = PLACES.m23.x, Z = PLACES.m23.z, Y = '<b>Officer Reyes:</b> ', D = '<b>Dispatch:</b> ';
  COP.pos.set(X, 0, Z); cam.tx = X; cam.tz = Z; story.lock = true; m.phase = 'brief';
  cinema({ mus: 'suspense', at: { x: X, z: Z }, wideAng: Math.PI + 0.4, wideR: 8, who: { 'Officer Reyes': 'reyes' }, hideCars: [],
    cast: { reyes: { x: X, z: Z, ang: -0.4, anim: 'phone' } },
    steps: [{ shot: 'wide', d: 1.4 },
      { s: D + '(radio) All units, be advised: Sully\'s cars were seen heading toward the old hideout.', f: { reyes: 'sad' }, on: 'reyes', shot: 'close' },
      { a: { reyes: 'idle' }, f: { reyes: 'sad' }, on: 'reyes', shot: 'ecu', d: 1.8 },
      { s: Y + 'Sully will come for Lena and Maya tonight. He thinks nobody is left to stop him. He\'ll find an empty house.', f: { reyes: 'determined' }, on: 'reyes', shot: 'low' },
      { s: Y + '(quietly) Let him come.', f: { reyes: 'smirk' }, on: 'reyes', shot: 'close', do: () => sfx.crash && sfx.crash() },
      { shot: 'wide', d: 1 }] },
    () => { if (mission !== m) return; m23Fight(m); say(['<b>Officer Reyes:</b> (whispering) Here they are. Right on time. Sully\'s men first.']); });
}
function m23Dark(on) { renderer.domElement.style.filter = on ? 'brightness(0.32) saturate(0.6) hue-rotate(15deg)' : ''; }
function m23Fight(m, retry) { /* checkpoint: Sully's men spread out around the hideout */
  checkpoint = 'm23fight'; m.phase = 'fight'; m.t = 0; story.lock = false; story.noCops = true; story.noBust = true; story.lockSwitch = true; story.allow = -1;
  for (const p of m.peds) if (peds.includes(p)) removePed(p); m.peds = [];
  if (retry) { COP.pos.set(PLACES.m23.x, 0, PLACES.m23.z); cam.tx = COP.pos.x; cam.tz = COP.pos.z; }
  setPlayer(COP); state.hp = 100; state.armor = 100; if (!state.weapons.pistol) state.weapons.pistol = { mag: 12, res: 48 }; state.weapons.pistol.res = Math.max(state.weapons.pistol.res, 48);
  for (const [x, z, melee] of M23.guards) { const g = thug(x, z, { melee, hp: melee ? 80 : 60, dmg: melee ? 7 : 4, look: pick(LOOKS.gang) }); g.state = 'guard'; g.noDrop = true; m.peds.push(g); }
  fade(false); if (retry) toast('Checkpoint', 'Take out Sully\'s men outside the hideout');
}
function m23Arrive(m) { /* Sully pulls up with two men. They jump Reyes, beat him down and drag him to the door */
  m.phase = 'cut'; story.lock = true; clearMarker(); if (player.car) enterExit(); for (const p of m.peds) if (peds.includes(p)) removePed(p); m.peds = [];
  const C = M23.car, v = new Vehicle('sedan', C.x, C.z, C.a, 'parked'); v.special = true; v.parts.paint && v.parts.paint.color.setHex(0x111114); m.objs.push(v); v.render();
  const D = HOME.out, S = '<b>Sully:</b> ', Y = '<b>Officer Reyes:</b> ', X = D.x, Z = D.z;
  const R0 = { x: X + 3, z: Z - 7 }, S1 = { x: X - 1.6, z: Z - 9.2 }, door = { x: X, z: Z - 1.1 };
  const dx = door.x - R0.x, dz = door.z - R0.z, dl = Math.hypot(dx, dz), ux = dx / dl, uz = dz / dl, px = uz, pz = -ux, away = Math.atan2(-ux, -uz);
  const H = k => ({ x: R0.x + ux * 0.95 + px * 0.36 * k, z: R0.z + uz * 0.95 + pz * 0.36 * k }), E = k => ({ x: door.x + px * 0.36 * k, z: door.z + pz * 0.36 * k });
  m23DragPath = { R0, door, ux, uz, px, pz, away, S1 };
  COP.pos.set(R0.x, 0, R0.z); cam.tx = X; cam.tz = Z - 6;
  const angTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), side = { p: [X + 7.5, 1.7, Z - 11.5], l: [R0.x - 0.8, 0.8, R0.z], fov: 46 }, low = { p: [R0.x + 1.6, 0.5, R0.z - 1.7], l: [R0.x - 1, 1.2, R0.z - 0.4], fov: 52 };
  cinema({ mus: 'villain', at: { x: R0.x - 1, z: R0.z - 1 }, wideAng: 0.9, wideR: 12, who: { Sully: 'sully', 'Officer Reyes': 'reyes' }, hideCars: [],
    cast: { sully: { x: C.x + 2, z: C.z + 2.2, ang: angTo(C, R0) }, g1: { x: C.x + 3.2, z: C.z + 1.6, ang: angTo(C, R0), look: 'kade' }, g2: { x: R0.x + 6, z: R0.z + 2.5, ang: angTo({ x: R0.x + 6, z: R0.z + 2.5 }, R0), look: 'kade' },
      reyes: { x: R0.x, z: R0.z, ang: angTo(R0, S1), look2: 'sully' } },
    steps: [{ shot: 'wide', d: 1.2, m: { sully: [S1.x, S1.z], g1: [S1.x - 1.2, S1.z + 1.1] } },
      { s: Y + 'Sully! Hands where I can see them. It\'s over.', a: { reyes: 'aim' }, f: { reyes: 'determined' }, on: 'reyes', shot: 'close' },
      { s: S + 'Over? Officer, it\'s over when I say it\'s over.', f: { sully: 'smirk' }, on: 'sully', shot: 'close', m: { g2: [R0.x + 0.75, R0.z + 0.45] } },
      { cam: side, d: 0.5, do: S2 => { S2.cast.g2.ang = angTo(S2.cast.g2, R0); } },
      { a: { g2: 'punch' }, cam: side, d: 0.32 },
      { a: { reyes: 'hit', g2: 'idle' }, f: { reyes: 'hurt' }, cam: side, d: 0.45 },
      { a: { reyes: 'fall' }, f: { reyes: 'hurt' }, cam: side, d: 0.8, m: { g1: [R0.x - 0.9, R0.z - 0.5, 3.5] } },
      { a: { reyes: 'down', g1: 'kick', g2: 'kick' }, f: { reyes: 'hurt' }, cam: side, d: 1.4, do: () => { sfx.punch(); setTimeout(() => sfx.punch(), 450); setTimeout(() => sfx.punch(), 900); } },
      { a: { g1: 'idle', g2: 'idle' }, s: S + 'The hero cop who ran all the way to Blackrock. Too late then. Too late now.', f: { sully: 'smirk' }, cam: low, m: { sully: [R0.x - 1.1, R0.z - 1.3] } },
      { s: Y + '(coughing) You... won\'t touch them...', f: { reyes: 'hurt' }, cam: { p: [R0.x + 2.7, 1.15, R0.z - 0.7], l: [R0.x + 1.3, 0.25, R0.z + 0.6], fov: 44 } }, /* his face on the ground */
      { s: S + 'Bring him. He can watch me tell Lena the news.', a: { sully: 'point' }, f: { sully: 'smirk' }, on: 'sully', shot: 'close' },
      { cam: { p: [X + 6.5, 3.2, Z - 10.5], l: [X + 1, 0.6, Z - 3.5], fov: 50 }, d: 0.3, do: S2 => { const c = S2.cast; c.g1.x = H(-1).x; c.g1.z = H(-1).z; c.g2.x = H(1).x; c.g2.z = H(1).z; c.g1.ang = c.g2.ang = away; c.reyes.ang = away; c.sully.anim = 'idle'; } },
      { cam: { p: [X + 6.5, 3.2, Z - 10.5], l: [X + 1, 0.6, Z - 3.5], fov: 50 }, m: { g1: [E(-1).x, E(-1).z, 1.15, true, 'drag'], g2: [E(1).x, E(1).z, 1.15, true, 'drag'], reyes: [door.x - ux * 0.95, door.z - uz * 0.95, 1.15, true, 'keep'], sully: [X - 0.3, Z - 0.5] } },
      { shot: 'wide', d: 0.6, do: () => fade(true) }] },
    () => { if (mission !== m) return; setTimeout(() => { if (mission === m) m23Inside(m); }, 700); });
}
let m23DragPath = null;
function m23Inside(m) { /* the dark room: Sully throws Reyes on the floor. Then the lights */
  const O = HOME.O, S = '<b>Sully:</b> ', M = '<b>Moose:</b> ', R = '<b>Rico:</b> ', Y = '<b>Officer Reyes:</b> ', P = (x, z) => ({ x: O.x + x, z: O.z + z }), angTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const su0 = P(0, 6.4), su = P(-2.0, 0.8), mo = P(-3.2, -3.6), ri = P(5.6, -2.8), ry = P(0, 3.4), g1e = P(-2.55, -2.7), g2e = P(4.7, -2.2);
  COP.pos.set(ry.x, 0, ry.z); cam.tx = O.x; cam.tz = O.z; m23Dark(true); fade(false);
  const darkCam = { p: [O.x - 2.6, 2.4, O.z + 7.2], l: [O.x - 0.4, 1.1, O.z + 1], fov: 50 }, roomCam = { p: [O.x - 6.2, 3.4, O.z + 6.8], l: [O.x + 0.6, 1.0, O.z - 1.2], fov: 54 };
  const floorCam = { p: [O.x + 1.6, 0.9, O.z + 1.4], l: [O.x - 0.3, 0.45, O.z + 3.6], fov: 50 };
  cinema({ mus: 'villain', at: { x: O.x, z: O.z }, wideAng: 0.3, wideR: 9, who: { Sully: 'sully', Moose: 'moose', Rico: 'rico', 'Officer Reyes': 'reyes' }, hideCars: [],
    cast: { sully: { x: su0.x - 0.8, z: su0.z - 0.6, ang: Math.PI }, g1: { x: O.x - 0.36, z: O.z + 5.3, ang: 0, look: 'kade' }, g2: { x: O.x + 0.36, z: O.z + 5.3, ang: 0, look: 'kade' },
      moose: { x: mo.x, z: mo.z, ang: angTo(mo, su), look: 'moosevet', look2: 'sully', expr: 'determined' }, rico: { x: ri.x, z: ri.z, ang: angTo(ri, su), look: 'ricoyoung', look2: 'sully', expr: 'smirk' },
      reyes: { x: O.x, z: O.z + 6.25, ang: 0, anim: 'down', expr: 'hurt' } },
    steps: [{ cam: darkCam, d: 0.2, do: S2 => { for (const k of ['moose', 'rico']) S2.cast[k].ch.root.visible = false; } },
      { cam: darkCam, m: { g1: [O.x - 0.36, O.z + 2.45, 1.2, true, 'drag'], g2: [O.x + 0.36, O.z + 2.45, 1.2, true, 'drag'], reyes: [ry.x, ry.z, 1.2, true, 'keep'], sully: [su.x, su.z] } },
      { s: S + 'Lena? Maya? Come out, come out. It\'s over.', a: { g1: 'idle', g2: 'idle' }, f: { sully: 'smirk' }, cam: darkCam },
      { s: S + 'Check the back. Make sure they\'re alone.', a: { sully: 'point' }, f: { sully: 'smirk' }, on: 'sully', shot: 'close', m: { g1: [g1e.x, g1e.z], g2: [g2e.x, g2e.z] } },
      { s: S + 'Moose is dead. Rico is dead. I watched the news myself. And your hero is on the floor. Nobody is coming to save you.', a: { sully: 'idle' }, f: { sully: 'smirk' }, cam: floorCam },
      { s: M + 'Nobody?', cam: darkCam, d: 1.2, do: S2 => { S2.cast.g1.ang = angTo(g1e, mo); S2.cast.g2.ang = angTo(g2e, ri); } },
      { cam: roomCam, d: 0.5, do: S2 => { m23Dark(false); sfx.door(); shake(0.1, 0.15); for (const k of ['moose', 'rico']) S2.cast[k].ch.root.visible = true; S2.cast.moose.ang = angTo(mo, g1e); S2.cast.rico.ang = angTo(ri, g2e); } },
      { a: { moose: 'punch', rico: 'kick' }, f: { moose: 'angry', rico: 'angry' }, cam: roomCam, d: 0.4 },
      { a: { g1: 'fall', g2: 'fall', moose: 'idle', rico: 'idle' }, cam: roomCam, d: 0.9, do: S2 => { sfx.punch(); shake(0.25, 0.2); S2.cast.sully.ang = angTo(su, mo); } },
      { a: { g1: 'down', g2: 'down' }, f: { sully: 'surprised', moose: 'determined', rico: 'smirk' }, on: 'sully', shot: 'close', d: 1.1, do: S2 => { S2.cast.moose.ang = angTo(mo, su); S2.cast.rico.ang = angTo(ri, su); } },
      { s: S + 'No... no, no. You\'re dead. I saw you die. HOW?!', a: { sully: 'hands' }, f: { sully: 'surprised' }, on: 'sully', shot: 'close' },
      { s: R + 'Surprise.', f: { rico: 'smirk' }, on: 'rico', shot: 'close' },
      { s: Y + '(coughing) You two took your sweet time.', a: { reyes: 'kneel' }, f: { reyes: 'hurt' }, cam: floorCam, do: S2 => { S2.cast.reyes.ang = angTo(ry, su); } },
      { s: R + 'You said wait for the lights, man.', f: { rico: 'smirk' }, on: 'rico', shot: 'close' },
      { s: Y + 'Evening, Sully.', a: { reyes: 'idle' }, f: { reyes: 'determined' }, on: 'reyes', shot: 'close', do: S2 => { S2.cast.sully.ang = angTo(su, ry); } },
      { s: S + 'Wait. Wait! I can pay you. All of you. Name your price!', a: { sully: 'kneel' }, f: { sully: 'surprised' }, on: 'sully', shot: 'two', to: 'moose', do: S2 => { S2.cast.sully.ang = angTo(su, mo); } },
      { s: M + 'Die with suspense.', a: { moose: 'aim' }, f: { moose: 'angry' }, cam: { p: [O.x - 1.3, 1.95, O.z + 2.6], l: [O.x - 3.2, 1.5, O.z - 3.6], fov: 34 } },
      { cam: roomCam, d: 0.35, do: () => { sfx.pistol(); shake(0.4, 0.3); fade(true); } },
      { cam: roomCam, d: 1.2 }] },
    () => { if (mission !== m) return; setTimeout(() => { if (mission === m) m23News(m); }, 1200); });
}
function m23News(m) { /* the morning after: the TV. Lena and Maya still don't know */
  const O = HOME.O, N = '<b>TV News:</b> ', M = '<b>Moose:</b> ', R = '<b>Rico:</b> ', Y = '<b>Officer Reyes:</b> ';
  m23Dark(false); m23TV.visible = true; fade(false); state.clock = 540;
  const tvCam = { p: [O.x + 2.0, 2.3, O.z - 3.0], l: [O.x + 1.2, 1.2, O.z + 3.4], fov: 58 };
  cinema({ mus: 'hope', at: { x: O.x + 1, z: O.z + 1 }, wideAng: 0.3, wideR: 9, who: { Moose: 'moose', Rico: 'rico', 'Officer Reyes': 'reyes' }, hideCars: [],
    cast: { moose: { x: O.x + 0.4, z: O.z + 1.2, ang: 0.3, look: 'moosevet', look2: null }, rico: { x: O.x + 2.6, z: O.z + 0.8, ang: -0.3, look: 'ricoyoung', look2: 'moose' }, reyes: { x: O.x + 1.5, z: O.z - 0.4, ang: 0, look2: 'moose' } },
    steps: [{ cam: tvCam, d: 1.4 },
      { s: N + 'Breaking news. Harbor City crime boss Sully was killed last night in a police encounter at the docks.', cam: tvCam },
      { s: N + 'Officer Reyes says Sully opened fire first. His network of crooked officers is now under investigation.', cam: tvCam },
      { s: M + 'Lena and Maya still think I\'m dead. They cried over me in front of that TV.', f: { moose: 'sad' }, on: 'moose', shot: 'close', do: S2 => { S2.cast.moose.ang = Math.PI - 0.4; } },
      { s: Y + 'They\'re safe at my place. Go to them, Moose. Tell them everything.', f: { reyes: 'happy' }, on: 'reyes', shot: 'close' },
      { s: R + 'Tell them the part where I flew. That\'s the best part.', f: { rico: 'smirk' }, on: 'rico', shot: 'close' },
      { s: M + 'I\'ll tell them all of it. From the very beginning.', f: { moose: 'happy' }, on: 'moose', shot: 'close' },
      { shot: 'wide', d: 1.4, do: () => fade(true) }] },
    () => { if (mission !== m) return; setTimeout(() => { if (mission === m) { m23TV.visible = false; pass(); fade(false); } }, 900); });
}
function m23Leave(m) {
  resetStory(); clearMarker(); m23Dark(false); m23TV.visible = false; m23TVx.visible = false; rowHi(false);
  for (const p of m.peds || []) if (peds.includes(p)) removePed(p); m.peds = [];
  for (const v of m.objs || []) if (vehicles.includes(v)) { if (v === player.car) { player.car = null; player.setVisible(true); } v.remove(); } m.objs = [];
  if (player.pos.x > 250) { player.pos.set(HOME.out.x, 0, HOME.out.z - 1); cam.tx = player.pos.x; cam.tz = player.pos.z; }
}
MISSIONS.push({
  title: 'Mission 23: Lights On', reward: 0, retry: true, trigger: 'm23', only: 2, ready: () => !!state.verdict,
  start(m) {
    m.objs = []; m.peds = []; m.t = 0; resetStory(); story.noCops = true; story.noBust = true; story.lockSwitch = true; story.allow = -1; state.heat = 0;
    BIG.hidden = true; SMALL.hidden = true; COP.hidden = false; COP.car = null; setPlayer(COP); state.hp = 100; state.clock = Math.max(state.clock % 1440, 1320); /* night */
    if (checkpoint === 'm23fight') return m23Fight(m, true);
    m23Run(m);
  },
  tick(m, dt) {
    m.t += dt;
    switch (m.phase) {
      case 'brief': case 'cut': m.obj = '...'; break;
      case 'run': { const Dr = ISLE.door; m.obj = 'Run to <span class="hl">Block D</span> before dawn. Sprint!'; setMarker(Dr.x, Dr.z + 2, 1.6, 0xff5a3a);
        if (dist2(player.pos, { x: Dr.x, z: Dr.z + 2 }) < 4.5) m23Exec(m); break; }
      case 'fight': { const left = m.peds.filter(p => peds.includes(p) && !p.down).length;
        m.obj = `Take out Sully's men around the hideout before Sully arrives. Men left: <span class="hl">${left}</span>`; clearMarker();
        if (left === 0) { m.waitT = (m.waitT || 0) + dt; if (m.waitT > 1.5) { m.waitT = 0; m23Arrive(m); } }
        break; }
    }
  },
  done(m) { checkpoint = null; m23Leave(m); state.sullyDead = true; state.taken = false; state.ricoTaken = false; BIG.hidden = false; SMALL.hidden = false;
    BIG.pos.set(HOME.out.x - 1.5, 0, HOME.out.z - 1.5); SMALL.pos.set(HOME.out.x + 1.5, 0, HOME.out.z - 1.5); save();
    toast('Moose and Rico are alive', 'Mission 24: drive to Lena and Maya and tell them how. Moose and Rico can be played again'); },
  cleanup(m) { m23Leave(m); },
});
// ---- mission 24: Rewind (three nights ago, on death row)
PLACES.m24 = { x: 81, z: 140.4 }; /* outside the old hideout, where Moose tells Maya the story */
const ROW_O = { x: 540, z: 330 }, ROW_CX = [-11, -6.6, -2.2, 2.2, 6.6]; /* death row: cells for Voss, Moose, Rico, Tank and Cross */
const rowIn = (() => { /* Harbor Prison death row, out in the far corner like the other interiors */
  const O = ROW_O, g = new THREE.Group(); scene.add(g); const mat = c => new THREE.MeshLambertMaterial({ color: c });
  const voidM = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshBasicMaterial({ color: 0x0b0c10 })); voidM.rotation.x = -Math.PI / 2; voidM.position.set(O.x, 0.004, O.z); g.add(voidM);
  const conc = (() => { const c = canvas(128, 128), x = c.getContext('2d'); noiseFill(x, 128, 128, '#6a6c6e', 0.14); x.strokeStyle = '#55575a'; x.strokeRect(0, 0, 128, 128); return ctex(c, 8, 5); })();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), new THREE.MeshLambertMaterial({ map: conc })); floor.rotation.x = -Math.PI / 2; floor.position.set(O.x, 0.02, O.z); g.add(floor);
  const box = (x, z, w, d, h, c, solid = true, y = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(O.x + x, y + h / 2, O.z + z); g.add(m); if (solid) addBox(O.x + x, O.z + z, w, d, h + y); return m; };
  box(0, -10, 30, 0.5, 5, 0x8a8478); box(-15, 0, 0.5, 20, 5, 0x8a8478); box(15, 0, 0.5, 20, 0.8, 0x6a665e); box(0, 10, 30, 0.5, 0.8, 0x6a665e); /* walls: low on the camera side */
  box(-14.1, -8, 1.8, 4, 3.2, 0x7a7468);
  for (const x of [-13.2, -8.8, -4.4, 0, 4.4, 8.8]) box(x, -8, 0.3, 4, 3.2, 0x7a7468); /* the walls between the cells */
  box(0, -8, 26.4, 4, 0.12, 0x5a564e, false, 3.2); /* the cell roof */
  const barsM = mat(0x2a2a2e), cellBox = [];
  ROW_CX.forEach((cx, i) => {
    for (let k = 0; k < 8; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.1, 0.08), barsM); b.position.set(O.x + cx - 1.93 + k * 0.55, 1.55, O.z - 6); g.add(b); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 0.12), barsM); top.position.set(O.x + cx, 2.2, O.z - 6); g.add(top);
    addBox(O.x + cx, O.z - 6, 4.4, 0.3, 3); cellBox.push(boxes[boxes.length - 1]);
    box(cx - 0.6, -9.2, 3, 1.1, 0.5, 0x5a5048, false); box(cx + 1.6, -9.4, 0.6, 0.6, 0.5, 0xd8d8d8, false); /* bunk and toilet */
  });
  for (const x of [-6, 2]) { box(x, 2, 3, 1.4, 0.85, 0x7a7e84); box(x, 0.8, 3, 0.4, 0.45, 0x6a6e74, false); box(x, 3.2, 3, 0.4, 0.45, 0x6a6e74, false); } /* steel tables in the day room */
  box(12, -7.4, 3.2, 1.2, 1.1, 0x4a3a2a); /* guard desk */
  const door = box(14.7, 5, 0.12, 2.4, 2.6, 0x3a3e44, false);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.2), new THREE.MeshBasicMaterial({ map: signTex('DEATH ROW', '#ff5a3a'), transparent: true })); sign.position.set(O.x, 4.2, O.z - 9.72); g.add(sign);
  const ex = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.5), new THREE.MeshBasicMaterial({ map: signTex('EXIT', '#6aff8a'), transparent: true })); ex.position.set(O.x + 14.62, 3.0, O.z + 5); ex.rotation.y = -Math.PI / 2; g.add(ex);
  const light = new THREE.PointLight(0xfff0d0, 0.8, 34); light.position.set(O.x, 4.6, O.z); g.add(light);
  const hi = new THREE.Group(); g.add(hi); hi.visible = false; /* tall south and east walls, only for cutscenes (the game camera looks over them) */
  for (const [x, z, w, d] of [[0, 10, 30, 0.5], [15, 0, 0.5, 20]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 5, d), mat(0x8a8478)); m.position.set(O.x + x, 2.5, O.z + z); hi.add(m); }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(30.5, 20.5), mat(0x55524c)); ceil.rotation.x = Math.PI / 2; ceil.position.set(O.x, 5, O.z); hi.add(ceil);
  return { g, hi, cellBox, door, cell: i => ({ x: O.x + ROW_CX[i], z: O.z - 7.4 }), front: i => ({ x: O.x + ROW_CX[i], z: O.z - 5.2 }) };
})();
function rowCells(open) { for (const b of rowIn.cellBox) { const i = boxes.indexOf(b); if (open && i >= 0) boxes.splice(i, 1); else if (!open && i < 0) boxes.push(b); } }
function rowHi(on) { rowIn.hi.visible = on; }
function m24Red(on) { renderer.domElement.style.filter = on ? 'brightness(0.62) sepia(0.5) hue-rotate(-28deg) saturate(1.8)' : ''; }
let m24TankLk = null;
function m24Tank(m, x, z, hp, name = 'Tank') { const g = thug(x, z, { melee: true, hp, dmg: 5, look: name === 'Brick' ? (m24BrickLk || (m24BrickLk = look({ hue: 0.08, sat: 1.0, val: 0.5 }, 'moose'))) : (m24TankLk || (m24TankLk = look({ hue: 0.03, sat: 1.25, val: 0.62 }, 'moose'))), name }); g.voice = 'wrestler'; g.wrestler = true; g.speed = 3.0; m.peds.push(g); return g; }
const M24_WHO = { Moose: 'moose', Rico: 'rico', Tank: 'tank', Cross: 'cross', Voss: 'voss', Guard: 'guard', 'Officer Reyes': 'reyes', Sully: 'sully', Brick: 'brick', 'Crooked guard': 'crooked', Maya: 'maya', Lena: 'lena' };
function m24Gear(m) { /* prison orange and no weapons, until the mission ends */
  if (!m.savedW) { m.savedW = BIG.weapons; m.savedC = BIG.cur; m.savedRW = SMALL.weapons; m.savedRC = SMALL.cur; }
  BIG.weapons = {}; BIG.cur = 'fists'; SMALL.weapons = {}; SMALL.cur = 'fists'; setLook(BIG, outfitLook('moose', 'orange')); setLook(SMALL, outfitLook('rico', 'orange'));
  for (const c of crew) { c.car = null; c.standUp(); c.hp = 100; } COP.hidden = true; BIG.hidden = false; SMALL.hidden = false; if (player !== BIG) setPlayer(BIG); else loadCur(); state.hp = 100; state.armor = 0;
}
function m24Intro(m) { /* the first night on Blackrock */
  const O = ROW_O, M = '<b>Moose:</b> ', R = '<b>Rico:</b> ', V = '<b>Voss:</b> ', G = '<b>Guard:</b> ', c = rowIn.cell, mo = c(1), ri = c(2), vo = c(0);
  m.phase = 'cut'; story.lock = true; rowCells(false); rowHi(true); state.clock = 1350; m24Gear(m); COP.hidden = true;
  BIG.pos.set(mo.x, 0, mo.z); SMALL.pos.set(ri.x, 0, ri.z); cam.tx = O.x; cam.tz = O.z; fade(false);
  big('BLACKROCK ISLAND', 'passed', 'Three nights ago. Death row.', 2.6);
  const hall = { p: [O.x - 0.4, 3.0, O.z + 7], l: [O.x - 0.4, 1.6, O.z - 7], fov: 50 }, cc = (i, y = 1.7, f = 32) => ({ p: [O.x + ROW_CX[i] + (i === 2 ? 0.14 : 0), y + 0.2, O.z - 3.3], l: [O.x + ROW_CX[i], y, O.z - 6.6], fov: f });
  cinema({ mus: 'suspense', at: { x: O.x, z: O.z - 4 }, wideAng: 0, wideR: 10, who: M24_WHO, hideCars: [],
    cast: { moose: { x: mo.x, z: O.z - 6.5, ang: -0.25 }, rico: { x: ri.x, z: O.z - 6.5, ang: -0.2 }, voss: { x: vo.x, z: O.z - 6.5, ang: 0.3, look: 'vossjail' }, guard: { x: O.x + 4, z: O.z - 2.5, ang: Math.PI, look: 'guard' } },
    steps: [{ cam: hall, d: 2.4 },
      { s: G + 'Lights out in ten. Enjoy your last nights, boys.', f: { guard: 'smirk' }, on: 'guard', shot: 'close', m: { guard: [O.x + 12, O.z - 2.5] } },
      { s: V + 'Psst. Big man. They say you took the fall for the Fifth Street job.', a: { voss: 'talk' }, f: { voss: 'smirk' }, cam: cc(0, 1.6) },
      { s: M + 'I never robbed anything.', a: { voss: 'idle' }, f: { moose: 'angry' }, cam: cc(1) },
      { s: V + 'Nobody in here did.', f: { voss: 'smirk' }, cam: cc(0, 1.6, 28) },
      { s: R + '(whispering) Reyes will come for us, right?', f: { rico: 'worried' }, cam: cc(2, 1.3) },
      { s: M + 'He got my note. He\'ll come.', f: { moose: 'determined' }, cam: cc(1, 1.7, 28) },
      { cam: hall, d: 1.2, do: () => fade(true) }] },
    () => { if (mission !== m) return; setTimeout(() => { if (mission === m) m24Yard(m); }, 800); });
}
let m24InLk = null, m24BrickLk = null;
function m24Inmate(m, x, z, o = {}) { const lk = m24InLk || (m24InLk = [look({ hue: 0.07, sat: 1.35, val: 1.0 }, 'civa'), look({ hue: 0.06, sat: 1.3, val: 0.9 }, 'civb')]);
  const g = thug(x, z, { melee: true, hp: o.hp || 60, dmg: o.dmg || 4, look: o.look || pick(lk), name: o.name || 'Inmate' }); g.speed = 3.1; m.peds.push(g); return g; }
function m24Clear(m) { for (const p of m.peds) if (peds.includes(p)) removePed(p); m.peds = []; for (const c of m.cones || []) scene.remove(c); m.cones = []; m.guards = []; }
function m24YardGate() { /* the yard gate is shut during the fight: an invisible wall across the gap in the east wall */ for (const c of [BIG, SMALL]) if (c.pos.x > 573.4 && c.pos.z > -156 && c.pos.z < -144) c.pos.x = 573.4; }
function m24Yard(m, retry) { /* checkpoint: the yard on Blackrock, in daylight */
  checkpoint = 'm24yard'; m.phase = 'yard'; m.t = 0; story.lock = false; story.noCops = true; story.noBust = true; story.lockSwitch = true; story.deny = [1, 2]; story.allow = -1; story.onF = null;
  m24Clear(m); rowCells(false); rowHi(false); m24Red(false); state.clock = 720; m24Gear(m);
  BIG.pos.set(522, 0, -140); BIG.angle = Math.PI / 2; SMALL.pos.set(548, 0, -122); SMALL.angle = Math.PI; cam.tx = BIG.pos.x; cam.tz = BIG.pos.z; story.zoom = 22;
  for (const [x, z] of [[540, -150], [544, -138], [536, -128], [550, -146], [532, -158]]) m24Inmate(m, x, z);
  fade(false); if (retry) toast('Checkpoint', 'The yard on Blackrock');
  say(['<b>Brick:</b> (shouting) Hey, Fifth Street! My boys want to say hello!', '<b>Rico:</b> Five of them, Moose! Watch your back!']);
}
function m24AfterYard(m) { /* Brick on the ground in the yard */
  m.phase = 'cut'; story.lock = true; clearMarker(); m24Clear(m);
  const M = '<b>Moose:</b> ', G = '<b>Guard:</b> ', X = 535, Z = -140, mo = { x: X - 0.2, z: Z };
  BIG.pos.set(mo.x, 0, mo.z); cam.tx = X; cam.tz = Z;
  const twoCam = { p: [X + 0.5, 2.5, Z + 4.8], l: [X + 0.5, 1.0, Z], fov: 44 };
  cinema({ mus: 'suspense', at: { x: X, z: Z }, wideAng: 0, wideR: 9, who: M24_WHO, hideCars: [],
    cast: { moose: { x: mo.x, z: mo.z, ang: Math.PI / 2, expr: 'angry' }, brick: { x: X + 1.3, z: Z, ang: -Math.PI / 2, anim: 'down', look: 'brick' }, rico: { x: X + 9, z: Z + 12, ang: -2.4, look2: 'moose', expr: 'happy' }, guard: { x: X + 14, z: Z - 6, ang: -1.2, look: 'guard' } },
    steps: [{ cam: twoCam, d: 1.4 },
      { s: M + 'Anybody else?', a: { moose: 'point' }, f: { moose: 'angry' }, cam: twoCam },
      { s: G + 'Break it up! Back in your cells, all of you!', a: { moose: 'idle' }, f: { guard: 'angry' }, on: 'guard', shot: 'close', m: { guard: [X + 4, Z - 2] } },
      { shot: 'wide', d: 1.1, do: () => fade(true) }] },
    () => { if (mission !== m) return; setTimeout(() => { if (mission === m) m24Dock(m); }, 800); });
}
let m24Y = null;
function m24Yacht() { /* Sully's yacht: 28 m, white, two decks, sitting low in the water, a lifeboat to hide in */
  if (m24Y) return m24Y;
  const g = new THREE.Group(), M = c => new THREE.MeshLambertMaterial({ color: c });
  const box = (w, h, d, c, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c)); o.position.set(x, y, z); g.add(o); return o; };
  const s = new THREE.Shape(); s.moveTo(-13, -3.2); s.lineTo(8, -3.2); s.quadraticCurveTo(13, -2.7, 15, 0); s.quadraticCurveTo(13, 2.7, 8, 3.2); s.lineTo(-13, 3.2); s.lineTo(-13, -3.2);
  const hg = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false }); hg.rotateX(-Math.PI / 2); g.add(new THREE.Mesh(hg, M(0xf4f4f6)));
  const bg = new THREE.ExtrudeGeometry(s, { depth: 1.95, bevelEnabled: false }); bg.rotateX(-Math.PI / 2); const bot = new THREE.Mesh(bg, M(0x15233a)); bot.scale.set(1.006, 1, 1.012); g.add(bot); /* dark hull below the stripe */
  const dg = new THREE.ShapeGeometry(s); dg.rotateX(-Math.PI / 2); const deck = new THREE.Mesh(dg, M(0x9a6a3a)); deck.scale.set(0.97, 1, 0.92); deck.position.y = 3.01; g.add(deck);
  for (const z of [-3.22, 3.22]) { box(21, 0.3, 0.06, 0xc8a040, -2.5, 2.2, z); box(21, 0.07, 0.07, 0xdadada, -2.5, 3.9, z * 0.93); for (let x = -12; x <= 8; x += 2.5) box(0.07, 0.9, 0.07, 0xdadada, x, 3.45, z * 0.93); }
  box(14, 2.4, 5.2, 0xffffff, -2, 4.2, 0); box(14.1, 0.8, 5.3, 0x14202c, -2, 4.5, 0);
  const ws = box(1.6, 2.2, 5.0, 0x14202c, 5.3, 4.1, 0); ws.rotation.z = 0.6; /* raked windscreen */
  box(8.5, 2.0, 4.4, 0xffffff, -3, 6.4, 0); box(8.6, 0.7, 4.5, 0x14202c, -3, 6.6, 0); box(6.4, 0.18, 5.0, 0xffffff, -3.6, 7.5, 0);
  box(0.16, 1.6, 0.16, 0xdddddd, -3.4, 8.4, 0); const rd = box(1.4, 0.1, 0.3, 0xdddddd, -3.4, 9.1, 0); rd.rotation.y = 0.4; /* radar arch */
  for (const z of [-1.2, 1.2]) box(1.8, 0.35, 0.8, 0xf0e6d2, -11.6, 3.2, z); /* sun loungers on the aft deck */
  box(3.4, 0.9, 1.5, 0xff7a1a, -10, 3.5, 2.1); box(1.8, 0.3, 1.36, 0xe86a10, -9.4, 4.08, 2.1); /* the lifeboat; the back half of its cover is open */
  const c = canvas(512, 64), x = c.getContext('2d'); x.fillStyle = '#f4f4f6'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#1a3a8a'; x.font = 'bold 44px Georgia'; x.textAlign = 'center'; x.fillText("SULLY'S PRIDE", 256, 48);
  const nm = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.62), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) })); nm.position.set(-13.02, 2.55, 0); nm.rotation.y = -Math.PI / 2; g.add(nm);
  const gw = new THREE.Group(); gw.position.set(3, 2.42, -5.0); gw.rotation.x = -0.314; g.add(gw); g.gangway = gw; /* a boarding bridge from the pier up to the deck */
  const gb = (w, h, d, c, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c)); o.position.set(x, y, z); gw.add(o); return o; };
  gb(1.3, 0.12, 3.9, 0x8a8a8e, 0, 0, 0); for (const sx of [-0.62, 0.62]) { gb(0.05, 0.05, 3.9, 0xdadada, sx, 0.95, 0); for (const z of [-1.8, 0, 1.8]) gb(0.05, 0.95, 0.05, 0xdadada, sx, 0.48, z); }
  box(1.1, 1.95, 0.08, 0x2a1e14, 3, 4.0, -2.62); box(1.3, 0.1, 0.1, 0xc8a040, 3, 5.0, -2.64); box(0.1, 0.1, 0.1, 0xc8a040, 3.4, 3.9, -2.68); /* the cabin door, opposite the bridge */
  box(1.2, 0.08, 0.02, 0xc8a040, 3, 3.02, -2.66);
  scene.add(g); g.visible = false; return (m24Y = g);
}
const M24_DOCK = { x: PIER.x + PIER.hw + 6.2, z: 226, way: { x: PIER.x + 0.6, z: 223 } }; /* the yacht moored in the water beside the marina pier; way = the foot of the bridge, on the pier */
let m24Sail = null;
function m24YachtAt(where) { clearInterval(m24Sail); const g = m24Yacht(); g.visible = true; g.gangway.visible = where !== 'sea';
  if (where === 'city') { g.position.set(M24_DOCK.x, -1.8, M24_DOCK.z); g.rotation.y = Math.PI / 2; }
  else { g.position.set(ISLE.x0 - 6.2, -1.8, ISLE.dock.z + 18); g.rotation.y = -Math.PI / 2; }
  return g; }
function m24L(lx, lz) { const g = m24Yacht(), t = g.rotation.y; return { x: g.position.x + lx * Math.cos(t) + lz * Math.sin(t), z: g.position.z - lx * Math.sin(t) + lz * Math.cos(t) }; } /* a spot on the yacht, in world space */
function m24Dock(m, retry) { /* checkpoint: the morning of the visit. Reyes sneaks onto Sully's yacht at the south quay */
  checkpoint = 'm24dock'; m.phase = 'dock'; m.t = 0; story.lock = false; story.noCops = true; story.noBust = true; story.lockSwitch = true; story.deny = [0, 1]; story.allow = -1;
  m24Clear(m); m24Red(false); rowHi(false); state.clock = 560; m24Gear(m); m24YachtAt('city');
  BIG.hidden = true; SMALL.hidden = true; COP.hidden = false; COP.car = null; COP.standUp(); setPlayer(COP); state.hp = 100; state.cur = 'fists';
  COP.pos.set(76, 0, 188); COP.angle = -Math.PI / 2; cam.tx = COP.pos.x; cam.tz = COP.pos.z; story.zoom = 26;
  for (const r of [[[28, 201], [58, 201]], [[42, 206], [42, 221]], [[52, 192], [32, 192]], [[62, 186], [62, 202]], [[22, 186], [22, 200]]]) {
    const route = r.map(([x, z]) => ({ x, z })), g = spawnPed('gang', route[0].x, route[0].z, pick(LOOKS.gang)); g.name = 'Sully\'s man'; g.state = 'idle'; g.route = route; g.ri = 0; g.wait = rand(0.5, 2); g.sus = 0; g.noDrop = true; g.range = 7; g.spotMsg = 'Sully\'s men spotted Reyes on the quay.'; g.cone = m24Cone(m, 7); m.guards.push(g); m.peds.push(g); }
  story.onF = m24Takedown(m); fade(false);
  toast(retry ? 'Checkpoint' : 'The south quay, that morning', 'Sully\'s yacht is moored at the marina pier. Get across the bridge unseen and hide aboard. K = crouch: walking or running near a guard makes noise');
  say(['<b>Officer Reyes:</b> (quietly) Sully\'s yacht. Nobody searches the boss\'s boat. Hold on, big guy.']);
}
function m24Board(m) { /* Reyes slips over the bridge while the guards look away and hides in the lifeboat; Sully, Tank and Cross go aboard through the cabin door; the yacht sails */
  m.phase = 'cut'; story.lock = true; story.onF = null; clearMarker(); m24Clear(m);
  const Wy = M24_DOCK.way, S = '<b>Sully:</b> ', T = '<b>Tank:</b> ', C = '<b>Cross:</b> ', Y = '<b>Officer Reyes:</b> ', g = m24YachtAt('city'), DY = -1.8 + 3.01, L = m24L;
  COP.hidden = true; cam.tx = Wy.x; cam.tz = Wy.z; fade(false);
  const top = L(3, -2.9), walk = L(-9.6, -2.9), inb = L(-10.9, 2.1), door = L(3, -2.3), mid = L(-2, -6), lbAim = L(-10, 0);
  const sneak = { p: [Wy.x - 1.2, 2.0, Wy.z - 9], l: [Wy.x + 2, 1.0, Wy.z + 1], fov: 50 }, deckCam = { p: [mid.x, 4.6, mid.z], l: [lbAim.x, 1.6, lbAim.z], fov: 52 };
  const quay = { p: [Wy.x - 1.5, 3.2, Wy.z - 13], l: [M24_DOCK.x, 1.6, Wy.z + 2], fov: 52 }, sCam = { p: [Wy.x + 1.8, 1.75, Wy.z - 1.4], l: [Wy.x, 1.55, Wy.z], fov: 44 };
  const hide = { p: [inb.x - 2.6, 2.7, inb.z + 0.3], l: [inb.x, 2.3, inb.z], fov: 40 }, sea = { p: [Wy.x - 1, 3.5, Wy.z - 12], l: [M24_DOCK.x, 2.5, Wy.z + 14], fov: 50 };
  const onDeck = (S2, k, p) => { const r = S2.cast[k]; r.x = p.x; r.z = p.z; r.ch.root.position.y = DY; r.y = DY; };
  cinema({ mus: 'villain', at: { x: Wy.x, z: Wy.z - 4 }, wideAng: 3.5, wideR: 14, who: { Sully: 'sully', Tank: 'tank', Cross: 'cross', 'Officer Reyes': 'reyes' }, hideCars: [],
    cast: { reyes: { x: Wy.x + 0.4, z: Wy.z - 6, ang: 0, anim: 'kneel', expr: 'determined', look2: null }, guard: { x: Wy.x - 0.4, z: Wy.z - 14, ang: Math.PI, look: 'kade', look2: null },
      sully: { x: Wy.x - 0.6, z: Wy.z - 24, ang: 0, look2: null }, tank: { x: Wy.x + 0.6, z: Wy.z - 25.2, ang: 0, look: 'tankplain', look2: null }, cross: { x: Wy.x - 0.6, z: Wy.z - 26.4, ang: 0, look: 'kane', look2: null } },
    steps: [{ cam: sneak, d: 1.2 },
      { cam: sneak, d: 1.8, m: { reyes: [Wy.x, Wy.z] }, do: S2 => { S2.cast.reyes.anim = 'idle'; } },
      { cam: deckCam, d: 2.4, do: S2 => onDeck(S2, 'reyes', top), m: { reyes: [walk.x, walk.z] } },
      { cam: deckCam, d: 0.9, do: S2 => { sfx.door(); S2.cast.reyes.ch.root.visible = false; } },
      { cam: quay, d: 3.0, m: { sully: [Wy.x, Wy.z - 1.2], tank: [Wy.x + 0.6, Wy.z - 2.6], cross: [Wy.x - 0.6, Wy.z - 2.6] } },
      { s: S + 'Cast off. I want to be on Blackrock by four. I want to see the ox\'s face.', a: { sully: 'point' }, f: { sully: 'smirk' }, cam: sCam, do: S2 => { const q = S2.cast.sully; q.x = Wy.x; q.z = Wy.z; q.ang = Math.PI / 2; } },
      { s: T + 'Two years I let him wear my crimes. Today I watch him pay for them.', f: { tank: 'smirk' }, on: 'tank', shot: 'close' },
      { s: C + 'And I bring the camera.', f: { cross: 'smirk' }, on: 'cross', shot: 'close' },
      { cam: deckCam, d: 1.8, do: S2 => { onDeck(S2, 'sully', top); onDeck(S2, 'tank', L(4.2, -2.9)); onDeck(S2, 'cross', L(1.8, -2.9)); }, m: { sully: [door.x, door.z], tank: [door.x, door.z], cross: [door.x, door.z] } },
      { cam: deckCam, d: 0.5, do: S2 => { sfx.door(); for (const k of ['sully', 'tank', 'cross']) S2.cast[k].ch.root.visible = false; } },
      { s: Y + '(whispering) Enjoy the ride, gentlemen.', f: { reyes: 'determined' }, cam: hide, do: S2 => { const r = S2.cast.reyes; r.x = inb.x; r.z = inb.z; r.ang = -Math.PI / 2; r.anim = 'kneel'; r.ch.root.position.y = 1.25; r.y = 1.25; r.ch.root.visible = true; } },
      { cam: sea, d: 3.2, do: S2 => { for (const k of ['reyes', 'guard']) S2.cast[k].ch.root.visible = false; g.gangway.visible = false;
          let t = 0; clearInterval(m24Sail); m24Sail = setInterval(() => { t += 0.03; g.position.z += t * 0.25; if (t > 3.2 || mission !== m) clearInterval(m24Sail); }, 30); } },
      { cam: sea, d: 0.8, do: () => fade(true) }] },
    () => { if (mission !== m) return; setTimeout(() => { if (mission === m) m24Visit(m); }, 700); });
}
function m24Visit(m) { /* the next afternoon: Sully's boat brings Sully, Cross and Tank. And a stowaway */
  m.phase = 'cut'; story.lock = true; rowHi(false); state.clock = 960; m24Clear(m);
  const D = ISLE.dock, S = '<b>Sully:</b> ', Y = '<b>Officer Reyes:</b> ', G = '<b>Guard:</b> ', T = '<b>Tank:</b> ';
  m24YachtAt('isle'); const ft = m24L(3, -7.6), gx = ft.x, gz = ft.z, lb = m24L(-10.9, 2.1), rx = lb.x, rz = lb.z, P = { x: gx + 2, z: gz };
  COP.hidden = true; BIG.pos.set(ROW_O.x, 0, ROW_O.z); SMALL.pos.set(ROW_O.x, 0, ROW_O.z); cam.tx = P.x; cam.tz = P.z; fade(false);
  const dockCam = { p: [P.x + 12, 4.0, P.z + 12], l: [P.x - 6, 2.0, P.z - 3], fov: 52 }, hideCam = { p: [rx + 2.6, 2.7, rz - 0.3], l: [rx, 2.3, rz], fov: 40 };
  cinema({ mus: 'villain', at: { x: P.x, z: P.z }, wideAng: 0.8, wideR: 12, who: M24_WHO, hideCars: [],
    cast: { sully: { x: gx + 0.4, z: gz, ang: Math.PI / 2, look2: 'guard' }, tank: { x: gx - 0.6, z: gz - 1.0, ang: Math.PI / 2, look: 'tankplain' }, cross: { x: gx - 0.6, z: gz + 1.0, ang: Math.PI / 2, look: 'kane' },
      guard: { x: P.x + 5, z: P.z - 1, ang: -Math.PI / 2, look: 'guard', look2: 'sully' }, reyes: { x: rx, z: rz, y: 1.25, ang: Math.PI / 2, anim: 'kneel', expr: 'determined' } },
    steps: [{ cam: dockCam, d: 0.05, do: S2 => { S2.cast.reyes.ch.root.visible = false; } }, { cam: dockCam, d: 1.6, m: { sully: [P.x + 1, P.z], tank: [P.x, P.z + 1.3], cross: [P.x, P.z - 1.3] } },
      { s: G + 'Mister Sully. The two prisoners are in Block D, like you asked.', f: { guard: 'neutral' }, on: 'guard', shot: 'close' },
      { s: S + 'Good. I want to see their faces one last time. Lead the way.', a: { sully: 'point' }, f: { sully: 'smirk' }, cam: { p: [P.x + 3, 1.75, P.z + 1.0], l: [P.x + 1, 1.55, P.z], fov: 42 } },
      { s: T + 'I\'ve waited years for this.', f: { tank: 'smirk' }, cam: { p: [P.x + 2.3, 1.8, P.z + 2.6], l: [P.x, 1.65, P.z + 1.3], fov: 42 } },
      { cam: dockCam, d: 2.2, m: { sully: [P.x + 16, P.z - 8], tank: [P.x + 15, P.z - 6.6], cross: [P.x + 15, P.z - 9.4], guard: [P.x + 17, P.z - 9] } },
      { s: Y + '(whispering) Blackrock. Now I wait for dark.', f: { reyes: 'determined' }, cam: hideCam, do: S2 => { S2.cast.reyes.ch.root.visible = true; } },
      { cam: hideCam, d: 0.8, do: () => fade(true) }] },
    () => { if (mission !== m) return; setTimeout(() => { if (mission === m) m24Taunt(m); }, 700); });
}
function m24Taunt(m) { /* Block D: Sully, Cross and Tank at the bars */
  const O = ROW_O, M = '<b>Moose:</b> ', R = '<b>Rico:</b> ', C = '<b>Cross:</b> ', T = '<b>Tank:</b> ', S = '<b>Sully:</b> ', c = rowIn.cell, mo = c(1), ri = c(2), vo = c(0);
  rowHi(true); rowCells(false); state.clock = 990; cam.tx = O.x; cam.tz = O.z; fade(false);
  const cc = (i, y = 1.7, f = 32) => ({ p: [O.x + ROW_CX[i] - 0.9, y + 0.2, O.z - 3.3], l: [O.x + ROW_CX[i] - 0.25, y, O.z - 6.6], fov: f });
  const VZ = O.z - 4.9, out = (cx, x, y = 1.65, f = 40) => ({ p: [cx, 1.9, O.z - 6.9], l: [x, y, VZ], fov: f }); /* from the side of a cell, through the bars, at a visitor */
  const hall = { p: [O.x - 2, 3.0, O.z + 7], l: [O.x - 3, 1.6, O.z - 7], fov: 50 };
  const ty = mo.x + 0.5, cx = ri.x + 0.4, sx = O.x - 4.4;
  cinema({ mus: 'villain', at: { x: O.x - 4, z: O.z - 3 }, wideAng: 0, wideR: 10, who: M24_WHO, hideCars: [],
    cast: { moose: { x: mo.x, z: O.z - 6.5, ang: 0 }, rico: { x: ri.x, z: O.z - 6.5, ang: 0 }, voss: { x: vo.x, z: vo.z - 1.2, ang: 0, look: 'vossjail', anim: 'sit' },
      sully: { x: O.x + 12, z: O.z + 4, ang: -2.4 }, tank: { x: O.x + 13, z: O.z + 5, ang: -2.4, look: 'tankplain' }, cross: { x: O.x + 12, z: O.z + 6, ang: -2.4, look: 'kane' } },
    steps: [{ cam: hall, d: 2.0, m: { sully: [sx, O.z - 4.4], tank: [ty, VZ], cross: [cx, VZ] } },
      { cam: hall, d: 0.3, do: S2 => { S2.cast.sully.ang = Math.PI; S2.cast.tank.ang = Math.PI; S2.cast.cross.ang = Math.PI; } },
      { s: S + 'There they are. The ox and the kid. Say hello to my friends.', a: { sully: 'point' }, f: { sully: 'smirk' }, cam: { p: [ri.x - 1.3, 1.9, O.z - 6.9], l: [sx, 1.65, O.z - 4.4], fov: 40 } },
      { s: T + 'Remember me, big man? Fifth Street. The jewelry store. That was me.', a: { sully: 'idle', tank: 'point' }, f: { tank: 'smirk' }, cam: out(mo.x + 1.3, ty, 1.7) },
      { s: T + 'The night guard saw a big guy in a black hood. I shot him on the way out. Then two witnesses came forward... so I visited them too.', a: { tank: 'talk' }, f: { tank: 'smirk' }, cam: out(mo.x + 1.3, ty, 1.7) },
      { s: M + 'You let me rot for your job.', a: { tank: 'idle' }, f: { moose: 'angry' }, cam: cc(1, 1.7, 28) },
      { s: C + 'And I put his gun in your jacket, ox. Eleven innocent men sit in cells because of me. You\'re just my favorite.', a: { cross: 'point' }, f: { cross: 'smirk' }, cam: out(ri.x + 1.3, cx) },
      { s: C + 'Your wife cried at your sentencing. Best day of my year.', a: { cross: 'idle' }, f: { cross: 'happy', moose: 'angry' }, cam: out(ri.x + 1.3, cx) },
      { s: T + 'And when you\'re gone, Sully gave me your address. Pretty wife. Little girl with a pink backpack.', a: { tank: 'point' }, f: { tank: 'smirk' }, cam: out(mo.x + 1.3, ty, 1.7) },
      { s: M + 'Say one more word about my family.', a: { tank: 'idle' }, f: { moose: 'angry' }, cam: cc(1, 1.7, 28) },
      { s: R + 'Moose... he\'s your size. Same build. In the dark, nobody could tell you two apart.', f: { rico: 'worried' }, cam: cc(2, 1.3) },
      { s: S + 'That\'s why I love him. Every job he does, the cops already have a big guy to blame.', a: { sully: 'talk' }, f: { sully: 'happy' }, cam: { p: [ri.x - 1.3, 1.9, O.z - 6.9], l: [sx, 1.65, O.z - 4.4], fov: 40 } },
      { s: S + 'I\'m going home. You two stay on the island tonight. Watch them fry at dawn, and send me a photo.', a: { sully: 'point' }, f: { sully: 'smirk' }, cam: { p: [ri.x - 1.3, 1.9, O.z - 6.9], l: [sx, 1.65, O.z - 4.4], fov: 40 } },
      { s: C + 'Front row seats. Wouldn\'t miss it.', a: { sully: 'idle' }, f: { cross: 'smirk' }, cam: out(ri.x + 1.3, cx) },
      { s: S + 'Oh, and Officer Reyes has a car accident on Friday. Very sad.', f: { sully: 'happy' }, cam: { p: [ri.x - 1.3, 1.9, O.z - 6.9], l: [sx, 1.65, O.z - 4.4], fov: 40 } },
      { cam: hall, d: 2.0, m: { sully: [O.x + 13, O.z + 5] }, do: () => fade(true) }] },
    () => { if (mission !== m) return; setTimeout(() => { if (mission === m) m24Sneak(m); }, 800); });
}
const M24_SAFE = M13.home; /* Reyes's place, where Lena and Maya hide */
let m24CopLk = null;
function m24CopGear() { const L = m24CopLk || (m24CopLk = [look({ hue: 0.62, sat: 0.75, val: 0.42 }, 'moose'), look({ hue: 0.62, sat: 0.75, val: 0.42 }, 'rico')]); setLook(BIG, L[0]); setLook(SMALL, L[1]); }
function m24Drive(m) { /* today: Moose drives to Lena and Maya */
  m.phase = 'drive'; m.t = 0; story.lock = false; story.lockSwitch = true; story.deny = [1, 2]; story.allow = -1;
  COP.hidden = true; SMALL.hidden = true; BIG.hidden = false; if (player !== BIG) setPlayer(BIG); else loadCur(); state.clock = 600;
  const v = m.car = new Vehicle('sedan', 64, 120 + LANE, Math.PI / 2, 'parked'); v.special = true; m.objs.push(v);
  for (const o of [...vehicles]) if (o !== v && o.mode === 'traffic' && dist2(o.pos, v.pos) < 14) o.remove();
  BIG.pos.set(PLACES.m24.x, 0, PLACES.m24.z); cam.tx = BIG.pos.x; cam.tz = BIG.pos.z; fade(false);
  say(['<b>Moose:</b> Lena and Maya still think I\'m dead. Time to go home.']);
}
function m24Tell(m) { /* Reyes's front door: Maya sees a ghost */
  m.phase = 'cut'; story.lock = true; clearMarker(); if (player.car) enterExit();
  const H = M24_SAFE, X = H.x, Z = H.z + 2.2, M = '<b>Moose:</b> ', My = '<b>Maya:</b> ', L = '<b>Lena:</b> ';
  cam.tx = X; cam.tz = Z; fade(false);
  cinema({ mus: 'hope', at: { x: X, z: Z + 1 }, wideAng: 0.3, wideR: 8, who: { Moose: 'moose', Maya: 'maya', Lena: 'lena' }, hideCars: [],
    cast: { maya: { x: X + 0.5, z: Z - 1.0, ang: 0, look2: 'moose', expr: 'surprised' }, lena: { x: X - 0.7, z: Z - 1.2, ang: 0.2, look2: 'moose', expr: 'surprised' }, moose: { x: X + 0.4, z: Z + 3.4, ang: Math.PI, look: 'moosevet', look2: 'maya' } },
    steps: [{ shot: 'wide', d: 1.2, m: { moose: [X + 0.4, Z + 2.2] } },
      { s: My + 'Daddy?!', f: { maya: 'surprised' }, on: 'maya', shot: 'close' },
      { s: My + 'The TV said you were dead! Mommy cried all night! I cried all night!', f: { maya: 'cry' }, on: 'maya', shot: 'two', to: 'moose', m: { maya: [X + 0.4, Z + 1.4, true] } },
      { a: { moose: 'kneelhug', maya: 'hug' }, f: { moose: 'cry', maya: 'cry' }, on: 'moose', shot: 'two', to: 'maya', d: 1.8 },
      { s: L + '(crying) We watched the news, Moose. Blackrock, at dawn. How are you standing here?', f: { lena: 'cry' }, on: 'lena', shot: 'close', m: { lena: [X - 0.5, Z + 1.9] } },
      { s: M + 'I\'m sorry you had to believe it. It was the only way.', f: { moose: 'sad' }, on: 'moose', shot: 'two', to: 'lena' },
      { s: My + 'What happened, Daddy? Tell me everything.', f: { maya: 'cry' }, on: 'maya', shot: 'close' },
      { s: M + 'Okay, sweetheart. It started three nights ago... on death row.', a: { moose: 'idle', maya: 'idle' }, f: { moose: 'determined' }, on: 'moose', shot: 'close' },
      { shot: 'wide', d: 0.6 }] },
    () => { if (mission !== m) return; m24Rewind(m, () => m24Intro(m)); });
}
/* ---- the rewind: the last days play backwards, like a tape */
let rewInt = null, rewSnd = null, rewDark = false;
function rewindSound(on) {
  if (!actx || muted) return;
  if (on) { if (rewSnd) return; const t = actx.currentTime;
    const n = actx.sampleRate * 2, buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = actx.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 5; bp.frequency.setValueAtTime(1800, t); bp.frequency.linearRampToValueAtTime(3600, t + 6);
    const lfo = actx.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 11; const lg = actx.createGain(); lg.gain.value = 1300; lfo.connect(lg).connect(bp.frequency);
    const lfo2 = actx.createOscillator(); lfo2.type = 'sawtooth'; lfo2.frequency.value = 3.3; const lg2 = actx.createGain(); lg2.gain.value = 800; lfo2.connect(lg2).connect(bp.frequency);
    const g = actx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.6, t + 0.12);
    const hum = actx.createOscillator(); hum.type = 'sawtooth'; hum.frequency.setValueAtTime(80, t); hum.frequency.linearRampToValueAtTime(150, t + 6); const hg = actx.createGain(); hg.gain.value = 0.05;
    const vib = actx.createOscillator(); vib.frequency.value = 7; const vg = actx.createGain(); vg.gain.value = 20; vib.connect(vg).connect(hum.frequency);
    const sq = actx.createOscillator(); sq.type = 'triangle'; sq.frequency.value = 1700; const sl = actx.createOscillator(); sl.frequency.value = 6.5; const slg = actx.createGain(); slg.gain.value = 900; sl.connect(slg).connect(sq.frequency); const sqg = actx.createGain(); sqg.gain.value = 0.04;
    src.connect(bp).connect(g); hum.connect(hg).connect(g); sq.connect(sqg).connect(g); g.connect(sfxBus);
    const all = [src, lfo, lfo2, hum, vib, sq, sl]; for (const o of all) o.start(); rewSnd = { g, all }; noiseSound(0.06, 500, 0.7); /* the button going down */
  } else { if (!rewSnd) return; const { g, all } = rewSnd, t = actx.currentTime; rewSnd = null; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.6, t); g.gain.linearRampToValueAtTime(0, t + 0.12); for (const o of all) o.stop(t + 0.15); noiseSound(0.09, 400, 0.8); /* clunk */ }
}
function rewindFx(on) {
  let el = document.getElementById('rew'); const cv = renderer.domElement;
  if (on) {
    if (!el) { el = document.createElement('div'); el.id = 'rew'; el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden;background:repeating-linear-gradient(0deg,rgba(0,0,0,0.22) 0 2px,transparent 2px 4px);font:bold 5vh monospace;color:#fff;text-shadow:3px 3px 0 #000';
      el.innerHTML = '<div id="rewtx" style="position:absolute;left:4%;top:15%">&#9664;&#9664; REWIND</div><div id="rewtc" style="position:absolute;right:4%;top:15%"></div><div id="rewbar" style="position:absolute;left:0;right:0;height:7%;background:linear-gradient(transparent,rgba(255,255,255,0.4),rgba(0,0,0,0.3),transparent)"></div>'; document.body.appendChild(el); }
    el.style.display = 'block'; cv.style.filter = 'contrast(1.3) saturate(0.45) sepia(0.3) brightness(1.08) blur(0.4px)';
    const t0 = performance.now(); clearInterval(rewInt);
    rewInt = setInterval(() => { const k = (performance.now() - t0) / 1000, tc = Math.max(0, 72 * 3600 - k * 14000) | 0, p2 = n => String(n).padStart(2, '0');
      cv.style.transform = `translateX(${(Math.random() - 0.5) * 12}px) skewX(${(Math.random() - 0.5) * 2}deg)`; cv.style.filter = (rewDark ? 'brightness(0.4) ' : '') + 'contrast(1.3) saturate(0.45) sepia(0.3) brightness(1.08) blur(0.4px)';
      document.getElementById('rewbar').style.top = ((k * 160) % 115 - 10) + '%'; document.getElementById('rewtc').textContent = `-${p2(tc / 3600 | 0)}:${p2((tc / 60 | 0) % 60)}:${p2(tc % 60)}`;
      document.getElementById('rewtx').style.visibility = (k * 2.5) % 1 < 0.65 ? 'visible' : 'hidden'; }, 50);
    rewindSound(true);
  } else { if (el) el.style.display = 'none'; clearInterval(rewInt); rewInt = null; cv.style.filter = ''; cv.style.transform = ''; rewindSound(false); }
}
function m24Rewind(m, then) { /* the last three days, backwards and fast */
  const O = HOME.O, P = (x, z) => ({ x: O.x + x, z: O.z + z }), R = ROW_O, c = rowIn.cell, B = 9;
  const su0 = P(0, 6.4), su = P(-2.0, 0.8), mo = P(-3.2, -3.6), ri = P(5.6, -2.8), ry = P(0, 6.0), D = HOME.out;
  const roomCam = { p: [O.x - 6.2, 3.4, O.z + 6.8], l: [O.x + 0.6, 1.0, O.z - 1.2], fov: 54 }, tvRoom = { p: [O.x + 2.0, 1.6, O.z + 3.6], l: [O.x + 1.6, 1.1, O.z + 0.4], fov: 52 };
  const hall = { p: [R.x + 13, 2.4, R.z + 8.4], l: [R.x - 4, 1.2, R.z - 3.6], fov: 48 };
  const parts = [
    () => ({ at: { x: O.x, z: O.z }, cast: { sully: { x: su.x, z: su.z, ang: Math.atan2(mo.x - su.x, mo.z - su.z), anim: 'kneel' }, moose: { x: mo.x, z: mo.z, ang: Math.atan2(su.x - mo.x, su.z - mo.z), look: 'moosevet', anim: 'aim' }, rico: { x: ri.x, z: ri.z, ang: -2.2, look: 'ricoyoung' }, reyes: { x: O.x, z: O.z + 3.4, ang: -2.6 },
        g1: { x: O.x - 2.55, z: O.z - 2.7, ang: 0.6, look: 'kade', anim: 'down' }, g2: { x: O.x + 4.7, z: O.z - 2.2, ang: -2.2, look: 'kade', anim: 'down' } },
      steps: [{ cam: roomCam, d: 0.45 }, { cam: roomCam, d: 0.25, do: S2 => { S2.cast.sully.anim = 'idle'; S2.cast.moose.anim = 'idle'; S2.cast.reyes.anim = 'down'; S2.cast.reyes.ang = 0; S2.cast.g1.anim = 'idle'; S2.cast.g2.anim = 'idle'; } },
        { cam: roomCam, d: 0.3, do: S2 => { rewDark = true; for (const k of ['moose', 'rico']) S2.cast[k].ch.root.visible = false; } },
        { cam: roomCam, m: { g1: [O.x - 0.36, O.z + 2.45, B, B], g2: [O.x + 0.36, O.z + 2.45, B, B] } },
        { cam: roomCam, m: { sully: [su0.x - 0.8, su0.z - 0.6, B, B], g1: [O.x - 0.36, O.z + 5.3, B * 0.6, false, 'drag'], g2: [O.x + 0.36, O.z + 5.3, B * 0.6, false, 'drag'], reyes: [O.x, O.z + 6.25, B * 0.6, false, 'keep'] } }] }),
    () => { const Q = m23DragPath || { R0: { x: D.x + 3, z: D.z - 7 }, door: { x: D.x, z: D.z - 1.1 }, ux: -0.447, uz: 0.894, px: 0.894, pz: 0.447, away: Math.atan2(0.447, -0.894), S1: { x: D.x - 1.6, z: D.z - 9.2 } };
      const E = k => ({ x: Q.door.x + Q.px * 0.36 * k, z: Q.door.z + Q.pz * 0.36 * k }), H = k => ({ x: Q.R0.x + Q.ux * 0.95 + Q.px * 0.36 * k, z: Q.R0.z + Q.uz * 0.95 + Q.pz * 0.36 * k });
      return { at: { x: D.x + 1, z: D.z - 5 }, cast: { sully: { x: D.x - 0.3, z: D.z - 0.5, ang: Math.PI }, g1: { x: E(-1).x, z: E(-1).z, ang: Q.away, look: 'kade' }, g2: { x: E(1).x, z: E(1).z, ang: Q.away, look: 'kade' }, reyes: { x: Q.door.x - Q.ux * 0.95, z: Q.door.z - Q.uz * 0.95, ang: Q.away, anim: 'down' } },
        steps: [{ shot: 'wide', d: 0.2, do: () => { rewDark = false; state.clock = 1330; } },
          { shot: 'wide', m: { g1: [H(-1).x, H(-1).z, B * 0.6, false, 'drag'], g2: [H(1).x, H(1).z, B * 0.6, false, 'drag'], reyes: [Q.R0.x, Q.R0.z, B * 0.6, false, 'keep'], sully: [Q.R0.x - 1.1, Q.R0.z - 1.3, B, B] } },
          { shot: 'wide', d: 0.35, do: S2 => { S2.cast.reyes.anim = 'idle'; S2.cast.reyes.ang = Math.atan2(Q.S1.x - Q.R0.x, Q.S1.z - Q.R0.z); } },
          { shot: 'wide', m: { sully: [Q.S1.x, Q.S1.z, B, B], g1: [Q.S1.x - 1.2, Q.S1.z + 1.1, B, B], g2: [Q.R0.x + 6, Q.R0.z + 2.5, B, B] } }] }; },
    () => ({ at: { x: O.x + 1, z: O.z + 1 }, cast: { maya: { x: O.x + 1.2, z: O.z + 1.4, ang: 0, expr: 'cry', anim: 'hug' }, lena: { x: O.x + 1.2, z: O.z + 1.95, ang: Math.PI, expr: 'cry', anim: 'kneelhug' }, reyes: { x: su0.x, z: su0.z - 1.4, ang: Math.PI, expr: 'sad' } },
      steps: [{ cam: tvRoom, d: 0.6, do: () => { m23TVx.visible = true; state.clock = 480; } }, { cam: tvRoom, m: { reyes: [su0.x, su0.z + 0.6, B, B] }, do: S2 => { S2.cast.maya.anim = 'idle'; S2.cast.lena.anim = 'idle'; } }] }),
    () => ({ at: { x: R.x, z: R.z }, cast: { tank: { x: R.x + 9, z: R.z - 3.2, ang: -2.0, look: 'tankhood', anim: 'cuffed' }, cross: { x: R.x + 10.6, z: R.z - 2.2, ang: -2.0, look: 'crosshood', anim: 'cuffed' }, guard: { x: R.x + 8, z: R.z - 2.4, ang: -2.0, look: 'guard' } },
      steps: [{ cam: hall, d: 0.2, do: () => { m23TVx.visible = false; rowHi(true); state.clock = 340; } }, { cam: hall, m: { tank: [R.x + 3, R.z - 4.4, B, B], cross: [R.x + 5.4, R.z - 4.4, B, B], guard: [R.x + 2, R.z - 3.4, B, B] } }] }),
    () => ({ at: { x: R.x, z: R.z - 3 }, cast: { moose: { x: c(1).x, z: R.z - 6.5, ang: 0, expr: 'angry' }, tank: { x: c(1).x + 0.5, z: R.z - 5.2, ang: Math.PI, look: 'tankplain' }, cross: { x: c(2).x + 0.4, z: R.z - 5.2, ang: Math.PI, look: 'kane' }, sully: { x: R.x - 4.4, z: R.z - 4.4, ang: Math.PI } },
      steps: [{ cam: hall, d: 0.2, do: () => { state.clock = 990; } }, { cam: hall, m: { tank: [R.x + 6, R.z + 2, B, B], cross: [R.x + 7, R.z + 3, B, B], sully: [R.x + 5, R.z + 1, B, B] } }] }),
  ];
  let i = 0; rewDark = false; state.clock = 1340; rewindFx(true); fade(false);
  const go = () => { if (mission !== m) { rewindFx(false); m23Dark(false); return; }
    if (i >= parts.length) { rewindFx(false); m23Dark(false); m23TVx.visible = false; flashWhite(); then(); return; }
    const def = parts[i++](); for (const k in def.cast) def.cast[k].look2 = def.cast[k].look2 || null;
    cinema(Object.assign({ wideAng: 0.4, wideR: 10, who: {}, hideCars: [] }, def), go); };
  go();
}
function flashWhite() { const el = document.createElement('div'); el.style.cssText = 'position:fixed;inset:0;background:#fff;z-index:31;pointer-events:none;transition:opacity .6s'; document.body.appendChild(el); setTimeout(() => { el.style.opacity = '0'; }, 60); setTimeout(() => el.remove(), 800); }
const M24_ROUTES = [[[505, -95], [560, -95]], [[584, -140], [584, -162]], [[503, -168], [566, -168]], [[540, -120], [540, -160]], [[505, -125], [528, -125]], [[506, -176], [534, -176]]];
function m24Cone(m, r = 8) { const grp = new THREE.Group(), mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 18, -0.6, 1.2), new THREE.MeshBasicMaterial({ color: 0xffd040, transparent: true, opacity: 0.25, depthWrite: false })); mesh.rotation.x = -Math.PI / 2; grp.add(mesh); scene.add(grp); m.cones.push(grp); return grp; }
function m24Sneak(m, retry) { /* checkpoint: Reyes on the island, from the jetty to the door of Block D */
  checkpoint = 'm24sneak'; m.phase = 'sneak'; m.t = 0; story.lock = false; story.noCops = true; story.noBust = true; story.lockSwitch = true; story.deny = [0, 1]; story.allow = -1;
  m24Clear(m); m24Red(false); rowHi(false); state.clock = 1040; m24Gear(m);
  BIG.hidden = true; SMALL.hidden = true; COP.hidden = false; COP.car = null; COP.standUp(); setPlayer(COP); state.hp = 100; state.cur = 'fists';
  const D = ISLE.dock; COP.pos.set(D.x, 0, D.z + 3); COP.angle = Math.PI / 2; cam.tx = COP.pos.x; cam.tz = COP.pos.z; story.zoom = 26;
  for (const r of M24_ROUTES) { const route = r.map(([x, z]) => ({ x, z })), g = spawnPed('gang', route[0].x, route[0].z, LOOKS.guard); g.name = 'Prison guard'; g.state = 'idle'; g.route = route; g.ri = 0; g.wait = rand(0.5, 2); g.sus = 0; g.noDrop = true; g.armed = true; g.cone = m24Cone(m); m.guards.push(g); m.peds.push(g); }
  story.onF = m24Takedown(m);
  fade(false); toast(retry ? 'Checkpoint' : 'Stay hidden', 'Cones show where guards look. K = crouch (walking and running near a guard make noise). F behind a guard = takedown. If a guard sees a body, it\'s over');
}
function m24Guards(m, dt) {
  for (const g of m.guards) {
    if (g.down) { g.cone.visible = false; continue; }
    if (g.state === 'idle') { g.wait -= dt; if (g.wait <= 0) { g.ri = (g.ri + 1) % g.route.length; g.goal = g.route[g.ri]; g.state = 'goto'; g.gotoSp = 1.7; g.wait = rand(1.0, 2.2); g.face = null; } }
    else if (g.state !== 'goto') g.state = 'idle';
    if (g.state === 'idle') g.angle += g.heardUntil > now ? angDiff(g.angle, g.heardAng) * Math.min(1, dt * 9) : Math.sin(now * 1.3 + g.ri) * 0.6 * dt;
    const dx = player.pos.x - g.pos.x, dz = player.pos.z - g.pos.z, d = Math.hypot(dx, dz), ang = Math.abs(angDiff(g.angle, Math.atan2(dx, dz)));
    const R8 = g.range || 8, sees = d < R8 && ang < 0.6 && !segBlocked(g.pos.x, g.pos.z, player.pos.x, player.pos.z);
    const body = m.guards.find(o => o !== g && o.down && Math.hypot(o.pos.x - g.pos.x, o.pos.z - g.pos.z) < R8 && Math.abs(angDiff(g.angle, Math.atan2(o.pos.x - g.pos.x, o.pos.z - g.pos.z))) < 0.6 && !segBlocked(g.pos.x, g.pos.z, o.pos.x, o.pos.z));
    g.bodyT = body ? (g.bodyT || 0) + dt : Math.max(0, (g.bodyT || 0) - dt * 0.5);
    if (g.bodyT > 0.6) { bark('police', 'shout', g.pos, 1, 0); return fail('A guard found a knocked-out body. The island is on alert.'); }
    g.sus = clamp(g.sus + (sees ? dt * (2.6 - d * 0.18 * 8 / R8) : -dt * 0.4) + (body ? dt * 1.6 : 0) + heard(g, d, dt), 0, 1);
    g.cone.visible = true; g.cone.position.set(g.pos.x, 0.06, g.pos.z); g.cone.rotation.y = g.angle - Math.PI / 2;
    g.cone.children[0].material.color.setRGB(1, 0.85 - g.sus * 0.85, 0.2 - g.sus * 0.2); g.cone.children[0].material.opacity = 0.25 + g.sus * 0.3;
    if (g.sus >= 1) { bark('police', 'shout', g.pos, 1, 0); return fail(g.spotMsg || 'A prison guard spotted Reyes.'); }
  }
}
function m24Inside(m, retry) { /* checkpoint: inside Block D. Tank and Cross stayed to watch. Reyes takes them down */
  checkpoint = 'm24block'; m.phase = 'block'; m.t = 0; story.lock = false; story.noCops = true; story.noBust = true; story.lockSwitch = true; story.deny = [0, 1]; story.allow = -1;
  m24Clear(m); m24Red(false); rowHi(false); rowCells(false); state.clock = 1080; m24Gear(m);
  const O = ROW_O; BIG.hidden = true; SMALL.hidden = true; COP.hidden = false; COP.car = null; COP.standUp(); setPlayer(COP); state.hp = 100; state.cur = 'fists';
  COP.pos.set(O.x + 12, 0, O.z + 5); COP.angle = -Math.PI / 2; cam.tx = COP.pos.x; cam.tz = COP.pos.z; story.zoom = 20;
  const mk = (route, lk, name, msg) => { const r = route.map(([x, z]) => ({ x: O.x + x, z: O.z + z })), g = spawnPed('gang', r[0].x, r[0].z, lk); g.name = name; g.state = 'idle'; g.route = r; g.ri = 0; g.wait = rand(1, 2); g.sus = 0; g.noDrop = true; g.range = 6; g.spotMsg = msg; g.cone = m24Cone(m, 6); m.guards.push(g); m.peds.push(g); return g; };
  m.tankG = mk([[-9, -3.4], [3, -3.4]], m24TankLk || (m24TankLk = look({ hue: 0.03, sat: 1.25, val: 0.62 }, 'moose')), 'Tank', 'Tank turned around and saw Reyes.');
  m.crossG = mk([[1, 4], [1, -2]], LOOKS.kane, 'Cross', 'Cross saw Reyes and shouted for the guards.');
  story.onF = m24Takedown(m); fade(false);
  toast(retry ? 'Checkpoint' : 'Block D', 'Sully is gone. Tank and Cross stayed to watch. Crouch (K) and take them both down from behind (F)');
  say(['<b>Tank:</b> (to the cells) Six hours, big man. Then they strap you in.', '<b>Cross:</b> I\'ll take the photo for Sully myself.']);
}
function m24Takedown(m) { return () => { const g = m.guards.find(q => !q.down && dist2(q.pos, player.pos) < 1.8); if (!g) return false;
  const toP = Math.atan2(player.pos.x - g.pos.x, player.pos.z - g.pos.z); player.punchT = PUNCH_T; faceTo(player, g.pos);
  if (Math.abs(angDiff(g.angle, toP)) < 1.4) { toast('He sees you coming!', 'Take them down from behind'); g.sus = 1; return true; }
  knockDown(g, false, 1); sfx.punch(); floatText('TAKEDOWN', g.pos, '#6ab8ff'); g.cone.visible = false; return true; }; }
function m24Free(m) { /* Reyes opens the cells. Tank wakes up too soon */
  m.phase = 'cut'; story.lock = true; story.onF = null; clearMarker(); m24Clear(m);
  const O = ROW_O, M = '<b>Moose:</b> ', R = '<b>Rico:</b> ', T = '<b>Tank:</b> ', Y = '<b>Officer Reyes:</b> ', K = '<b>Crooked guard:</b> ', c = rowIn.cell, mo = c(1), ri = c(2);
  rowHi(true); rowCells(false); cam.tx = O.x; cam.tz = O.z; fade(false);
  const reyFace = { p: [mo.x + 0.9, 1.95, O.z - 7.6], l: [mo.x + 1.3, 1.6, O.z - 5.6], fov: 40 }, hall = { p: [O.x + 0.8, 3.0, O.z + 7], l: [O.x + 0.8, 1.6, O.z - 7], fov: 50 };
  const mooCam = { p: [mo.x - 0.55, 1.9, O.z - 3.4], l: [mo.x - 0.55, 1.7, O.z - 6.6], fov: 30 }, tankCam = { p: [O.x + 1.2, 1.2, O.z - 1.0], l: [O.x - 1, 0.3, O.z - 3.0], fov: 44 };
  cinema({ mus: 'plan', at: { x: O.x, z: O.z - 3 }, wideAng: 0, wideR: 10, who: M24_WHO, hideCars: [],
    cast: { moose: { x: mo.x - 0.5, z: O.z - 6.5, ang: 0 }, rico: { x: ri.x, z: O.z - 6.5, ang: 0 }, reyes: { x: O.x + 6, z: O.z + 2, ang: -2.4 },
      tank: { x: O.x - 1, z: O.z - 3.0, ang: 1.2, look: 'tankplain', anim: 'down' }, cross: { x: O.x + 1.5, z: O.z - 0.5, ang: -1.0, look: 'kane', anim: 'down' }, crooked: { x: O.x + 13, z: O.z + 5, ang: -2.4, look: 'crooked' } },
    steps: [{ cam: hall, d: 1.6, m: { reyes: [mo.x + 1.3, O.z - 5.6] } },
      { s: Y + '(whispering) Rise and shine, big guy.', a: { reyes: 'handout' }, f: { reyes: 'smirk' }, cam: reyFace, do: () => { sfx.door(); } },
      { s: M + 'Reyes. You came.', f: { moose: 'happy' }, cam: mooCam },
      { s: Y + 'Sully went home. These two stayed to watch you die. Bad choice.', a: { reyes: 'idle' }, f: { reyes: 'determined' }, cam: reyFace },
      { s: R + 'You took down Tank? By yourself?', f: { rico: 'surprised' }, cam: { p: [ri.x + 0.14, 1.5, O.z - 3.3], l: [ri.x, 1.3, O.z - 6.6], fov: 32 } },
      { s: Y + 'From behind. I\'m brave, not stupid.', f: { reyes: 'smirk' }, cam: reyFace },
      { s: T + '(groaning) Reyes...?! GUARDS! The cop is in Block D!', a: { tank: 'kneel' }, f: { tank: 'angry' }, cam: tankCam, do: () => { shake(0.2, 0.3); m24Red(true); } },
      { s: K + 'Sully pays double if the big man dies tonight! Open the cells, boys!', a: { crooked: 'point' }, f: { crooked: 'angry' }, on: 'crooked', shot: 'close', do: () => sfx.door() },
      { s: R + 'They\'re letting Brick\'s crew out! Moose!', f: { rico: 'worried' }, cam: { p: [ri.x + 0.14, 1.5, O.z - 3.3], l: [ri.x, 1.3, O.z - 6.6], fov: 28 } },
      { cam: hall, d: 1.0 }] },
    () => { if (mission !== m) return; m24Riot(m); });
}
function m24Riot(m, retry) { /* checkpoint: the block erupts. Moose, no weapons, against Tank's crew and the crooked guards */
  checkpoint = 'm24riot'; m.phase = 'riot'; m.t = 0; m.wave = 1; story.lock = false; story.noCops = true; story.noBust = true; story.lockSwitch = true; story.deny = [1, 2]; story.allow = -1; story.onF = null;
  m24Clear(m); const O = ROW_O; rowCells(true); rowHi(false); state.clock = 1180; m24Gear(m); m24Red(true);
  const mf = rowIn.front(1), rf = rowIn.front(2); BIG.pos.set(mf.x, 0, mf.z + 0.6); BIG.angle = 0; SMALL.pos.set(rf.x, 0, rf.z); SMALL.angle = 0; cam.tx = BIG.pos.x; cam.tz = BIG.pos.z; story.zoom = 22;
  for (const [x, z] of [[8, 1], [11, 5], [6, 7], [12, -2], [3, 6]]) m24Inmate(m, O.x + x, O.z + z, { hp: 70 });
  const g = thug(O.x + 12, O.z + 3, { melee: true, hp: 80, dmg: 5, look: LOOKS.guard, name: 'Crooked guard' }); m.peds.push(g);
  fade(false); if (retry) toast('Checkpoint', 'The riot in Block D');
  say(['<b>Officer Reyes:</b> I\'ll watch Cross! Moose, clear the block!', '<b>Rico:</b> No guns, big guy. Just you.']);
}
function m24Swap(m) { /* Tank in Moose's cell, Cross in Rico's, hoods ready for dawn */
  m.phase = 'cut'; story.lock = true; clearMarker(); m24Clear(m);
  const O = ROW_O, M = '<b>Moose:</b> ', R = '<b>Rico:</b> ', V = '<b>Voss:</b> ', Y = '<b>Officer Reyes:</b> ', C = '<b>Cross:</b> ', c = rowIn.cell, mo = c(1), ri = c(2), vo = c(0);
  cam.tx = O.x; cam.tz = O.z; rowHi(true);
  const hall = { p: [O.x - 1.4, 2.6, O.z + 3.2], l: [O.x - 4.4, 0.9, O.z - 7], fov: 54 }, inCam = { p: [mo.x + 1.0, 1.9, O.z - 4.9], l: [mo.x - 0.4, 0.3, O.z - 8], fov: 48 };
  const duo = { p: [O.x - 4.4, 1.8, O.z + 1.4], l: [O.x - 4.4, 1.25, O.z - 4.5], fov: 40 };
  cinema({ mus: 'plan', at: { x: O.x - 4, z: O.z - 4 }, wideAng: 0, wideR: 9, who: M24_WHO, hideCars: [],
    cast: { tank: { x: mo.x - 0.4, z: mo.z - 0.6, ang: 1.6, anim: 'down' }, cross: { x: ri.x + 0.2, z: ri.z - 0.6, ang: -1.6, look: 'crossjail', anim: 'down' },
      moose: { x: O.x - 5.4, z: O.z - 3.4, ang: 0.3 }, rico: { x: O.x - 3.6, z: O.z - 3.4, ang: -0.3 }, mooseG: { x: O.x - 5.4, z: O.z - 3.4, ang: 0.3, look: 'moosecop' }, ricoG: { x: O.x - 3.6, z: O.z - 3.4, ang: -0.3, look: 'ricocop' },
      voss: { x: vo.x + 1, z: O.z - 4.2, ang: 1.2, look: 'vossjail', look2: 'moose' }, reyes: { x: O.x - 4.5, z: O.z - 1.6, ang: Math.PI, look2: 'moose' } },
    steps: [{ cam: hall, d: 1.8, do: S2 => { S2.cast.mooseG.ch.root.visible = false; S2.cast.ricoG.ch.root.visible = false; } },
      { cam: inCam, d: 1.6 },
      { s: M + 'You wore my name for years, Tank. Wear it one more night. At dawn they put a hood on Moose... and it\'s you under it.', f: { moose: 'angry' }, cam: duo },
      { s: R + 'And Cross gets my cell. Eleven innocent men, Cross. This one\'s for them.', a: { rico: 'point' }, f: { rico: 'angry' }, cam: { p: [ri.x + 1.0, 1.9, O.z - 4.9], l: [ri.x - 0.2, 0.3, O.z - 8], fov: 48 } },
      { s: Y + 'Your orange goes on them. You two wear these. Police uniforms, my spares. Nobody looks twice at a cop.', a: { reyes: 'handout' }, f: { reyes: 'determined' }, cam: { p: [O.x - 4.5, 1.8, O.z + 1.2], l: [O.x - 4.5, 1.3, O.z - 2.8], fov: 46 } },
      { cam: hall, d: 0.6, do: () => fade(true) },
      { cam: duo, d: 1.2, do: S2 => { fade(false); for (const k of ['moose', 'rico']) S2.cast[k].ch.root.visible = false; S2.cast.mooseG.ch.root.visible = true; S2.cast.ricoG.ch.root.visible = true; S2.cast.reyes.anim = 'idle'; } },
      { s: Y + 'Cells locked, keys back on the hook. The visitor log says Tank and Cross left on Sully\'s boat. I wrote it myself.', f: { reyes: 'determined' }, cam: { p: [O.x - 4.5, 1.8, O.z + 1.2], l: [O.x - 4.5, 1.3, O.z - 2.8], fov: 46 } },
      { s: V + 'Hoods and chains, kid. At dawn nobody measures a dead man. Go. I\'ll find you on the outside.', a: { voss: 'nod' }, f: { voss: 'smirk' }, on: 'voss', shot: 'close' },
      { s: Y + 'There\'s a prison plane on the airstrip. Rico, can you fly it in the dark?', f: { reyes: 'determined' }, on: 'reyes', shot: 'close' },
      { s: R + 'Can I fly it? Watch me.', f: { rico: 'smirk' }, cam: duo },
      { s: Y + 'Stay low. If the towers see a plane, the whole island wakes up. At dawn I come back and make a scene at the door. Everyone has to see me lose.', f: { reyes: 'determined' }, on: 'reyes', shot: 'close' },
      { cam: hall, d: 2.2, m: { mooseG: [O.x + 12, O.z + 4.4], ricoG: [O.x + 12, O.z + 5.6], reyes: [O.x + 12, O.z + 3.4] }, do: () => fade(true) }] },
    () => { if (mission !== m) return; setTimeout(() => { if (mission === m) m24Gate(m); }, 900); });
}
function m24Gate(m) { /* two police officers walk out of the front gate */
  const Gt = ISLE.gate, M = '<b>Moose:</b> ', R = '<b>Rico:</b> ', G = '<b>Gate guard:</b> ';
  rowHi(false); m24Red(false); state.clock = 1260; cam.tx = Gt.x; cam.tz = Gt.z; fade(false);
  const gcam = { p: [Gt.x + 7, 2.0, Gt.z + 4.5], l: [Gt.x - 0.5, 1.2, Gt.z], fov: 46 };
  cinema({ mus: 'suspense', at: { x: Gt.x, z: Gt.z }, wideAng: 1.2, wideR: 9, who: { Moose: 'moose', Rico: 'rico', 'Gate guard': 'guard' }, hideCars: [],
    cast: { moose: { x: Gt.x - 6, z: Gt.z - 0.7, ang: Math.PI / 2, look: 'moosecop' }, rico: { x: Gt.x - 6.6, z: Gt.z + 0.7, ang: Math.PI / 2, look: 'ricocop' }, guard: { x: Gt.x + 1.6, z: Gt.z - 2.2, ang: -0.6, look: 'guard' } },
    steps: [{ cam: gcam, d: 1.8, m: { moose: [Gt.x - 0.4, Gt.z - 0.7], rico: [Gt.x - 1.0, Gt.z + 0.7] } },
      { s: G + 'Night, officers. Long shift?', f: { guard: 'neutral' }, on: 'guard', shot: 'close' },
      { s: M + '(gruff) The longest.', f: { moose: 'neutral' }, on: 'moose', shot: 'close' },
      { s: G + 'Fly safe. Ha. I mean, drive safe.', f: { guard: 'happy' }, on: 'guard', shot: 'close' },
      { s: R + '(whispering) Oh, we will.', f: { rico: 'smirk' }, on: 'rico', shot: 'close' },
      { cam: gcam, d: 1.8, m: { moose: [Gt.x + 9, Gt.z - 0.7], rico: [Gt.x + 8.4, Gt.z + 0.7] }, do: () => fade(true) }] },
    () => { if (mission !== m) return; setTimeout(() => { if (mission === m) m24Fly(m); }, 800); });
}
let m24P = null;
function m24Plane() { /* the prison plane on Blackrock's airstrip */
  if (!m24P) { const R = ISLE.rw, p = m24P = makeSmallPlane('prop', 0x5a6068); p.home = { x: R.x, z: R.z1 - 6, ang: Math.PI }; planes.push(p); flyables.push(p); }
  const p = m24P; p.pos.set(p.home.x, 0, p.home.z); p.ang = p.home.ang; p.y = 0; p.speed = 0; p.pitch = 0; p.roll = 0; p.g.visible = true; p.respawnT = 0; placePlane(p); return p;
}
const M24_LOW = 30, M24_AWAY = 380;
function m24Fly(m, retry) { /* checkpoint: Rico flies the prison plane off the island, low under the towers' lights */
  checkpoint = 'm24fly'; m.phase = 'plane'; m.t = 0; story.lock = false; story.noCops = true; story.noBust = true; story.lockSwitch = true; story.deny = [0, 2]; story.allow = -1; story.onF = null;
  m24Clear(m); rowHi(false); m24Red(false); state.clock = 1290; m24Gear(m);
  const P = m.plane = m24Plane(); COP.hidden = true; BIG.hidden = false; SMALL.hidden = false;
  SMALL.pos.set(P.pos.x - 6, 0, P.pos.z + 2); BIG.pos.set(P.pos.x - 7.4, 0, P.pos.z + 3.4); m24CopGear(); setPlayer(SMALL); state.hp = 100; cam.tx = SMALL.pos.x; cam.tz = SMALL.pos.z; story.zoom = null;
  fade(false); if (retry) toast('Checkpoint', 'The airstrip on Blackrock');
  say(['<b>Rico:</b> There she is. Big guy, get in the back and keep your head down.', '<b>Moose:</b> Fly low, Rico. Real low.']);
}
function m24FlyTick(m, dt) {
  const T = m.plane, F = fly && fly.p === T ? fly : null, I = ISLE, d = Math.hypot(T.pos.x - (I.x0 + I.x1) / 2, T.pos.z - (I.z0 + I.z1) / 2);
  if (m.phase === 'plane') {
    if (F) { BIG.hidden = true; BIG.car = null; m.phase = 'takeoff'; clearMarker(); toast('Moose ducks down in the back', 'Full throttle down the runway, then stay under ' + M24_LOW + ' m until you are clear of the island'); return; }
    crewTeam([BIG], dt); m.obj = 'Walk to the prison plane on the airstrip like a cop (E next to it). Moose rides in the back.'; setMarker(T.pos.x, T.pos.z, 3); return; }
  if (!F) { m.obj = 'Get back in the plane (E).'; setMarker(T.pos.x, T.pos.z, 3); return; }
  if (m.phase === 'land') { const A = AIRPORT;
    m.obj = F.ground ? 'Brake to a stop on the runway (S), throttle all the way down.' : 'Land at the <span class="hl">city airport</span>: line up with the runway, throttle down, nose level. Height: <span class="hl">' + Math.round(T.y) + ' m</span>';
    setMarker(A.rwx1 - 60, A.rw, 9, 0x3aff7a);
    if (F.ground && onRunway(T.pos.x, T.pos.z) && T.speed < 3 && F.throttle < 0.1) { m.phase = 'cut'; story.lock = true; clearMarker();
      say(['<b>Moose:</b> (laughing) We\'re on the ground. We\'re alive, Rico.', '<b>Rico:</b> Told you. Nobody flies like me.']);
      setTimeout(() => { if (mission === m) fade(true); }, 2200);
      setTimeout(() => { if (mission !== m) return; if (fly) exitPlane(true); const p = m.plane; p.g.visible = false; m24Plane(); BIG.hidden = false; m24Dawn(m); }, 3100); }
    return; }
  const left = Math.max(0, Math.round(M24_AWAY - d));
  if (d < M24_AWAY) {
    if (T.y > M24_LOW) { m.highT = (m.highT || 0) + dt; if (m.highT > 1.2) return fail('A tower light caught the plane. The whole island is awake.'); }
    else m.highT = Math.max(0, (m.highT || 0) - dt);
    m.obj = F.ground ? 'Full throttle (W) down the runway, pull up gently (Space). Then stay <span class="hl">LOW</span>.' : `Stay under <span class="hl">${M24_LOW} m</span> until you are clear of the towers (${left} m to go). Height: <span class="hl">${Math.round(T.y)} m</span>${T.y > M24_LOW - 4 ? ' <b>TOO HIGH!</b>' : ''}`;
    clearMarker(); return; }
  m.phase = 'land'; m.highT = 0; toast('Clear of Blackrock', 'Now land at the city airport, to the west. Gently');
  say(['<b>Moose:</b> (from the back) We\'re out! Rico, put us down at the airport. Reyes left a car by the hangar.', '<b>Rico:</b> Lights off, nice and soft. Hold on to something.']);
}
function m24Dawn(m) { /* dawn on Blackrock: two hooded men, and the last thing they ever say */
  const O = ROW_O, M = '<b>Moose:</b> ', G = '<b>Guard:</b> ', T = '<b>Tank:</b> ', C = '<b>Cross:</b> ', c = rowIn.cell, mo = c(1), ri = c(2);
  m24Red(false); rowHi(true); state.clock = 340; setPlayer(BIG); BIG.pos.set(O.x, 0, O.z); cam.tx = O.x; cam.tz = O.z; fade(false);
  const hall = { p: [O.x + 13, 2.4, O.z + 8.4], l: [O.x - 4, 1.2, O.z - 3.6], fov: 48 }, low = { p: [O.x + 11.5, 1.9, O.z + 1.8], l: [O.x + 7, 1.6, O.z - 3.4], fov: 40 };
  const hoodCam = { p: [O.x + 7.6, 1.8, O.z - 1.2], l: [O.x + 5, 1.7, O.z - 4.4], fov: 38 };
  cinema({ mus: 'tragic', at: { x: O.x, z: O.z }, wideAng: 0, wideR: 10, who: M24_WHO, hideCars: [],
    cast: { tank: { x: mo.x, z: O.z - 4.8, ang: Math.PI / 2, look: 'tankhood', anim: 'cuffed' }, cross: { x: ri.x, z: O.z - 4.8, ang: Math.PI / 2, look: 'crosshood', anim: 'cuffed' },
      guard: { x: mo.x - 1, z: O.z - 3.8, ang: Math.PI / 2, look: 'guard' }, g2: { x: ri.x - 1, z: O.z - 3.8, ang: Math.PI / 2, look: 'crooked' } },
    steps: [{ cam: hall, d: 1.6 },
      { s: G + 'Prisoners Moose and Rico. It\'s time.', f: { guard: 'neutral' }, cam: hall },
      { s: T + '(muffled) Wait... WAIT! I\'m not Moose! Take the hood off! Call Sully!', cam: hall, m: { tank: [O.x + 5, O.z - 4.4], cross: [O.x + 7.4, O.z - 4.4], guard: [O.x + 4, O.z - 3.4], g2: [O.x + 6.4, O.z - 3.4] } },
      { s: G + 'That\'s what they all say.', cam: hoodCam },
      { s: C + '(muffled) I\'m a police sergeant! Do you know who I am?!', cam: hoodCam },
      { s: G + 'Sure. Prisoner Rico. Keep walking.', cam: hoodCam },
      { s: M + '(narrating) At dawn, they walked two hooded men down that hall.', cam: low, m: { tank: [O.x + 9, O.z - 3.2], cross: [O.x + 10.6, O.z - 2.2], guard: [O.x + 8, O.z - 2.4], g2: [O.x + 9.6, O.z - 1.4] } },
      { s: M + '(narrating) One killed for Sully\'s money. The other sold his badge and buried innocent men in cells.', cam: low },
      { s: M + '(narrating) The papers said Moose and Rico. But the right men paid that morning.', cam: hall, m: { tank: [O.x + 13, O.z + 4.4], cross: [O.x + 13.4, O.z + 5.6], guard: [O.x + 12, O.z + 3.8], g2: [O.x + 12.4, O.z + 6] } },
      { cam: hall, d: 1.2, do: () => fade(true) }] },
    () => { if (mission !== m) return; setTimeout(() => { if (mission === m) m24Home(m); }, 900); });
}
function m24Home(m) { /* back at Reyes's door, today */
  const H = M24_SAFE, X = H.x, Z = H.z + 2.2, M = '<b>Moose:</b> ', My = '<b>Maya:</b> ', L = '<b>Lena:</b> ';
  m24Red(false); rowHi(false); state.clock = 610; applyOutfit(BIG); applyOutfit(SMALL); BIG.hidden = false; SMALL.hidden = true; setPlayer(BIG); BIG.pos.set(X + 0.4, 0, Z + 3); cam.tx = X; cam.tz = Z; fade(false);
  cinema({ mus: 'hope', at: { x: X, z: Z + 1 }, wideAng: 0.3, wideR: 8, who: { Moose: 'moose', Maya: 'maya', Lena: 'lena' }, hideCars: [],
    cast: { moose: { x: X + 0.4, z: Z + 2.0, ang: Math.PI, look: 'moosevet', look2: 'maya' }, maya: { x: X + 0.4, z: Z + 1.1, ang: 0, look2: 'moose' }, lena: { x: X - 0.7, z: Z + 1.0, ang: 0.5, look2: 'moose' } },
    steps: [{ shot: 'wide', d: 1.2 },
      { s: My + 'So the bad men got punished instead of you?', f: { maya: 'neutral' }, on: 'maya', shot: 'close' },
      { s: M + 'The worst men in this city, sweetheart. And we got a second chance. We\'re not wasting it.', f: { moose: 'happy' }, on: 'moose', shot: 'two', to: 'maya' },
      { s: L + 'Then no more running. Promise me.', f: { lena: 'sad' }, on: 'lena', shot: 'close' },
      { s: M + 'I promise.', a: { moose: 'kneelhug', maya: 'hug' }, f: { moose: 'happy', maya: 'happy' }, on: 'moose', shot: 'two', to: 'maya' },
      { shot: 'wide', d: 1.4, do: () => fade(true) }] },
    () => { if (mission !== m) return; setTimeout(() => { if (mission === m) { pass(); fade(false); } }, 900); });
}
function m24Leave(m) {
  if (m24Y) m24Y.visible = false;
  resetStory(); clearMarker(); rewindFx(false); m23Dark(false); m23TVx.visible = false; m24Red(false); rowCells(false); rowHi(false); m24Clear(m);
  for (const v of m.objs || []) if (vehicles.includes(v)) v.remove(); m.objs = [];
  if (fly && m.plane && fly.p === m.plane) exitPlane(true); if (m.plane) m24Plane();
  if (m.savedW) { BIG.weapons = m.savedW; BIG.cur = m.savedC || 'fists'; SMALL.weapons = m.savedRW || SMALL.weapons; SMALL.cur = m.savedRC || 'fists'; m.savedW = null; }
  applyOutfit(BIG); applyOutfit(SMALL); COP.hidden = false; BIG.hidden = false; SMALL.hidden = false;
  for (const c of crew) if (c.pos.x > 250 || inIsle(c.pos) || !overLand(c.pos.x, c.pos.z)) c.pos.set(HOME.out.x + (c === BIG ? -1.5 : c === SMALL ? 1.5 : 0), 0, HOME.out.z - (c === COP ? 3 : 1.5));
  if (player !== BIG) setPlayer(BIG); else loadCur(); cam.tx = player.pos.x; cam.tz = player.pos.z;
}
MISSIONS.push({
  title: 'Mission 24: Rewind', reward: 0, retry: true, trigger: 'm24', only: 0, fly: true, ready: () => !!state.sullyDead,
  start(m) {
    m.objs = []; m.peds = []; m.cones = []; m.guards = []; m.t = 0; resetStory(); story.noCops = true; story.noBust = true; story.lockSwitch = true; story.deny = [1, 2]; story.allow = -1; state.heat = 0;
    if (checkpoint === 'm24yard') return m24Yard(m, true);
    if (checkpoint === 'm24dock') return m24Dock(m, true);
    if (checkpoint === 'm24sneak') return m24Sneak(m, true);
    if (checkpoint === 'm24block') return m24Inside(m, true);
    if (checkpoint === 'm24riot') return m24Riot(m, true);
    if (checkpoint === 'm24fly') return m24Fly(m, true);
    m24Drive(m);
  },
  tick(m, dt) {
    m.t += dt;
    switch (m.phase) {
      case 'cut': m.obj = '...'; break;
      case 'drive': { const H = M24_SAFE; m.obj = 'Drive to <span class="hl">Reyes\'s place</span>, where Lena and Maya are hiding.'; setMarker(H.x, H.z + 2.2, 2, 0x6aff8a);
        if (dist2(player.pos, { x: H.x, z: H.z + 2.2 }) < 7) m24Tell(m); break; }
      case 'dock': {
        m24Guards(m, dt); if (mission !== m) return;
        const W = M24_DOCK.way, near = dist2(player.pos, W) < 2.2;
        m.obj = 'Get to the <span class="hl">yacht\'s bridge</span> at the end of the marina pier without being seen, and hide aboard. F from behind = takedown.'; setMarker(W.x, W.z, 1.2, 0x6aff8a);
        story.prompt = near ? 'Press <span class="key">E</span> to hide in the lifeboat' : '';
        story.onE = near ? () => { story.onE = null; story.prompt = ''; clearMarker(); fade(true); m.phase = 'cut'; setTimeout(() => { if (mission === m) m24Board(m); }, 600); return true; } : null;
        break; }
      case 'block': {
        m24Guards(m, dt); if (mission !== m) return;
        const up = m.guards.filter(g => !g.down).length, f = rowIn.front(1), near = !up && dist2(player.pos, f) < 2.2;
        m.obj = up ? `Take down <span class="hl">Tank</span> and <span class="hl">Cross</span> from behind (F). Stay out of their sight. (${up} left)` : 'Open <span class="hl">Moose\'s cell</span> (E).';
        if (up) clearMarker(); else setMarker(f.x, f.z, 1.2, 0x6aff8a);
        story.prompt = near ? 'Press <span class="key">E</span> to open the cell' : '';
        story.onE = near ? () => { story.onE = null; story.prompt = ''; clearMarker(); m24Free(m); return true; } : null;
        break; }
      case 'yard': { m24YardGate(); const left = m.peds.filter(p => peds.includes(p) && !p.down).length;
        m.obj = `The yard: Brick's crew wants a piece of you. Fists only. Left: <span class="hl">${left}</span>`; clearMarker();
        if (left === 0) { m.waitT = (m.waitT || 0) + dt; if (m.waitT > 1.2) { m.waitT = 0; m.phase = 'tank'; m.tank = m24Tank(m, 560, -150, 420, 'Brick'); m24Inmate(m, 562, -140, { hp: 60 }); m24Inmate(m, 558, -160, { hp: 60 });
          say(['<b>Brick:</b> Useless. All of you. Step aside, the big man is mine.']); } }
        break; }
      case 'tank': { m24YardGate();
        m.obj = 'Beat <span class="hl">Brick</span>. Fists only.'; clearMarker();
        if (m.tank && (m.tank.down || !peds.includes(m.tank))) { m.waitT = (m.waitT || 0) + dt; if (m.waitT > 1.4) { m.waitT = 0; m24AfterYard(m); } }
        break; }
      case 'sneak': {
        m24Guards(m, dt); if (mission !== m) return;
        const D = ISLE.door, near = dist2(player.pos, D) < 2.2, up = m.guards.filter(g => !g.down).length;
        m.obj = `Sneak through the prison to the door of Block D. Stay out of the guards' sight cones; take them down from behind with <span class="hl">F</span>. (${up} guards)`;
        setMarker(D.x, D.z, 1.2, 0x6aff8a);
        story.prompt = near ? 'Press <span class="key">E</span> to slip into Block D' : '';
        story.onE = near ? () => { story.onE = null; story.prompt = ''; clearMarker(); sfx.door(); fade(true); m.phase = 'cut'; setTimeout(() => { if (mission === m) m24Inside(m); }, 700); return true; } : null;
        break; }
      case 'riot': { const left = m.peds.filter(p => peds.includes(p) && !p.down).length;
        m.obj = `The riot: clear the block, no weapons. Left: <span class="hl">${left}</span>`; clearMarker();
        if (left === 0) { m.waitT = (m.waitT || 0) + dt; if (m.waitT > 1.2) { m.waitT = 0; m.phase = 'riot2'; const O = ROW_O; m.tank = m24Tank(m, O.x + 12, O.z + 4, 300);
          for (const [x, z] of [[10, 7], [13, 0], [7, 3]]) m24Inmate(m, O.x + x, O.z + z, { hp: 70 });
          say(['<b>Tank:</b> (roaring) You think a cop can save you? I\'ll do it myself!', '<b>Rico:</b> It\'s Tank! Moose, finish this!']); } }
        break; }
      case 'riot2': { const left = m.peds.filter(p => peds.includes(p) && !p.down).length;
        m.obj = `Tank and his crew. Left: <span class="hl">${left}</span>`; clearMarker();
        if (left === 0) { m.waitT = (m.waitT || 0) + dt; if (m.waitT > 1.2) { m.waitT = 0; m.phase = 'drag'; say(['<b>Rico:</b> Tank\'s out cold. Get him into your cell, Moose. Reyes already put Cross in mine!']); } }
        break; }
      case 'drag': { const f = rowIn.front(1), near = dist2(player.pos, f) < 2.2;
        m.obj = 'Drag Tank into <span class="hl">your cell</span> (press E at your cell door).'; setMarker(f.x, f.z, 1.2, 0x6aff8a);
        story.prompt = near ? 'Press <span class="key">E</span> to put Tank in your cell' : '';
        story.onE = near ? () => { story.onE = null; story.prompt = ''; clearMarker(); sfx.door(); m24Swap(m); return true; } : null;
        break; }
      case 'plane': case 'takeoff': case 'land': m24FlyTick(m, dt); break;
    }
  },
  done(m) { checkpoint = null; m24Leave(m); state.rewind = true; BIG.pos.set(M24_SAFE.x - 1.5, 0, M24_SAFE.z + 4); SMALL.pos.set(M24_SAFE.x + 1.5, 0, M24_SAFE.z + 4); cam.tx = BIG.pos.x; cam.tz = BIG.pos.z; save();
    toast('The swap', 'Tank and Cross took Moose and Rico\'s place at dawn'); },
  cleanup(m) { m24Leave(m); },
});
// ---- mission 7 helpers
const M7_ROUTE = [{ x: 120, z: 120 }, { x: 60, z: 120 }, { x: 60, z: 0 }, { x: -60, z: 0 }, { x: -60, z: -60 }, { x: 60, z: -60 }, { x: 60, z: -90 }, { x: 84, z: -95 }];
const M7_DEAL = { x: 90, z: -92 };
function m7Tail(m) {
  checkpoint = 'tail'; resetStory(); story.noCops = true;
  for (const p of m.peds) if (peds.includes(p)) removePed(p); m.peds = [];
  for (const v of m.objs) if (v.alive) v.remove(); m.objs = [];
  for (const c of crew) { c.car = null; c.hidden = c === COP; c.standUp(); }
  const L = PLACES.lockup;
  const v = m.car = (state.myCar.rico && spawnOwnCar(SMALL, { x: L.x + 6, z: 120 - LANE, a: -Math.PI / 2 })) || new Vehicle('muscle-car', L.x + 6, 120 - LANE, -Math.PI / 2, 'parked');
  v.special = true; v.mode = 'parked'; m.objs.push(v);
  for (const o of [...vehicles]) if (o !== v && o.mode === 'traffic' && (dist2(o.pos, v.pos) < 14 || Math.abs(o.pos.z - 120) < 8)) o.remove();
  setPlayer(SMALL); SMALL.pos.set(v.pos.x - 2, 0, v.pos.z - 3); BIG.pos.set(v.pos.x + 1, 0, v.pos.z - 3.5); state.hp = 100; cam.tx = v.pos.x; cam.tz = v.pos.z;
  m.phase = 'tocar'; m.t = 0; m.lostT = 0; m.closeT = 0; fade(false);
}
function m7DealSetup(m) {
  const D = M7_DEAL;
  const cc = m.crossCar = new Vehicle('suv', D.x + 9, D.z - 3, 0, 'parked'); cc.special = true; cc.tough = true; cc.parts.paint.color.setHex(0xe8e8e8); m.objs.push(cc);
  const van = new Vehicle('delivery-van', D.x - 2, D.z + 9, Math.PI / 2, 'parked'); van.special = true; van.tough = true; van.parts.paint.color.setHex(0x1f3a1f); m.objs.push(van);
  const C = m.cross = spawnPed('vee', D.x + 4, D.z - 1, LOOKS.lord); C.state = 'idle'; C.name = 'Salazar'; m.peds.push(C); // the drug lord buying from Voss
  const V = m.vossP = spawnPed('vee', D.x - 1, D.z - 1, LOOKS.viper); V.state = 'idle'; V.name = 'Voss'; m.peds.push(V);
  if (m.voss && m.voss.alive) { m.voss.pos.set(D.x - 7, 0, D.z - 4); m.voss.angle = Math.PI / 2; }
  m.gang = [];
  for (const [dx, dz] of [[-4, 3], [-1, 4], [2, 4], [5, 2.5], [-6, -3], [7, -5], [0, 7], [3, -5]]) { const g = spawnPed('civ', D.x + dx, D.z + dz, pick(LOOKS.vipers)); g.state = 'idle'; g.face = { x: D.x, z: D.z }; g.noDrop = true; g.scripted = true; m.peds.push(g); m.gang.push(g); }
}
function m7Deal(m, retry) { /* Moose crashes the deal */
  checkpoint = 'fight'; resetStory(); story.noCops = true; story.deny = [2];
  const D = M7_DEAL;
  if (retry) { for (const p of m.peds) if (peds.includes(p)) removePed(p); m.peds = []; for (const v of m.objs) if (v.alive) v.remove(); m.objs = [];
    m.car = new Vehicle('muscle-car', D.x - 34, D.z, Math.PI / 2, 'parked'); m.car.special = true; m.objs.push(m.car); m7DealSetup(m); }
  const v = m.car;
  if (player.car) { player.car.speed = 0; }
  for (const c of [BIG, SMALL]) { c.car = null; c.hidden = false; c.standUp(); }
  v.mode = 'parked'; v.driverSeat = null; v.speed = 0;
  const sd = v.angle + Math.PI / 2; BIG.pos.set(v.pos.x + Math.sin(sd) * 2.4, 0, v.pos.z + Math.cos(sd) * 2.4); SMALL.pos.set(v.pos.x - Math.sin(sd) * 2.4, 0, v.pos.z - Math.cos(sd) * 2.4);
  resolveStatic(BIG.pos, 0.4); resolveStatic(SMALL.pos, 0.4);
  setPlayer(BIG); state.hp = 100; state.armor = 50; state.cur = 'fists'; cam.tx = BIG.pos.x; cam.tz = BIG.pos.z; story.zoom = 26;
  for (const g of m.gang) { g.scripted = false; g.role = 'gang'; g.state = 'hostile'; g.melee = true; g.armed = false; g.dmg = 6; g.hp = g.maxHp = 45; }
  m.gang.slice(0, 2).forEach(g => { g.melee = false; g.armed = true; });
  // Salazar and Voss jump in their cars and race off
  m.bosses = [];
  for (const [who, car] of [[m.cross, m.crossCar], [m.vossP, m.voss]]) { if (who && peds.includes(who)) removePed(who); if (!car || !car.alive) continue; car.mode = 'script'; car.route = { route: roadRoute(car.pos, { x: 175, z: -175 }), i: 0 }; m.bosses.push({ v: car }); }
  m.phase = 'fight'; m.t = 0;
  big('BREAK IT UP', 'passed', 'Moose: beat down Voss\'s crew', 2.4);
  say(['<b>Moose:</b> Party\'s over!', '<b>Salazar:</b> (shouting) You said no surprises, Voss!', '<b>Voss:</b> (shouting) It\'s the convicts! Kill them!']);
}
function m7Heat(m, fresh) { /* Reyes has called it in: Rico takes the wheel and outruns every cop in the city */
  checkpoint = 'heat'; resetStory(); story.noCops = false; story.deny = [0, 2];
  for (const p of m.peds) if (peds.includes(p) && !p.down) removePed(p);
  const D = M7_DEAL;
  if (!fresh || !m.car || !m.car.alive || m.car.burnT > 0) { for (const v of m.objs) if (v.alive && v !== m.car) v.remove(); m.objs = [];
    if (m.car && m.car.alive) m.car.remove(); m.car = new Vehicle('muscle-car', D.x - 34, D.z, Math.PI / 2, 'parked'); m.car.special = true; m.objs.push(m.car); }
  const v = m.car; fade(true);
  setTimeout(() => { if (mission !== m) return;
    for (const c of [BIG, SMALL]) { c.standUp(); c.hidden = false; }
    v.speed = 0; v.hp = v.maxHp; v.burnT = 0;
    if (!v.boosted) { v.boosted = true; v.maxSpeed *= 1.35; v.accel *= 1.4; } // Rico's driving: quicker than the cops and anything on the road
    setPlayer(SMALL); SMALL.car = v; v.driverSeat = SMALL; v.mode = 'player'; BIG.car = v; BIG.hidden = true; SMALL.hidden = false;
    player.pos.set(v.pos.x, 0, v.pos.z); cam.tx = v.pos.x; cam.tz = v.pos.z;
    state.heat = STAR_AT[2]; evadeT = 0; BIG.heat = 0;
    for (let i = 0; i < 2; i++) { const pv = spawnTraffic('police', 50); if (pv) { pv.mode = 'police'; pv.siren = true; pv.driver = true; } }
    fade(false); big('WANTED', 'wasted', 'Rico drives: lose the cops', 2.2); tone(700, 0.3, 'sawtooth', 0.04); tone(900, 0.3, 'sawtooth', 0.04, 0, 0.32);
    say(['<b>Rico:</b> Get in, big guy! I\'m driving!', '<b>Moose:</b> Just get us out of here.', '<b>Rico:</b> Watch this.']);
  }, 600);
  m.phase = 'heat'; m.t = 0;
}
// ---- mission 6 helpers
let M6_HIDE, M6_MEET, M6_WALK, M6_POSTS; // set once FACT exists, below
function m6Sneak(m) {
  checkpoint = 'sneak'; resetStory(); story.noCops = true; story.deny = [0, 1, 2]; factReset();
  for (const p of m.peds) if (peds.includes(p)) removePed(p); m.peds = [];
  const me = player, mate = m.mate; for (const c of [me, mate]) { c.car = null; c.hidden = false; c.standUp(); }
  const e = factIn.spots.exit; me.pos.set(e.x - 0.5, 0, e.z - 1); me.angle = -Math.PI * 0.75; mate.pos.set(e.x + 0.6, 0, e.z - 0.2); state.hp = 100;
  cam.tx = me.pos.x; cam.tz = me.pos.z; story.zoom = 24;
  m.guards = [];
  for (const route of [FACT_ROUTES[1], FACT_ROUTES[2], [[-16, 0], [-16, 10]].map(([x, z]) => ({ x: FACT.O.x + x, z: FACT.O.z + z }))]) {
    const g = spawnPed('gang', route[0].x, route[0].z, pick(LOOKS.vipers)); g.state = 'idle'; g.route = route; g.ri = 0; g.wait = rand(0.5, 2); g.sus = 0; g.noDrop = true; g.armed = true;
    g.cone = factCone(); m.guards.push(g); m.peds.push(g); }
  const V = m.voss = spawnPed('vee', M6_MEET.x - 1.3, M6_MEET.z, LOOKS.viper); V.state = 'idle'; V.face = { x: M6_MEET.x + 3, z: M6_MEET.z }; V.name = 'Voss'; m.peds.push(V);
  story.onF = () => { const g = m.guards.find(q => !q.down && dist2(q.pos, player.pos) < 1.8); if (!g) return false;
    const toP = Math.atan2(player.pos.x - g.pos.x, player.pos.z - g.pos.z); player.punchT = PUNCH_T; faceTo(player, g.pos);
    if (Math.abs(angDiff(g.angle, toP)) < 1.4) { toast('He sees you coming!', 'Take guards down from behind'); g.sus = 1; return true; }
    knockDown(g, false, 1); sfx.punch(); floatText('TAKEDOWN', g.pos, '#6ab8ff'); g.cone.visible = false; return true; };
  fade(false); m.phase = 'sneak'; m.t = 0;
  toast('Stay hidden', 'Cones show where guards look. K = crouch (walking and running near a guard make noise). F behind a guard = takedown. If a guard sees a body, it\'s over');
  say([player === BIG ? '<b>Moose:</b> (whispering) Stay behind me, kid.' : '<b>Rico:</b> (whispering) Follow me. And try to walk quietly, big guy.']);
}
function m6Meeting(m) { /* hidden behind the machines: Cross walks in to meet Voss */
  m.phase = 'hide'; m.t = 0; story.lock = true; story.onF = null; fade(true);
}
function m6Hidden(m) { /* both of them crouched in the corner between the machine and the crates, where nobody can see them */
  m.phase = 'meet'; m.t = 0; m.step = 0; player.pos.set(M6_HIDE.x + 0.7, 0, M6_HIDE.z - 0.1); m.mate.pos.set(M6_HIDE.x - 1, 0, M6_HIDE.z - 0.1); player.moving = m.mate.moving = false; crouching = true; crouchWho = player; fade(false);
  m.guards.forEach((g, i) => { g.cone.visible = false; if (!g.down) { g.state = 'idle'; g.route = null; g.pos.set(M6_POSTS[i].x, 0, M6_POSTS[i].z); g.face = M6_MEET; } });
  for (const c of factIn.cones) c.visible = false;
  m.guardsOff = true;
  const e = factIn.spots.exit, C = m.cross = spawnPed('vee', e.x, e.z, LOOKS.kane); C.state = 'idle'; C.name = 'Cross'; m.peds.push(C);
  story.camFocus = { pos: new THREE.Vector3(M6_MEET.x + 1, 0, M6_MEET.z + 2.5) }; story.zoom = 15;
  say(['<b>' + m.mate.name + ':</b> (whispering) Get down. Somebody\'s coming.']);
}
function m6Escape(m) {
  checkpoint = 'sneak'; m.phase = 'escape'; m.t = 0; story.lock = false; story.camFocus = null; story.zoom = 24; story.deny = [0, 1, 2];
  crouching = false; if (m.cross) { m.cross.goal = factIn.spots.exit; m.cross.gotoSp = 5; }
  for (const [x, z] of [[-14, -4], [2, 2], [-2, 11], [10, -2]]) { const g = spawnPed('gang', FACT.O.x + x, FACT.O.z + z, pick(LOOKS.vipers)); g.state = 'hostile'; g.armed = true; g.hp = g.maxHp = 40; g.noDrop = true; m.peds.push(g); }
  for (const g of m.guards) if (!g.down) { g.state = 'hostile'; g.cone.visible = false; }
  big('SPOTTED', 'wasted', 'Get out of the steelworks!', 1.8); tone(880, 0.25, 'square', 0.05); tone(660, 0.25, 'square', 0.05, 0, 0.27);
  say(['<b>Viper:</b> (shouting) Hey! Behind the machines! It\'s them!', '<b>Voss:</b> (shouting) Get them!', '<b>' + m.mate.name + ':</b> Run!']);
}
function m6Away(m) { /* outside: lose the Viper cars, then call Reyes */
  checkpoint = 'away'; resetStory(); story.noCops = true; story.deny = [0, 1, 2]; factReset();
  for (const p of m.peds) if (peds.includes(p)) removePed(p); m.peds = [];
  for (const v of m.objs) if (v.alive) v.remove(); m.objs = [];
  const S = FACTORY.side, mate = m.mate; for (const c of [player, mate]) { c.car = null; c.hidden = false; c.standUp(); }
  player.pos.set(S.x + 1.5, 0, S.z); mate.pos.set(S.x + 1.5, 0, S.z + 1.5); state.hp = Math.max(state.hp, 60);
  const car = m.car = new Vehicle(state.myCar[charKey(player)] ? 'muscle-car' : pick(['sedan', 'coupe', 'muscle-car']), S.x + 6, S.z + 4, 0, 'parked'); car.special = true; m.objs.push(car);
  cam.tx = player.pos.x; cam.tz = player.pos.z;
  m.chasers = [];
  for (const [x, z, a] of [[FACTORY.yard.x - 20, 60 - LANE, Math.PI / 2], [FACTORY.yard.x + 30, 60 + LANE, -Math.PI / 2], [FACTORY.yard.x - 40, 60 + LANE, Math.PI / 2]]) {
    const g = new Vehicle(pick(['muscle-car', 'coupe', 'sports-car']), x, z, a, 'script'); g.special = true; g.parts.paint.color.setHex(0x1f4a1f); g.maxHp = g.hp = 120; g.shootCd = rand(1, 2); m.objs.push(g); m.chasers.push(g); }
  fade(false); m.phase = 'away'; m.t = 0;
  big('ESCAPE', 'passed', 'Lose the Vipers: get to the police station', 2.4);
  say(['<b>' + mate.name + ':</b> Car! Get in, go, go!', '<b>' + player.name + ':</b> The police station. They won\'t follow us there.']);
}
// ---- mission 4 / 5 helpers
function m4Follow(m) { /* checkpoint: Rico in the back of a police car, Moose follows */
  checkpoint = 'follow'; resetStory(); story.noCops = true; state.heat = 0;
  for (const p of m.peds) if (peds.includes(p)) removePed(p); m.peds = [];
  for (const v of m.objs) if (v.alive && v !== m.car) v.remove(); m.objs = m.car && m.car.alive ? [m.car] : [];
  const pv = m.pcar = new Vehicle('police', 168, -LANE, -Math.PI / 2, 'script'); pv.special = true; pv.siren = true; m.objs.push(pv);
  pv.route = { route: roadRoute(pv.pos, PLACES.police), i: 0 };
  SMALL.car = pv; SMALL.hidden = true; COP.hidden = true;
  if (!m.car || !m.car.alive) { m.car = new Vehicle('muscle-car', 180 + LANE, -30, 0, 'parked'); m.car.special = true; m.objs.push(m.car); }
  /* Moose waits around the corner on the side street, out of sight, watching the junction */
  const v = m.car; v.pos.set(180 + LANE, 0, -30); v.angle = 0; v.model.rotation.x = 0; v.slip = v.angle; v.speed = 0; v.hp = v.maxHp; v.burnT = 0; v.lift = 0;
  for (const o of [...vehicles]) if (o !== v && o !== pv && o.mode === 'traffic' && (dist2(o.pos, v.pos) < 16 || dist2(o.pos, pv.pos) < 12)) o.remove();
  BIG.hidden = false; BIG.car = v; v.driverSeat = BIG; v.mode = 'player'; setPlayer(BIG); state.hp = 100;
  cam.tx = v.pos.x; cam.tz = v.pos.z; story.deny = [1, 2]; story.noExit = false; fade(false);
  m.phase = 'follow'; m.t = 0; m.lostT = 0; m.hit = false; m.shot = false; m.ricoOut = false; m.ricoIn = false; m.gang = null; m.fight = false; m.asked = false;
  toast('Checkpoint', 'Follow the police car');
}
function m4Choice(m, ch) {
  state.vipers = ch; save(); story.lock = true;
  if (ch === 'join') { m.phase = 'join_end'; m.t = 0; say(['<b>Moose:</b> One job. Then Rico and I walk.', '<b>Viper:</b> Smart man. Come to the factory when you\'re ready. We hit Harbor Bank.', '<b>Rico:</b> (quietly) Moose... I have a bad feeling about this.']); }
  else { m.phase = 'refuse_hit'; m.t = 0; say(['<b>Moose:</b> We don\'t work for snakes. Come on, Rico.', '<b>Viper:</b> Wrong answer.']); }
}
function bankWay(p, t) { /* the next spot to walk to inside the bank: around the glass counter through its gate, and through the vault door */
  const O = BANK.O, GX = O.x + 14.5, zone = z => z > O.z - 4 ? 0 : z > O.z - 12 ? 1 : 2, a = zone(p.z), b = zone(t.z);
  if (a === b) return t;
  if (a === 0 || (a === 1 && b === 0)) { const side = a === 0 ? 1 : -1, near = O.z - 4 + side * 1.6, far = O.z - 4 - side * 1.6; return Math.abs(p.x - GX) > 1 && (p.z - near) * side > -1.2 ? { x: GX, z: near } : { x: GX, z: far }; }
  const side = a === 1 ? 1 : -1; return Math.abs(p.x - O.x) > 1.5 ? { x: O.x, z: O.z - 12 + side * 1.6 } : { x: O.x, z: O.z - 12 - side * 1.6 };
}
function m5Go(a, t, sp) { a.state = 'goto'; a.goal = bankWay(a.pos, t); a.gotoSp = sp; }
function m5Allies(m, dt) { for (const [i, a] of m.allies.entries()) { if (!peds.includes(a) || a.down) continue; const t = { x: player.pos.x + (i ? 1.6 : -1.6), z: player.pos.z + 1.6 }; if (Math.hypot(a.pos.x - t.x, a.pos.z - t.z) > 1.2) m5Go(a, t, 4.5); } }
function m5Disarm(m) { /* the Vipers take their guns while they are locked up */
  if (!m.savedW) m.savedW = [BIG, SMALL].map(c => [c, c.weapons, c.cur]);
  for (const c of [BIG, SMALL]) { c.weapons = {}; c.cur = 'fists'; } if (player !== COP) loadCur();
}
function m5Rearm(m) { if (!m.savedW) return; for (const [c, w, cur] of m.savedW) { c.weapons = w; c.cur = cur || 'fists'; } m.savedW = null; if (player !== COP) loadCur(); }
function m5Heist(m) {
  const O = BANK.O; resetStory(); story.noCops = true; story.deny = [1, 2];
  SMALL.hidden = true; COP.hidden = true; for (const p of m.peds) if (peds.includes(p)) removePed(p); m.peds = [];
  setPlayer(BIG); state.hp = 100; BIG.pos.set(O.x, 0, O.z + 9.5); BIG.angle = Math.PI; cam.tx = BIG.pos.x; cam.tz = BIG.pos.z;
  m.guards = []; m.civs = []; m.allies = [];
  for (const [gx, gz] of [[O.x - 12, O.z + 2], [O.x + 13, O.z - 1], [O.x + 3, O.z - 8]]) { const g = spawnPed('gang', gx, gz, LOOKS.guard); g.state = 'guard'; g.armed = true; g.hp = 55; g.maxHp = 55; m.guards.push(g); m.peds.push(g); }
  for (const [cx, cz] of [[O.x - 6, O.z + 4], [O.x + 7, O.z + 5], [O.x - 6, O.z - 6.5]]) { const c = spawnPed('civ', cx, cz); c.state = 'idle'; c.face = BIG.pos; m.civs.push(c); m.peds.push(c); }
  for (const s of [-1, 1]) { const a = spawnPed('vee', O.x + s * 1.6, O.z + 11, pick(LOOKS.vipers)); a.state = 'idle'; m.allies.push(a); m.peds.push(a); }
  fade(false); m.phase = 'h_guards'; m.t = 0; story.zoom = 26;
  say(['<b>Moose:</b> Everybody down!']);
}
function m5Locked(m) { /* Moose and Rico wake up in the factory cell */
  checkpoint = null; resetStory(); story.noCops = true; story.lock = true; story.deny = [0, 1, 2]; factReset();
  for (const p of m.peds) if (peds.includes(p)) removePed(p); m.peds = [];
  const c = factIn.spots.inCell; BIG.hidden = false; SMALL.hidden = false; COP.hidden = true; BIG.car = SMALL.car = null; m5Disarm(m);
  BIG.pos.set(c.x - 1, 0, c.z); SMALL.pos.set(c.x + 1.2, 0, c.z + 0.6); setPlayer(SMALL); faceTo(BIG, SMALL.pos); faceTo(SMALL, BIG.pos);
  story.camFocus = { pos: new THREE.Vector3(c.x, 0, c.z) }; story.zoom = 14; cam.tx = c.x; cam.tz = c.z; fade(false);
  big('LOCKED UP', 'wasted', 'The Vipers\' factory', 2.2);
  say(state.vipers === 'join' ? ['<b>Rico:</b> Moose. Moose! Wake up.', '<b>Moose:</b> Ugh. They took the money... and us.', '<b>Rico:</b> I said I had a bad feeling!', '<b>Moose:</b> Reyes will find us.']
    : ['<b>Rico:</b> Moose. Moose! Wake up.', '<b>Moose:</b> Ugh. My head. Where are we?', '<b>Rico:</b> Some old factory. They\'re waiting for Cross to come and get us.', '<b>Moose:</b> Reyes will find us.']);
  m.phase = 'locked'; m.t = 0;
}
function m5Reyes(m) {
  checkpoint = 'reyes'; resetStory(); story.noCops = true; story.deny = [0, 1]; m5Disarm(m);
  BIG.hidden = true; SMALL.hidden = true; COP.hidden = false;
  const P = PLACES.police; COP.pos.set(P.x + 6, 0, P.z + 2); COP.car = null; setPlayer(COP); state.hp = 100;
  cam.tx = COP.pos.x; cam.tz = COP.pos.z; fade(false);
  for (const v of m.objs) if (v.alive) v.remove(); m.objs = [];
  const pc = new Vehicle('police', P.x + 12, -120 - LANE, Math.PI / 2, 'parked'); pc.special = true; m.objs.push(pc);
  const van = new Vehicle('delivery-van', FACTORY.yard.x, FACTORY.yard.z, Math.PI, 'parked'); van.special = true; van.parts.paint.color.setHex(0x1f3a1f); m.objs.push(van);
  say(['<b>Officer Reyes:</b> Moose and Rico aren\'t answering. The Vipers have them, I know it.', '<b>Officer Reyes:</b> Rico\'s phone pinged near the east docks before it died. Time to take a drive.']);
  toast('Playing as Officer Reyes', 'Your patrol car is parked on the street');
  m.phase = 'search'; m.t = 0;
}
function m5Lesson(m) { /* the first sneaking mission: Reyes shows how guards see and hear, then you try K yourself */
  const O = FACT.O, e = factIn.spots.exit, Y = '<b>Officer Reyes:</b> ', gx = O.x + 9, gz = O.z + 6;
  m.phase = 'lesson'; story.lock = true; for (const g of m.guards) g.cone.visible = false;
  const cone = factCone(); cone.position.set(gx, 0.06, gz); cone.rotation.y = Math.PI - Math.PI / 2; cone.visible = false;
  const wide = { p: [e.x + 1.6, 3.4, e.z + 4.6], l: [O.x + 11, 0.9, O.z + 5], fov: 50 }, gcam = { p: [gx - 3.4, 2.6, gz - 6.6], l: [gx, 1.0, gz - 0.6], fov: 46 }, low = { p: [e.x - 4.8, 1.4, e.z - 1.5], l: [e.x - 0.4, 0.75, e.z - 0.2], fov: 42 }, side = { p: [gx + 4.2, 2.0, gz - 2.0], l: [gx, 0.95, gz - 0.7], fov: 50 };
  cinema({ mus: 'suspense', at: { x: e.x - 3, z: e.z - 3 }, wideAng: 0.6, wideR: 8, who: { 'Officer Reyes': 'reyes' }, hideCars: [],
    cast: { reyes: { x: e.x, z: e.z - 1, ang: -2.4 }, guard: { x: gx, z: gz, ang: Math.PI, look: 'vipers' } },
    steps: [{ cam: wide, d: 1.0 },
      { s: Y + '(whispering) Guards. The yellow cone is what they can see. Stay out of it.', cam: gcam, do: () => { cone.visible = true; keyCard('SNEAKING', [['Yellow cone', 'What a guard can see']]); } },
      { s: Y + '(whispering) And they have ears. If I walk or run close by, they hear me.', f: { reyes: 'worried' }, a: { reyes: 'think' }, on: 'reyes', shot: 'close', do: () => keyCard('SNEAKING', [['Walking', 'Heard close by'], ['Running', 'Heard from far away']]) },
      { s: Y + '(whispering) So I crouch. Slow, but silent.', a: { reyes: 'crouch' }, f: { reyes: 'determined' }, cam: low, do: () => keyCard('SNEAKING', [['K', 'Crouch, and K again to stand up']]) },
      { cam: low, d: 1.2, m: { reyes: [e.x - 1.6, e.z - 1.3, 1.1, 0, 'crouchwalk'] } },
      { s: Y + '(whispering) Then I come up behind him, and he never knows.', a: { reyes: 'crouch' }, cam: side, do: S2 => { const r = S2.cast.reyes; r.goal = null; r.x = gx; r.z = gz + 1.4; r.ang = Math.PI; keyCard('SNEAKING', [['K', 'Crouch'], ['F', 'Take a guard down from behind']]); } }] },
    () => { keyCard(null); scene.remove(cone); const i = factIn.cones.indexOf(cone); if (i >= 0) factIn.cones.splice(i, 1); if (mission !== m) return;
      crouching = false; m.phase = 'teach'; m.t = 0; story.lock = false; COP.pos.set(e.x, 0, e.z - 1); cam.tx = COP.pos.x; cam.tz = COP.pos.z; });
}
function keyCard(title, rows) { /* the panel with key names during a cutscene */
  if (title) rows = TOUCH.card(rows); const c = $('keycard'); c.classList.toggle('hidden', !title); if (title) c.innerHTML = `<b>${title}</b>` + rows.map(([k, t]) => `<div><span>${k.split(' + ').map(q => `<i>${q}</i>`).join('')}</span><em>${t}</em></div>`).join('');
}
// ---------------------------------------------------------------- tutorials: short cutscenes with Rico and Moose, after each of the first five missions. Shops stay closed until their tutorial. Replay them from the pause menu
const TUTS = [null, ['The basics', 'On foot, fighting, driving, the hideout and the map'], ['The crew and the diner', 'Switching characters, food, Fresh Coat'], ['Clothes and cars', 'THREADS and WHEELS'], ['Guns and the Anchor', 'GUNS & AMMO and the bar'], ['The apartment', 'A second safehouse'], ['Calling the crew', 'Phone Moose, Rico and Reyes'], ['Side missions', 'Jobs for every character']];
const TUT_ORDER = [[1, 1], [2, 2], [6, 2], [3, 3], [7, 3], [4, 4], [5, 5]]; /* [tutorial, after which mission], in the order they play */
const tutSeen = c => c <= 5 ? c <= (state.tut || 0) : (state.tutSeen || []).includes(c) || state.mission >= 23;
const SHOP_AFTER = { diners: 2, respray: 2, threads: 3, cars: 3, guns: 4, bar: 4, safe: 5 }, SHOP_NAME = { diners: 'Diners', respray: 'Fresh Coat', threads: 'THREADS clothes', cars: 'WHEELS cars', guns: 'GUNS & AMMO', bar: 'The Anchor bar', safe: 'Apartment safehouse' };
const shopOpen = k => state.mission >= SHOP_AFTER[k];
function closedShop() { /* the shop you are standing at, if it is still closed */
  for (const k of ['diners', 'threads', 'cars', 'guns', 'safe']) if (!shopOpen(k) && SHOPS[k].some(p => nearSpot(p, 2))) return k;
  return !shopOpen('bar') && nearSpot(BAR.door, 2) ? 'bar' : null;
}
let locksFor = -1;
function refreshLocks() { /* closed shops have a grey ring and are not on the map yet */
  if (locksFor === state.mission) return; locksFor = state.mission; mapBase.relabel();
  for (const r of doorRings) { const p = r.userData.p, k = p === BAR.door ? 'bar' : ['diners', 'threads', 'cars', 'guns', 'safe'].find(q => SHOPS[q].includes(p)), open = !k || shopOpen(k); r.material.color.setHex(open ? r.userData.col : 0x70747c); r.material.opacity = open ? 0.8 : 0.35; }
}
const tutNext = () => { for (const [c, after] of TUT_ORDER) if (after <= state.mission && !tutSeen(c)) return c; return 0; };
function tutorial(ch, done) {
  if (ch > 5) return tutorialCrew(ch, done);
  const M = '<b>Moose:</b> ', R = '<b>Rico:</b> ', H = HOME.out, near = a => a.filter(p => !p.ps).sort((p, q) => dist2(p, H) - dist2(q, H))[0], clock0 = state.clock, tx = cam.tx, tz = cam.tz;
  const pickCh = L => { L = L.filter(q => q.ch === ch); for (const q of L) q.d = q.long ? 6.5 : 5; L.push({ d: 0.8 }); return L; }; /* time to read the keys */
  state.clock = 720; const car = new Vehicle('muscle-car', H.x + 9, H.z - 2.5, Math.PI / 2, 'parked'); car.special = true; car.render();
  const put = (S2, x, z, ang, both = true) => { for (const [id, dx] of [['moose', -0.9], ['rico', 0.9]]) { const a = S2.cast[id]; a.goal = null; a.x = x + dx * Math.cos(ang); a.z = z - dx * Math.sin(ang); a.ang = ang; a.anim = 'idle'; a.ch.root.visible = both; } cam.tx = x; cam.tz = z; };
  const door = (ch, P, who, line, title, rows) => ({ ch, s: (who === 'moose' ? M : R) + line, cam: { p: [P.x + 7, 3.2, P.z + 14.5], l: [P.x + 0.6, 3.5, P.z - 1], fov: 48 }, do: S2 => { put(S2, P.x + 1.4, P.z + 2.6, 0.35); keyCard(title, rows); } });
  const st = PLACES.police, rs = PLACES.respray, E = t => ['E', t];
  cinema({ mus: 'happy', at: H, wideAng: 0.5, wideR: 8, who: { Moose: 'moose', Rico: 'rico' }, hideCars: [],
    cast: { moose: { x: H.x - 0.9, z: H.z - 0.6, ang: Math.PI, look: cine3dLook(BIG) }, rico: { x: H.x + 0.9, z: H.z - 0.6, ang: Math.PI, look: cine3dLook(SMALL) } },
    steps: pickCh([
      { ch: 1, long: 1, s: R + 'Welcome to Harbor City, big guy. Let me show you around.', cam: { p: [H.x + 2.2, 2.0, H.z - 9], l: [H.x - 1.7, 1.5, H.z - 0.5], fov: 42 }, m: { moose: [H.x - 0.9, H.z - 2.6], rico: [H.x + 0.9, H.z - 2.6] }, do: () => keyCard('ON FOOT', [['W + A + S + D', 'Walk'], ['Shift', 'Run'], ['Space', 'Jump'], ['K', 'Crouch: silent near guards']]) },
      { ch: 1, s: M + 'And if somebody wants trouble?', a: { moose: 'guard' }, on: 'moose', shot: 'low', do: () => keyCard('FIGHTING', [['L', 'Punch or shoot (or left click)'], ['Q', 'Switch weapon'], ['R', 'Reload'], ['F', 'Hit someone up close']]) },
      { ch: 1, long: 1, s: R + 'My favorite part. Get in, and the city is yours.', a: { moose: 'idle', rico: 'point' }, cam: { p: [H.x + 6.5, 2.6, H.z - 13], l: [H.x + 5, 1.2, H.z - 2.4], fov: 46 }, do: S2 => { put(S2, H.x + 5.4, H.z - 4.2, Math.PI); S2.cast.rico.anim = 'point'; keyCard('DRIVING', [E('Get in or out'), ['W + S', 'Gas, brake and reverse'], ['A + D', 'Steer'], ['Space', 'Handbrake and drift'], ['Z', 'Zoom']]); } },
      { ch: 1, s: M + 'This is home. Sleep here to save the game. Your clothes are in the wardrobe.', cam: { p: [H.x + 5.5, 3.2, H.z - 13], l: [H.x - 0.6, 3.4, H.z + 2], fov: 48 }, do: S2 => { put(S2, H.x + 1.6, H.z - 1.4, Math.PI - 0.35); keyCard('SAFEHOUSE', [E('Go in, then E at the bed to save'), ['E', 'At the wardrobe: change clothes']]); } },
      door(2, near(SHOPS.diners), 'rico', 'Hurt? Eat something. A hot meal fixes everything.', 'DINER', [E('Buy food and get health back'), ['D', 'Diners on the map']]),
      door(4, near(SHOPS.guns), 'moose', 'Guns and ammo. Only when we have to.', 'GUNS & AMMO', [E('Buy guns, ammo and a vest'), ['G', 'Gun shops on the map']]),
      door(3, near(SHOPS.threads), 'rico', 'New clothes. Because orange is not my color.', 'THREADS', [E('Buy new clothes'), ['C', 'Clothes shops on the map']]),
      door(3, near(SHOPS.cars), 'rico', 'Buy a car here, and it\'s yours for good. One call, and it comes to you.', 'WHEELS', [E('Buy a car or customize it'), ['C', 'Have your car brought to you'], ['X', 'Your garage: pick any car you own']]),
      door(4, BAR.door, 'moose', 'The Anchor. One drink, Rico. One.', 'THE ANCHOR BAR', [E('Go in, then E at the bar for a drink')]),
      door(5, near(SHOPS.safe), 'moose', 'A second safehouse, across town. You can sleep and save here too.', 'APARTMENTS', [E('Go in, sleep and save'), ['S', 'Safehouses on the map']]),
      { ch: 2, s: R + 'Cops on your tail? Drive in here. Fresh paint, and they forget all about you.', cam: { p: [rs.x + 9, 5.5, rs.z - 15], l: [rs.x, 3.2, rs.z + 8], fov: 50 }, do: S2 => { put(S2, rs.x + 2, rs.z - 1, Math.PI, true); keyCard('FRESH COAT', [['Drive in', 'Lose all your stars for $100'], ['$', 'Fresh Coat on the map']]); } },
      { ch: 2, long: 1, s: M + 'Reyes works here. He\'s our man on the inside.', cam: { p: [st.x + 9, 4, st.z + 15], l: [st.x, 3, st.z - 3], fov: 48 }, do: S2 => { put(S2, st.x + 2, st.z + 3, 0.4); keyCard('THE CREW', [['1 + 2 + 3', 'Play as Moose, Rico or Reyes'], ['Colored bar', 'The health of each one']]); } },
      { ch: 1, s: R + 'Lost? Open the map. The yellow light is always our next job.', cam: { p: [H.x + 70, 85, H.z + 60], l: [H.x - 50, 0, H.z - 90], fov: 52 }, do: S2 => { put(S2, H.x, H.z - 1, Math.PI, false); keyCard('THE MAP', [['M', 'Open the map, click it to set a waypoint'], ['Esc', 'Pause, controls and tutorials'], ['I', 'Show or hide the help']]); } }]) },
    () => { keyCard(null); if (vehicles.includes(car)) car.remove(); state.clock = clock0; cam.tx = tx; cam.tz = tz; if (done) done(); });
}
function tutorialCrew(ch, done) { /* 6: calling each other, 7: side missions */
  const M = '<b>Moose:</b> ', R = '<b>Rico:</b> ', Y = '<b>Officer Reyes:</b> ', H = HOME.out, st = PLACES.police, rs = PLACES.respray, clock0 = state.clock, tx = cam.tx, tz = cam.tz; state.clock = 720;
  const cars = [new Vehicle('muscle-car', H.x + 9, H.z - 2.5, Math.PI / 2, 'parked'), new Vehicle('sports-car', rs.x + 6.4, rs.z - 1.5, 0.25, 'parked'), new Vehicle('police', st.x + 7, st.z + 3.4, 0.5, 'parked')]; for (const c of cars) { c.special = true; c.render(); }
  const at = (S2, list) => { for (const id of ['moose', 'rico', 'reyes']) { const a = S2.cast[id], p = list[id]; a.ch.root.visible = !!p; a.goal = null; if (p) { a.x = p[0]; a.z = p[1]; a.ang = p[2]; a.anim = p[3] || 'idle'; a.at = 0; } } const f = Object.values(list)[0]; cam.tx = f[0]; cam.tz = f[1]; };
  const home = { p: [H.x + 2.2, 2.0, H.z - 9], l: [H.x - 1.7, 1.5, H.z - 0.5], fov: 42 }, homeCar = { p: [H.x + 6.5, 2.6, H.z - 13], l: [H.x + 5, 1.2, H.z - 2.4], fov: 46 }, shop = { p: [rs.x + 7, 2.6, rs.z - 11.5], l: [rs.x + 4.4, 1.4, rs.z], fov: 44 }, cops = { p: [st.x + 6.5, 2.6, st.z + 13.5], l: [st.x + 3.6, 1.5, st.z + 2], fov: 44 }, B = Math.PI;
  const steps = ch === 6 ? [
    { s: M + 'Need a hand? Pick up the phone. We call each other all the time.', cam: home, do: S2 => { at(S2, { moose: [H.x - 0.9, H.z - 2.6, B, 'phone'] }); keyCard('CALL THE CREW', [['4', 'Call Moose'], ['5', 'Call Rico'], ['6', 'Call Officer Reyes']]); } },
    { s: R + '(phone) Got you, big guy. Stay there, I\'m on my way.', cam: shop, do: S2 => { at(S2, { rico: [rs.x + 2.6, rs.z - 2.2, B, 'phone'] }); keyCard('CALLING RICO', [['5', 'Call Rico to you'], ['Close by', 'He walks over'], ['Far away', 'He drives over']]); } },
    { s: Y + '(phone) Cops after you? Call me. I pretend to arrest you, and your stars are gone.', cam: cops, do: S2 => { at(S2, { reyes: [st.x + 2.4, st.z + 4.2, 0.2, 'phone'] }); keyCard('CALLING REYES', [['6', 'Call Reyes to you'], ['Wanted?', 'He clears your stars when he arrives']]); } },
    { s: R + 'When we get there, we ride with you, and we fight next to you.', cam: homeCar, do: S2 => { at(S2, { rico: [H.x + 5.4, H.z - 4.2, B], moose: [H.x + 3.6, H.z - 3.9, B, 'guard'], reyes: [H.x + 7.2, H.z - 4.1, B, 'cross'] }); keyCard('TOGETHER', [['3 minutes', 'He stays with you and fights'], ['C', 'In a car: call everyone close by in'], ['1 + 2 + 3', 'Play as somebody else']]); } }]
  : [
    { s: R + 'Short on cash? We all have side missions. Good money, any time you want.', cam: home, do: S2 => { at(S2, { rico: [H.x + 0.9, H.z - 2.6, B], moose: [H.x - 0.9, H.z - 2.6, B, 'cross'] }); keyCard('SIDE MISSIONS', [['1 + 2 + 3', 'Press the number of the one you are playing'], ['Same number', 'Again: skip to a different one'], ['Y', 'Start it over']]); } },
    { s: R + 'Me? I steal cars, I race, and I deliver. If it has wheels, call me.', cam: homeCar, do: S2 => { at(S2, { rico: [H.x + 5.4, H.z - 4.2, B, 'point'] }); keyCard('RICO\'S SIDE MISSIONS', [['2', 'Switch to Rico, then 2 again to start'], ['Jobs', 'Car theft, street race, delivery, bank job']]); } },
    { s: M + 'I collect debts, I guard people, and I wrestle. Somebody has to.', cam: home, do: S2 => { at(S2, { moose: [H.x - 0.9, H.z - 2.6, B, 'guard'] }); keyCard('MOOSE\'S SIDE MISSIONS', [['1', 'Switch to Moose, then 1 again to start'], ['Jobs', 'Debts, bodyguard, wrestling, bank job']]); } },
    { s: Y + 'And I answer police calls. Thieves, getaway cars, armed robbers.', cam: cops, do: S2 => { at(S2, { reyes: [st.x + 2.4, st.z + 4.2, 0.2, 'cross'] }); keyCard('REYES\'S CALLOUTS', [['3', 'Switch to Reyes, then 3 again to start'], ['B', 'Have a patrol car brought to you']]); } },
    { s: R + 'Sometimes a side mission opens the next part of our story. The box at the top tells you who has to do it.', cam: home, do: S2 => { at(S2, { rico: [H.x + 0.9, H.z - 2.6, B], moose: [H.x - 0.9, H.z - 2.6, B] }); keyCard('WHAT\'S NEXT?', [['Top left', 'Who has to do what for the next mission']]); } }];
  for (const q of steps) q.d = 6; steps.push({ d: 0.8 });
  cinema({ mus: 'happy', at: H, wideAng: 0.5, wideR: 8, who: { Moose: 'moose', Rico: 'rico', 'Officer Reyes': 'reyes' }, hideCars: [], cast: { moose: { x: H.x - 0.9, z: H.z - 2.6, ang: B, look: cine3dLook(BIG) }, rico: { x: H.x + 0.9, z: H.z - 2.6, ang: B, look: cine3dLook(SMALL) }, reyes: { x: H.x + 2, z: H.z - 2.6, ang: B, look: 'reyes' } }, steps },
    () => { keyCard(null); for (const c of cars) if (vehicles.includes(c)) c.remove(); state.clock = clock0; cam.tx = tx; cam.tz = tz; if (done) done(); });
}
function tutReady() { return started && !mission && !job && !callout && !ride && !uiMenu && !fly && !paused && state.hp > 0 && stars() === 0 && !(player.car && Math.abs(player.car.speed) > 1) && tutNext() > 0; }
function tourTick() { /* back in free roam after a mission: the next tutorial */
  refreshLocks(); if (!tutReady() || bigT > 0 || subT > 0) return;
  const c = tutNext(); if (c > 5) state.tutSeen = [...(state.tutSeen || []), c]; else state.tut = c; save();
  tutorial(c, () => { const open = Object.keys(SHOP_AFTER).filter(k => SHOP_AFTER[k] === c).map(k => SHOP_NAME[k]); toast(open.length ? 'Now open: ' + open.join(', ') : 'Tutorial finished', 'Watch it again from the pause menu (Esc)'); });
}
function tutMenu() {
  openMenu('TUTORIALS', 'Finish missions to unlock more', TUT_ORDER.map(([c, after]) => { const t = TUTS[c], ok = state.mission >= after; return { label: t[0], right: ok ? t[1] : 'after Mission ' + after, act: () => { if (!ok) return; closeMenu(); tutorial(c); } }; }));
}
function m5Sneak(m, retry) {
  checkpoint = 'sneak'; resetStory(); story.noCops = true; story.deny = [0, 1]; factReset(); m5Disarm(m);
  for (const p of m.peds) if (peds.includes(p)) removePed(p); m.peds = [];
  if (COP.car) { COP.car = null; } setPlayer(COP); state.hp = 100; COP.hidden = false;
  const c = factIn.spots.inCell, e = factIn.spots.exit; BIG.hidden = false; SMALL.hidden = false; BIG.car = SMALL.car = null;
  BIG.pos.set(c.x - 1, 0, c.z); SMALL.pos.set(c.x + 1.2, 0, c.z + 0.6);
  COP.pos.set(e.x, 0, e.z - 1); COP.angle = Math.PI; cam.tx = COP.pos.x; cam.tz = COP.pos.z; story.zoom = 24;
  m.guards = [];
  for (const route of FACT_ROUTES) { const g = spawnPed('gang', route[0].x, route[0].z, pick(LOOKS.vipers)); g.state = 'idle'; g.route = route; g.ri = 0; g.wait = rand(0.5, 2); g.sus = 0; g.noDrop = true; g.armed = true;
    g.cone = factCone(); m.guards.push(g); m.peds.push(g); }
  story.onF = () => { const g = m.guards.find(q => !q.down && dist2(q.pos, player.pos) < 1.8); if (!g) return false;
    const toP = Math.atan2(player.pos.x - g.pos.x, player.pos.z - g.pos.z); player.punchT = PUNCH_T; faceTo(player, g.pos);
    if (Math.abs(angDiff(g.angle, toP)) < 1.4) { toast('He sees you coming!', 'Take guards down from behind'); g.sus = 1; return true; }
    knockDown(g, false, 1); sfx.punch(); floatText('TAKEDOWN', g.pos, '#6ab8ff'); g.cone.visible = false; return true; };
  fade(false); m.t = 0;
  if (!retry) return m5Lesson(m);
  m.phase = 'sneak'; story.lock = false;
  toast('Stay hidden', 'Cones show where guards look. K = crouch (walking and running near a guard make noise). F behind a guard = takedown. If a guard sees a body, it\'s over');
}
function m5Brawl(m, retry) { /* the cell is open: the whole gang comes running, Moose takes them on */
  checkpoint = 'brawl'; resetStory(); story.noCops = true; story.deny = [1, 2];
  if (retry) { factReset(); for (const p of m.peds) if (peds.includes(p)) removePed(p); m.peds = []; }
  factOpenCell(); for (const c of factIn.cones) c.visible = false; m5Rearm(m); if (!retry) toast('Reyes brought their guns back', 'Moose fights, Rico and Reyes cover him');
  const c = factIn.spots.inCell, cs = factIn.spots.cell;
  for (const q of crew) { q.hidden = false; q.car = null; q.standUp(); q.hp = 100; }
  if (retry) { BIG.pos.set(c.x + 2, 0, c.z); SMALL.pos.set(c.x, 0, c.z + 1); COP.pos.set(cs.x + 1, 0, cs.z); }
  setPlayer(BIG); state.hp = 100; state.armor = 50; state.cur = 'fists'; cam.tx = BIG.pos.x; cam.tz = BIG.pos.z; story.zoom = 26;
  m.phase = 'brawl'; m.t = 0; m.waveN = 1; m5Wave(m, 7);
  tone(880, 0.25, 'square', 0.05); tone(660, 0.25, 'square', 0.05, 0, 0.27);
  big('BREAK OUT', 'passed', 'Moose: fight! Reyes and Rico have your back', 2.4);
  say(['<b>Viper:</b> (shouting) They\'re loose! Get them!', '<b>Moose:</b> Finally. My turn.', '<b>Rico:</b> I\'ve got your back, big guy!', '<b>Officer Reyes:</b> Rico, stay with me. Cover Moose!']);
}
function m5Wave(m, n) {
  const O = FACT.O; m.wave = [];
  for (let i = 0; i < n; i++) { const fromBack = i % 2, x = fromBack ? O.x + 12 + rand(-2, 4) : O.x - 6 + rand(-6, 6), z = O.z + 11 + rand(-1, 1.5);
    const g = spawnPed('gang', x, z, pick(LOOKS.vipers)); g.state = 'hostile'; g.melee = m.waveN === 1 || i % 3 !== 0; g.armed = !g.melee; g.dmg = 6; g.hp = 40; g.maxHp = 40; g.noDrop = true; m.wave.push(g); m.peds.push(g); }
}
let crouching = false, crouchWho = null, stepNoise = 0;
function heard(g, d, dt) { /* walking or running near a guard makes noise and he turns toward it; crouching (K) is silent */
  if (player.car || !stepNoise) return 0;
  const r = stepNoise > 1 ? 10 : 5; if (d > r) return 0;
  /* he stops where he is and spins around toward the sound, then keeps staring that way for a few seconds */
  g.heardAng = Math.atan2(player.pos.x - g.pos.x, player.pos.z - g.pos.z); g.heardUntil = now + 3;
  if (g.state === 'goto') { g.state = 'idle'; g.ri = (g.ri + g.route.length - 1) % g.route.length; } g.wait = Math.max(g.wait || 0, 3); g.moving = false;
  if (!g.heardT || now - g.heardT > 4) { g.heardT = now; floatText('?', g.pos, '#ffd040'); }
  return dt * (stepNoise > 1 ? 1.1 : 0.6) * (1 - d / r * 0.5);
}
function m5Guards(m, dt) {
  for (const g of m.guards) {
    if (g.down) { g.cone.visible = false; continue; }
    if (g.state === 'idle') { g.wait -= dt; if (g.wait <= 0) { g.ri = (g.ri + 1) % g.route.length; g.goal = g.route[g.ri]; g.state = 'goto'; g.gotoSp = 1.6; g.wait = rand(1.2, 2.6); g.face = null; } }
    else if (g.state !== 'goto') { g.state = 'idle'; }
    if (g.state === 'idle') g.angle += g.heardUntil > now ? angDiff(g.angle, g.heardAng) * Math.min(1, dt * 9) : Math.sin(now * 1.3 + g.ri) * 0.5 * dt;
    const dx = player.pos.x - g.pos.x, dz = player.pos.z - g.pos.z, d = Math.hypot(dx, dz), ang = Math.abs(angDiff(g.angle, Math.atan2(dx, dz)));
    const sees = d < 8 && ang < 0.6 && !segBlocked(g.pos.x, g.pos.z, player.pos.x, player.pos.z);
    const body = m.guards.find(o => o !== g && o.down && Math.hypot(o.pos.x - g.pos.x, o.pos.z - g.pos.z) < 8 && Math.abs(angDiff(g.angle, Math.atan2(o.pos.x - g.pos.x, o.pos.z - g.pos.z))) < 0.6 && !segBlocked(g.pos.x, g.pos.z, o.pos.x, o.pos.z));
    if (body) g.bodyT = (g.bodyT || 0) + dt; else g.bodyT = Math.max(0, (g.bodyT || 0) - dt * 0.5);
    if (g.bodyT > 0.6) { bark('thug', 'shout', g.pos, 1, 0); return fail('A guard found a knocked-out body. The Vipers are on alert.'); } // a takedown in plain sight of another guard gives you away
    g.sus = clamp(g.sus + (sees ? dt * (2.4 - d * 0.18) : -dt * 0.4) + (body ? dt * 1.6 : 0) + heard(g, d, dt), 0, 1);
    g.cone.visible = true; g.cone.position.set(g.pos.x, 0.06, g.pos.z); g.cone.rotation.y = g.angle - Math.PI / 2;
    g.cone.children[0].material.color.setRGB(1, 0.85 - g.sus * 0.85, 0.2 - g.sus * 0.2); g.cone.children[0].material.opacity = 0.25 + g.sus * 0.3;
    if (g.sus >= 1) { bark('thug', 'shout', g.pos, 1, 0); return fail('A guard spotted ' + player.name + '.'); }
  }
}
function factCone() {
  const grp = new THREE.Group(); const mesh = new THREE.Mesh(new THREE.CircleGeometry(8, 18, -0.6, 1.2), new THREE.MeshBasicMaterial({ color: 0xffd040, transparent: true, opacity: 0.25, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2; grp.add(mesh); scene.add(grp); factIn.cones.push(grp); return grp;
}
const M5_END_JOIN = [
  '<b>Moose:</b> Cross sent the cops. Then the Vipers. All for us.',
  '<b>Rico:</b> One thing I don\'t get. In the bank they had us. Why not just shoot us? Or leave us there for the cops?',
  '<b>Officer Reyes:</b> Because Cross wanted you alive. Dead men can\'t stand trial.',
  '<b>Officer Reyes:</b> Harbor Bank gets robbed, the Vipers keep the money, and Cross drags in the two convicts who did it. Case closed. Again.',
  '<b>Moose:</b> Fifteen years ago he planted one bag on me. This time he planted a whole bank job.',
  '<b>Officer Reyes:</b> And now the Vipers have lost their prize. They\'ll be hunting you two. Watch the streets.',
  '<b>Rico:</b> And we just sank his car. Best night ever.'];
const M5_END_REFUSE = [
  '<b>Moose:</b> Cross sent the cops. Then the Vipers. All for us.',
  '<b>Rico:</b> Why lock us up, though? They could have just shot us in that yard.',
  '<b>Officer Reyes:</b> Because Cross wanted you alive. He was going to pin the next Viper job on you, then arrest you himself.',
  '<b>Moose:</b> Hero cop catches the escaped convicts. Same trick as fifteen years ago.',
  '<b>Officer Reyes:</b> And now the Vipers have lost their prize. They\'ll be hunting you two. Watch the streets.',
  '<b>Rico:</b> And we just sank his car. Best night ever.'];

// ---------------------------------------------------------------- after Mission 5 the Vipers hunt Moose and Rico in free roam (cops don't scare them: there are too many around the city. Only in Mission 6 do they turn back, at the police station)
let viperSquad = null, viperCd = 45, viperNag = 0;
function viperEnd() {
  const S = viperSquad; if (!S) return; viperSquad = null; if (!mission) viperEscaped(); // however the first attack ends, the story moves on
  if (S.car && S.car.alive) { S.car.special = false; if (S.car.mode === 'parked' || dist2(S.car.pos, player.pos) < 50) { S.car.mode = 'parked'; S.car.driver = false; S.car.speed = 0; } else if (S.car.burnT <= 0) S.car.remove(); } // a car left where you can see it stays as a parked car
  for (const g of S.men) if (peds.includes(g) && !g.down) removePed(g);
}
function viperRetreat(S, from) {
  if (S.state === 'retreat') return; S.state = 'retreat'; S.from = from.clone ? from.clone() : { x: from.x, z: from.z };
  for (const g of S.men) if (peds.includes(g) && !g.down) { g.state = 'flee'; g.threat = S.from; g.fleeT = 1e9; }
}
function partnerOf(c) { return c === BIG ? SMALL : BIG; }
function viperEscaped() { /* the first attack after Mission 5 sets up Mission 6: call your partner */
  if (state.mission !== 5 || state.vipHit) return; state.vipHit = 1; save();
  const o = partnerOf(player), key = o === BIG ? '4' : '5';
  setTimeout(() => { if (mission || state.mission !== 5) return; say([player === BIG ? '<b>Moose:</b> That was too close. I need to talk to Rico.' : '<b>Rico:</b> Okay. Okay. I need to talk to Moose. Now.']);
    toast('Call ' + o.name, 'Press ' + key + ' to call him over'); }, 1800);
}
function vipersTick(dt) {
  if (state.mission === 5 && state.vipHit === 1 && !mission && (player === BIG || player === SMALL)) { viperNag = (viperNag || 0) - dt; if (viperNag <= 0) { viperNag = 60; const o = partnerOf(player); toast('Call ' + o.name, 'Press ' + (o === BIG ? '4' : '5') + ' to talk about the Vipers'); } }
  const hunted = (player === BIG || player === SMALL) && state.hp > 0;
  const quiet = mission || job || callout || ride || uiMenu || fly || inPS(player.pos) || (player.pos.x > 280 && player.pos.z > 280);
  if (viperSquad && (fly || inPS(player.pos) || state.rewind)) { viperEnd(); return; } /* no Viper hunts while Rico is flying */
  if (!viperSquad) {
    if (state.mission < 5 || state.rewind || !hunted || quiet || stars() > 0 || (state.mission === 5 && state.vipHit)) return; /* after Mission 24 the Vipers leave the crew alone */
    viperCd -= dt * (state.mission === 5 && !state.vipHit ? 3 : 1); if (viperCd > 0) return; viperCd = rand(40, 75);
    let v = null; for (let k = 0; k < 25 && !v; k++) { v = spawnTraffic(pick(['muscle-car', 'coupe', 'sports-car', 'suv']), 70); if (v && (Math.hypot(v.pos.x - player.pos.x, v.pos.z - player.pos.z) > 130)) { v.remove(); v = null; } }
    if (!v) { viperCd = 6; return; }
    v.mode = 'script'; v.special = true; v.parts.paint.color.setHex(0x1f4a1f); v.maxHp = v.hp = 140; v.shootCd = rand(1.5, 2.5); v.stuckT = 0;
    viperSquad = { car: v, men: [], state: 'hunt', t: 0 };
    toast('Vipers!', 'A green Viper car is hunting you'); say(['<b>' + player.name + ':</b> ' + pick(player === BIG ? ['Green car. That\'s the Vipers!', 'Snakes, coming this way!', 'Here they come. Vipers!'] : ['Uh oh. Green car. Vipers!', 'Snakes on our tail!', 'Vipers! Here we go again!'])]);
    return;
  }
  const S = viperSquad, v = S.car; S.t += dt;
  const at = v && v.alive ? v.pos : (S.men.find(g => peds.includes(g) && !g.down) || {}).pos;
  if (!at || (mission && S.state !== 'retreat')) return viperEnd();
  if (S.men.length && S.men.every(g => g.down || !peds.includes(g)) && (!v.alive || v.burnT > 0 || !S.inCar)) { toast('Vipers down'); viperEscaped(); return viperEnd(); }
  if (v.alive && v.burnT > 0 && !S.men.length) { viperSquad = null; viperEscaped(); return; }
  const T = player.car ? player.car.pos : player.pos, d = Math.hypot(T.x - at.x, T.z - at.z);
  if (S.state === 'retreat') {
    if (v.alive && v.burnT <= 0 && S.inCar !== false) { const ax = v.pos.x - S.from.x, az = v.pos.z - S.from.z; v.angle += clamp(angDiff(v.angle, Math.atan2(ax, az)), -2.2 * dt, 2.2 * dt); v.speed += clamp(24 - v.speed, -26 * dt, 12 * dt);
      v.pos.x += Math.sin(v.angle) * v.speed * dt; v.pos.z += Math.cos(v.angle) * v.speed * dt; if (resolveStatic(v.pos, v.radius)) { v.speed *= 0.5; v.angle += 1.2 * dt; } }
    if (d > 120 || S.t > 60) viperEnd();
    return;
  }
  if (d < 50) S.close = true;
  if (hunted && S.close && d > 120) { toast('You lost the Vipers'); viperEscaped(); viperRetreat(S, T); return; } // only counts once they've actually caught up with you
  if (!hunted || d > 170 || S.t > 150) { viperRetreat(S, T); return; }
  if (S.state === 'hunt' && v.alive && v.burnT <= 0) { S.inCar = true;
    const endP = S.route && S.route.route[S.route.route.length - 1], atEnd = endP && Math.hypot(endP.x - v.pos.x, endP.z - v.pos.z) < 7;
    if (d > 28 && !atEnd) { S.rt = (S.rt || 0) - dt; if (S.rt <= 0 || !S.route || S.route.i >= S.route.route.length) { S.rt = 4; const R = roadRoute(v.pos, T); S.route = { route: R, i: R.length > 1 && Math.hypot(R[1].x - v.pos.x, R[1].z - v.pos.z) < Math.hypot(R[1].x - R[0].x, R[1].z - R[0].z) + 2 ? 1 : 0 }; } if (driveRoute(v, S.route, dt)) S.rt = 0; v.speed = Math.min(v.speed, 24); } // follow the streets until close
    else { gangChase(v, dt, { t: 3 }); if (d > 34) S.rt = 0; } // off the road, straight at you; back to the streets if you get away
    v.shootCd -= dt; if (!player.car && d < 28 && d > 8 && v.shootCd <= 0 && !segBlocked(v.pos.x, v.pos.z, T.x, T.z)) { v.shootCd = rand(1.1, 1.9); sfx.pistol(); const hit = Math.random() < 0.45; // drive-by
      tracer(new THREE.Vector3(v.pos.x, 1.3, v.pos.z), new THREE.Vector3(T.x + (hit ? 0 : rand(-2, 2)), 1, T.z + (hit ? 0 : rand(-2, 2))), 0xffb0a0); if (hit) { if (player.car) damageCar(player.car, 4); else hurtPlayer(6); } }
    S.slowT = d < 30 && Math.abs(v.speed) < 3 ? (S.slowT || 0) + dt : 0;
    if (!player.car && (d < 13 || S.slowT > 1.5)) { // they pull up (or get blocked) and jump out with guns
      S.state = 'out'; S.inCar = false; v.speed = 0; v.mode = 'parked'; sfx.door();
      for (const s of [-1, 1]) { const g = spawnPed('gang', v.pos.x + Math.cos(v.angle) * s * 2.2, v.pos.z - Math.sin(v.angle) * s * 2.2, pick(LOOKS.vipers)); g.state = 'hostile'; g.armed = true; g.hp = g.maxHp = 45; g.noDrop = false; S.men.push(g); }
      say(['<b>Viper:</b> ' + pick(['Cross says hi!', 'Nobody walks out on the Vipers!', 'There he is! Light him up!'])]);
    }
  } else if (S.state === 'out' && player.car && d > 30 && v.alive && v.burnT <= 0) { // you drove off: they jump back in and give chase
    const men = S.men.filter(g => peds.includes(g) && !g.down); S.regT = (S.regT || 0) + dt;
    if (!men.length) return viperEnd();
    if (men.every(g => dist2(g.pos, v.pos) < 3.5) || S.regT > 6) { for (const g of men) removePed(g); S.men = []; S.regT = 0; v.mode = 'script'; S.state = 'hunt'; }
    else for (const g of men) { g.state = 'goto'; g.goal = { x: v.pos.x, z: v.pos.z }; g.gotoSp = 5.5; }
  }
}
function m5Escape(m) {
  checkpoint = 'escape'; resetStory(); story.noCops = true; story.noExit = true; story.deny = [0, 2]; factReset();
  for (const p of m.peds) if (peds.includes(p)) removePed(p); m.peds = [];
  for (const v of m.objs) if (v.alive) v.remove(); m.objs = [];
  const P = FACTORY.yard;
  const v = m.car = new Vehicle('suv', P.x + 8, P.z + 11.5, Math.PI / 2, 'parked'); v.special = true; v.maxHp = v.hp = 260; m.objs.push(v);
  for (const c of crew) { c.hidden = false; c.car = v; } v.driverSeat = SMALL; v.mode = 'player'; setPlayer(SMALL); state.hp = 100;
  cam.tx = v.pos.x; cam.tz = v.pos.z;
  m.chasers = [];
  for (const [x, z, a] of [[P.x - 34, 60 - LANE, Math.PI / 2], [P.x - 46, 60 + LANE, Math.PI / 2], [P.x + 40, 60 - LANE, -Math.PI / 2]]) {
    const g = new Vehicle(pick(['muscle-car', 'coupe', 'sports-car']), x, z, a, 'script'); g.special = true; g.parts.paint.color.setHex(0x1f4a1f); g.maxHp = g.hp = 120; g.shootCd = rand(1, 2); m.objs.push(g); m.chasers.push(g); }
  fade(false); m.phase = 'escape'; m.t = 0;
  big('ESCAPE', 'passed', 'Lose the Vipers', 2);
  say(['<b>Rico:</b> I\'m driving. Everybody hold on!', '<b>Viper:</b> (shouting) They\'re getting away! After them!']);
}
function gangChase(g, dt, m) {
  if (!g.alive || g.burnT > 0) return;
  const T = player.car ? player.car.pos : player.pos, tx = T.x - g.pos.x, tz = T.z - g.pos.z, d = Math.hypot(tx, tz);
  if (m.t < 2) return;
  if (d > 160) { g.speed *= Math.pow(0.2, dt); return; }
  g.angle += clamp(angDiff(g.angle, Math.atan2(tx, tz)), -2.3 * dt, 2.3 * dt);
  const touch = player.car ? g.radius + player.car.radius + 1.2 : 2;
  if (g.backT > 0) g.backT -= dt; else if (d < touch) g.backT = 0.9; // after a hit, back off instead of pinning the car in place
  const target = g.backT > 0 ? -6 : d < 12 ? 10 : 25; g.speed += clamp(target - g.speed, -26 * dt, 13 * dt);
  g.pos.x += Math.sin(g.angle) * g.speed * dt; g.pos.z += Math.cos(g.angle) * g.speed * dt;
  if (resolveStatic(g.pos, g.radius)) { g.speed *= 0.6; g.stuckT += dt; if (g.stuckT > 1.5) { g.speed = -8; g.stuckT = -1; } }
  if (player.car && d < g.radius + player.car.radius + 0.3 && Math.abs(g.speed) > 6) { damageCar(player.car, 5); g.speed *= 0.3; }
  g.shootCd -= dt;
  if (g.shootCd <= 0 && d < 26 && !segBlocked(g.pos.x, g.pos.z, T.x, T.z)) { g.shootCd = rand(1.1, 1.9); sfx.pistol(); const hit = Math.random() < 0.5;
    tracer(new THREE.Vector3(g.pos.x, 1.3, g.pos.z), new THREE.Vector3(T.x + (hit ? 0 : rand(-2, 2)), 1, T.z + (hit ? 0 : rand(-2, 2))), 0xffb0a0); if (hit && player.car) damageCar(player.car, 4); }
}

function callOffCops() {
  state.heat = 0; BIG.heat = SMALL.heat = 0;
  for (const p of [...peds]) if (p.role === 'cop' && (p.state === 'hostile' || p.state === 'guard')) { p.state = 'walk'; setWalk(p); }
  for (const v of vehicles) if (v.mode === 'chase') { v.mode = 'traffic'; v.siren = false; snapToLane(v); }
}
// ---------------------------------------------------------------- Harbor Bank: the inside lives in its own space east of the city
const BANK = { door: { x: 30, z: -77.5 }, out: { x: 30, z: -71 }, car: { x: 34, z: -62.8 }, O: { x: 320, z: 320 } };
const bankIn = (() => {
  const O = BANK.O, g = new THREE.Group(); scene.add(g);
  const mat = c => new THREE.MeshLambertMaterial({ color: c });
  const tex = (draw, w = 128, h = 128, rx = 1, ry = 1) => { const c = canvas(w, h); draw(c.getContext('2d'), w, h); return ctex(c, rx, ry); };
  const voidM = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshBasicMaterial({ color: 0x0b0c10 })); voidM.rotation.x = -Math.PI / 2; voidM.position.set(O.x, 0.005, O.z); g.add(voidM);
  const marble = tex((x, w, h) => { x.fillStyle = '#e9e3d6'; x.fillRect(0, 0, w, h); x.fillStyle = '#d4ccbb'; x.fillRect(0, 0, w / 2, h / 2); x.fillRect(w / 2, h / 2, w / 2, h / 2); x.strokeStyle = '#b8ae98'; x.strokeRect(0, 0, w, h); }, 128, 128, 9, 6);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 24), new THREE.MeshLambertMaterial({ map: marble })); floor.rotation.x = -Math.PI / 2; floor.position.set(O.x, 0.02, O.z); g.add(floor);
  const steel = tex((x, w, h) => { x.fillStyle = '#7a7e86'; x.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#6a6e76' : '#848891'; x.fillRect(0, i * h / 8, w, h / 8); } }, 64, 64, 4, 2);
  const vfloor = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), new THREE.MeshLambertMaterial({ map: steel })); vfloor.rotation.x = -Math.PI / 2; vfloor.position.set(O.x, 0.02, O.z - 16); g.add(vfloor);
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(4, 13), mat(0x8a1e24)); carpet.rotation.x = -Math.PI / 2; carpet.position.set(O.x, 0.03, O.z + 5.5); g.add(carpet);
  const wall = (x, z, w, d, h, c = 0xcfc3a8) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, h / 2, z); g.add(m); addBox(x, z, w, d, h); return m; };
  // tall walls on the far sides (north, west), low walls on the camera side so you can see in
  wall(O.x - 11, O.z - 12, 14, 0.6, 4.2); const cut = [wall(O.x + 11, O.z - 12, 14, 0.6, 4.2)];
  wall(O.x - 18, O.z, 0.6, 24, 4.2); wall(O.x + 18, O.z, 0.6, 24, 0.7, 0xb8ab90);
  wall(O.x - 10, O.z + 12, 16, 0.6, 0.7, 0xb8ab90); wall(O.x + 10, O.z + 12, 16, 0.6, 0.7, 0xb8ab90);
  wall(O.x - 7, O.z - 16, 0.6, 8, 4.2, 0x8a8e96); cut.push(wall(O.x + 7, O.z - 16, 0.6, 8, 4.2, 0x8a8e96)); wall(O.x, O.z - 20, 14, 0.6, 4.2, 0x8a8e96);
  // teller counter with glass, gate on the right
  const counter = wall(O.x - 2.5, O.z - 4, 27, 1.2, 1.1, 0x6a4a2e);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(27, 1.0, 0.08), new THREE.MeshLambertMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.35 })); glass.position.set(O.x - 2.5, 1.65, O.z - 4); g.add(glass);
  // deposit boxes on the vault's back wall; Cross's box 77 glows gold
  const boxesTex = tex((x, w, h) => { x.fillStyle = '#9aa0a8'; x.fillRect(0, 0, w, h); x.strokeStyle = '#5a5e66'; x.lineWidth = 3; for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { x.strokeRect(i * w / 8 + 2, j * h / 4 + 2, w / 8 - 4, h / 4 - 4); x.fillStyle = '#4a4e56'; x.fillRect(i * w / 8 + w / 16 - 3, j * h / 4 + h / 8 - 2, 6, 4); } }, 256, 128, 1, 1);
  const dep = new THREE.Mesh(new THREE.PlaneGeometry(12, 3.2), new THREE.MeshLambertMaterial({ map: boxesTex })); dep.position.set(O.x, 1.8, O.z - 19.65); g.add(dep);
  const box77 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.75, 0.2), new THREE.MeshLambertMaterial({ color: 0xffcc33, emissive: 0x664400 })); box77.position.set(O.x + 0.75, 1.4, O.z - 19.5); g.add(box77);
  // the vault door: a big round steel door that swings open
  const hinge = new THREE.Group(); hinge.position.set(O.x - 2.6, 0, O.z - 12); g.add(hinge);
  const vd = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.6, 28), new THREE.MeshLambertMaterial({ color: 0xa0a6ae })); vd.rotation.x = Math.PI / 2; vd.position.set(2.6, 2.4, 0); hinge.add(vd);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.12, 8, 16), new THREE.MeshLambertMaterial({ color: 0xd8c070 })); wheel.position.set(2.6, 2.4, 0.4); hinge.add(wheel);
  for (const sx of [-1, 1]) cut.push(wall(O.x + sx * 3.5, O.z - 12, 1, 0.9, 4.8, 0x5a5e66));
  const frame = new THREE.Mesh(new THREE.BoxGeometry(8, 0.6, 0.9), mat(0x5a5e66)); frame.position.set(O.x, 4.9, O.z - 12); g.add(frame);
  addBox(O.x, O.z - 12, 6, 0.8, 4.8); const vaultBox = boxes[boxes.length - 1];
  // plants, benches, a rope line
  for (const [px, pz] of [[O.x - 16, O.z + 10], [O.x + 16, O.z + 10], [O.x - 16, O.z - 10]]) { const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.4, 0.8, 10), mat(0x7a5a3a)); pot.position.set(px, 0.4, pz); g.add(pot); const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 0), new THREE.MeshLambertMaterial({ color: 0x3a8a3a, flatShading: true })); lf.position.set(px, 1.4, pz); g.add(lf); addCircle(px, pz, 0.6); }
  for (const bx of [O.x - 10, O.x + 10]) wall(bx, O.z + 7, 4, 0.9, 0.5, 0x5a3a2a);
  const bags = [];
  return { g, cut, hinge, vaultBox, box77, box77o: { x: box77.position.x, z: box77.position.z }, bags, frame };
})();
function bankEnter(m) { // inside Harbor Bank: Moose goes in, guards and customers inside
  const O = BANK.O; checkpoint = 'inside';
  if (player.car) { player.car.speed = 0; }
  resetStory(); story.deny = [1, 2]; story.noCops = true;
  if (m.car) { m.car.mode = 'parked'; m.car.driverSeat = null; }
  for (const c of crew) c.car = null;
  SMALL.hidden = true; COP.hidden = true; setPlayer(BIG); state.hp = Math.max(state.hp, 100);
  BIG.pos.set(O.x, 0, O.z + 9.5); BIG.angle = Math.PI; cam.tx = BIG.pos.x; cam.tz = BIG.pos.z;
  m.guards = []; m.civs = [];
  for (const [gx, gz] of [[O.x - 12, O.z + 2], [O.x + 13, O.z - 1], [O.x + 3, O.z - 8]]) { const g = spawnPed('gang', gx, gz, LOOKS.guard); g.state = 'guard'; g.armed = true; g.hp = 55; g.maxHp = 55; g.voice = 'thug'; g.noDrop = false; m.guards.push(g); m.peds.push(g); }
  for (const [cx, cz] of [[O.x - 6, O.z + 4], [O.x + 7, O.z + 5], [O.x - 13, O.z - 7], [O.x - 6, O.z - 6.5], [O.x - 1, O.z - 6.5]]) { const c = spawnPed('civ', cx, cz); c.state = 'idle'; c.face = BIG.pos; c.speed = 0; m.civs.push(c); m.peds.push(c); }
  fade(false); m.phase = 'guards'; m.t = 0; story.zoom = 26;
  say(['<b>Moose:</b> Everybody down! Nobody gets hurt!']);
}
function bankOpenVault() { const i = boxes.indexOf(bankIn.vaultBox); if (i >= 0) boxes.splice(i, 1); }
function bankCut(on) { /* lower the vault walls that stand between the camera and the vault, so you can see who is in there */
  for (const w of bankIn.cut) { const h = w.geometry.parameters.height, k = on ? 0.7 / h : 1; w.scale.y = k; w.position.y = h * k / 2; } bankIn.frame.visible = bankIn.hinge.visible = !on;
}
function bankReset() { // close the vault again (for a retry)
  bankCut(false);
  bankIn.hinge.rotation.y = 0; if (!boxes.includes(bankIn.vaultBox)) boxes.push(bankIn.vaultBox);
  for (const b of bankIn.bags) scene.remove(b); bankIn.bags.length = 0;
  const b7 = bankIn.box77; b7.position.set(bankIn.box77o.x, 1.4, bankIn.box77o.z); b7.rotation.set(0, 0, 0);
}
// ---------------------------------------------------------------- the Anchor bar, the dock ramp and the Vipers' steelworks
const BAR = { door: { x: -101, z: 48.6 }, yard: { x: -79, z: 43 }, park: { x: -79, z: 60 - LANE }, O: { x: 420, z: 320 } };
const DOCK = { ramp: { x: 192, z: 0 } };
const FACTORY = { yard: { x: 150, z: 44 }, park: { x: 150, z: 60 - LANE }, side: { x: 169.4, z: 24 } };
const FACT = { O: { x: 430, z: 440 } };
M6_HIDE = { x: FACT.O.x - 8, z: FACT.O.z + 6.6 }; M6_MEET = { x: FACT.O.x - 9, z: FACT.O.z - 1.2 };
M6_WALK = [[16, 2.3], [9, 2], [0, 1.6], [-7.7, -1.2]].map(([x, z]) => ({ x: FACT.O.x + x, z: FACT.O.z + z })); /* Cross, from the side door to Voss */
M6_POSTS = [[-13, -3], [-3, -2.6], [0.5, -2]].map(([x, z]) => ({ x: FACT.O.x + x, z: FACT.O.z + z })); /* where Voss's guards stand while the bosses talk */
const barIn = (() => {
  const O = BAR.O, g = new THREE.Group(); scene.add(g);
  const mat = c => new THREE.MeshLambertMaterial({ color: c });
  const voidM = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.MeshBasicMaterial({ color: 0x0b0c10 })); voidM.rotation.x = -Math.PI / 2; voidM.position.set(O.x, 0.004, O.z); g.add(voidM);
  const planks = (() => { const c = canvas(128, 128), x = c.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#4a2e1e' : '#5a3826'; x.fillRect(0, i * 16, 128, 15); x.fillStyle = '#2a1a10'; x.fillRect(0, i * 16 + 15, 128, 1); } return ctex(c, 5, 4); })();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 14), new THREE.MeshLambertMaterial({ map: planks })); floor.rotation.x = -Math.PI / 2; floor.position.set(O.x, 0.02, O.z); g.add(floor);
  const box = (x, z, w, d, h, c, solid = true, y = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y + h / 2, z); g.add(m); if (solid) addBox(x, z, w, d, h + y); return m; };
  box(O.x, O.z - 7, 20, 0.5, 4.2, 0x3a2a22); box(O.x - 10, O.z, 0.5, 14, 4.2, 0x3a2a22); box(O.x + 10, O.z, 0.5, 14, 0.7, 0x2e221c);
  box(O.x - 4, O.z + 7, 12, 0.5, 0.7, 0x2e221c); box(O.x + 8.5, O.z + 7, 3, 0.5, 0.7, 0x2e221c);
  // the counter, bottles behind it, stools in front
  box(O.x - 1, O.z - 5.6, 14, 1, 1.1, 0x6a3a1e); box(O.x - 1, O.z - 5.6, 14.2, 1.2, 0.08, 0x9a6a3a, false, 1.1);
  box(O.x - 1, O.z - 6.6, 14, 0.4, 2.6, 0x2a1a12, false);
  for (let i = 0; i < 18; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 0.18), new THREE.MeshLambertMaterial({ color: pick([0x3a8a3a, 0x8a5a1a, 0xc8c8a0, 0x6a1a1a, 0x2a4a8a]), emissive: 0x111111 })); b.position.set(O.x - 7.5 + i * 0.75, 1.75 + (i % 2) * 0.9, O.z - 6.45); g.add(b); }
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.7, 10), mat(0x8a1a1a)); s.position.set(O.x - 6 + i * 2, 0.35, O.z - 4.3); g.add(s); }
  // booths and tables
  for (const [tx, tz] of [[O.x + 7, O.z - 1], [O.x - 6, O.z + 3], [O.x + 1, O.z + 3]]) { box(tx, tz, 2, 1.4, 0.8, 0x5a3a24); box(tx, tz - 1.3, 2.4, 0.6, 1.0, 0x8a1a2a); box(tx, tz + 1.3, 2.4, 0.6, 0.6, 0x8a1a2a, false); }
  box(O.x - 9, O.z + 5, 1.2, 1.2, 1.8, 0x2a2a3a); /* jukebox */ const jl = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.05), new THREE.MeshBasicMaterial({ color: 0xff4fa0 })); jl.position.set(O.x - 9, 1.3, O.z + 5.63); g.add(jl);
  const neon = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), new THREE.MeshBasicMaterial({ map: signTex('ANCHOR', '#ff4fa0'), transparent: true })); neon.position.set(O.x + 3, 3.3, O.z - 6.7); g.add(neon);
  const light = new THREE.PointLight(0xffb070, 0.8, 22); light.position.set(O.x, 3.5, O.z); g.add(light);
  const spots = { booth: { x: O.x + 7, z: O.z + 0.6 }, bar: { x: O.x - 3, z: O.z - 4.2 }, exit: { x: O.x + 6, z: O.z + 6.3 }, stool: { x: O.x + 1, z: O.z - 4.3 } };
  const ring = (p, col) => { const r = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.85, 24), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.set(p.x, 0.06, p.z); g.add(r); return r; };
  const rings = [ring(spots.bar, 0xff4fa0), ring(spots.exit, 0xffcc33)];
  let bartender = null;
  return { g, spots, rings, get bartender() { return bartender; }, set bartender(v) { bartender = v; } };
})();
const barPatrons = [];
function barReset() {
  const O = BAR.O;
  if (!barPatrons.length || barPatrons.some(q => !peds.includes(q))) {
    for (const q of barPatrons) if (peds.includes(q)) removePed(q); barPatrons.length = 0;
    for (const [x, z, fx, fz] of [[-5, -4.3, -5, -8], [-1.5, -4.3, -1.5, -8], [4, -4.3, 4, -8], [-6.7, 4.3, -6, 3], [-5.3, 4.3, -6, 3], [1, 4.3, 1, 3], [-8, 3.6, -9, 5], [0.4, 1.6, 1, 3]]) {
      const q = spawnPed('vee', O.x + x, O.z + z, pick(LOOKS.civ)); q.state = 'idle'; q.face = { x: O.x + fx, z: O.z + fz }; q.keep = true; q.drinkT = rand(2, 8); barPatrons.push(q); }
  }
  if (!barIn.bartender || !peds.includes(barIn.bartender)) { const b = spawnPed('vee', BAR.O.x - 1, BAR.O.z - 6.6, LOOKS.civ[3]); b.state = 'idle'; b.face = { x: BAR.O.x - 1, z: BAR.O.z }; b.keep = true; barIn.bartender = b; } }
const atBar = () => player.pos.x > 405 && player.pos.x < 435 && player.pos.z > 305 && player.pos.z < 335;
const DRINKS = [{ name: 'Soda', price: 5, hp: 5, drunk: 0 }, { name: 'Beer', price: 15, hp: 8, drunk: 15 }, { name: 'Whiskey', price: 40, hp: 12, drunk: 30 }, { name: 'Anchor Special', price: 90, hp: 30, armor: 15, drunk: 45 }];
function barMenu() {
  openMenu('THE ANCHOR', `What'll it be? You have $${Math.floor(state.money).toLocaleString()}. Drinks heal a little. Too many and the world starts spinning.`, DRINKS.map(d => ({ label: d.name, right: '$' + d.price + '  +' + d.hp + ' hp', act: () => {
    if (state.money < d.price) { toast('Not enough money'); return; }
    state.money -= d.price; state.hp = Math.min(100, state.hp + d.hp); if (d.armor) state.armor = Math.min(100, state.armor + d.armor);
    player.drunkT = Math.min(90, (player.drunkT || 0) + d.drunk); /* only the one who drinks gets drunk */ tone(1800, 0.06, 'triangle', 0.08); floatText('+' + d.hp, player.pos, '#7fe07a'); updateHud(); barMenu(); } })));
}
/* the jukebox: a little blues loop that plays while you are inside the Anchor */
let jukeNext = 0, jukeStep = 0;
function barLife(dt) {
  const inside = atBar() || (player.pos.x > 405 && player.pos.x < 435 && player.pos.z > 305 && player.pos.z < 335);
  if (!inside) { jukeNext = 0; return; }
  for (const q of barPatrons) { q.drinkT -= dt; if (q.drinkT <= 0) { q.drinkT = rand(4, 10); q.punchT = PUNCH_T * 1.5; } }
  if (!actx || muted) return;
  const BASS = [110, 138.6, 164.8, 185, 196, 185, 164.8, 138.6], ROOTS = [1, 1, 1, 1, 4 / 3, 4 / 3, 1, 1, 1.5, 4 / 3, 1, 1.5];
  if (!jukeNext || jukeNext < actx.currentTime) jukeNext = actx.currentTime + 0.05;
  while (jukeNext < actx.currentTime + 0.25) {
    const d = jukeNext - actx.currentTime, bar = Math.floor(jukeStep / 8) % 12, st = jukeStep % 8, r = ROOTS[bar];
    tone(BASS[st] * r / 2, 0.26, 'triangle', 0.07, 0, d);
    if (st === 2 || st === 6) { tone(220 * r * 1.25, 0.12, 'square', 0.012, 0, d); tone(220 * r * 1.5, 0.12, 'square', 0.012, 0, d); tone(220 * r * 1.78, 0.12, 'square', 0.01, 0, d); }
    if (st % 2 === 0) { const t = actx.currentTime + d, o = actx.createOscillator(), g = actx.createGain(); o.type = 'square'; o.frequency.value = 6000 + Math.random() * 2000; g.gain.setValueAtTime(0.006, t); g.gain.exponentialRampToValueAtTime(0.0003, t + 0.04); o.connect(g).connect(sfxBus); o.start(t); o.stop(t + 0.05); }
    if (st === 0 || st === 4) tone(70, 0.12, 'sine', 0.09, -30, d);
    if ((bar === 3 || bar === 11) && st === 5) tone(440 * r * 1.5, 0.3, 'triangle', 0.025, -20, d);
    jukeNext += 0.3; jukeStep++;
  }
}
function drunkTick(dt) {
  for (const c of crew) if (c.drunkT > 0) c.drunkT = Math.max(0, c.drunkT - dt); /* everyone sobers up on their own clock */
  const t = player.drunkT || 0, el = renderer.domElement;
  if (t <= 0 || mission) { if (el.dataset.drunk) { el.style.transform = ''; if (el.style.filter.startsWith('blur')) el.style.filter = ''; delete el.dataset.drunk; } return; }
  const k = Math.min(1, t / 20);
  el.dataset.drunk = 1; el.style.transform = `rotate(${Math.sin(now * 0.9) * 1.6 * k}deg) scale(${1 + 0.03 * k})`; el.style.filter = `blur(${(0.4 + Math.sin(now * 1.7) * 0.4) * k}px) saturate(${1 + 0.4 * k})`;
  if (player.car && player.car.driverSeat === player && Math.abs(player.car.speed) > 2) player.car.angle += Math.sin(now * 1.3) * 0.35 * k * dt;
  else if (!player.car && player.moving) { player.pos.x += Math.sin(now * 1.9) * 0.9 * k * dt; player.pos.z += Math.cos(now * 1.4) * 0.6 * k * dt; }
}
const factIn = (() => {
  const O = FACT.O, g = new THREE.Group(); scene.add(g);
  const mat = c => new THREE.MeshLambertMaterial({ color: c });
  const voidM = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshBasicMaterial({ color: 0x0b0c10 })); voidM.rotation.x = -Math.PI / 2; voidM.position.set(O.x, 0.004, O.z); g.add(voidM);
  const conc = (() => { const c = canvas(128, 128), x = c.getContext('2d'); noiseFill(x, 128, 128, '#5a5c60', 0.16); x.strokeStyle = '#4a4c50'; x.strokeRect(0, 0, 128, 128); x.fillStyle = '#c8a020'; x.fillRect(0, 60, 128, 4); return ctex(c, 5, 4); })();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 28), new THREE.MeshLambertMaterial({ map: conc })); floor.rotation.x = -Math.PI / 2; floor.position.set(O.x, 0.02, O.z); g.add(floor);
  const box = (x, z, w, d, h, c, solid = true, y = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y + h / 2, z); g.add(m); if (solid) addBox(x, z, w, d, h + y); return m; };
  box(O.x, O.z - 14, 40, 0.6, 5, 0x6a5a4e); box(O.x - 20, O.z, 0.6, 28, 5, 0x6a5a4e); box(O.x + 20, O.z - 3, 0.6, 22, 0.8, 0x5a4c42); box(O.x - 2, O.z + 14, 36, 0.6, 0.8, 0x5a4c42);
  // machines and crates to hide behind
  for (const [x, z, w, d, h, c] of [[-4, -6, 6, 3, 2.6, 0x4a5a6a], [6, -8, 4, 4, 3, 0x6a4a3a], [-8, 4, 5, 3, 2.4, 0x4a5a6a], [4, 5, 6, 2.5, 2.2, 0x5a6a4a], [12, -2, 3, 6, 2.8, 0x6a6a6a], [-14, 6, 2, 2, 1.6, 0x8a6a3a], [14, 8, 2, 2, 1.6, 0x8a6a3a], [-13, 9, 2, 2, 1.6, 0x8a6a3a], [-4.5, 6.7, 2.2, 2.8, 1.9, 0x8a6a3a]])
    box(O.x + x, O.z + z, w, d, h, c);
  // the cell in the north-west corner: bars on two sides, a door you can open
  const barsM = mat(0x2a2a2e);
  for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 0.1), barsM); b.position.set(O.x - 19 + i * 0.75, 1.3, O.z - 7); g.add(b); }
  addBox(O.x - 15, O.z - 7, 9.6, 0.3, 2.6);
  for (const z of [-13.5, -12.8, -12.1, -11.4, -8.6, -7.9, -7.2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 0.1), barsM); b.position.set(O.x - 10.4, 1.3, O.z + z); g.add(b); }
  addBox(O.x - 10.4, O.z - 12.4, 0.3, 3.4, 2.6); addBox(O.x - 10.4, O.z - 7.9, 0.3, 1.8, 2.6);
  const door = new THREE.Group(); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 0.1), barsM); b.position.set(0, 1.3, -1.05 + i * 0.7); door.add(b); }
  door.position.set(O.x - 10.4, 0, O.z - 9.8); g.add(door); addBox(O.x - 10.4, O.z - 9.8, 0.3, 2.4, 2.6); const doorBox = boxes[boxes.length - 1];
  box(O.x - 17, O.z - 12, 3, 1.4, 0.4, 0x4a3a2a, false);
  const lamp = new THREE.PointLight(0xffe0a0, 0.6, 30); lamp.position.set(O.x, 4.5, O.z); g.add(lamp);
  const spots = { cell: { x: O.x - 9.4, z: O.z - 9.8 }, inCell: { x: O.x - 15, z: O.z - 10.5 }, exit: { x: O.x + 17, z: O.z + 12 } };
  const er = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.85, 24), new THREE.MeshBasicMaterial({ color: 0xffcc33, transparent: true, opacity: 0.85, depthWrite: false })); er.rotation.x = -Math.PI / 2; er.position.set(spots.exit.x, 0.06, spots.exit.z); g.add(er);
  return { g, door, doorBox, spots, cones: [] };
})();
const FACT_ROUTES = [[[-12, -2], [2, -2]], [[9, 9], [9, -5]], [[-4, 9], [0, 9], [0, 1], [-4, 1]], [[-8.5, -11.5], [-8.5, -1]]].map(r => r.map(([x, z]) => ({ x: FACT.O.x + x, z: FACT.O.z + z })));
function factOpenCell() { factIn.door.rotation.y = -1.6; factIn.door.position.z = FACT.O.z - 11; const i = boxes.indexOf(factIn.doorBox); if (i >= 0) boxes.splice(i, 1); }
function factReset() { factIn.door.rotation.y = 0; factIn.door.position.z = FACT.O.z - 9.8; if (!boxes.includes(factIn.doorBox)) boxes.push(factIn.doorBox); for (const c of factIn.cones.splice(0)) scene.remove(c); }
// ---------------------------------------------------------------- outfits, the dress shop, the diner and Moose & Rico's safehouse
const charKey = c => c === crew[0] ? 'moose' : c === crew[1] ? 'rico' : 'reyes';
const OUTFITS = {
  moose: [{ id: 'orange', name: 'Prison orange', price: 0, set: 'moose' }, { id: 'black', name: 'Street black', price: 300, set: 'moose', opt: { hue: 0.62, sat: 0.15, val: 0.45 } },
    { id: 'army', name: 'Army jacket', price: 500, set: 'moosevet' }, { id: 'red', name: 'Red tracksuit', price: 400, set: 'moose', opt: { hue: 0.99, sat: 1.15, val: 0.85 } },
    { id: 'blue', name: 'Royal blue', price: 600, set: 'moose', opt: { hue: 0.62, sat: 1.0, val: 0.8 } }, { id: 'gold', name: 'Gold boss suit', price: 1500, set: 'moose', opt: { hue: 0.13, sat: 1.1, val: 1.0 } }],
  rico: [{ id: 'orange', name: 'Prison orange', price: 0, set: 'rico' }, { id: 'hoodie', name: 'Red hoodie', price: 250, set: 'ricoyoung' },
    { id: 'black', name: 'Street black', price: 300, set: 'rico', opt: { hue: 0.62, sat: 0.15, val: 0.45 } }, { id: 'purple', name: 'Purple racer', price: 500, set: 'rico', opt: { hue: 0.78, sat: 1.0, val: 0.85 } },
    { id: 'teal', name: 'Teal track', price: 450, set: 'rico', opt: { hue: 0.48, sat: 0.9, val: 0.85 } }, { id: 'white', name: 'All white', price: 900, set: 'rico', opt: { hue: 0.1, sat: 0.08, val: 1.15 } }],
  reyes: [{ id: 'uniform', name: 'Police uniform', price: 0, set: 'reyes' }, { id: 'detective', name: 'Detective brown', price: 600, set: 'reyes', opt: { hue: 0.08, sat: 0.55, val: 0.9 } },
    { id: 'plain', name: 'Plain clothes', price: 400, set: 'civa' }, { id: 'night', name: 'Night shift', price: 500, set: 'reyes', opt: { hue: 0.62, sat: 0.25, val: 0.5 } }],
};
const outfitLooks = {};
function outfitLook(k, id) { const o = OUTFITS[k].find(q => q.id === id) || OUTFITS[k][0], key = k + ':' + o.id; return outfitLooks[key] || (outfitLooks[key] = look(o.opt || null, o.set)); }
function applyOutfit(c) { const k = charKey(c); setLook(c, outfitLook(k, state.wear[k])); }
function applyAllOutfits() { for (const k of ['moose', 'rico', 'reyes']) { state.owned[k] = state.owned[k] || [OUTFITS[k][0].id]; state.wear[k] = state.wear[k] || OUTFITS[k][0].id; } for (const c of crew) applyOutfit(c); if (typeof updateCrewHud === 'function') updateCrewHud(); }
// simple menu overlay (shop, diner, wardrobe): number keys or click, Esc closes; the game waits while it is open
let uiMenu = null;
function openMenu(title, sub, items) {
  uiMenu = { title, items }; keys.clear(); mouseDown = false;
  const el = $('menu-ui'); el.classList.remove('hidden');
  el.innerHTML = `<h2>${title}</h2><p class="sub">${sub}</p><div class="items"></div><p class="hint">Press a number or click. <b>Esc</b> to leave.</p><button class="mx" title="Close">\u2715</button>`; el.scrollTop = 0; el.querySelector('.mx').onclick = () => menuKey({ key: 'Escape' });
  const box = el.querySelector('.items');
  items.forEach((it, i) => { const b = document.createElement('button'); b.className = it.cls || ''; b.innerHTML = `<span class="n">${i + 1}</span>${it.label}<span class="r">${it.right || ''}</span>`; b.addEventListener('click', () => menuPick(i)); box.appendChild(b); });
}
function closeMenu() { const m = uiMenu; uiMenu = null; if (m && m.onClose) m.onClose(); $('menu-ui').classList.add('hidden'); clock.getDelta(); }
function menuPick(i) { const it = uiMenu && uiMenu.items[i]; if (!it) return; if (it.act) it.act(); }
function menuKey(e) { if (e.key === 'Escape') return closeMenu(); const n = parseInt(e.key, 10); if (n >= 1) menuPick(n - 1); }
function confirmMenu(title, sub, yesLabel, yesRight, onYes, onNo) {
  openMenu(title, sub, [{ label: yesLabel, right: yesRight, cls: 'own', act: onYes }, { label: 'No thanks', right: '', act: () => closeMenu() }]);
  uiMenu.onClose = onNo; uiMenu.esc = true;
}
function shopMenu() {
  const k = charKey(player), name = player.name;
  openMenu('THREADS', `Clothes for ${name}. You have $${Math.floor(state.money).toLocaleString()}. Pick one to try it on.`, OUTFITS[k].map(o => {
    const own = state.owned[k].includes(o.id), on = state.wear[k] === o.id;
    return { label: o.name, right: on ? 'WEARING' : own ? 'OWNED, wear it' : '$' + o.price, cls: on ? 'on' : own ? 'own' : '', act: () => {
      if (own) { state.wear[k] = o.id; applyOutfit(player); save(); sfx.door(); shopMenu(); return; }
      setLook(player, outfitLook(k, o.id)); sfx.door(); /* try it on first */
      const back = () => { applyOutfit(player); setTimeout(() => { if (!uiMenu) shopMenu(); }, 0); };
      confirmMenu('TRY-ON', `${name} is trying on the ${o.name}. Buy it for $${o.price}? (You have $${Math.floor(state.money).toLocaleString()})`, 'Buy it', '$' + o.price, () => {
        if (state.money < o.price) { toast('Not enough money', `${o.name} costs $${o.price}`); return; }
        uiMenu.onClose = null; state.money -= o.price; state.owned[k].push(o.id); state.wear[k] = o.id; applyOutfit(player); sfx.cash(); musicSting('buy'); updateHud(); save();
        toast('Bought: ' + o.name, 'Change outfits any time at the safehouse wardrobe'); shopMenu();
      }, back);
    } };
  }));
}
// ---- car dealer: each crew member buys his own car; it waits for him where he respawns
const CARS_FOR_SALE = [
  { id: 'bike', type: 'bike', name: 'Street motorbike', price: 1500 }, { id: 'sportbike', type: 'bike', name: 'Sport motorbike', price: 3500, boost: true },
  { id: 'compact-car', type: 'compact-car', name: 'Compact', price: 1200 }, { id: 'sedan', type: 'sedan', name: 'Family sedan', price: 1800 }, { id: 'pickup-truck', type: 'pickup-truck', name: 'Pickup truck', price: 2600 },
  { id: 'suv', type: 'suv', name: 'SUV', price: 3200 }, { id: 'classic-car', type: 'classic-car', name: 'Classic cruiser', price: 4500 }, { id: 'convertible', type: 'convertible', name: 'Convertible', price: 6500 },
  { id: 'muscle-car', type: 'muscle-car', name: 'Muscle car', price: 8000 }, { id: 'sports-car', type: 'sports-car', name: 'Sports car', price: 12000 },
];
const PAINTS = [['Fire red', 0xc8262a], ['Ocean blue', 0x2a5ad0], ['Jet black', 0x18181c], ['Pearl white', 0xf0f0f0], ['Lime green', 0x6ad02a], ['Sunset orange', 0xf07a1a], ['Royal purple', 0x7a2ad0], ['Gold', 0xd8b030], ['Hot pink', 0xf04aa8]];
const UPGRADES = [{ id: 'engine', name: 'Engine tune (faster, quicker)', price: 2500 }, { id: 'armor', name: 'Armor plating (takes more hits)', price: 3000 }, { id: 'tires', name: 'Sport tires (better grip and drift)', price: 1500 }, { id: 'nitro', name: 'Nitrous (hold Shift while driving)', price: 4000 }];
const DECALS = [['Racing stripes', 'stripes'], ['Flames', 'flames'], ['Lightning bolt', 'bolt'], ['Race number 77', 'number'], ['Checkered band', 'checker']];
const decalTex = {};
function decalCanvas(style, col) { /* a side graphic drawn once per style and colour, transparent around it */
  const key = style + col; if (decalTex[key]) return decalTex[key];
  const c = canvas(512, 128), x = c.getContext('2d'), css = '#' + col.toString(16).padStart(6, '0'); x.fillStyle = css; x.strokeStyle = css;
  if (style === 'flames') { /* tongues of fire licking back from the front wheel */
    x.beginPath(); x.moveTo(512, 20); for (let i = 0; i < 5; i++) { const y0 = 18 + i * 22; x.quadraticCurveTo(380 - i * 25, y0 - 10, 150 + (i % 2) * 70 - i * 10, y0 + 2); x.quadraticCurveTo(330 - i * 20, y0 + 14, 512, y0 + 22); } x.lineTo(512, 20); x.fill(); }
  else if (style === 'bolt') { x.beginPath(); x.moveTo(40, 70); x.lineTo(230, 30); x.lineTo(215, 58); x.lineTo(470, 22); x.lineTo(290, 98); x.lineTo(305, 70); x.lineTo(40, 100); x.closePath(); x.fill(); }
  else if (style === 'number') { x.beginPath(); x.arc(256, 64, 54, 0, TAU); x.fill(); x.fillStyle = col === 0xffffff ? '#111' : '#fff'; x.font = 'bold 70px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('77', 256, 68); }
  else if (style === 'checker') { for (let i = 0; i < 32; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2 === 0) x.fillRect(i * 16, 48 + j * 16, 16, 16); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return (decalTex[key] = t);
}
function applyDecal(v, style) {
  const P = v.parts; if (P.decal) { v.model.remove(P.decal); P.decal = null; } if (!style || !P.dims) return;
  const { L, W, base, top, D } = P.dims, hex = P.paint.color.getHex(), lum = ((hex >> 16) & 255) * 0.3 + ((hex >> 8) & 255) * 0.59 + (hex & 255) * 0.11, col = lum > 150 ? 0x161616 : 0xffffff;
  const g = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ color: col });
  if (style === 'stripes') { /* two stripes over the hood and the trunk, and the roof when there is one */
    const zf = f => L / 2 - f * L, c0 = D.open || !D.ch ? -L / 2 : zf(D.cab[0]), c1 = D.open || !D.ch ? -L / 2 : zf(D.cab[1]);
    for (const sx of [-0.13, 0.13]) { const hood = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, L / 2 - c0), mat); hood.position.set(sx * W / 1.0, top + 0.007, (L / 2 + c0) / 2); g.add(hood);
      if (c1 > -L / 2) { const tr = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, c1 + L / 2), mat); tr.position.set(sx * W, top + 0.007, (c1 - L / 2) / 2); g.add(tr); }
      if (!D.open && D.ch > 0 && !D.box) { const cl = c0 - c1, rf = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, cl * 0.82), mat); rf.position.set(sx * W, top + D.ch + 0.087, (c0 + c1) / 2 - cl * 0.04); g.add(rf); } }
  } else { /* a picture on each side of the body */
    const tex = decalCanvas(style, col), w = style === 'number' ? D.H * 3.2 : L * (style === 'checker' ? 0.96 : 0.62), h = style === 'number' ? D.H * 0.8 : D.H * 0.85;
    for (const sx of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }));
      m.rotation.y = sx * Math.PI / 2; m.scale.x = sx > 0 ? -1 : 1; /* the design faces forward on both sides */ m.position.set(sx * (W / 2 + 0.006), base + D.H / 2, style === 'flames' || style === 'bolt' ? L * 0.14 : 0); g.add(m); }
  }
  v.model.add(g); P.decal = g;
}
const carDef = id => CARS_FOR_SALE.find(c => c.id === id) || { id, type: id, name: id };
const garKey = c => charKey(c) + (inPS(c.pos) ? '_ps' : ''); /* cars bought in Port Sable stay in Port Sable: each island has its own garage */
const modsOf = (k, id) => { state.mods[k] = state.mods[k] || {}; return state.mods[k][id] || (state.mods[k][id] = {}); };
function applyMods(v, k, id) {
  const d = carDef(id), m = modsOf(k, id);
  if (m.color != null) v.parts.paint.color.setHex(m.color);
  if (d.boost) { v.maxSpeed *= 1.15; v.accel *= 1.2; }
  if (m.engine) { v.maxSpeed *= 1.15; v.accel *= 1.25; }
  if (m.armor) { v.maxHp = Math.round(v.maxHp * 1.7); v.hp = v.maxHp; }
  if (m.tires) v.grip = 1.3;
  if (m.nitro) { v.nitro = true; v.nos = 1; }
  if (m.decal) applyDecal(v, m.decal);
}
let previewV = null; const hiddenForPreview = [];
function showInYard(dealer, id, color) { /* a car turning slowly in the dealer yard, camera on it */
  clearPreview(); const d = carDef(id), y = dealer.yard;
  for (const o of vehicles) if (Math.hypot(o.pos.x - y.x, o.pos.z - y.z) < 5 && o.model.visible) { o.model.visible = false; o.shadow.visible = false; hiddenForPreview.push(o); }
  previewV = new Vehicle(d.type, y.x, y.z, 0.8, 'script'); previewV.special = true;
  if (color != null) previewV.parts.paint.color.setHex(color);
  return previewV;
}
function clearPreview() { if (previewV) { previewV.remove(); previewV = null; } for (const o of hiddenForPreview.splice(0)) { o.model.visible = true; o.shadow.visible = true; } }
function carShopMenu(dealer) {
  clearPreview();
  const k = garKey(player), name = player.name, mine = state.cars[k] || (state.cars[k] = []);
  const items = [];
  if (state.myCar[k]) items.push({ label: 'Customize my ' + carDef(state.myCar[k]).name, right: 'paint, engine...', cls: 'own', act: () => customMenu(dealer) });
  for (const c of CARS_FOR_SALE) {
    const own = mine.includes(c.id), main = state.myCar[k] === c.id;
    items.push({ label: c.name, right: main ? 'YOUR RIDE' : own ? 'OWNED, use it' : '$' + c.price.toLocaleString(), cls: main ? 'on' : own ? 'own' : '', act: () => {
      if (own) { state.myCar[k] = c.id; save(); closeMenu(); spawnOwnCar(player, dealer.yard, 0.8); toast(c.name + ' is your ride now', 'It is parked in the yard'); return; }
      const pv = showInYard(dealer, c.id);
      confirmMenu('BUY ' + c.name.toUpperCase() + '?', `Have a look in the yard. ${c.name}: top speed ${Math.round(pv.maxSpeed * (c.boost ? 1.15 : 1))}, toughness ${pv.maxHp}. Buy it for $${c.price.toLocaleString()}? (You have $${Math.floor(state.money).toLocaleString()})`, 'Buy it', '$' + c.price.toLocaleString(), () => {
        if (state.money < c.price) { toast('Not enough money', `The ${c.name} costs $${c.price.toLocaleString()}`); return; }
        uiMenu.onClose = null; clearPreview(); state.money -= c.price; mine.push(c.id); state.myCar[k] = c.id; sfx.cash(); musicSting('buy'); updateHud(); save(); closeMenu();
        spawnOwnCar(player, dealer.yard, 0.8); big(c.type === 'bike' ? 'NEW BIKE' : 'NEW CAR', 'passed', `${c.name}: it waits in the yard`, 2.4);
      }, () => { clearPreview(); setTimeout(() => { if (!uiMenu) carShopMenu(dealer); }, 0); });
      uiMenu.view = { x: dealer.yard.x, z: dealer.yard.z, car: pv };
    } });
  }
  openMenu('WHEELS', `Cars and motorbikes for ${name}. You have $${Math.floor(state.money).toLocaleString()}. Pick one to see it in the yard. Your ride waits for you at the hospital and the police station.`, items);
}
function customMenu(dealer) {
  const k = garKey(player), id = state.myCar[k], d = carDef(id), m = modsOf(k, id);
  const v = spawnOwnCar(player, dealer.yard, 0.8); if (!v) return carShopMenu(dealer);
  const reopen = () => setTimeout(() => { if (!uiMenu) customMenu(dealer); }, 0);
  const items = PAINTS.map(([pn, col]) => ({ label: 'Paint: ' + pn, right: m.color === col ? 'CURRENT' : '$200', cls: m.color === col ? 'on' : '', act: () => {
    if (m.color === col) return; const old = v.parts.paint.color.getHex(); v.parts.paint.color.setHex(col); applyDecal(v, m.decal); sfx.door();
    confirmMenu('NEW PAINT?', `${pn} on your ${d.name}. Keep it for $200?`, 'Paint it', '$200', () => {
      if (state.money < 200) { toast('Not enough money'); return; } uiMenu.onClose = null; state.money -= 200; m.color = col; sfx.cash(); musicSting('buy'); updateHud(); save(); closeMenu(); reopen();
    }, () => { v.parts.paint.color.setHex(old); applyDecal(v, m.decal); reopen(); });
    uiMenu.view = { x: v.pos.x, z: v.pos.z, car: v };
  } }));
  if (v.parts.dims) { for (const [dn, st] of DECALS) items.push({ label: 'Decal: ' + dn, right: m.decal === st ? 'CURRENT' : '$500', cls: m.decal === st ? 'on' : '', act: () => {
      if (m.decal === st) return; applyDecal(v, st); sfx.door();
      confirmMenu('NEW DECAL?', `${dn} on your ${d.name}. Keep it for $500?`, 'Put it on', '$500', () => {
        if (state.money < 500) { toast('Not enough money'); return; } uiMenu.onClose = null; state.money -= 500; m.decal = st; sfx.cash(); musicSting('buy'); updateHud(); save(); closeMenu(); reopen();
      }, () => { applyDecal(v, m.decal); reopen(); });
      uiMenu.view = { x: v.pos.x, z: v.pos.z, car: v };
    } });
    if (m.decal) items.push({ label: 'Remove decal', right: 'free', act: () => { m.decal = null; applyDecal(v, null); save(); closeMenu(); reopen(); } }); }
  for (const u of UPGRADES) items.push({ label: u.name, right: m[u.id] ? 'INSTALLED' : '$' + u.price.toLocaleString(), cls: m[u.id] ? 'on' : '', act: () => {
    if (m[u.id]) return;
    confirmMenu('UPGRADE?', `${u.name} for your ${d.name}. Buy it for $${u.price.toLocaleString()}?`, 'Install it', '$' + u.price.toLocaleString(), () => {
      if (state.money < u.price) { toast('Not enough money'); return; } uiMenu.onClose = null; state.money -= u.price; m[u.id] = true; sfx.cash(); musicSting('buy'); updateHud(); save(); closeMenu();
      spawnOwnCar(player, dealer.yard, 0.8); toast('Installed: ' + u.name.split(' (')[0]); reopen();
    }, reopen);
    uiMenu.view = { x: v.pos.x, z: v.pos.z, car: v };
  } });
  items.push({ label: 'Done', right: '', act: () => closeMenu() });
  openMenu('CUSTOMIZE', `Your ${d.name}. You have $${Math.floor(state.money).toLocaleString()}.`, items);
  uiMenu.view = { x: v.pos.x, z: v.pos.z, car: v, still: true };
}
const CAR_SPOTS = { hospital: { x: 158, z: -132.5, a: Math.PI / 2 }, police: { x: -137, z: -131, a: Math.PI / 2 } };
function spawnOwnCar(c, at, a = Math.PI / 2) {
  const k = garKey(c), id = state.myCar[k]; if (!id) return null; const type = carDef(id).type;
  const old = c.ownCar; if (old && old.alive && vehicles.includes(old)) { if (old.driverSeat || crew.some(q => q.car === old)) return old; old.remove(); }
  const x = at.x, z = at.z;
  for (const o of [...vehicles]) if (o !== player.car && !o.driverSeat && !crew.some(q => q.car === o) && o.mode === 'parked' && Math.hypot(o.pos.x - x, o.pos.z - z) < 4) o.remove();
  const v = new Vehicle(type, x, z, at.a != null ? at.a : a, 'parked'); v.special = true; v.owner = k; c.ownCar = v; applyMods(v, k, id); return v;
}
function garageMenu() { // C: every car this character owns; pick one and it is brought to the nearest curb
  const k = garKey(player), mine = state.cars[k] || [], ps = inPS(player.pos);
  if (mission) { toast('Garage closed', 'Not during a story mission'); return; }
  if (!ps && (Math.abs(player.pos.x) > EDGE + 8 || Math.abs(player.pos.z) > EDGE + 8)) { toast('Step outside first', 'Your cars come to the street'); return; }
  if (!mine.length) { toast(player.name + (ps ? ' has no cars in Port Sable yet' : ' has no cars yet'), ps ? 'Cars stay on the island where you bought them. Buy one at the Port Sable WHEELS (W on the map)' : 'Buy one at a WHEELS dealer (W on the map)'); return; }
  openMenu(player.name.toUpperCase() + (ps ? "'S PORT SABLE GARAGE" : "'S GARAGE"), `${mine.length} ${mine.length === 1 ? 'car' : 'cars'} owned${ps ? ' on this island' : ''}. Pick one and it is parked at the nearest curb.`, mine.map(id => {
    const d = carDef(id), m = modsOf(k, id), main = state.myCar[k] === id, tags = [m.engine && 'engine', m.armor && 'armor', m.tires && 'tires', m.nitro && 'nitrous', m.decal && 'decal'].filter(Boolean).join(', ');
    return { label: d.name + (tags ? ` <small>(${tags})</small>` : ''), right: main ? 'YOUR RIDE, bring it' : 'bring it', cls: main ? 'on' : 'own', act: () => { closeMenu(); bringOwnCar(id); } };
  }));
}
function bringOwnCar(id) {
  const k = garKey(player), P = player.car ? player.car.pos : player.pos, ps = inPS(P);
  const G = ps ? { cx: PS.cx, cz: PS.cz, lo: -100, hi: 100, near: v => PS.offs.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a) } : { cx: 0, cz: 0, lo: -180, hi: 180, near: nearRoad };
  const old = player.ownCar; if (old && old === player.car) player.ownCar = null; // keep the one you are sitting in; the new one parks beside you
  state.myCar[k] = id; save();
  const lx = P.x - G.cx, lz = P.z - G.cz, rx = G.near(lx), rz = G.near(lz), cl = v => clamp(v, G.lo, G.hi); let at;
  if (Math.abs(lx - rx) < Math.abs(lz - rz)) { const sd = Math.sign(lx - rx) || 1; at = { x: rx + sd * (RHW - 1.3), z: cl(lz), a: 0 }; if (Math.hypot(at.x - lx, at.z - lz) < 4) at.z = cl(lz + 5); }
  else { const sd = Math.sign(lz - rz) || 1; at = { x: cl(lx), z: rz + sd * (RHW - 1.3), a: Math.PI / 2 }; if (Math.hypot(at.x - lx, at.z - lz) < 4) at.x = cl(lx + 5); }
  const lo = G.lo - 15; at.x += G.cx; at.z += G.cz;
  for (const o of [...vehicles]) if (o !== player.car && o.mode !== 'parked' && !o.special && !o.driverSeat && Math.hypot(o.pos.x - at.x, o.pos.z - at.z) < 5) o.remove(); // clear passing traffic off the spot
  /* a driver brings it in along the road from just off screen, parks at the curb, hands you the keys and walks off */
  if (valet) valetDone(true);
  const ax = at.a === 0, sd = ax ? (at.z - G.cz - 42 > lo ? -1 : 1) : (at.x - G.cx - 42 > lo ? -1 : 1), st = ax ? { x: at.x, z: at.z + sd * 42 } : { x: at.x + sd * 42, z: at.z };
  const ang = Math.atan2(at.x - st.x, at.z - st.z), v = spawnOwnCar(player, { x: st.x, z: st.z, a: ang }); if (!v) return;
  v.mode = 'script'; v.driver = true; v.valet = true; v.speed = 12;
  const look = pick(LOOKS.civ); valet = { v, at, phase: 'drive', t: 0, name: carDef(id).name, look }; valetSeat(v, look, true);
  toast(carDef(id).name + ' is on its way', 'A driver is bringing it to the curb next to you');
}
let valet = null;
const seeGlass = new THREE.MeshLambertMaterial({ color: GLASS, transparent: true, opacity: 0.22, depthWrite: false });
function valetSeat(v, look, on) { /* the delivery driver is seen at the wheel: on a bike he rides it, in a car he sits behind see-through glass */
  if (v.isBike) { if (on) { v.rider = new Person(look, v.pos.x, v.pos.z, 'civ'); } else if (v.rider) { v.rider.remove(); v.rider = null; } return; }
  const P = v.parts; if (!P.dims) return;
  if (on && !P.seatFig) { const { W, top, D } = P.dims, zf = f => D.L / 2 - f * D.L, cz = D.ch > 0 && !D.open ? zf(D.cab[0]) - (zf(D.cab[0]) - zf(D.cab[1])) * 0.3 : 0, g = new THREE.Group();
    const skin = [0xe8b890, 0xd09a70, 0xa8724c, 0x7a4e34][Math.floor(Math.random() * 4)], shirt = pick([0x3a8ac8, 0xd04a6a, 0x3a9a5a, 0xe0a030, 0x6a4aa8]);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.3), new THREE.MeshLambertMaterial({ color: shirt })); body.position.y = 0.25; g.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.28), new THREE.MeshLambertMaterial({ color: skin })); head.position.y = 0.68; g.add(head);
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.3), new THREE.MeshLambertMaterial({ color: 0x2a1e16 })); hair.position.y = 0.86; g.add(hair);
    for (const sx of [-1, 1]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.42), body.material); arm.position.set(sx * 0.2, 0.38, 0.2); g.add(arm); }
    g.position.set(W * 0.22, top - 0.28, cz); v.model.add(g); P.seatFig = g;
    P.glassSwap = []; const roofY = top + (D.ch || 0) + 0.04, seeRoof = new THREE.MeshLambertMaterial({ color: P.paint.color.getHex(), transparent: true, opacity: 0.3 });
    v.model.traverse(o => { if (!o.isMesh || !o.material || !o.material.color) return; if (o.material.color.getHex() === GLASS && !o.material.transparent) { P.glassSwap.push([o, o.material]); o.material = seeGlass; } else if (o.material === P.paint && !D.box && Math.abs(o.position.y - roofY) < 0.02) { P.glassSwap.push([o, o.material]); o.material = seeRoof; } }); }
  if (!on && P.seatFig) { v.model.remove(P.seatFig); P.seatFig = null; for (const [o, m] of P.glassSwap || []) o.material = m; P.glassSwap = null; }
}
function valetDone(now_) { /* finished, or cut short: the car ends up parked at the curb */
  const V = valet; if (!V) return; valet = null; const v = V.v;
  if (v && vehicles.includes(v)) { valetSeat(v, V.look, false); if (now_ && V.phase === 'drive') { v.pos.set(V.at.x, 0, V.at.z); } if (v.mode === 'script') { v.mode = 'parked'; v.speed = 0; } v.driver = false; v.valet = false; }
  if (V.ped && peds.includes(V.ped) && now_) removePed(V.ped);
}
function valetTick(dt) {
  const V = valet; if (!V) return; const v = V.v; V.t += dt;
  if (!vehicles.includes(v) || !v.alive || story.lock || CINE.on || V.t > 40) return valetDone(true);
  if (V.phase === 'drive') {
    const dx = V.at.x - v.pos.x, dz = V.at.z - v.pos.z, d = Math.hypot(dx, dz);
    v.angle += clamp(angDiff(v.angle, Math.atan2(dx, dz)), -2 * dt, 2 * dt);
    const want = d < 1 ? 0 : d < 12 ? Math.max(2, d * 0.9) : 13; v.speed += clamp(want - v.speed, -14 * dt, 8 * dt);
    v.pos.x += Math.sin(v.angle) * v.speed * dt; v.pos.z += Math.cos(v.angle) * v.speed * dt;
    if (d < 1.3) { v.speed = 0; v.mode = 'parked'; v.driver = false; valetSeat(v, V.look, false); sfx.door(); const sa = v.angle - Math.PI / 2, P = { x: v.pos.x + Math.sin(sa) * (v.radius + 0.8), z: v.pos.z + Math.cos(sa) * (v.radius + 0.8) };
      const g = V.ped = spawnPed('vee', P.x, P.z, V.look); g.name = 'Valet'; g.state = 'goto'; g.goal = { x: player.pos.x, z: player.pos.z }; g.gotoSp = 3; V.phase = 'walk'; V.t2 = 0; }
    return; }
  const g = V.ped; if (!g || !peds.includes(g)) return valetDone(false);
  V.t2 += dt;
  if (V.phase === 'walk') { const d = dist2(g.pos, player.pos); g.goal = { x: player.pos.x, z: player.pos.z };
    if (d < 1.6 || V.t2 > 8 || player.car === v) { g.state = 'idle'; g.face = player.pos; g.punchT = PUNCH_T; sfx.cash(); toast('"Here are your keys."', V.name + ' is parked at the curb. E to get in'); V.phase = 'leave'; V.t2 = 0; }
    return; }
  if (V.phase === 'leave') { if (V.t2 > 0.9 && g.state !== 'goto') { g.state = 'goto'; g.goal = { x: g.pos.x + (g.pos.x - player.pos.x) * 12 + 1, z: g.pos.z + (g.pos.z - player.pos.z) * 12 + 1 }; g.gotoSp = 2.2; }
    if (V.t2 > 12 || (V.t2 > 2 && dist2(g.pos, player.pos) > 30)) { removePed(g); valet = null; v.valet = false; } }
}
function callMyCar() { /* C on foot: your current ride is delivered */
  const k = garKey(player), id = state.myCar[k], ps = inPS(player.pos);
  if (story.lock || CINE.on || (mission && mission.phase === 'brief')) { toast('Not right now', 'Wait until you can move'); return; }
  if (onShip(player.pos) || (mission && mission.def.boat && player.car && player.car.boat)) { toast('No roads out here', 'Get back to the city first'); return; }
  if (!id) { toast(player.name + (ps ? ' has no car in Port Sable yet' : ' has no car yet'), ps ? 'Cars stay on the island where you bought them. Buy one at the Port Sable WHEELS (W on the map)' : 'Buy one at a WHEELS dealer (W on the map)'); return; }
  if (!ps && (Math.abs(player.pos.x) > EDGE + 8 || Math.abs(player.pos.z) > EDGE + 8)) { toast('Step outside first', 'Your car comes to the street'); return; }
  const own = player.ownCar; if (own && own.alive && vehicles.includes(own) && dist2(own.pos, player.pos) < 25) { toast('Your ' + carDef(id).name + ' is right here', 'E to get in'); return; }
  if (valet) { toast('Your car is already on its way'); return; }
  bringOwnCar(id);
}
function wardrobeMenu() {
  const k = charKey(player);
  openMenu('WARDROBE', `${player.name}'s outfits. Buy more at any THREADS shop (C on the map).`, OUTFITS[k].filter(o => state.owned[k].includes(o.id)).map(o => ({
    label: o.name, right: state.wear[k] === o.id ? 'WEARING' : 'wear', cls: state.wear[k] === o.id ? 'on' : 'own', act: () => { state.wear[k] = o.id; applyOutfit(player); save(); sfx.door(); wardrobeMenu(); } })));
}
const MEALS = [{ name: 'Coffee and donut', price: 10, hp: 15 }, { name: 'Cheeseburger', price: 25, hp: 35 }, { name: 'Steak and fries', price: 60, hp: 70 }, { name: 'The Big Breakfast', price: 90, hp: 100, armor: 25 }];
let homeOut = null, barOut = null;
const GUNS = [
  { k: 'pistol', price: 400, ammo: 50 }, { k: 'smg', price: 1500, ammo: 120 }, { k: 'shotgun', price: 2000, ammo: 100 }, { k: 'rifle', price: 3500, ammo: 180 }];
function gunMenu() { // GUNS & AMMO: buy a weapon, or a box of ammo for one you have
  const items = GUNS.map(g => { const W = WEAPONS[g.k], have = state.weapons[g.k];
    return have ? { label: W.name + ' ammo', right: `$${g.ammo}  +${W.mag * 3} rounds (${have.mag + have.res})`, act: () => { if (state.money < g.ammo) { toast('Not enough money'); return; } state.money -= g.ammo; have.res += W.mag * 3; sfx.cash && sfx.cash(); updateHud(); gunMenu(); } }
      : { label: W.name, right: `$${g.price.toLocaleString()}`, act: () => { if (state.money < g.price) { toast('Not enough money'); return; } state.money -= g.price; state.weapons[g.k] = { mag: W.mag, res: W.mag * 3 }; state.cur = g.k; player.reloadT = 0; sfx.cash && sfx.cash(); toast(W.name, 'Bought! Q switches weapons'); updateHud(); gunMenu(); } }; });
  items.push({ label: 'Body armor', right: `$250  +50 armor (${Math.round(state.armor)})`, act: () => { if (state.armor >= 100) { toast('Armor is full'); return; } if (state.money < 250) { toast('Not enough money'); return; } state.money -= 250; state.armor = Math.min(100, state.armor + 50); sfx.cash && sfx.cash(); updateHud(); gunMenu(); } });
  openMenu('GUNS & AMMO', `You have $${Math.floor(state.money).toLocaleString()}.`, items);
}
function dinerMenu() {
  openMenu('DINER', `Health ${Math.round(state.hp)}/100. You have $${Math.floor(state.money).toLocaleString()}.`, MEALS.map(f => ({ label: f.name, right: `$${f.price}  +${f.hp} health${f.armor ? ' +armor' : ''}`, act: () => {
    if (state.hp >= 100 && !f.armor) { toast('You are full', 'Health is already 100'); return; }
    if (state.money < f.price) { toast('Not enough money'); return; }
    state.money -= f.price; state.hp = Math.min(100, state.hp + f.hp); if (f.armor) state.armor = Math.min(100, state.armor + f.armor);
    sfx.heal(); floatText('+' + f.hp, player.pos, '#7fe07a'); updateHud(); dinerMenu(); } })));
}
// the safehouse: the hideout building at the docks has a door; inside is a small flat
const HOME = { door: { x: 90, z: 145.6 }, out: { x: 90, z: 143.4 }, O: { x: 320, z: 420 } };
const homeIn = (() => {
  const O = HOME.O, g = new THREE.Group(); scene.add(g);
  const mat = c => new THREE.MeshLambertMaterial({ color: c });
  const voidM = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshBasicMaterial({ color: 0x0b0c10 })); voidM.rotation.x = -Math.PI / 2; voidM.position.set(O.x, 0.004, O.z); g.add(voidM);
  const wood = (() => { const c = canvas(128, 128), x = c.getContext('2d'); x.fillStyle = '#8a6040'; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#7a5434' : '#946a48'; x.fillRect(0, i * 16, 128, 15); x.fillStyle = '#5a3a20'; x.fillRect((i * 37) % 128, i * 16, 2, 16); } return ctex(c, 5, 4); })();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(22, 15), new THREE.MeshLambertMaterial({ map: wood })); floor.rotation.x = -Math.PI / 2; floor.position.set(O.x, 0.02, O.z); g.add(floor);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), mat(0x2a5a7a)); rug.rotation.x = -Math.PI / 2; rug.position.set(O.x + 2, 0.03, O.z + 1); g.add(rug);
  const box = (x, z, w, d, h, c, solid = true, y = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y + h / 2, z); g.add(m); if (solid) addBox(x, z, w, d, h + y); return m; };
  box(O.x, O.z - 7.5, 22, 0.5, 4, 0x9a8a70); box(O.x - 11, O.z, 0.5, 15, 4, 0x9a8a70); box(O.x + 11, O.z, 0.5, 15, 0.7, 0x857660);
  box(O.x - 7, O.z + 7.5, 8, 0.5, 0.7, 0x857660); box(O.x + 7, O.z + 7.5, 8, 0.5, 0.7, 0x857660);
  // two beds (Moose's is bigger), the save spot
  box(O.x - 8, O.z - 4.5, 3.2, 4.4, 0.6, 0x4a3a2a); box(O.x - 8, O.z - 4.3, 3, 3.8, 0.25, 0xe8e0d0, false, 0.6); box(O.x - 8, O.z - 6, 2.4, 0.7, 0.25, 0xffffff, false, 0.85);
  box(O.x - 4, O.z - 5, 2, 3.4, 0.5, 0x4a3a2a); box(O.x - 4, O.z - 4.8, 1.8, 3, 0.22, 0xc84a3a, false, 0.5);
  // wardrobe, couch, TV, table, fridge
  box(O.x + 8.5, O.z - 6.4, 3.2, 1.4, 3.2, 0x6a4a30); box(O.x + 8.5, O.z - 5.68, 0.1, 0.05, 2.6, 0x2a1a10, false, 0.3);
  box(O.x + 2, O.z - 1.4, 5, 1.4, 0.9, 0x3a4a6a); box(O.x + 2, O.z - 2.1, 5, 0.5, 1.6, 0x34425e, false);
  box(O.x + 2, O.z + 4.2, 3.4, 0.4, 0.6, 0x222222); box(O.x + 2, O.z + 4.2, 3, 0.15, 1.6, 0x101418, false, 0.6);
  box(O.x - 6, O.z + 2, 2.4, 1.6, 0.9, 0x7a5a3a); box(O.x - 9.8, O.z + 5.5, 1.4, 1.4, 2.6, 0xdadada);
  const spots = { save: { x: O.x - 8, z: O.z - 1.4 }, wardrobe: { x: O.x + 8.5, z: O.z - 4.6 }, exit: { x: O.x, z: O.z + 6.6 } };
  const ringFor = (p, col) => { const r = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.85, 24), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.set(p.x, 0.06, p.z); g.add(r); return r; };
  const rings = [ringFor(spots.save, 0x6aff8a), ringFor(spots.wardrobe, 0xc86bff), ringFor(spots.exit, 0xffcc33)];
  return { g, spots, rings };
})();
// glowing rings at the doors in the city
const doorRings = [[HOME.door, 0xffcc33], [BAR.door, 0xff4fa0], ...(PS_BAR.door ? [[PS_BAR.door, 0xff4fa0]] : []), ...SHOPS.cars.map(p => [p, 0x3ad0ff]), ...SHOPS.diners.map(p => [p, 0xff8a6a]), ...SHOPS.threads.map(p => [p, 0xc86bff]), ...SHOPS.guns.map(p => [p, 0xff3a3a]), ...SHOPS.safe.map(p => [p, 0xffcc33])].map(([p, col]) => { const r = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.0, 24), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8, depthWrite: false })); r.userData = { p, col }; r.rotation.x = -Math.PI / 2; r.position.set(p.x, 0.07, p.z); scene.add(r); return r; });
const atHome = () => player.pos.x > 300 && player.pos.z > 400;
function nearSpot(p, r = 1.6) { return Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < r; }
function placeAction() { // E near a door or a spot inside the safehouse
  if (player.car || state.hp <= 0) return false;
  if (sullyAt()) { contractsMenu(); return true; }
  { const k = closedShop(); if (k) { toast('Closed for now', SHOP_NAME[k] + ' opens after Mission ' + SHOP_AFTER[k]); return true; } }
  if (player === COP && state.mission >= 10 && !mission && nearSpot(PLACES.police, 2.6)) { payrollMenu(); return true; }
  if (atHome()) {
    if (nearSpot(homeIn.spots.save)) { state.hp = 100; storeCur(); save(); sfx.heal(); big('GAME SAVED', 'passed', 'Rested and healed', 2); return true; }
    if (nearSpot(homeIn.spots.wardrobe)) { wardrobeMenu(); return true; }
    if (nearSpot(homeIn.spots.exit)) { const o = homeOut || HOME.out; fade(true); setTimeout(() => { player.pos.set(o.x, 0, o.z); player.angle = Math.PI; cam.tx = player.pos.x; cam.tz = player.pos.z; fade(false); }, 350); return true; }
    return false;
  }
  { const ap = SHOPS.safe.find(q => nearSpot(q, 2)); if (ap) { /* the second safehouse: an apartment anyone in the crew can use */
    if (mission) { toast('Not now', 'Finish the mission first'); return true; }
    if (stars() > 0) { toast('Lose the cops first', 'They would follow you in'); return true; }
    homeOut = { x: ap.x, z: ap.z - 2.2 + 4.4 };
    fade(true); setTimeout(() => { player.pos.set(homeIn.spots.exit.x, 0, homeIn.spots.exit.z - 1); player.angle = Math.PI; cam.tx = player.pos.x; cam.tz = player.pos.z; fade(false); toast('Apartment safehouse', 'Bed: save the game. Wardrobe: change clothes. Door: leave'); }, 350);
    return true; } }
  { const gs = SHOPS.guns.find(q => nearSpot(q, 2)); if (gs) { if (stars() > 0) { toast('Lose the cops first'); return true; } gunMenu(); return true; } }
  if (nearSpot(HOME.door, 2)) {
    homeOut = HOME.out;
    if (mission) { toast('Not now', 'Finish the mission first'); return true; }
    if (player === crew[2]) { toast('Moose and Rico\'s place', 'Reyes has his own home'); return true; }
    if (stars() > 0) { toast('Lose the cops first', 'They would follow you in'); return true; }
    fade(true); setTimeout(() => { player.pos.set(homeIn.spots.exit.x, 0, homeIn.spots.exit.z - 1); player.angle = Math.PI; cam.tx = player.pos.x; cam.tz = player.pos.z; fade(false); toast('Safehouse', 'Bed: save the game. Wardrobe: change clothes. Door: leave'); }, 350);
    return true;
  }
  if (SHOPS.threads.some(p => nearSpot(p, 2))) { if (stars() > 0) { toast('Lose the cops first'); return true; } shopMenu(); return true; }
  if (atBar() && !mission) {
    if (nearSpot(barIn.spots.bar)) { barMenu(); return true; }
    if (nearSpot(barIn.spots.exit)) { const bd = barOut || BAR.door; fade(true); setTimeout(() => { player.pos.set(bd.x, 0, bd.z + 1.4); player.angle = 0; cam.tx = player.pos.x; cam.tz = player.pos.z; fade(false); }, 350); return true; }
    return false;
  }
  if (PS_BAR.door && nearSpot(PS_BAR.door, 2) && !mission) {
    if (stars() > 0) { toast('Lose the cops first'); return true; }
    barOut = PS_BAR.door; barReset(); fade(true); setTimeout(() => { player.pos.set(barIn.spots.exit.x, 0, barIn.spots.exit.z - 1); player.angle = Math.PI; cam.tx = player.pos.x; cam.tz = player.pos.z; fade(false); toast('The Salty Gull', 'Pink ring: order a drink. Yellow ring: leave'); }, 350);
    return true;
  }
  if (nearSpot(BAR.door, 2) && !mission) {
    if (state.mission < 3) { toast('Closed', 'The Anchor opens later in the story'); return true; }
    if (stars() > 0) { toast('Lose the cops first'); return true; }
    barOut = BAR.door; barReset(); fade(true); setTimeout(() => { player.pos.set(barIn.spots.exit.x, 0, barIn.spots.exit.z - 1); player.angle = Math.PI; cam.tx = player.pos.x; cam.tz = player.pos.z; fade(false); toast('The Anchor', 'Pink ring: order a drink. Yellow ring: leave'); }, 350);
    return true;
  }
  { const dl = SHOPS.cars.find(p => nearSpot(p, 2)); if (dl) { if (stars() > 0) { toast('Lose the cops first'); return true; } carShopMenu(dl); return true; } }
  if (SHOPS.diners.some(p => nearSpot(p, 2))) { if (stars() > 0) { toast('Lose the cops first'); return true; } dinerMenu(); return true; }
  return false;
}
function placePrompt() { // shown at the bottom when standing on a spot
  if (player.car || mission) return '';
  if (sullyAt()) return 'Press <span class="key">E</span> to talk to Sully about work';
  { const k = closedShop(); if (k) return 'Closed. Opens after Mission ' + SHOP_AFTER[k]; }
  if (atHome()) return nearSpot(homeIn.spots.save) ? 'Press <span class="key">E</span> to sleep and save the game' : nearSpot(homeIn.spots.wardrobe) ? 'Press <span class="key">E</span> to open the wardrobe' : nearSpot(homeIn.spots.exit) ? 'Press <span class="key">E</span> to go outside' : '';
  if (nearSpot(HOME.door, 2)) return 'Press <span class="key">E</span> to enter the safehouse';
  if (player === COP && state.mission >= 10 && nearSpot(PLACES.police, 2.6)) return 'Press <span class="key">E</span> to pay the cops who hate Cross (Tate\'s list)';
  if (SHOPS.safe.some(p => nearSpot(p, 2))) return 'Press <span class="key">E</span> to enter the apartment safehouse';
  if (SHOPS.guns.some(p => nearSpot(p, 2))) return 'Press <span class="key">E</span> to buy guns and ammo';
  if (SHOPS.threads.some(p => nearSpot(p, 2))) return 'Press <span class="key">E</span> to shop for clothes';
  if (atBar()) return nearSpot(barIn.spots.bar) ? 'Press <span class="key">E</span> to order a drink' : nearSpot(barIn.spots.exit) ? 'Press <span class="key">E</span> to go outside' : '';
  if (nearSpot(BAR.door, 2)) return 'Press <span class="key">E</span> to go into the Anchor bar';
  if (PS_BAR.door && nearSpot(PS_BAR.door, 2)) return 'Press <span class="key">E</span> to go into the Salty Gull';
  if (SHOPS.cars.some(p => nearSpot(p, 2))) return 'Press <span class="key">E</span> to buy a car';
  if (SHOPS.diners.some(p => nearSpot(p, 2))) return 'Press <span class="key">E</span> to eat at the diner';
  return '';
}
const REYES_SPOT = { x: -96, z: 67.5 };
const FB = { start: { x: 4, z: 52.5 }, stopX: 32, home: { x: 96, z: 52.5 }, rico: { x: 36, z: 67.5 }, station: { x: 180, z: -170 } };
function undoFlashbackLook() {
  applyAllOutfits(); renderer.domElement.style.filter = '';
}
function startFlashback(m) {
  m.fb = true; m.phase = 'fb_walk'; m.t = 0; checkpoint = 'flash';
  resetStory(); story.noCops = true; story.lockSwitch = true; story.allow = -1; story.deny = null;
  for (const p of [...peds]) if (p.role === 'cop' || p.role === 'gang') removePed(p);
  for (const v of [...vehicles]) if (v.mode === 'police' || v.mode === 'chase' || (v.mode === 'traffic' && Math.abs(v.pos.z - 60) < 10)) v.remove();
  if (player.car) enterExit();
  setLook(BIG, LOOKS.moosevet); setLook(SMALL, LOOKS.ricoyoung);
  for (const c of crew) { c.car = null; c.standUp(); c.cuffed = false; }
  COP.hidden = true; SMALL.hidden = true; state.heat = 0;
  setPlayer(BIG); state.hp = 100; player.pos.set(FB.start.x, 0, FB.start.z); player.angle = Math.PI / 2; cam.tx = player.pos.x; cam.tz = player.pos.z;
  renderer.domElement.style.filter = 'sepia(0.65) contrast(1.06) brightness(0.95)';
  fade(false); big('FIVE YEARS EARLIER', 'passed', 'Moose, home from the army', 3.5);
  setTimeout(() => mission === m && say(['<b>Moose:</b> Another quiet night. Just get home and sleep.']), 2500);
  updateCrewHud();
}
function endFlashback(m) {
  m.fb = false; undoFlashbackLook();
  for (const v of m.objs) if (v !== m.reyesCar && v.alive) v.remove(); m.objs = m.reyesCar ? [m.reyesCar] : [];
  for (const p of m.peds) if (peds.includes(p)) removePed(p); m.peds = [];
  for (const c of crew) { c.standUp(); c.car = null; c.hidden = false; }
  if (!m.reyesCar) { const v = m.reyesCar = new Vehicle('police', REYES_SPOT.x - 3, REYES_SPOT.z - 3.6, Math.PI / 2, 'parked'); v.special = true; v.tough = true; m.objs.push(v); }
  COP.pos.set(REYES_SPOT.x, 0, REYES_SPOT.z); BIG.pos.set(REYES_SPOT.x - 2.2, 0, REYES_SPOT.z - 1.2); SMALL.pos.set(REYES_SPOT.x - 2.5, 0, REYES_SPOT.z + 2);
  resetStory(); story.lock = true; story.noCops = true; story.zoom = 22; story.deny = [2];
  setPlayer(BIG); cam.tx = BIG.pos.x; cam.tz = BIG.pos.z; fade(false);
  m.phase = 'present'; m.t = 0;
  say(['<b>Officer Reyes:</b> I was a rookie. I was scared. I kept my mouth shut.', '<b>Officer Reyes:</b> Cross is a captain now. He runs half this city.', '<b>Moose:</b> So the roadblock... that was you making it right.', '<b>Officer Reyes:</b> It\'s a start. Now we take Cross down. Together.', '<b>Rico:</b> Then let\'s get to work.']);
  updateCrewHud();
}
// story missions after the first start at a beacon (the hideout), walk into it as Moose or Rico
const beacon = (() => {
  const g = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 40, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 20; g.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.8, 2.3, 32), new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.8, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08; g.add(ring);
  g.visible = false; scene.add(g); return g;
})();
let fundHintT = 0;
function fundHint() { if (!started || mission || !state.exile || (state.fund || 0) >= FUND_GOAL || MISSIONS[state.mission] !== MISSIONS[18] || now < fundHintT) return; fundHintT = now + 120; toast(`Reyes's badge fund: $${(state.fund || 0).toLocaleString()} of $${FUND_GOAL.toLocaleString()}`, 'Do Sully\'s contracts at the Harbor Office in Port Sable ($ on the map) to unlock Mission 19'); }
// what the player has to do to get the next story mission, and as who (free roam box, top left)
const vanJob = j => state.mission === 8 && j.who === SMALL && !j.gangJob; /* a finished side job of Rico's brings Kade and Mission 9 */
function nextStep() {
  const d = MISSIONS[state.mission]; if (!started || !d || tutNext() > 0) return '';
  const name = d.title.split(':')[0], as = i => player === crew[i] ? '' : `Switch to ${crew[i].name} (press ${i + 1}). `, crook = player === BIG || player === SMALL;
  if (state.mission === 5) { const o = partnerOf(player);
    if (!crook) return `Switch to Moose or Rico (press 1 or 2) to unlock ${name}.`;
    return state.vipHit ? `${player.name} must call ${o.name} (press ${o === BIG ? 4 : 5}) to start ${name}.` : `The Vipers are looking for ${player.name}. Survive their attack to unlock ${name}.`; }
  if (state.mission === 8) return player === SMALL ? `Rico must finish a side job to unlock ${name}. Press 2 to start one.` : `Rico must finish a side job to unlock ${name}. Press 2 to switch to Rico, then press 2 again.`;
  if (d === MISSIONS[18] && (state.fund || 0) < FUND_GOAL) return `${crook ? player.name : 'Moose or Rico'} must do Sully's contracts to unlock ${name}: $${(state.fund || 0).toLocaleString()} of $${FUND_GOAL.toLocaleString()}. ${crook ? '' : 'Press 1 or 2 to switch. '}Talk to Sully at the Harbor Office in Port Sable ($ on the map).`;
  if (!d.trigger || (d.ready && !d.ready())) return '';
  if (d.only != null) return `${as(d.only)}${crew[d.only].name} starts ${name} at the orange beacon.`;
  return `${player === COP ? 'Switch to Moose or Rico (press 1 or 2). ' : ''}Go to the orange beacon to start ${name}.`;
}
function nextStepHtml() { const t = nextStep(); return t ? `<span class="hl">Next: ${t}</span><br>` : ''; }
let sideHintT = 0, sideSaid = false;
function sideHint() { /* Mission 9 waits for a side job: say so, and who has to do it */
  if (!started || state.mission !== 8 || mission || job || callout || ride || uiMenu || tutNext() > 0 || stars() || viperSquad || now < sideHintT || state.hp <= 0) return;
  sideHintT = now + 90; toast('Rico must do a side job', player === SMALL ? 'Press 2 to start one. Finish it to unlock Mission 9' : 'Press 2 to switch to Rico, then 2 again for a side job. It unlocks Mission 9');
  if (!sideSaid && player !== COP) { sideSaid = true; say([player === SMALL ? '<b>Rico:</b> I should do a side job. Good driving gets you noticed in this city.' : '<b>Moose:</b> Rico should do a side job. Good driving gets you noticed in this city.']); }
}
function nextStoryMission() { sideHint(); fundHint(); const d = MISSIONS[state.mission]; return d && d.trigger && (!d.ready || d.ready()) ? d : null; }
function updateBeacon(dt) {
  if (tutReady()) { beacon.visible = false; return; } /* the tutorial comes first */
  const d0 = !mission && !job && !callout && !ride && nextStoryMission(), d = d0 && (d0.only == null || player === crew[d0.only]) ? d0 : null; /* a character's own mission only shows for that character */ beacon.visible = !!d;
  if (d0 && !d && !(beacon.hintT > now) && started) { beacon.hintT = now + 90; if (!(beacon.lastHint === state.mission && beacon.hinted === player)) { beacon.lastHint = state.mission; beacon.hinted = player; toast('Next story mission: ' + crew[d0.only].name, d0.title + ' (press ' + (d0.only + 1) + ' to switch)'); } }
  if (!d) return;
  const P = PLACES[d.trigger]; beacon.position.set(P.x, 0, P.z); beacon.children[0].material.opacity = 0.22 + Math.sin(now * 3) * 0.08;
  if ((player !== COP || d.only === 2) && !player.car && state.hp > 0 && dist2(player.pos, P) < 2.4) { if (d.only != null && player !== crew[d.only]) { if (!(beacon.nagT > now)) { beacon.nagT = now + 4; toast('Switch to ' + crew[d.only].name, d.title + ' is played as ' + crew[d.only].name + ' (press ' + (d.only + 1) + ')'); } return; } beacon.visible = false; startMission(); }
}
let mission = null;
function startMission(idx) {
  const replay = idx !== undefined && idx < state.mission, def = MISSIONS[replay ? idx : state.mission]; if (!def) return;
  for (const c of crew) { if (c.call && c.call.v && c.call.v.mode === 'script') { c.call.v.mode = 'parked'; c.call.v.driverSeat = null; } c.call = null; }
  mission = { def, obj: '', replay, idx: replay ? idx : state.mission }; subQ = []; subT = 0; nextSub(); def.start(mission); updateHud();
}
function pass() {
  const def = mission.def, replay = mission.replay;
  if (replay) big('REPLAY COMPLETE', 'passed', def.title, 4); else { state.money += def.reward; big('MISSION PASSED', 'passed', def.reward ? `${def.title}  +$${def.reward}` : def.title, 4); } if (!musicSting('win')) sfx.pass();
  if (def.done) def.done(mission);
  mission = null; if (replay) checkpoint = null; else state.mission++; clearMarker();
  save(); updateHud();
}
function fail(reason) {
  if (!mission) return;
  if (mission.contract) { const def = mission.def; big('CONTRACT FAILED', 'wasted', reason, 3); sfx.fail(); contractEnd(mission); mission = null; clearMarker(); updateHud(); if (def.retry) setTimeout(() => { if (!mission && state.hp > 0) { state.hp = 100; startContract(def); } }, 3300); return; }
  big('MISSION FAILED', 'wasted', reason, 3); if (!musicSting('lose')) sfx.fail();
  const def = mission.def, idx = mission.replay ? mission.idx : undefined; if (def.cleanup) def.cleanup(mission); mission = null; clearMarker(); updateHud();
  if (def.retry) setTimeout(() => { if (!mission && MISSIONS[idx ?? state.mission]) { state.hp = 100; startMission(idx); } }, 3300);
  else if (idx !== undefined) checkpoint = null;
}
// replay a finished story mission from the pause menu: no reward, story progress is kept
function replayMenu() {
  const items = MISSIONS.slice(0, state.mission).map((d, i) => ({ label: d.title, right: 'replay', act: () => { closeMenu(); replayMission(i); } }));
  if (!items.length) { toast('Nothing to replay yet', 'Finish a story mission first'); return; }
  openMenu('REPLAY A MISSION', 'Play a finished mission again. Your story progress is kept.', items);
}
function replayMission(i) {
  const d = MISSIONS[i]; if (!d || i >= state.mission) return;
  if (mission) abandonMission(true);
  if (job || callout) restartSideStop();
  if (ride) { ride = null; clearMarker(); }
  callOffCops(); checkpoint = null;
  for (const c of crew) { c.car = null; c.standUp(); c.hidden = false; }
  const P = d.trigger && PLACES[d.trigger]; if (P) { if (player === COP) setPlayer(BIG); player.pos.set(P.x, 0, P.z); cam.tx = P.x; cam.tz = P.z; }
  startMission(i);
}
function restartSideStop() {
  if (job) { const o = job; job = null; jobCleanup(o); }
  if (callout) { const o = callout; callout = null; for (const p of o.crims) if (peds.includes(p)) removePed(p); if (o.car) o.car.crim = false; }
  quietSubs(); clearMarker();
}
function abandonMission(quiet) {
  if (!mission) return; const def = mission.def, wasReplay = mission.replay;
  if (mission.contract) { contractEnd(mission); mission = null; clearMarker(); quietSubs(); if (!quiet) { freeRoam(); toast('Contract dropped', 'Back to free roam'); } return; }
  if (def.cleanup) def.cleanup(mission);
  for (const v of mission.objs || []) if (v.alive) v.remove();
  for (const p of mission.peds || []) if (peds.includes(p)) removePed(p);
  mission = null; clearMarker(); quietSubs(); if (wasReplay) checkpoint = null;
  if (!quiet) { freeRoam(); toast('Replay ended', 'Back to free roam'); }
}
function missionEvent() { /* hooks for future missions */ }

// ---------------------------------------------------------------- Officer Reyes: police callouts (press 3 again while playing Reyes)
const isCop = () => player === crew[2];
let callout = null;
const CALLOUTS = [
  { kind: 'foot', title: 'Purse snatcher', reward: 150, line: 'A purse snatcher is running through the streets. Catch him!' },
  { kind: 'car', title: 'Getaway car', reward: 300, line: 'Robbery suspect fleeing in a car. Shoot or ram the car until it stops, then catch him.' },
  { kind: 'gang', title: 'Armed robbers', reward: 400, line: 'Armed robbers spotted. Take them down. Watch out, they shoot back!' },
];
function startCallout(force) {
  if (state.suspended && isCop()) { toast('Reyes is suspended', 'No callouts until he gets his badge back (Mission 19)'); return; }
  if (mission) { toast('Not now', 'Finish the story mission first'); return; }
  if (callout) { // pressing 3 again during a callout skips to the next one (or a restart repeats it)
    const o = callout; callout = null; for (const p of o.crims) if (peds.includes(p)) removePed(p); if (o.car) o.car.crim = false; clearMarker(); quietSubs();
    if (!force) jobIdx.cop = (CALLOUTS.indexOf(o.def) + 1) % CALLOUTS.length;
  }
  let def = force || CALLOUTS[(jobIdx.cop || 0) % CALLOUTS.length]; if (inPS(player.pos) && def.kind === 'car') def = CALLOUTS[(CALLOUTS.indexOf(def) + 1) % CALLOUTS.length]; lastSide = { cop: true, def }; jobIdx.cop = (CALLOUTS.indexOf(def) + 1) % CALLOUTS.length; const c = callout = { def, crims: [], t: 0, obj: '' };
  const sp = sidewalkPoint(35, 70);
  if (def.kind === 'foot') { const p = spawnPed('crim', sp.x, sp.z); p.state = 'flee'; p.fleeT = 1e9; p.threat = player.pos; c.crims.push(p); }
  if (def.kind === 'gang') for (let i = 0; i < 3; i++) { const p = spawnPed('crim', sp.x + rand(-3, 3), sp.z + rand(-3, 3)); p.armed = true; p.state = 'guard'; c.crims.push(p); }
  if (def.kind === 'car') { const v = spawnTraffic(pick(['sports-car', 'muscle-car', 'coupe']), 50); if (!v) { callout = null; return; } v.crim = true; v.cruise = 21; v.maxHp = v.hp = 90; c.car = v; }
  initAudio(); sfx.beep(); toast('DISPATCH: ' + def.title, `Reward $${def.reward}`); say(['<b>Dispatch:</b> ' + def.line]); setTimeout(() => bark('reyes', 'callout', null, 1, 0), 5200); updateHud();
}
function endCallout(ok, why) {
  const c = callout; if (!c) return; callout = null;
  for (const p of c.crims) if (!p.down && peds.includes(p)) { if (ok) removePed(p); else { p.state = 'flee'; p.fleeT = 6; p.threat = player.pos.clone(); } }
  if (c.car) c.car.crim = false;
  clearMarker();
  if (ok) { state.money += c.def.reward; big('CALLOUT COMPLETE', 'passed', `${c.def.title}  +$${c.def.reward}`, 3); sfx.pass(); save(); setTimeout(() => bark('dispatch', 'good', null, 1, 0), 900); }
  else { big('SUSPECT ESCAPED', 'busted', (why || '') + '  \u00b7  Press Y to retry', 2.5); sfx.fail(); }
  updateHud();
}
function tryArrest() {
  if (fakeArrest()) return true;
  if (!isCop() || player.car) return false;
  const p = peds.find(q => q.role === 'crim' && !q.down && !q.arrested && dist2(q.pos, player.pos) < 2);
  if (!p) return false;
  if (p.armed && p.hp > p.maxHp * 0.5) { toast('He is still armed', 'Wear him down first'); return true; }
  p.arrested = true; p.down = true; p.downT = 0; p.state = 'down'; p.fallDir = 1; floatText('ARRESTED', p.pos, '#6ab8ff'); sfx.punch(); bark('reyes', 'arrest', null, 1, 1);
  return true;
}
function tickCallout(dt) {
  const c = callout; c.t += dt;
  if (!isCop()) return endCallout(false, 'Reyes left the callout');
  if (c.car && c.car.crim) { // getaway car: bring it down, then the driver runs
    const v = c.car; if (v.mode === 'traffic') v.cruise = 21;
    setMarker(v.pos.x, v.pos.z, 2.6, 0xff4040);
    if (!v.alive || v.hp < v.maxHp * 0.5 || v.mode !== 'traffic') {
      v.crim = false; if (v.alive) { v.mode = 'parked'; v.driver = false; }
      const p = spawnPed('crim', v.pos.x + 2, v.pos.z + 1); p.state = 'flee'; p.fleeT = 1e9; p.threat = player.pos; c.crims.push(p);
      toast('He bailed out!', 'Catch him on foot'); say(['<b>Dispatch:</b> Suspect is on foot!']);
    } else if (dist2(v.pos, player.pos) > 150) return endCallout(false, 'The car got away');
    c.obj = 'Stop the getaway car (red marker). Shoot or ram it.';
    return;
  }
  const left = c.crims.filter(p => !p.down && peds.includes(p));
  for (const p of left) { if (p.state === 'flee') { p.threat = player.pos; p.fleeT = 1e9; } if (p.armed && p.state === 'guard' && dist2(p.pos, player.pos) < 30) p.state = 'hostile'; p.farT = dist2(p.pos, player.pos) > 110 ? (p.farT || 0) + dt : 0; if (p.farT > 8) return endCallout(false, 'The suspect got away'); }
  const tgt = left[0]; if (tgt) setMarker(tgt.pos.x, tgt.pos.z, 1.2, 0xff4040);
  const near = left.find(p => dist2(p.pos, player.pos) < 2 && !player.car);
  story.prompt = near && !story.onF ? 'Press <span class="key">F</span> to arrest' : story.prompt;
  c.obj = c.def.kind === 'gang' ? `Take down the armed robbers (${left.length} left). Press F next to a weakened one to arrest.` : 'Catch the suspect (red marker). Run up and press F to arrest, or knock him down.';
  if (!left.length && c.crims.length) endCallout(true);
}

// ---------------------------------------------------------------- side jobs for Moose and Rico (press 1 or 2 again)
let job = null, ring = null;
LOOKS.vip = [look({ hue: 0.62, sat: 0.25, val: 0.35 }, 'civa')];
LOOKS.wrestler = [look({ hue: 0.8, sat: 1.8, val: 1.0 }, 'civa')];
LOOKS.thug = [look({ hue: 0.33, sat: 0.9, val: 0.6 }, 'civa'), look({ hue: 0.0, sat: 0.2, val: 0.45 }, 'civb')];
function jobPed(lk, x, z, hp, opts = {}) { const p = spawnPed('gang', x, z, lk); p.hp = p.maxHp = hp; p.noDrop = true; p.jobPed = true; Object.assign(p, opts); job.peds.push(p); return p; }
function nearestCross(pos) { if (inPS(pos)) { const r = (v, c) => c + PS.offs.reduce((a, b) => Math.abs(b - (v - c)) < Math.abs(a - (v - c)) ? b : a); return { x: r(pos.x, PS.cx), z: r(pos.z, PS.cz) }; }
  const r = v => ROADS.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a); return { x: r(pos.x), z: r(pos.z) }; }
function raceRoute(start, n) { // checkpoints on intersections, each one a single block from the last, so cars stay on roads
 const pts = [start]; let last = null; const ps = inPS(start), st = ps ? 50 : 60, ox = ps ? PS.cx : 0, oz = ps ? PS.cz : 0, lim = ps ? 100 : 180;
  while (pts.length < n + 1) { const c = pts[pts.length - 1], opts = [[st, 0], [-st, 0], [0, st], [0, -st]].map(([dx, dz]) => ({ x: c.x + dx, z: c.z + dz })).filter(q => Math.abs(q.x - ox) <= lim && Math.abs(q.z - oz) <= lim && !(last && q.x === last.x && q.z === last.z)); last = c; pts.push(pick(opts)); }
  return pts;
}
function spawnRingProp(cx, cz) {
  const g = new THREE.Group(), S = 11;
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.MeshLambertMaterial({ color: 0x3a5ac8 })); mat.rotation.x = -Math.PI / 2; mat.position.y = 0.06; mat.material.depthWrite = false; mat.renderOrder = -2; g.add(mat);
  const post = new THREE.MeshLambertMaterial({ color: 0xd8d8d8 }), rope = new THREE.MeshLambertMaterial({ color: 0xd83030 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.8, 0.3), post); p.position.set(sx * S / 2, 0.9, sz * S / 2); g.add(p); }
  for (const h of [0.7, 1.15, 1.6]) for (const [w, d, x, z] of [[S, 0.06, 0, S / 2], [S, 0.06, 0, -S / 2], [0.06, S, S / 2, 0], [0.06, S, -S / 2, 0]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, d), rope); r.position.set(x, h, z); g.add(r); }
  g.position.set(cx, 0, cz); scene.add(g); return g;
}
const JOBS = {
  rico: [
    { title: 'Car theft', reward: 600, ps: true, start(j) {
        const sp = sidewalkPoint(50, 110), types = ['sports-car', 'muscle-car', 'convertible', 'classic-car'];
        const v = new Vehicle(pick(types), sp.x, sp.z, rand(0, TAU), 'parked'); resolveStatic(v.pos, v.radius); v.special = true; j.car = v; j.objs.push(v);
        say(['<b>Rico:</b> A buyer wants that car. Grab it, lose the cops, bring it to the hideout garage.']);
      }, tick(j) {
        const v = j.car; if (!v.alive || v.burnT > 0) return jobFail('The car got wrecked.');
        if (player.car !== v) { j.obj = 'Steal the marked car (red marker).'; setMarker(v.pos.x, v.pos.z, 2.6, 0xff4040); return; }
        if (!j.alarm) { j.alarm = true; addHeat(0, 3); toast('Car alarm!', 'The cops are coming'); }
        if (stars() > 0) { j.obj = 'Lose the cops before going to the garage.'; clearMarker(); return; }
        const L = inPS(player.pos) ? SHOPS.cars.find(q => q.ps).yard : PLACES.lockup; j.obj = inPS(player.pos) ? 'Deliver the car to the WHEELS yard, the buyer waits there. Less damage = more cash.' : 'Deliver the car to the hideout garage. Less damage = more cash.'; setMarker(L.x, L.z, 4);
        if (dist2(v.pos, L) < 6) { j.reward = Math.round(600 * clamp(v.hp / v.maxHp, 0.3, 1)); jobPass(); v.special = false; j.objs.splice(j.objs.indexOf(v), 1); }
      } },
    { title: 'Street race', reward: 700, ps: true, start(j) {
        j.route = raceRoute(nearestCross(player.pos), 7); j.stage = 'start'; j.cp = 1; j.rivals = [];
        if (!player.car) { const v = new Vehicle('sports-car', player.pos.x + 3, player.pos.z, 0, 'parked'); resolveStatic(v.pos, v.radius); j.objs.push(v); j.loaner = v; }
        say(['<b>Rico:</b> Street race! Get to the start line. First one through all the checkpoints wins.']);
      }, tick(j, dt) {
        const R = j.route;
        if (j.stage === 'start') {
          j.obj = player.car ? 'Drive to the start line (blue marker).' : 'Get in a car (there is one next to you).'; setMarker(R[0].x, R[0].z, 6, 0x40d0ff, R[1]);
          if (player.car && dist2(player.pos, R[0]) < 8) {
            j.stage = 'count'; j.count = 3.5; const v = player.car; v.speed = 0;
            const d = { x: R[1].x - R[0].x, z: R[1].z - R[0].z }, l = Math.hypot(d.x, d.z), fx = d.x / l, fz = d.z / l, ang = Math.atan2(fx, fz);
            v.pos.set(R[0].x - fx * 4 + fz * 2.8, 0, R[0].z - fz * 4 - fx * 2.8); v.angle = ang;
            for (let i = 0; i < 2; i++) { const r = new Vehicle(pick(['sports-car', 'muscle-car', 'coupe']), R[0].x - fx * (4 + i * 7) - fz * 2.8, 0, ang, 'script'); r.pos.z = R[0].z - fz * (4 + i * 7) + fx * 2.8; r.cp = 1; r.lane = i ? -2.2 : 2.2; r.top = rand(25, 28); r.special = true; j.rivals.push(r); j.objs.push(r); }
          }
          return;
        }
        if (j.stage === 'count') { j.count -= dt; if (player.car) player.car.speed = 0; if (Math.ceil(j.count) !== Math.ceil(j.count + dt)) sfx.beep(); j.obj = `Get ready... ${Math.ceil(j.count)}`; if (j.count <= 0.5) { j.stage = 'race'; toast('GO!'); sfx.go(); bark('rico', 'race'); } return; }
        // rivals drive checkpoint to checkpoint
        for (const r of j.rivals) {
          if (r.cp >= R.length) { r.speed *= Math.pow(0.2, dt); r.render && r.render(); continue; }
          const t0 = R[r.cp], pv = R[r.cp - 1], sx = Math.sign(t0.x - pv.x), sz = Math.sign(t0.z - pv.z), t = { x: t0.x - sz * r.lane, z: t0.z + sx * r.lane };
          for (const o of j.rivals) if (o !== r && dist2(o.pos, r.pos) < 3.4) { const ax = r.pos.x - o.pos.x, az = r.pos.z - o.pos.z, al = Math.hypot(ax, az) || 1; r.pos.x += ax / al * 0.05; r.pos.z += az / al * 0.05; }
          const dx = t.x - r.pos.x, dz = t.z - r.pos.z, d = Math.hypot(dx, dz);
          r.angle += clamp(angDiff(r.angle, Math.atan2(dx, dz)), -2.6 * dt, 2.6 * dt);
          const lead = (r.cp - j.cp) * 60 + (dist2(player.pos, R[Math.min(j.cp, R.length - 1)]) - d), top = r.top * clamp(1 - lead * 0.002, 0.85, 1.12);
          const want = Math.abs(angDiff(r.angle, Math.atan2(dx, dz))) > 0.6 ? 10 : top;
          r.speed += clamp(want - r.speed, -30 * dt, 14 * dt); r.pos.x += Math.sin(r.angle) * r.speed * dt; r.pos.z += Math.cos(r.angle) * r.speed * dt;
          if (resolveStatic(r.pos, r.radius)) r.speed *= 0.7;
          if (d < 7) { r.cp++; if (r.cp >= R.length && !j.loser) j.loser = true; }
        }
        if (!player.car) { j.obj = 'Get back in a car!'; return; }
        const c = R[j.cp]; setMarker(c.x, c.z, 10, 0x40d0ff, R[j.cp + 1] || null); // big ring, spans the road
        const place = 1 + j.rivals.filter(r => r.cp > j.cp || (r.cp === j.cp && dist2(r.pos, c) < dist2(player.pos, c))).length;
        j.obj = `Checkpoint ${j.cp} of ${R.length - 1}. Position: ${place} of 3`;
        if (dist2(player.pos, c) < 12) { j.cp++; sfx.checkpoint(); if (j.cp >= R.length) { if (j.loser) jobFail('A rival crossed the line first.'); else jobPass(); } }
      } },
    { title: 'Transporter', reward: 450, ps: true, start(j) {
        j.from = sidewalkPoint(40, 90); j.to = sidewalkPoint(110, 220); j.stage = 'pick';
        if (!player.car) { const v = new Vehicle('suv', player.pos.x + 3, player.pos.z, 0, 'parked'); resolveStatic(v.pos, v.radius); j.objs.push(v); }
        say(['<b>Rico:</b> Transport job. Pick up a fragile package and deliver it fast. Don\'t smash the car, or the package breaks.']);
      }, tick(j, dt) {
        if (j.stage === 'pick') {
          j.obj = player.car ? 'Drive to the pickup (yellow marker) and stop there.' : 'Get in a car (there is one next to you).'; setMarker(j.from.x, j.from.z, 3);
          if (player.car && dist2(player.pos, j.from) < 5 && Math.abs(player.car.speed) < 4) { j.stage = 'go'; j.car = player.car; j.hp0 = j.car.hp; j.time = Math.round(dist2(j.from, j.to) / 13 + 20); toast('Package loaded', 'Go! Watch the damage'); }
          return;
        }
        j.time -= dt; const dmg = j.hp0 - j.car.hp, pct = Math.round(clamp(dmg / (j.car.maxHp * 0.35), 0, 1) * 100);
        if (j.time <= 0) return jobFail('Too slow. The client walked.');
        if (pct >= 100 || !j.car.alive) return jobFail('The package broke.');
        if (player.car !== j.car) { j.obj = 'Get back in the car with the package!'; setMarker(j.car.pos.x, j.car.pos.z, 2.6); return; }
        j.obj = `Deliver the package (yellow marker). <span class="hl">${Math.ceil(j.time)}s</span> left. Package damage ${pct}%`; setMarker(j.to.x, j.to.z, 4);
        if (dist2(player.pos, j.to) < 6) { j.reward = Math.round(450 * (1 - pct / 200)); jobPass(); }
      } },
  ],
  moose: [
    { title: 'Debt collection', reward: 350, ps: true, start(j) {
        const sp = sidewalkPoint(30, 70); j.debtor = jobPed(LOOKS.civ[3], sp.x, sp.z, 70, { melee: true, dmg: 6 }); j.debtor.state = 'idle';
        if (Math.random() < 0.6) for (let i = 0; i < 2; i++) { const t = jobPed(pick(LOOKS.thug), sp.x + rand(-2, 2), sp.z + rand(-2, 2), 60, { melee: true, dmg: 7 }); t.state = 'guard'; }
        say(['<b>Moose:</b> Somebody borrowed money from the wrong people. Time to collect.']);
      }, tick(j, dt) {
        const d = j.debtor; if (!peds.includes(d)) return jobFail('The debtor is gone.');
        if (d.down) { jobPass(); return; }
        const dd = dist2(d.pos, player.pos); setMarker(d.pos.x, d.pos.z, 1.2, 0xff4040);
        if (d.state === 'idle' && dd < 14) { d.state = 'flee'; d.fleeT = 6; d.threat = player.pos; say(['<b>Debtor:</b> Not today, big guy!']); }
        if (d.state === 'walk') d.state = 'hostile';
        if (dd > 130) return jobFail('The debtor got away.');
        j.obj = 'Find the debtor and knock him down to collect the money. Punch with left click or F.';
      } },
    { title: 'Bodyguard', reward: 500, ps: true, start(j) {
        const sp = { x: player.pos.x + 2, z: player.pos.z + 1 }; j.vip = jobPed(LOOKS.vip[0], sp.x, sp.z, 100, { vip: true }); resolveStatic(j.vip.pos, 0.4); j.vip.state = 'idle';
        j.vip.role = 'vip'; j.dest = sidewalkPoint(90, 150); j.wave = 0; j.waveT = 6;
        say(['<b>VIP:</b> You\'re my bodyguard? Good. Get me to my meeting in one piece.']);
      }, tick(j, dt) {
        const v = j.vip;
        if (v.hp <= 0) return jobFail('The VIP got hurt.');
        // the VIP follows Moose's footsteps, so he walks around corners the same way
        j.trail = j.trail || []; const lt = j.trail[j.trail.length - 1];
        if (!player.car && (!lt || dist2(lt, player.pos) > 1)) j.trail.push({ x: player.pos.x, z: player.pos.z });
        while (j.trail.length && dist2(j.trail[0], v.pos) < 0.6) j.trail.shift();
        if (j.trail.length > 2 || (j.trail.length && dist2(v.pos, player.pos) > 2.6)) walkTo(v, j.trail[0].x, j.trail[0].z, j.trail.length > 6 ? 6.8 : 4.6, dt); else v.moving = false;
        resolveStatic(v.pos, 0.35); carPush(v.pos, 0.3);
        if (!player.car && dist2(v.pos, player.pos) > 40) return jobFail('You left the VIP behind.');
        if (player.car) { j.obj = 'Get out of the car. The VIP walks with you.'; return; }
        j.waveT -= dt;
        if (j.waveT <= 0 && j.wave < 3) { j.wave++; j.waveT = 14; const a = rand(0, TAU); for (let i = 0; i < 1 + j.wave; i++) { const t = jobPed(pick(LOOKS.thug), v.pos.x + Math.cos(a) * 22 + rand(-3, 3), v.pos.z + Math.sin(a) * 22 + rand(-3, 3), 55, { melee: true, dmg: 7, hunt: v }); t.state = 'hostile'; } toast('Attackers!', 'Protect the VIP'); bark('vip', 'panic', v.pos, 1, 3); }
        setMarker(j.dest.x, j.dest.z, 3);
        j.obj = `Walk the VIP to his meeting (yellow marker). He follows you. VIP health <span class="hl">${Math.max(0, Math.round(v.hp))}</span>`;
        if (dist2(v.pos, j.dest) < 4.5) jobPass();
      } },
    { title: 'Wrestling match', reward: 500, ps: true, start(j) {
        j.at = inPS(player.pos) ? { x: PS_RING.x, z: PS_RING.z } : { x: 90, z: -90 }; j.stage = 'go';
        say(['<b>Promoter:</b> Big man! The crowd wants a fight tonight. Come to the ring in the parking lot.']);
      }, tick(j, dt) {
        if (j.stage === 'go') {
          if (!ring) ring = spawnRingProp(j.at.x, j.at.z);
          j.obj = 'Go to the wrestling ring (yellow marker).'; setMarker(j.at.x, j.at.z, 2);
          if (!player.car && dist2(player.pos, j.at) < 3) {
            j.stage = 'fight'; clearMarker(); player.pos.set(j.at.x - 3, 0, j.at.z);
            j.foe = jobPed(LOOKS.wrestler[0], j.at.x + 3, j.at.z, 170, { melee: true, dmg: 6, wrestler: true, voice: 'wrestler' }); j.foe.state = 'hostile'; j.foe.sprite.scale.set(SPR * 1.2, SPR * 1.2, 1);
            big('FIGHT!', 'passed', 'Knock out El Tornado', 1.5); say(['<b>Announcer:</b> In this corner... EL TORNADO!']);
          }
          return;
        }
        const f = j.foe; if (f.down) return jobPass();
        // stay inside the ropes
        for (const q of [player.pos, f.pos]) { q.x = clamp(q.x, j.at.x - 5, j.at.x + 5); q.z = clamp(q.z, j.at.z - 5, j.at.z + 5); }
        j.obj = `Knock out El Tornado! Punch with left click. His health <span class="hl">${Math.max(0, Math.round(f.hp))}</span>`;
      } },
  ],
};
// ---- side job for Moose AND Rico together: rob Harbor Bank (the vault is full again), fight the guards, grab the bags, lose the cops
const BANK_JOB = { title: 'Bank job (with your partner)', reward: 6000, start(j) {
    const me = player, mate = partnerOf(player); j.mate = mate; j.stage = 'go'; j.bags = 0;
    mate.hidden = false; mate.cuffed = false; mate.call = null; if (mate.down) { mate.down = false; mate.hp = 100; mate.standUp && mate.standUp(); }
    const v = player.car; // he is with you from the start: in your car, or at your side
    if (v && !v.isBike && seatsUsed(v) < 3 && v.driverSeat !== mate) { mate.car = v; }
    else { mate.car = null; mate.pos.set(player.pos.x + 1.6, 0, player.pos.z + 0.8); resolveStatic(mate.pos, 0.4); mate.setVisible(true); }
    mate.escortT = 9999; mate.jobEsc = true;
    say(me === BIG ? ['<b>Moose:</b> Rico, I\'ve got a job. Harbor Bank. Big vault, small guard team.', '<b>Rico:</b> I\'m in. You hit, I watch your back.']
      : ['<b>Rico:</b> Big man, the Harbor Bank vault is fat this week. You in?', '<b>Moose:</b> Always. I smash, you shoot.']);
  }, tick(j, dt) {
    const m = j.mate, O = BANK.O, me = player;
    if (m.down) return jobFail(m.name + ' went down.');
    if (j.stage !== 'inside' && !m.car && dist2(m.pos, player.car ? player.car.pos : player.pos) > 60) { const v = player.car; if (v && !v.isBike && seatsUsed(v) < 3) m.car = v; else { m.pos.set(player.pos.x + 1.6, 0, player.pos.z + 0.8); resolveStatic(m.pos, 0.4); } } // he keeps up with you
    m.escortT = 9999;
    if (j.stage === 'go') {
      const at = BANK.out, d = dist2(player.pos, at);
      j.obj = `Go to Harbor Bank with ${m.name} (yellow marker) and walk in.`; setMarker(at.x, at.z, 2);
      if (d < 2.6 && !player.car) { clearMarker(); j.stage = 'enter'; fade(true); setTimeout(() => { if (job === j) bankJobInside(j); }, 600); }
      return;
    }
    if (j.stage === 'enter') return;
    const alive = j.guards.filter(g => !g.down && peds.includes(g));
    if (j.stage === 'inside') {
      j.obj = `Take out the guards with ${m.name} (${j.guards.length - alive.length}/${j.guards.length})`;
      for (const c of j.civs) if (!c.down && c.state !== 'flee') { c.state = 'idle'; c.face = player.pos; }
      if (!alive.length) { j.stage = 'vault'; j.vp = 0; j.reinf = false;
        say(me === BIG ? ['<b>Rico:</b> Smash the vault, big man! I\'ve got the door!'] : ['<b>Moose:</b> Watch my back. I\'ll open this thing.']);
        j.mooseTask = (c, dt) => { const V = { x: O.x, z: O.z - 10.8 }, front = c.pos.z > O.z - 4.8; /* round the teller counter through the gate on the right */ const W = front ? (c.pos.x < O.x + 13.5 ? { x: O.x + 14.5, z: O.z - 1.5 } : { x: O.x + 14.5, z: O.z - 7.5 }) : V; if (dist2(c.pos, V) > 0.8) crewStep(c, W.x, W.z, 4, dt); else { faceTo(c, { x: O.x, z: O.z - 13 }); c.aiCd = (c.aiCd || 0) - dt; if (c.aiCd <= 0) { c.aiCd = 0.45; c.punchT = PUNCH_T; sfx.thud(); shake(0.06, 0.15); j.vp += 7; } } return true; }; if (me === SMALL) m.task = j.mooseTask; }
      return;
    }
    if (j.stage === 'vault') {
      if (!j.reinf && (j.vp > 30 || j.t2 > 6)) { j.reinf = true; say([me === BIG ? '<b>Rico:</b> More guards coming in!' : '<b>Moose:</b> More of them! Behind us!']);
        for (const gx of [-2, 2]) { const g = spawnPed('gang', O.x + gx, O.z + 11, LOOKS.guard); g.state = 'hostile'; g.armed = true; g.hp = g.maxHp = 50; g.voice = 'thug'; j.guards.push(g); j.peds.push(g); } }
      j.t2 = (j.t2 || 0) + dt;
      if (me === BIG) { const near = dist2(player.pos, { x: O.x, z: O.z - 11 }) < 3.2; setMarker(O.x, O.z - 10.6, 1.8); j.vp = Math.max(0, j.vp - 6 * dt);
        story.onF = near ? () => { j.vp += 9; player.punchT = PUNCH_T; faceTo(player, { x: O.x, z: O.z - 13 }); sfx.thud(); sfx.punch(); shake(0.12, 0.25); return true; } : null;
        if (near) story.prompt = 'Mash <span class="key">F</span> to smash the vault door';
        j.obj = near ? `Break open the vault! Mash <span class="hl">F</span>  ${'█'.repeat(Math.floor(Math.min(100, j.vp) / 10))}${'░'.repeat(10 - Math.floor(Math.min(100, j.vp) / 10))}` : 'Go to the vault door (yellow marker). Rico covers you.';
      } else j.obj = `Hold off the guards while Moose smashes the vault  ${'█'.repeat(Math.floor(Math.min(100, j.vp) / 10))}${'░'.repeat(10 - Math.floor(Math.min(100, j.vp) / 10))}`;
      if (j.vp >= 100) { story.onF = null; story.prompt = ''; m.task = null; clearMarker(); bankOpenVault(); j.stage = 'loot'; j.alarmT = 0; sfx.crash(); shake(0.6, 0.8); big('VAULT OPEN', 'passed', '', 1.6);
        for (const [bx, bz] of [[O.x - 3, O.z - 17], [O.x + 0.75, O.z - 18.6], [O.x + 3.4, O.z - 16.4]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), new THREE.MeshLambertMaterial({ color: 0x4a6a3a })); b.scale.set(1, 0.8, 1); b.position.set(bx, 0.36, bz); scene.add(b); bankIn.bags.push(b); }
        for (const c of j.civs) if (!c.down) { c.state = 'flee'; c.fleeT = 3; c.threat = player.pos.clone(); } }
      return;
    }
    if (j.stage === 'loot') {
      bankIn.hinge.rotation.y = Math.max(-1.9, bankIn.hinge.rotation.y - dt * 1.2);
      j.alarmT -= dt; if (j.alarmT <= 0) { j.alarmT = 0.55; tone(880, 0.25, 'square', 0.05); tone(660, 0.25, 'square', 0.05, 0, 0.27); }
      for (const b of [...bankIn.bags]) { b.rotation.y += dt * 2; if (Math.hypot(b.position.x - player.pos.x, b.position.z - player.pos.z) < 1.3) { scene.remove(b); bankIn.bags.splice(bankIn.bags.indexOf(b), 1); j.bags++; sfx.cash(); floatText('+$2,000', player.pos, '#7fe07a'); } }
      if (j.bags < 3) { j.obj = `Grab the money bags (${j.bags}/3)`; return; }
      j.obj = 'Get out! Head for the bank door (yellow marker).'; setMarker(O.x, O.z + 10.8, 1.6);
      if (dist2(player.pos, { x: O.x, z: O.z + 10.8 }) < 1.8) { clearMarker(); j.stage = 'out'; fade(true); setTimeout(() => { if (job === j) bankJobOutside(j); }, 600); }
      return;
    }
    if (j.stage === 'escape') {
      const together = m.car ? m.car === player.car : dist2(m.pos, player.pos) < 15;
      if (stars() > 0) { j.obj = `Lose the cops with ${m.name}! ${player.car ? '' : 'Grab the getaway car (blue marker).'}`; if (!player.car && j.getaway && j.getaway.alive) setMarker(j.getaway.pos.x, j.getaway.pos.z, 2.2, 0x40d0ff); else clearMarker(); return; }
      if (!together) { j.obj = `Pick up ${m.name} (he gets in when you stop next to him).`; setMarker(m.pos.x, m.pos.z, 1.6, 0x6aff8a); return; }
      clearMarker(); say(['<b>Rico:</b> We lost them! Split it fifty-fifty?', '<b>Moose:</b> Fifty-fifty. Like always.']);
      state.wallet[charKey(m)] = (state.wallet[charKey(m)] || 0) + j.reward / 2; j.reward = j.reward / 2; jobPass();
    }
  }, swap(j) { /* switching to your partner mid-job: you take over his part, he takes over yours */
    const old = j.who; j.who = player; j.mate = old; player.task = null; player.jobEsc = false; player.escortT = 0; old.task = null; old.jobEsc = true; old.escortT = 9999; old.call = null;
    story.onF = null; story.prompt = ''; if (j.stage === 'vault' && player === SMALL) old.task = j.mooseTask || null;
    toast('Now playing ' + player.name, old.name + ' carries on with your part of the job');
  }, cleanup(j) { const m = j.mate; if (m) { m.task = null; m.jobEsc = false; m.escortT = 30; } story.onF = null; story.prompt = ''; bankReset(); } };
function bankJobInside(j) {
  const O = BANK.O, m = j.mate; j.stage = 'inside'; j.guards = []; j.civs = [];
  if (m.car) { m.car = null; } player.pos.set(O.x, 0, O.z + 9.5); player.angle = Math.PI; m.pos.set(O.x + 1.6, 0, O.z + 9.8); m.angle = Math.PI; m.setVisible(true); cam.tx = O.x; cam.tz = O.z + 9.5;
  for (const [gx, gz] of [[O.x - 12, O.z + 2], [O.x + 13, O.z - 1], [O.x + 3, O.z - 8], [O.x - 6, O.z - 8]]) { const g = spawnPed('gang', gx, gz, LOOKS.guard); g.state = 'hostile'; g.armed = true; g.hp = 50; g.maxHp = 50; g.voice = 'thug'; j.guards.push(g); j.peds.push(g); }
  for (const [cx, cz] of [[O.x - 6, O.z + 4], [O.x + 7, O.z + 5], [O.x - 13, O.z - 7], [O.x - 1, O.z - 6.5]]) { const c = spawnPed('civ', cx, cz); c.state = 'idle'; c.face = player.pos; c.speed = 0; j.civs.push(c); j.peds.push(c); }
  fade(false); say([player === BIG ? '<b>Moose:</b> Everybody down! Nobody gets hurt!' : '<b>Rico:</b> Hands up! This is a robbery!']);
}
function bankJobOutside(j) {
  const m = j.mate, B = BANK; j.stage = 'escape'; bankReset();
  player.pos.set(B.out.x, 0, B.out.z); player.angle = 0; m.pos.set(B.out.x + 1.5, 0, B.out.z + 0.5); m.task = null; cam.tx = B.out.x; cam.tz = B.out.z;
  const v = new Vehicle('muscle-car', B.car.x, B.car.z, Math.PI / 2, 'parked'); v.special = true; j.getaway = v; j.objs.push(v);
  addHeat(0, STAR_AT[2]); fade(false); say([player === BIG ? '<b>Moose:</b> Get us out of here! The car, now!' : '<b>Rico:</b> Cops everywhere! To the car!']);
}
function gatherCrew() { // the driver calls nearby crew into the car
  const v = player.car; if (!v || v.driverSeat !== player || v.isBike || mission) { toast('Get in the driver seat first', 'Then press G to call your crew in'); return; }
  let n = 0;
  for (const c of crew) if (c !== player && !c.car && !c.hidden && !c.down && seatsUsed(v) < 3 && dist2(c.pos, v.pos) < 30) { c.car = v; n++; }
  toast(n ? 'Crew is in!' : 'Nobody close enough', n ? 'Passengers shoot when you click' : 'Crew must be within 30 m');
}
JOBS.moose.unshift(BANK_JOB); JOBS.rico.unshift(BANK_JOB);
/* ---- legal side jobs for Moose and Rico after Mission 23: they are going straight */
const TRANSPORTER = JOBS.rico.find(d => d.title === 'Transporter'), BODYGUARD = JOBS.moose.find(d => d.title === 'Bodyguard'), WRESTLE = JOBS.moose.find(d => d.title === 'Wrestling match');
const LEGAL_JOBS = {
  rico: [
    { title: 'Taxi driver', reward: 300, ps: true, start(j) {
        j.from = sidewalkPoint(25, 70); j.to = sidewalkPoint(110, 210); j.stage = 'pick';
        const v = new Vehicle('taxi', player.pos.x + 3, player.pos.z, 0, 'parked'); resolveStatic(v.pos, v.radius); v.special = true; j.objs.push(v); j.cab = v;
        const f = spawnPed('civ', j.from.x, j.from.z); f.role = 'vip'; f.vip = true; f.state = 'idle'; j.peds.push(f); j.fare = f;
        say(['<b>Rico:</b> Honest work. A taxi license, a meter and real tips. Pick up the fare and drive nice.']);
      }, tick(j, dt) {
        const v = j.cab, f = j.fare;
        if (!v.alive || v.burnT > 0) return jobFail('The taxi got wrecked.');
        if (player.car !== v) { j.obj = j.stage === 'go' ? 'Get back in the taxi!' : 'Get in the taxi (next to you).'; setMarker(v.pos.x, v.pos.z, 2.6); return; }
        if (j.stage === 'pick') {
          j.obj = 'Pick up the passenger (yellow marker) and stop next to them.'; setMarker(j.from.x, j.from.z, 3);
          if (dist2(player.pos, j.from) < 6 && Math.abs(v.speed) < 3) { j.stage = 'go'; f.setVisible(false); f.hidden = true; j.hp0 = v.hp; j.time = Math.round(dist2(j.from, j.to) / 11 + 25); say(['<b>Passenger:</b> Downtown, please. And no crazy driving.']); }
          return;
        }
        j.time -= dt; const dmg = Math.round(clamp((j.hp0 - v.hp) / (v.maxHp * 0.4), 0, 1) * 100);
        if (j.time <= 0) return jobFail('Too slow. The passenger got out and walked.');
        if (dmg >= 100) return jobFail('The passenger was scared out of the taxi.');
        j.obj = `Drive the passenger to the drop-off (yellow marker). <span class="hl">${Math.ceil(j.time)}s</span> left. Bumps ${dmg}%`; setMarker(j.to.x, j.to.z, 4);
        if (dist2(player.pos, j.to) < 6 && Math.abs(v.speed) < 4) { j.reward = Math.round(300 * (1 - dmg / 200)) + Math.round(j.time * 3); jobPass(); }
      } },
    Object.assign({}, TRANSPORTER, { title: 'Courier', reward: 450, start(j) { TRANSPORTER.start(j); subQ.length = 0; nextSub(); say(['<b>Rico:</b> Courier company job. Signed papers, a real paycheck. Deliver the package fast and in one piece.']); } }),
  ],
  moose: [
    { title: 'Moving day', reward: 350, ps: true, start(j) {
        const sp = sidewalkPoint(20, 60); j.van = { x: sp.x, z: sp.z }; j.door = sidewalkPoint(8, 22); j.left = 5; j.carry = false; j.time = 120;
        if (dist2(j.door, j.van) < 10) j.door = { x: j.van.x + 14, z: j.van.z }; resolveStatic(j.door, 0.4);
        const v = new Vehicle('delivery-van', sp.x, sp.z, 0, 'parked'); resolveStatic(v.pos, v.radius); v.special = true; j.objs.push(v); j.van = v.pos;
        say(['<b>Moose:</b> Moving company. Heavy boxes, honest money. Five boxes from the van to the new house.']);
      }, tick(j, dt) {
        j.time -= dt; if (j.time <= 0) return jobFail('Out of time. The family hired someone else.');
        if (player.car) { j.obj = 'Get out of the car. Boxes are carried by hand.'; return; }
        if (!j.carry) { j.obj = `Grab a box from the moving van (yellow marker). <span class="hl">${j.left}</span> left, ${Math.ceil(j.time)}s`; setMarker(j.van.x, j.van.z, 2.6);
          if (dist2(player.pos, j.van) < 3.6) { j.carry = true; sfx.door(); } }
        else { player.speedMul = 0.7; j.obj = `Carry the box to the front door (yellow marker). <span class="hl">${j.left}</span> left, ${Math.ceil(j.time)}s`; setMarker(j.door.x, j.door.z, 1.6);
          if (dist2(player.pos, j.door) < 2.2) { j.carry = false; j.left--; sfx.hit(); if (!j.left) { j.reward = 350 + Math.round(j.time); jobPass(); } } }
      } },
    Object.assign({}, BODYGUARD, { title: 'Security guard' }),
    Object.assign({}, WRESTLE, { title: 'Wrestling match (licensed)' }),
  ],
};
const jobIdx = {}; let lastSide = null;
function restartSide() { // Y: start the current (or the last) side job again from the beginning
  if (!lastSide || mission) { toast('No side job to restart', 'Press 1, 2 or 3 twice to start one'); return; }
  const who = lastSide.cop ? 2 : lastSide.i; if (crew[who] !== player) { toast('Switch to ' + crew[who].name + ' first', 'That job belongs to him'); return; }
  if (job) { const o = job; job = null; jobCleanup(o); quietSubs(); }
  toast('Restarting', lastSide.def.title);
  if (lastSide.cop) startCallout(lastSide.def); else startJob(lastSide.i, lastSide.def);
}
function quietSubs() { subQ.length = 0; nextSub(); if (lineAudio) lineAudio.pause(); }
function startJob(i, force) {
  if (mission) { toast('Not now', 'Finish the story mission first'); return; }
  const straight = legal(); if (i === 1 && !straight) addBossJobs();
  const ps = inPS(player.pos), list = (straight ? LEGAL_JOBS : JOBS)[i === 0 ? 'moose' : 'rico'].filter(d => !ps || d.ps); /* on Port Sable only the jobs that can happen there */
  if (job) { // pressing the number again during a job skips to the next job
    if (job.who !== player) { toast('Job in progress', job.def.title); return; }
    const old = job; job = null; jobCleanup(old); quietSubs(); if (!force) jobIdx[i] = (list.indexOf(old.def) + 1) % list.length;
  }
  const def = force || list[(jobIdx[i] || 0) % list.length]; lastSide = { i, def }; jobIdx[i] = (list.indexOf(def) + 1) % list.length;
  job = { def, t: 0, obj: '', objs: [], peds: [], reward: def.reward, who: player, gangJob: GANG_JOBS.includes(def) };
  initAudio(); sfx.hit(); toast((i === 0 ? 'MOOSE JOB: ' : 'RICO JOB: ') + def.title, `Pays up to $${def.reward}` + (straight ? ' (legal work)' : ''));
  def.start(job); updateHud();
}
function jobCleanup(j) {
  if (j.def.cleanup) j.def.cleanup(j);
  for (const p of j.peds) if (peds.includes(p) && (!p.down || p.vip)) removePed(p);
  for (const v of j.objs) if (v.mode !== 'player') v.remove(); else v.special = false;
  if (ring) { scene.remove(ring); ring = null; }
  clearMarker();
}
function jobPass() { const j = job; job = null; if (j.who === SMALL && state.mission === 8 && !j.gangJob) setTimeout(() => { if (!mission && !job && player === SMALL && state.mission === 8 && state.hp > 0) startMission(); }, 4500); /* somebody was watching Rico drive */ state.money += j.reward; big('JOB DONE', 'passed', `${j.def.title}  +$${j.reward}`, 3); sfx.pass(); if (j.vip) bark('vip', 'thanks', null, 1, 0); if (j.debtor) bark('debtor', 'give', j.debtor.pos, 1, 0); jobCleanup(j); save(); updateHud(); }
function jobFail(why) { const j = job; if (!j) return; job = null; big('JOB FAILED', 'wasted', (why || '') + '  \u00b7  Press Y to retry', 2.5); sfx.fail(); jobCleanup(j); updateHud(); }
function tickJob(dt) { job.t += dt; if (player !== job.who) { if (job.def.swap && player === job.mate) job.def.swap(job); else return jobFail('You switched characters.'); } job.def.tick(job, dt); }

// ---------------------------------------------------------------- Officer Reyes: call a patrol car and pick a drop point on the map
let ride = null;
const nearRoad = v => ROADS.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
function roadPoint(t) { const rx = nearRoad(t.x), rz = nearRoad(t.z); return Math.abs(t.x - rx) < Math.abs(t.z - rz) ? { x: rx, z: clamp(t.z, -180, 180), axis: 'x' } : { x: clamp(t.x, -180, 180), z: rz, axis: 'z' }; }
function roadRoute(from, to) { // intersections, x first then z, ending on the road point next to the target
  const P = roadPoint(to), A = { x: nearRoad(from.x), z: nearRoad(from.z) };
  const B = P.axis === 'x' ? { x: P.x, z: nearRoad(P.z) } : { x: nearRoad(P.x), z: P.z };
  const pts = [A]; let c = { ...A };
  while (c.x !== B.x) { c = { x: c.x + Math.sign(B.x - c.x) * 60, z: c.z }; pts.push(c); }
  while (c.z !== B.z) { c = { x: c.x, z: c.z + Math.sign(B.z - c.z) * 60 }; pts.push(c); }
  pts.push(P); return pts;
}
function callRide() {
  if (!isCop()) return; if (state.suspended) { toast('Reyes is suspended', 'No patrol car until he gets his badge back'); return; } if (mission) { toast('Not now'); return; }
  if (ride) { endRide('Patrol car dismissed'); return; }
  if (player.car) { toast('You are already in a car'); return; }
  const v = spawnTraffic('police', 45); if (!v) { toast('No patrol car nearby', 'Try again in a moment'); return; }
  v.mode = 'ride'; v.driver = true; v.special = true; v.siren = true;
  ride = { v, stage: 'come', route: roadRoute(v.pos, player.pos), i: 0 };
  toast('Patrol car on the way', 'Press B again to cancel'); say(['<b>Dispatch:</b> Unit en route to your position, Officer Reyes.']);
}
function endRide(msg) {
  const r = ride; if (!r) return; ride = null;
  if (player.car === r.v) { enterExit(); }
  r.v.special = false; r.v.siren = false; if (r.v.alive) { r.v.mode = 'police'; snapToLane(r.v); }
  clearMarker(); if (msg) toast(msg);
}
// ---- GPS: each crew member can have a waypoint (click the big map, M). The GPS line shows the roads to it on both maps.
// Switch away while he's driving to it and he keeps driving there himself, unless you call him.
const WP = {}; let gps = null;
const wpOf = c => WP[crew.indexOf(c)] || null;
function setWaypoint(x, z) {
  const w = wpOf(player); if (w && Math.hypot(w.x - x, w.z - z) < 10) { clearWaypoint(player); toast('Waypoint removed'); return; }
  WP[crew.indexOf(player)] = { x, z }; gps = null; sfx.beep && sfx.beep(); toast('Waypoint set', 'Follow the purple GPS line. Click it again (or right-click) to remove it');
}
function clearWaypoint(c) { delete WP[crew.indexOf(c)]; c.wpR = null; if (c === player) gps = null; }
function gpsRoute(from, to) { return inPS(from) || inPS(to) ? [{ x: from.x, z: from.z }, to] : [{ x: from.x, z: from.z }, ...roadRoute(from, to), to]; }
function gpsTick(dt) { /* the player's own route, refreshed as he moves; arriving clears it */
  const w = wpOf(player); if (!w) { gps = null; return; } const P = player.car ? player.car.pos : player.pos;
  if (Math.hypot(w.x - P.x, w.z - P.z) < (player.car ? 9 : 4)) { clearWaypoint(player); toast('You have arrived'); sfx.beep && sfx.beep(); return; }
  if (!gps || (gps.t -= dt) <= 0) gps = { route: gpsRoute(P, w), t: 1.2 }; else gps.route[0] = { x: P.x, z: P.z };
}
function crewWp(c, dt) { /* a crew member you switched away from finishes the trip to his waypoint on his own */
  const w = wpOf(c); if (!w) return false; const v = c.car;
  if (v) {
    if (v.driverSeat !== c || !v.alive || v.burnT > 0 || v.boat) return false;
    if (!c.wpR) { c.wpR = { route: gpsRoute(v.pos, w).slice(1), i: 0 }; v.mode = 'script'; }
    if (driveRoute(v, c.wpR, dt) || Math.hypot(w.x - v.pos.x, w.z - v.pos.z) < 9) { v.speed = 0; v.mode = 'parked'; clearWaypoint(c); toast(c.name + ' reached his waypoint', 'He waits there in the car'); }
    return true;
  }
  if (c.hidden || c.cuffed) return false;
  const d = crewStep(c, w.x, w.z, 5.5, dt); c.moving = true;
  if (d < 2.5) { clearWaypoint(c); c.moving = false; toast(c.name + ' reached his waypoint'); }
  else if (c.stuckT > 6) { clearWaypoint(c); toast(c.name + ' could not get there on foot', 'Give him a car next time'); }
  return true;
}
function rideTo(x, z) {
  if (!ride || player.car !== ride.v) return;
  ride.dest = { x, z }; ride.route = roadRoute(ride.v.pos, ride.dest); ride.i = 0; ride.stage = 'drive';
  setMarker(ride.route[ride.route.length - 1].x, ride.route[ride.route.length - 1].z, 3, 0x6ab8ff); toast('Heading there', 'Sit back');
  if (bigMap) { bigMap = false; $('bigmap').classList.add('hidden'); }
}
function driveRoute(v, r, dt) { // returns true when the last point is reached
  const t = r.route[r.i]; if (!t) return true;
  const dx = t.x - v.pos.x, dz = t.z - v.pos.z, d = Math.hypot(dx, dz), last = r.i === r.route.length - 1;
  if (d < (last ? 2.5 : 4)) { r.i++; return r.i >= r.route.length; }
  const want = Math.atan2(dx, dz), turn = angDiff(v.angle, want);
  // a car can only turn while it rolls: if the point is behind, back up in an arc first (three-point turn), never spin on the spot
  if (!r.rev && Math.abs(turn) > 2 && Math.abs(v.speed) < 8) r.rev = 1; else if (r.rev && Math.abs(turn) < 1.1) r.rev = 0;
  if (r.rev) {
    v.speed += clamp(-6 - v.speed, -20 * dt, 10 * dt);
    v.angle += Math.sign(turn) * 1.6 * dt * Math.min(1, Math.abs(v.speed) / 4); // reversing with the wheel turned swings the nose round
    v.pos.x += Math.sin(v.angle) * v.speed * dt; v.pos.z += Math.cos(v.angle) * v.speed * dt;
    if (resolveStatic(v.pos, v.radius)) { v.speed = 0; r.rev = 0; v.angle += clamp(turn, -1.2 * dt, 1.2 * dt); }
    return false;
  }
  v.angle += clamp(turn, -2.4 * dt, 2.4 * dt) * Math.min(1, 0.25 + Math.abs(v.speed) / 6);
  const ahead = vehicles.some(o => o !== v && o.alive && dist2(o.pos, v.pos) < 7 && Math.abs(angDiff(v.angle, Math.atan2(o.pos.x - v.pos.x, o.pos.z - v.pos.z))) < 0.4);
  r.blockT = ahead ? (r.blockT || 0) + dt : 0; const blocked = ahead && r.blockT < 1.5; // after 1.5s of waiting, squeeze past
  const target = blocked ? 0 : Math.abs(turn) > 0.5 ? 7 : last && d < 15 ? 6 : 22;
  v.speed += clamp(target - v.speed, -28 * dt, 12 * dt);
  v.pos.x += Math.sin(v.angle) * v.speed * dt; v.pos.z += Math.cos(v.angle) * v.speed * dt;
  if (resolveStatic(v.pos, v.radius)) v.speed *= 0.6;
  return false;
}
function tickRide(dt) {
  const r = ride, v = r.v;
  if (!v.alive || v.burnT > 0) return endRide('The patrol car was wrecked');
  if (!isCop()) return endRide();
  if (r.stage === 'come') {
    if (driveRoute(v, r, dt) || dist2(v.pos, player.pos) < 9) { r.stage = 'stop'; v.siren = false; r.t = 0; }
    setMarker(v.pos.x, v.pos.z, 2.6, 0x6ab8ff);
  } else if (r.stage === 'stop') { /* the officer parks, gets out and walks off on his beat; Reyes drives the car himself */
    v.speed *= Math.pow(0.002, dt); r.t += dt; setMarker(v.pos.x, v.pos.z, 2.6, 0x6ab8ff);
    if (r.t > 0.6 && Math.abs(v.speed) < 1) {
      v.speed = 0; v.driver = false; v.mode = 'parked'; v.driverSeat = null; sfx.door();
      const sx = Math.cos(v.angle) * 2.2, sz = -Math.sin(v.angle) * 2.2;
      const p = spawnPed('cop', v.pos.x + sx, v.pos.z + sz); p.noDrop = true; p.angle = Math.atan2(sx, sz); p.handover = true;
      r.stage = 'handed'; toast('Your patrol car is here', 'The officer leaves it to you. Press E to drive');
      say(['<b>Officer:</b> She\'s all yours, Reyes. I\'ll walk the beat from here.']);
    }
  } else if (r.stage === 'handed') {
    setMarker(v.pos.x, v.pos.z, 2.6, 0x6ab8ff);
    if (player.car === v) { ride = null; clearMarker(); return; }
    if (!player.car && dist2(v.pos, player.pos) < 5) story.prompt = 'Press <span class="key">E</span> to drive the patrol car';
    if (dist2(v.pos, player.pos) > 120) { ride = null; v.special = false; clearMarker(); }
  } else if (r.stage === 'wait') {
    v.speed *= Math.pow(0.02, dt); setMarker(v.pos.x, v.pos.z, 2.6, 0x6ab8ff);
    if (player.car === v) { r.stage = 'choose'; clearMarker(); say(['<b>Driver:</b> Where to, Officer? (open the map with M and click a spot)']); }
    else if (!player.car && dist2(v.pos, player.pos) < 5) story.prompt = 'Press <span class="key">E</span> to get in the patrol car';
    else if (dist2(v.pos, player.pos) > 25) { r.route = roadRoute(v.pos, player.pos); r.i = 0; r.stage = 'come'; }
  } else if (r.stage === 'choose') {
    v.speed *= Math.pow(0.05, dt);
    if (player.car !== v) return endRide();
    story.prompt = 'Press <span class="key">M</span> and click on the map to choose a drop point';
  } else if (r.stage === 'drive') {
    if (player.car !== v) return endRide();
    story.prompt = 'Riding to your drop point. Press <span class="key">E</span> to hop out early, or click the map again to change it';
    if (driveRoute(v, r, dt)) { v.speed = 0; toast('Dropped off'); endRide(); }
  }
  v.render();
}

// ---------------------------------------------------------------- input
const keys = new Set(); let started = false, mouseDown = false, helpOn = true, bigMap = false;
addEventListener('keydown', e => {
  if (!started) return; const k = e.key.toLowerCase();
  if (uiMenu) { menuKey(e); return; }
  if (paused && !$('title').classList.contains('hidden')) return; // a settings/controls page is open over the pause menu
  if (k === 'escape' || k === 'p') { if (bigMap) { bigMap = false; $('bigmap').classList.add('hidden'); } else setPaused(!paused); return; }
  if (paused) return; if (CINE.on) { if (k === ' ' || k === 'enter') CINE.skip(); return; } keys.add(k);
  if (fly) { if (k === 'e' && !story.lock) { if (!fly.ground && fly.p.y > 12) bailOut(); else exitPlane(); } if (k === 'm') { bigMap = !bigMap; $('bigmap').classList.toggle('hidden', !bigMap); } if (k === 'v') { muted = !muted; toast(muted ? 'Sound off' : 'Sound on'); } if (k === ' ' || k.startsWith('arrow') || k === 'tab') e.preventDefault(); return; }
  if (k === 'e') { if (story.onE && story.onE()) return; if (placeAction()) return; if (story.lock || (story.noExit && player.car)) return; if (tryBoardPlane()) return; enterExit(); }
  if (k === 'f') { if (story.onF) story.onF(); else tryArrest(); }
  if (k === 'r') reload();
  if (k === 'm') { bigMap = !bigMap; $('bigmap').classList.toggle('hidden', !bigMap); }
  if ((k === 'h' && !gangCall()) || k === 'i') { helpOn = !helpOn; $('help').classList.toggle('hidden', !helpOn); } // H calls the Wardens once you know them; I always toggles help
  if (k === 't') { classicDrive = !classicDrive; settings.drive = classicDrive ? 'classic' : 'screen'; saveSettings(); toast(classicDrive ? 'Classic car controls' : 'Screen car controls', classicDrive ? 'W gas, S brake/reverse, A/D steer' : 'Press the way you want to go'); }
  if (k === 'b') callRide();
  if (k === 'y') restartSide();
  if (k === 'l' && !e.repeat) { initAudio(); if (story.onF) story.onF(); else tryFire(true); } // L = attack (punch / shoot), hold for automatic fire
  if (k === 'g' && !startGangJob()) gatherCrew(); // G: gang mission once you have the Wardens
  if (k === 'c' && !e.repeat) { if (player.car) gatherCrew(); else callMyCar(); } // C: in a car, call your crew in; on foot, have your car brought to you
  if (k === 'k' && !e.repeat && !player.car && !fly) { crouching = !crouching; crouchWho = player; toast(crouching ? 'Crouching' : 'Standing up', crouching ? 'Slow and silent. Guards only notice what they see. K to stand' : 'Walking and running make noise near guards'); }
  if (k === 'v') { muted = !muted; toast(muted ? 'Sound off' : 'Sound on'); }
  if (k === 'n' && !e.repeat) radioStation(); // N: next radio station, U: next song (in a car)
  if (k === 'u' && !e.repeat) radioSong();
  if (k === 'o' && !e.repeat) radioMute(); // O: radio off / on
  if (k === 'x' && !e.repeat) garageMenu(); // X: your garage, every car you own
  if (k === 'z') cam.carZoom = cam.carZoom > 40 ? 22 : cam.carZoom + 10;
  if (k === 'q' || k === 'tab') { e.preventDefault(); const owned = W_ORDER.filter(w => state.weapons[w]); let i = owned.indexOf(state.cur); state.cur = owned[(i + 1) % owned.length]; player.reloadT = 0; updateHud(); }
  const dg = /^(Digit|Numpad)([1-6])$/.exec(e.code || ''), n = dg ? dg[2] : (k >= '1' && k <= '6' ? k : ''); // top row or number pad, any keyboard layout or Num Lock state
  if (n >= '1' && n <= '3' && !e.repeat) numKey(+n - 1);
  if (n >= '4' && n <= '6' && !e.repeat) { const c = crew[+n - 4]; if (c === player) toast('That\'s you', 'Press another of 4, 5, 6 to call a crew member'); else phoneCall(c); } // 4 Moose, 5 Rico, 6 Reyes: call him to you
  if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => { keys.clear(); mouseDown = false; });
const cv = renderer.domElement; let dragging = false;
cv.addEventListener('mousedown', e => {
  if (!started || paused || uiMenu) return; initAudio();
  if (e.button === 2) { dragging = true; return; }
  if (story.onF) { story.onF(); return; }
  mouseDown = true; tryFire(true);
});
addEventListener('mouseup', e => { if (e.button === 2) dragging = false; else mouseDown = false; });
cv.addEventListener('contextmenu', e => e.preventDefault());
$('bigmap-cv').addEventListener('click', e => { const r = e.target.getBoundingClientRect();
  if (ride && player.car === ride.v) { rideTo((e.clientX - r.left) / r.width * 420 - 210, (e.clientY - r.top) / r.height * 420 - 210); return; }
  const MB = inPS(player.pos) ? PSMAP : MAINMAP, x = MB.x0 + (e.clientX - r.left) / r.width * MB.s, z = MB.z0 + (e.clientY - r.top) / r.height * MB.s; setWaypoint(x, z); });
$('bigmap-cv').addEventListener('contextmenu', e => { e.preventDefault(); if (wpOf(player)) { clearWaypoint(player); toast('Waypoint removed'); } });
addEventListener('mousemove', e => { mouseX = e.clientX; mouseY = e.clientY; mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); const ch = $('crosshair'); ch.style.left = e.clientX + 'px'; ch.style.top = e.clientY + 'px'; });
cv.addEventListener('wheel', e => { if (!started) return; e.preventDefault(); if (player.car) cam.carZoom = clamp(cam.carZoom + Math.sign(e.deltaY) * 3, 18, 60); else cam.zoom = clamp(cam.zoom + Math.sign(e.deltaY) * 2, 9, 40); }, { passive: false });

// ---------------------------------------------------------------- player actions
function enterExit() {
  if (state.hp <= 0) return;
  if (player.car) {
    const v = player.car, side = v.angle + Math.PI / 2;
    const dock = v.boat && DOCKS.find(k => dist2(v.pos, k.boat) < 7); if (v.boat && !dock) { toast('No swimming!', 'Bring the boat to the marina pier (or a ladder) to get out'); return; }
    player.pos.set(v.pos.x + Math.sin(side) * (v.radius + 1), 0, v.pos.z + Math.cos(side) * (v.radius + 1)); resolveStatic(player.pos, 0.4);
    if (v.boat && dock === DOCKS[0]) { player.pos.set(MARINA.walk.x, 0, clamp(v.pos.z, PIER.z0 + 3, PIER.z1 - 1)); v.pos.x = MARINA.slip.x; v.speed = 0; }
    else if (v.boat) { player.pos.set(dock.walk.x, 0, dock.walk.z); v.pos.set(dock.boat.x, 0, dock.boat.z); v.angle = dock.ang; v.slip = v.angle; v.speed = 0; }
    if (v.driverSeat === player) { v.mode = 'parked'; v.speed = 0; v.driverSeat = null; if (v.type === 'police') v.siren = false; }
    player.car = null; player.hidden = false; player.setVisible(true); sfx.door();
    for (const c of crew) if (c !== player && c.car === v && (c.escortT > 0 || c.team) && v.driverSeat !== c) { c.car = null; const s2 = v.angle - Math.PI / 2; c.pos.set(v.pos.x + Math.sin(s2) * (v.radius + 1), 0, v.pos.z + Math.cos(s2) * (v.radius + 1)); resolveStatic(c.pos, 0.4); c.setVisible(true); }
    return;
  }
  let best = null, bd = 4;
  for (const v of vehicles) { if (!v.alive || v.burnT > 0 || v.mode === 'script' || (crew.some(c => c !== player && c.car === v) && (v.isBike || seatsUsed(v) >= 3))) continue; const d = dist2(v.pos, player.pos) - v.radius; if (d < bd) { bd = d; best = v; } }
  if (!best) return;
  if (best.boat && player !== SMALL) { toast('Only Rico can drive the boat', 'Switch to Rico (2)'); return; }
  if (best.boat && !state.boatLicense && !(mission && mission.def.boat)) { toast('Rico needs a boat license', 'Take the test at the marina (Mission 11)'); return; }
  if (ride && best === ride.v && ride.stage !== 'handed') { player.car = best; return; }
  if (best.driverSeat && best.driverSeat !== player && crew.includes(best.driverSeat)) { player.car = best; toast('Riding with ' + best.driverSeat.name, 'Click to shoot from the car'); return; } // join a crew car as passenger
  if (isCop() && (best.type !== 'police' || best.driver) && !(best === player.ownCar || (typeof best.owner === 'string' && best.owner.split('_')[0] === charKey(player)))) { /* his own car or bike is fine */ toast('Officer Reyes does not steal cars', 'He can only drive empty police cars'); return; }
  if (legal() && best.type !== 'police' && !(best === player.ownCar || (typeof best.owner === 'string' && best.owner.split('_')[0] === charKey(player)) || (job && job.objs.includes(best)) || (ride && best === ride.v) || crew.some(c => c.car === best))) { goingStraight('No more stealing cars. C brings your own car, B calls a ride'); return; }
  if (legal() && best.type === 'police') { goingStraight('That is a police car. Leave it alone'); return; }
  if (best.driver) {
    const side = best.angle - Math.PI / 2, ex = best.pos.x + Math.sin(side) * (best.radius + 1), ez = best.pos.z + Math.cos(side) * (best.radius + 1);
    const d = spawnPed(best.type === 'police' ? 'cop' : 'civ', ex, ez);
    if (d.role === 'civ') { d.state = 'flee'; d.fleeT = 8; d.threat = player.pos.clone(); bark(d.voice, 'car', d.pos, 1, 1); } else { d.state = 'hostile'; addHeat(2, 3); }
    crime(1.2, STAR_AT[0]);
    best.driver = false;
  }
  if (best.mode === 'parked' && !best.special && !(ride && best === ride.v)) crime(0.8, STAR_AT[0]); // stealing a parked car in front of a cop
  sfx.door(); best.mode = 'player'; best.driverSeat = player; player.car = best; best.speed = Math.max(0, best.speed);
  if (best.type === 'police') best.siren = false;
}
function copNear(r) { return peds.some(p => p.role === 'cop' && !p.down && dist2(p.pos, player.pos) < r) || vehicles.some(v => v.mode === 'police' && dist2(v.pos, player.pos) < r); }
function reload() {
  const W = WEAPONS[state.cur], a = state.weapons[state.cur]; if (W.melee || player.reloadT > 0 || a.mag >= W.mag || a.res <= 0) return;
  player.reloadT = 1.1;
}
const raycaster = new THREE.Raycaster(); const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.1);
function updateAim() {
  if (TOUCH.on) { /* no mouse: aim at the enemy you are locked on, or the way you push the joystick or face */
    const o = player.car ? player.car.pos : player.pos; if (lockT && now - player.lastFire < 0.8) { aimPt.set(lockT.pos.x, 1.1, lockT.pos.z); return; }
    let a = player.angle; if (PAD.on && !player.car) { const c = camVectors(); a = Math.atan2(c.fx * PAD.y + c.rx * PAD.x, c.fz * PAD.y + c.rz * PAD.x); } aimPt.set(o.x + Math.sin(a) * 8, 1.1, o.z + Math.cos(a) * 8); return; }
  raycaster.setFromCamera(mouse, camera); raycaster.ray.intersectPlane(ground, aimPt); }
// crew in one car: who can shoot from it (a passenger with a gun, or the player when riding as a passenger)
function seatsUsed(v) { return crew.filter(c => c.car === v).length; }
function gunner() {
  const v = player.car; if (!v || v.isBike) return null;
  if (v.driverSeat !== player) return player;
  return crew.find(c => c !== player && c.car === v && Object.keys(c.weapons).some(w => w !== 'fists' && (c.weapons[w].mag > 0 || c.weapons[w].res > 0))) || null;
}
// auto aim: lock onto the best enemy near where the player is facing / pointing.
// Hostile people (gang, criminals, cops chasing you, job enemies) come first; a bystander is only
// picked when the mouse points right at them. Reyes only ever targets criminals.
let lockT = null;
function canTarget(p) { return !p.down && p.role !== 'vee' && p.role !== 'vip' && p !== player && !crew.includes(p) && !(isCop() && p.role !== 'crim' && p.role !== 'gang'); }
function autoTarget(range, from, cars = true) {
  // priority: 1) threats on foot (cops chasing you, gang, criminals, job enemies) 2) police cars chasing you
  // (or the suspect's car for Reyes) 3) a bystander, only when not wanted and the mouse points right at them
  updateAim(); const ma = Math.atan2(aimPt.x - from.x, aimPt.z - from.z), wanted = stars() > 0 && !isCop();
  let best = null, bs = 1e9;
  for (const p of peds) {
    if (!canTarget(p)) continue;
    const d = dist2(p.pos, from); if (d > range) continue;
    const ad = Math.abs(angDiff(ma, Math.atan2(p.pos.x - from.x, p.pos.z - from.z)));
    const hostile = p.state === 'hostile' || p.role === 'gang' || p.role === 'crim' || (wanted && p.role === 'cop');
    if (!hostile && (wanted || ad > 0.45 || d > range * 0.6)) continue;
    const sc = d + ad * 6 - (hostile ? 60 : 0);
    if (sc < bs) { bs = sc; best = p; }
  }
  if (cars) for (const v of vehicles) {
    if (!v.alive || v.burnT > 0 || v === player.car || (ride && v === ride.v) || crew.some(c => c.car === v)) continue;
    const threat = isCop() ? v.crim : wanted && (v.mode === 'chase' || v.mode === 'police');
    if (!threat) continue;
    const d = dist2(v.pos, from); if (d > range) continue;
    const ad = Math.abs(angDiff(ma, Math.atan2(v.pos.x - from.x, v.pos.z - from.z)));
    const sc = d + ad * 6 - 30; // officers on foot (-60) come first
    if (sc < bs) { bs = sc; best = v; }
  }
  return best;
}
const lockRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 24), new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.85, depthWrite: false }));
lockRing.rotation.x = -Math.PI / 2; lockRing.visible = false; lockRing.renderOrder = 5; scene.add(lockRing);
function updateLock(dt) {
  let t = null;
  if (started && state.hp > 0 && !bigMap && !story.lock) {
    if (!player.car) { const W = WEAPONS[state.cur]; t = autoTarget(W.melee ? 4 : W.range * 0.9, player.pos, !W.melee); }
    else if (gunner()) t = autoTarget(38, player.car.pos);
  }
  lockT = t; lockRing.visible = !!t;
  if (t) { lockRing.position.set(t.pos.x, 0.06, t.pos.z); lockRing.rotation.z += dt * 3; lockRing.scale.setScalar(t instanceof Vehicle ? t.radius * 1.6 : 1); }
}
function tryFire(click) {
  if (!player.car) return fireCore(click);
  const g = gunner(); if (!g || !started || story.lock || state.hp <= 0 || player.fireCd > 0 || bigMap) return;
  const ws = g === player ? state.weapons : g.weapons; let cur = g === player ? state.cur : g.cur;
  if (cur === 'fists' || !ws[cur] || (ws[cur].mag <= 0 && ws[cur].res <= 0)) cur = W_ORDER.slice().reverse().find(w => w !== 'fists' && ws[w] && (ws[w].mag > 0 || ws[w].res > 0));
  if (!cur) return;
  const a = ws[cur]; if (a.mag <= 0) { const n = Math.min(WEAPONS[cur].mag, a.res); a.mag += n; a.res -= n; player.fireCd = 0.9; return; }
  const sw = state.weapons, sc = state.cur; state.weapons = ws; state.cur = cur;
  if (g !== player && player === crew[1]) bark('rico', 'driveby', null, 0.5, 9);
  try { fireCore(click, true); } finally { if (g !== player) g.cur = cur; state.weapons = sw; state.cur = g === player ? cur : sc; }
}
function fireCore(click, fromCar) {
  if (!started || (player.car && !fromCar) || story.lock || state.hp <= 0 || player.fireCd > 0 || player.reloadT > 0 || bigMap) return;
  const W = WEAPONS[state.cur], a = state.weapons[state.cur];
  if (!W.melee && !W.auto && !click) return;
  player.fireCd = W.rate; player.lastFire = now;
  updateAim(); const from = player.car ? player.car.pos : player.pos;
  const tgt = autoTarget(W.melee ? 4 : W.range * 0.9, from, !W.melee);
  if (tgt) {
    if (W.melee && !player.car) { const d = dist2(tgt.pos, player.pos); if (d > 1.3) { const k = Math.min(d - 1.2, 2.2) / d; player.pos.x += (tgt.pos.x - player.pos.x) * k; player.pos.z += (tgt.pos.z - player.pos.z) * k; resolveStatic(player.pos, 0.4); } } // lunge in
    player.angle = Math.atan2(tgt.pos.x - from.x, tgt.pos.z - from.z);
  } else player.angle = Math.atan2(aimPt.x - from.x, aimPt.z - from.z);
  const c = { fx: Math.sin(player.angle), fz: Math.cos(player.angle), rx: Math.cos(player.angle), rz: -Math.sin(player.angle) };
  if (W.melee) {
    sfx.punch(); player.punchT = PUNCH_T; if (player === crew[0]) bark('moose', 'punch', null, 0.35, 1.2);
    for (const p of peds) if (!p.down && p.role !== 'vee' && p.role !== 'vip' && dist2(p.pos, player.pos) < 1.9) {
      const dx = p.pos.x - player.pos.x, dz = p.pos.z - player.pos.z;
      if (Math.abs(angDiff(player.angle, Math.atan2(dx, dz))) < 1.2) { sfx.thud(); hurtPed(p, W.dmg * (player === crew[0] ? 3 : 1), true, Math.sign(dx)); p.pos.x += dx * 0.4; p.pos.z += dz * 0.4; if (p.role === 'civ') crime(0.8, STAR_AT[0], p.pos); }
    }
    return;
  }
  if (a.mag <= 0) { reload(); return; }
  a.mag--; sfx[W.snd]();
  player.gunT = now; player.punchT = 0; const gun = player.car ? new THREE.Vector3(player.pos.x + c.fx * 0.6 + c.rx * 0.3, 1.25, player.pos.z + c.fz * 0.6 + c.rz * 0.3) : muzzleOf(player);
  puff(gun.x, gun.y, gun.z, 0xffd27a, player.car ? 0.6 : 0.45, 0.06, 0, 1, true);
  const camToPlayer = player.car ? player.car.radius + 0.3 : 0.3; const o = new THREE.Vector3(player.pos.x, 1.1, player.pos.z);
  for (let k = 0; k < (W.pellets || 1); k++) {
    const ang = player.angle + rand(-W.spread, W.spread) * (tgt ? (W.pellets ? 1 : 0.35) : 1.6), dir = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang));
    let bestT = rayBoxes(o, dir, W.range + camToPlayer), hit = null;
    // vertical cylinder test: closest approach in the ground plane, then check height
    const hl = Math.hypot(dir.x, dir.z) || 1e-6;
    const test = (cx, cz, r, top) => { const lx = cx - o.x, lz = cz - o.z, th = (lx * dir.x + lz * dir.z) / (hl * hl); if (th <= 0) return -1; const px = o.x + dir.x * th, pz = o.z + dir.z * th, dd = Math.hypot(px - cx, pz - cz); if (dd > r) return -1; const t = th - Math.sqrt(r * r - dd * dd) / hl; if (t < camToPlayer || t > bestT) return -1; const y = o.y + dir.y * t; return y > -0.1 && y < top ? t : -1; };
    for (const p of peds) { if (p.down || p.role === 'vee' || p.role === 'vip' || (isCop() && p.role !== 'crim' && p.role !== 'gang') || (tgt && p !== tgt && p.role === 'civ')) continue; const t = test(p.pos.x, p.pos.z, 0.5, p.H + 0.1); if (t > 0) { bestT = t; hit = p; } }
    if (!tgt && !isCop()) for (const q of crew) { if (q === player || q.car || q.hidden || q.down) continue; const t = test(q.pos.x, q.pos.z, 0.5, 1.9); if (t > 0) { bestT = t; hit = q; } }
    for (const v of vehicles) { if (v === player.car || (isCop() && !v.crim) || (tgt && v !== tgt && (v.mode === 'traffic' || v.mode === 'parked'))) continue; const t = test(v.pos.x, v.pos.z, v.radius, 1.9); if (t > 0) { bestT = t; hit = v; } }
    const end = o.clone().addScaledVector(dir, bestT); tracer(gun, end);
    if (hit instanceof Person && crew.includes(hit)) hurtCrew(hit, W.dmg, Math.sign(dir.x) || 1);
    else if (hit instanceof Person) { hurtPed(hit, W.dmg, true, Math.sign(dir.x) || 1); $('crosshair').classList.add('hit'); setTimeout(() => $('crosshair').classList.remove('hit'), 90); }
    else if (hit instanceof Vehicle) { damageCar(hit, W.dmg * 0.6, true); puff(end.x, end.y, end.z, 0xffe0a0, 0.3, 0.15, 0, 1, true); }
    else if (bestT < W.range + camToPlayer - 0.1) puff(end.x, end.y, end.z, 0xbbbbbb, 0.35, 0.3, 0.5);
  }
  panic(player.pos, 28);
  if (!crime(1, STAR_AT[0]) && copNear(40)) addHeat(0.35, 1); // a cop who sees you shoot reacts at once; nearby ones hear it
  if (a.mag === 0 && !fromCar) reload();
}
function damageCar(v, dmg, byPlayer) {
  if (!v.alive) return; if (byPlayer && legal() && v !== player.car && !(job && job.objs.includes(v))) return; // going straight: no wrecking other people's cars
  v.hp -= dmg; if (v.tough) v.hp = Math.max(v.hp, 12); // story cars that must survive a scene
  if (byPlayer && v.mode === 'police') addHeat(0.3, 1);
  if (v.hp <= 0 && v.burnT <= 0) { v.burnT = 3.2; if (v.driver) { v.driver = false; const d = spawnPed(v.type === 'police' ? 'cop' : 'civ', v.pos.x + 2, v.pos.z); d.state = d.role === 'civ' ? 'flee' : 'hostile'; d.fleeT = 8; d.threat = v.pos.clone(); } if (['traffic', 'police', 'hunt', 'race', 'escort'].includes(v.mode)) { v.mode = 'parked'; v.crewN = 0; } v.byPlayer = byPlayer || v === player.car; }
}
function explode(v) {
  v.mode = 'wreck'; v.wreckT = 40; v.setWreck(); v.speed = 0; sfx.boom();
  for (let i = 0; i < 16; i++) puff(v.pos.x + rand(-1.5, 1.5), rand(0.5, 2.5), v.pos.z + rand(-1.5, 1.5), pick([0xff8a2a, 0xffc04a, 0xff5a1a]), rand(2, 4), rand(0.4, 0.8), rand(1, 4), 2.5, true);
  for (let i = 0; i < 10; i++) puff(v.pos.x + rand(-1, 1), rand(1, 3), v.pos.z + rand(-1, 1), 0x333333, rand(2, 3), rand(1.5, 2.5), rand(1.5, 3), 2);
  if (v.byPlayer) addHeat(1, 1);
  for (const p of peds) if (!p.down && dist2(p.pos, v.pos) < 7) knockDown(p, v.byPlayer, p.pos.x - v.pos.x);
  for (const o of vehicles) if (o !== v && o.alive && dist2(o.pos, v.pos) < 7) damageCar(o, 70, v.byPlayer);
  for (const c of crew) if (c !== player && c.car === v) { /* passengers are thrown out of the burning car, visible again */ c.car = null; c.hidden = false; const sd = v.angle + (c === crew[0] ? -1 : 1) * Math.PI / 2; c.pos.set(v.pos.x + Math.sin(sd) * (v.radius + 1.2), 0, v.pos.z + Math.cos(sd) * (v.radius + 1.2)); resolveStatic(c.pos, 0.4); c.setVisible(true); if (!mission || !story.lock) hurtCrew(c, 30, c.pos.x - v.pos.x); }
  for (const c of crew) if (c !== player && !c.hidden && !c.car && dist2(c.pos, v.pos) < 7 && !(mission && story.lock)) hurtCrew(c, c.car === v ? 200 : Math.round(60 * (1 - dist2(c.pos, v.pos) / 7)) + 10, c.pos.x - v.pos.x);
  if (player.car === v) { enterExit(); v.mode = 'wreck'; v.driverSeat = null; v.speed = 0; hurtPlayer(70); } /* getting out must not turn the wreck back into a drivable car */
  else if (dist2(player.pos, v.pos) < 7) hurtPlayer(Math.round(60 * (1 - dist2(player.pos, v.pos) / 7)) + 10);
  panic(v.pos, 35);
  if (v.type === 'police') v.siren = false;
}
function hurtPlayer(dmg) {
  if (state.hp <= 0 || player.invuln > 0 || (mission && story.lock) || fly) return; // nobody gets hurt during cutscenes (or up in a plane)
  if (player.car) dmg = Math.round(dmg * 0.35);
  player.lastHurt = now;
  const ab = Math.min(state.armor, dmg * 0.7); state.armor -= ab; state.hp -= dmg - ab;
  floatText('-' + Math.round(dmg), player.pos, '#ff6a6a');
  if (state.hp <= 0) { state.hp = 0; wasted(); } else bark(charVoice(player), 'hurt', null, 0.5, 1.4);
}
function wasted() {
  if (player.car) enterExit();
  player.down = true; player.fallDir = Math.random() < 0.5 ? 1 : -1; player.moving = false; sfx.wasted(); bark(charVoice(player), 'die', null, 1, 0);
  musicSting('lose'); big('WASTED', 'wasted', 'Hospital bills: $100', 3.2); state.money = Math.max(0, state.money - 100);
  if (mission) setTimeout(() => mission && fail('You were wasted.'), 10);
  if (callout) endCallout(false, 'Reyes was taken down');
  if (ride) endRide();
  if (job) jobFail('You were wasted.');
  setTimeout(() => respawnAt(inPS(player.pos) ? PS_SPAWN : PLACES.hospital), 3000);
}
function busted() {
  if (player.car) enterExit();
  const fine = Math.round(state.money * 0.1); big('BUSTED', 'busted', `Fine: $${fine}`, 3); state.money -= fine; state.hp = Math.max(state.hp, 1);
  if (mission) fail('You got busted.');
  if (job) jobFail('You got busted.');
  setTimeout(() => respawnAt(inPS(player.pos) ? PS_POLICE : PLACES.police), 2800);
}
function respawnAt(p) {
  player.standUp();
  state.hp = 100; state.heat = 0; player.pos.set(p.x, 0, p.z); player.vy = 0; player.bustT = 0; player.invuln = 2;
  if (!mission && p !== PS_SPAWN && p !== PS_POLICE) { const cs = spawnOwnCar(player, p === PLACES.police ? CAR_SPOTS.police : CAR_SPOTS.hospital); if (cs) toast('Your car is outside', 'Press E next to it'); }
  for (const c of [...peds]) if (c.role === 'cop' || c.role === 'gang') removePed(c);
  for (const v of vehicles) if (v.mode === 'police') { v.mode = 'traffic'; v.siren = false; snapToLane(v); }
  updateHud(); save();
}

// ---------------------------------------------------------------- update
let popT = 0, copT = 0, driftAmt = 0;
function update(dt) {
  if (cinePending && !CINE.on) cineStartPending();
  if (CINE.on) { cineTick(dt); return; }
  tourTick(); if (CINE.on) return;
  now += dt; driftAmt = 0;
  player.fireCd -= dt; player.invuln -= dt;
  if (player.reloadT > 0) { player.reloadT -= dt; if (player.reloadT <= 0) { const W = WEAPONS[state.cur], a = state.weapons[state.cur], n = Math.min(W.mag - a.mag, a.res); a.mag += n; a.res -= n; } }
  nosHud(); tailMeterHide(); valetTick(dt); updateLock(dt); updateBeacon(dt); marinaTick(); planesTick(dt); if (fly) flyTick(dt); flyablesTick(); ghostTick(dt); psLifeTick(dt); wakeTick(dt); vipersTick(dt); state.clock = (state.clock + dt * MIN_PER_SEC) % 1440; phoneTick(dt); alliesTick(dt);
  // healing over time: 5 s after the last hit, health slowly comes back (crew too)
  if (state.hp > 0 && state.hp < 100 && now - (player.lastHurt ?? -99) > 5) { state.hp = Math.min(100, state.hp + 4 * dt); if (Math.floor(now * 4) !== Math.floor((now - dt) * 4)) updateHud(); }
  for (const c of crew) if (c !== player && !c.down && c.hp > 0 && c.hp < 100 && now - (c.lastHurt ?? -99) > 5) c.hp = Math.min(100, c.hp + 4 * dt);
  if (!fly && (mouseDown || keys.has('l'))) tryFire(false);
  const alive = state.hp > 0 && !(bigT > 0 && $('big').className !== 'passed');
  const c = camVectors();
  let f = 0, r = 0;
  if (alive && !bigMap && !story.lock && !fly) { if (keys.has('w') || keys.has('arrowup')) f++; if (keys.has('s') || keys.has('arrowdown')) f--; if (keys.has('d') || keys.has('arrowright')) r++; if (keys.has('a') || keys.has('arrowleft')) r--; if (PAD.on) { r = PAD.x; if (!(player.car && classicDrive)) f = PAD.y; } }

  if (player.car && player.car.mode !== 'player') { const v = player.car; player.pos.set(v.pos.x, 0, v.pos.z); player.angle = v.angle; player.moving = false; }
  else if (player.car) {
    const v = player.car; player.moving = false;
    if (v.burnT > 0) { /* still drivable while burning */ }
    // Arcade driving. Default: press the direction you want to go on screen (roads run straight up/down
    // and left/right on screen); the car turns smoothly toward it at a fixed rate, so it never overshoots.
    // T switches to classic controls (W gas, S brake/reverse, A/D steer).
    const nosOn = nitroTick(v, alive && !story.lock && keys.has('shift'), dt);
    const hb = keys.has(' '), top = v.maxSpeed * 0.8 * (nosOn ? 1.4 : 1);
    const turnRate = (hb ? 4.2 : 2.9) * clamp(0.3 + Math.abs(v.speed) / 10, 0, 1);
    if (!classicDrive) {
      const ix = c.fx * f + c.rx * r, iz = c.fz * f + c.rz * r, il = Math.hypot(ix, iz);
      if (il > 0) {
        const want = Math.atan2(ix, iz), diff = angDiff(v.angle, want);
        if (Math.abs(diff) > 2.5 && v.speed < 4) { // input points behind the car: back up, swinging the rear toward it
          v.speed = Math.max(-10, v.speed - v.accel * dt);
          const rd = angDiff(v.angle + Math.PI, want); v.angle += clamp(rd, -turnRate * dt, turnRate * dt);
        } else {
          v.angle += clamp(diff, -turnRate * dt, turnRate * dt);
          const ad = Math.abs(diff);
          if (v.speed < 0) v.speed = Math.min(0, v.speed + 30 * dt);
          else if (ad < 1.2) v.speed += v.accel * dt * (1 - ad / 1.6);       // mostly facing the right way: speed up
          else v.speed += clamp(7 - v.speed, -24 * dt, v.accel * dt);       // big turn: slow to a turning speed
        }
      } else v.speed *= Math.pow(0.5, dt);
    } else {
      if (f > 0) v.speed += v.accel * dt * (v.speed < 0 ? 2.5 : 1); else if (f < 0) v.speed -= (v.speed > 0 ? 30 : v.accel * 0.8) * dt; else v.speed *= Math.pow(0.5, dt);
      v.angle += -r * turnRate * dt * Math.sign(v.speed || 1);
    }
    // Space: handbrake. Turning hard at speed with it held makes the back slide out (drift)
    const drifting = hb && v.speed > 9 && r !== 0 && !v.isBike;
    if (hb) v.speed *= Math.pow(drifting ? 0.8 : 0.3, dt);
    if (drifting) v.angle += -r * 1.3 * dt;  // extra rotation while sliding
    if (nosOn && v.speed > 1) v.speed += v.accel * 1.1 * dt; /* the nitrous kick */
    v.speed = clamp(v.speed, -10, top);
    if (v.slip == null) v.slip = v.angle;
    const grip = drifting ? 1.4 * (v.grip ? 1.15 : 1) : (hb ? 3 : 7) * (v.grip || 1);
    v.slip += angDiff(v.slip, v.angle) * Math.min(1, grip * dt);
    const dir = v.speed >= 0 ? v.slip : v.angle; if (v.speed < 0) v.slip = v.angle;
    v.pos.x += Math.sin(dir) * v.speed * dt; v.pos.z += Math.cos(dir) * v.speed * dt;
    driftAmt = v.speed > 6 ? clamp(Math.abs(angDiff(v.slip, v.angle)) * 2.2 * (v.speed / 25), 0, 1) : 0;
    if (driftAmt > 0.25 && !v.boat) {
      for (const sx of [-1, 1]) { const bx = v.pos.x - Math.sin(v.angle) * v.len * 0.7 + Math.cos(v.angle) * sx * 0.8, bz = v.pos.z - Math.cos(v.angle) * v.len * 0.7 - Math.sin(v.angle) * sx * 0.8; skidMark(bx, bz, v.angle); if (Math.random() < driftAmt * 0.5) puff(bx, 0.3, bz, 0xdddddd, 0.7, 0.8, 0.6, 2.5); }
    }
    const before = Math.abs(v.speed);
    if (v.boat ? waterClamp(v) : resolveStatic(v.pos, v.radius)) { if (before > 17) { damageCar(v, (before - 15) * 1.2); if (v.boat) { noiseSound(0.25, 380, 0.45); splashSound(0.5); } else sfx.crash(); } v.speed *= 0.8; } // slide along walls
    if (v.boat && !v.air && v.speed > 12 && Math.random() < dt * v.speed * 0.6) { const sd = Math.random() < 0.5 ? 1 : -1, bx = v.pos.x + Math.sin(v.angle) * 1.6 + Math.cos(v.angle) * sd * 1.0, bz = v.pos.z + Math.cos(v.angle) * 1.6 - Math.sin(v.angle) * sd * 1.0; puff(bx, WATER_Y + 0.4 + waveH(bx, bz, now), bz, 0xf4fbff, rand(0.4, 0.8), 0.5, 1.6, 1.8, false, Math.cos(v.angle) * sd * 3, -Math.sin(v.angle) * sd * 3); }
    for (const o of vehicles) {
      if (o === v || (o.ghostT > 0 && (o.mode === 'traffic' || o.mode === 'police'))) continue; // a car squeezing past a jam passes through
      const dx = v.pos.x - o.pos.x, dz = v.pos.z - o.pos.z, d = Math.hypot(dx, dz), m = v.radius + o.radius;
      if (d < m && d > 1e-3) {
        v.pos.x += dx / d * (m - d) * 0.7; v.pos.z += dz / d * (m - d) * 0.7; o.pos.x -= dx / d * (m - d) * 0.3; o.pos.z -= dz / d * (m - d) * 0.3;
        if (Math.abs(v.speed) > 7) { const dm = Math.abs(v.speed) * 1.1; if (!isCop() || o.crim) damageCar(o, dm, true); damageCar(v, dm * 0.5); if (v.boat) { noiseSound(0.2, 420, 0.4); splashSound(0.45); } else sfx.crash(); if (v === player.car && o.mode === 'traffic' && !isCop()) crime(0.5, STAR_AT[0], o.pos); if (o.mode === 'police') addHeat(0.5, 1); }
        if (v.mode === 'player') { o.rammedT = now; o.rammedSp = Math.abs(v.speed); }
        const fwd = Math.sin(v.angle) * -dx + Math.cos(v.angle) * -dz, into = v.speed * fwd > 0; // only lose speed when driving into the other car, so you can always pull away
        if (into) { v.speed *= 0.5; if (o.mode === 'script') o.speed *= 0.6; else o.speed = 0; } if (into && Math.abs(before) > 3) o.bumpT = 1.2; // a short pause after a real bump, not a freeze while you lean on them
      }
    }
    for (const p of peds) {
      if (p.down || p.role === 'vee') continue; const d = dist2(p.pos, v.pos);
      if (d < v.radius + 0.4) { if (Math.abs(v.speed) > 5 && !(isCop() && p.role !== 'crim' && p.role !== 'gang') && !(legal() && !p.jobPed && !(p.role === 'gang' && p.state === 'hostile'))) { /* Reyes, and Moose and Rico once they go straight, never run people over: they get shoved aside */ knockDown(p, true, Math.sin(v.angle + Math.PI / 2)); sfx.crash(); v.speed *= 0.85; } else { const dx = p.pos.x - v.pos.x, dz = p.pos.z - v.pos.z; p.pos.x = v.pos.x + dx / d * (v.radius + 0.4); p.pos.z = v.pos.z + dz / d * (v.radius + 0.4); } }
      else if (d < 9 && Math.abs(v.speed) > 8 && p.role === 'civ' && p.state === 'walk') { p.state = 'flee'; p.fleeT = 3; p.threat = v.pos.clone(); }
    }
    for (const c of crew) if (c !== player && !c.car && !c.hidden && !c.down && dist2(c.pos, v.pos) < v.radius + 0.4 && Math.abs(v.speed) > 6) { hurtCrew(c, Math.round(Math.abs(v.speed) * 2), Math.sin(v.angle + Math.PI / 2)); sfx.crash(); v.speed *= 0.85; }
    player.pos.set(v.pos.x, 0, v.pos.z); player.angle = v.angle;
    // respray / lockup zones
    if (dist2(v.pos, PLACES.respray) < 5 && stars() > 0 && !shopOpen('respray')) { if (!v.noCashT || now > v.noCashT) { toast('Closed for now', 'Fresh Coat opens after Mission 2'); v.noCashT = now + 4; } }
    else if (dist2(v.pos, PLACES.respray) < 5 && stars() > 0) {
      if (state.money >= 100) { state.money -= 100; state.heat = 0; v.hp = v.maxHp; v.burnT = 0; big('FRESH COAT', 'passed', 'New paint, no stars. -$100', 2.2); for (const cp of [...peds]) if (cp.role === 'cop') { cp.state = 'walk'; setWalk(cp); } }
      else if (!v.noCashT || now > v.noCashT) { toast('Fresh Coat costs $100'); v.noCashT = now + 4; }
    }
  } else {
    let mx = c.fx * f + c.rx * r, mz = c.fz * f + c.rz * r; const ml = Math.hypot(mx, mz);
    player.moving = ml > 0; if (crouching && (player !== crouchWho)) crouching = false;
    const aiming = now - player.lastFire < 0.7 || mouseDown, run = (keys.has('shift') || PAD.m > 0.85) && !crouching;
    stepNoise = player.moving ? (crouching ? 0 : run ? 2 : 1) : 0;
    if (player.moving) {
      mx /= ml; mz /= ml; const sp = crouching ? 2.6 : run ? 10 : 5.5; player.speedMul = crouching ? 0.55 : run ? 1.4 : 1;
      player.pos.x += mx * sp * dt; player.pos.z += mz * sp * dt; resolveStatic(player.pos, 0.4);
      if (!aiming) player.angle += angDiff(player.angle, Math.atan2(mx, mz)) * Math.min(1, dt * 12);
    }
    if (aiming) { updateAim(); player.angle = Math.atan2(aimPt.x - player.pos.x, aimPt.z - player.pos.z); }
    { const v = carPush(player.pos, 0.35); if (v && Math.abs(v.speed) > 6 && v.mode !== 'player') { hurtPlayer(Math.round(Math.abs(v.speed) * 1.2)); v.speed *= 0.3; } }
    if (keys.has(' ') && player.pos.y <= 0.01 && alive && !crouching) player.vy = 7;
    if (chute) chuteTick(dt); else { player.vy -= 22 * dt; player.pos.y = Math.max(0, player.pos.y + player.vy * dt); if (player.pos.y === 0) player.vy = 0; }
  }
  player.holdGun = !player.car && !player.down && !(WEAPONS[state.cur] || WEAPONS.fists).melee && state.hp > 0; if (player.holdGun) player.wpn = state.cur; player.update(dt);

  // ---- traffic & police cars
  for (const v of [...vehicles]) {
    if (v.mode === 'wreck') { v.wreckT -= dt; if (Math.random() < dt * 3) puff(v.pos.x, 1.5, v.pos.z, 0x222222, 1.5, 2, 2, 2); if (v.wreckT <= 0 && dist2(v.pos, player.pos) > 60) v.remove(); v.render(); continue; }
    if (v.burnT > 0) { v.burnT -= dt; if (Math.random() < dt * 25) puff(v.pos.x + rand(-.6, .6), 1.2, v.pos.z + rand(-.6, .6), pick([0xff7a2a, 0xffb03a]), rand(0.8, 1.4), 0.5, 2.5, 1.5, true); if (v.burnT <= 0) explode(v); }
    else if (v.hp < v.maxHp * 0.35 && Math.random() < dt * 6) puff(v.pos.x, 1.3, v.pos.z, 0x555555, 0.8, 1.4, 1.8, 2);
    if (v.mode === 'traffic' || v.mode === 'police') laneDrive(v, dt);
    else if (v.mode === 'chase') chaseDrive(v, dt);
    else if (v.mode === 'hunt') huntDrive(v, dt);
    else if (v.mode === 'race') raceDrive(v, dt);
    else if (v.mode === 'escort') escortDrive(v, dt);
    else if (v.mode === 'pboat') pboatDrive(v, dt);
    else if (v.mode === 'parked') { v.speed *= Math.pow(0.1, dt); v.pos.x += Math.sin(v.angle) * v.speed * dt; v.pos.z += Math.cos(v.angle) * v.speed * dt; }
    v.render();
  }

  // ---- people
  for (const p of [...peds]) updatePed(p, dt, alive);

  // ---- wanted level, police
  mooseTaken();
  wantedFaces(dt);
  const s = stars();
  seen = false;
  if (s > 0) {
    for (const p of peds) if (p.role === 'cop' && !p.down && dist2(p.pos, player.pos) < 38 && !segBlocked(p.pos.x, p.pos.z, player.pos.x, player.pos.z)) { seen = true; break; }
    if (!seen) for (const v of vehicles) if ((v.mode === 'chase' || v.mode === 'police' || v.mode === 'pboat') && dist2(v.pos, player.pos) < 45 && !segBlocked(v.pos.x, v.pos.z, player.pos.x, player.pos.z)) { seen = true; break; }
    if (seen) evadeT = 0; else { evadeT += dt; if (evadeT > 7 + s * 2.5) { evadeT = 0; state.heat = s >= 2 ? STAR_AT[s - 2] : 0; toast(stars() ? 'Losing them...' : 'You lost the cops'); } }
    copT -= dt;
    if (copT <= 0 && !story.noCops) {
      copT = 2.5;
      const footWant = [0, 2, 3, 4, 6, 8][s], carWant = [0, 1, 1, 2, 3, 4][s];
      const foot = peds.filter(p => p.role === 'cop' && !p.down && p.state === 'hostile' && !p.chase).length, cars = vehicles.filter(v => v.alive && !v.chaseC && (v.mode === 'chase' || (v.mode === 'police' && v.siren))).length;
      if (inPS(player.pos)) { if (psLife.on) { if (foot < footWant) psCop(true); if (cars < carWant) psPoliceCar(60, true); } }
      else {
      if (foot < footWant) { const sp = sidewalkPoint(35, 70); const cop = spawnPed('cop', sp.x, sp.z); cop.state = 'hostile'; }
      if (cars < carWant) { const v = spawnTraffic('police', 70); if (v) { v.mode = 'police'; v.siren = true; v.driver = true; } } }
    }
  } else {
    for (const v of vehicles) if (v.siren && v.mode !== 'player' && !validChase(v.chaseC) && !(ride && v === ride.v)) { v.siren = false; v.chaseC = null; if (v.mode === 'chase') { v.mode = 'police'; snapToLane(v); } }
    for (const p of peds) if (p.role === 'cop' && p.state === 'hostile' && !validChase(p.chase)) { p.chase = null; setWalk(p); }
  }
  crewWanted(dt);
  if (actx && sirenGain) { const near = vehicles.some(v => v.siren && dist2(v.pos, player.pos) < 70); sirenGain.gain.value = muted || !near ? 0 : 0.035; sirenOsc.frequency.value = 650 + Math.sin(now * 5) * 180; }

  // ---- population upkeep
  popT -= dt;
  if (popT <= 0) {
    popT = 1;
    const civs = peds.filter(p => p.role === 'civ').length; if (civs < 70) { const sp = sidewalkPoint(45, 160); spawnPed('civ', sp.x, sp.z); }
    const traffic = vehicles.filter(v => v.mode === 'traffic' && !v.psg).length; if (traffic < 46) spawnTraffic(null, 60);
    for (const p of [...peds]) if (p.role === 'cop' && p.state === 'walk' && dist2(p.pos, player.pos) > 90) removePed(p);
    if (!story.noCops && !mission) { // a few cops patrol even when you are not wanted, so they can see what you do
      if (peds.filter(p => p.role === 'cop' && p.state === 'walk').length < 4) { const sp = sidewalkPoint(40, 85); spawnPed('cop', sp.x, sp.z); }
      if (vehicles.filter(v => v.alive && v.type === 'police' && v.mode === 'police' && !v.siren).length < 2) { const v = spawnTraffic('police', 70); if (v) { v.mode = 'police'; v.driver = true; v.cruise = 13; } }
    }
    for (const v of [...vehicles]) if (v.type === 'police' && v.mode === 'police' && !v.siren && !v.special && dist2(v.pos, player.pos) > 175) v.remove();
    const parkedFar = vehicles.filter(v => v.mode === 'parked' && !v.special && dist2(v.pos, player.pos) > 120);
    if (vehicles.length > 75 && parkedFar.length) parkedFar[0].remove();
  }

  // ---- busted check
  if (s > 0 && s <= 2 && !player.car && state.hp > 0 && !story.noBust) {
    const close = peds.some(p => p.role === 'cop' && !p.down && dist2(p.pos, player.pos) < 1.7);
    player.bustT = close && !player.moving ? player.bustT + dt : Math.max(0, player.bustT - dt);
    if (player.bustT > 1.4) { player.bustT = 0; if (bribeLook()) { state.heat = Math.min(state.heat, STAR_AT[0] - 0.01); for (const p of peds) if (p.role === 'cop' && p.state === 'hostile' && dist2(p.pos, player.pos) < 6) { p.state = 'walk'; setWalk(p); } } else busted(); }
  }

  // ---- pickups
  for (const p of pickups) {
    p.t += dt;
    if (p.hidden) { p.hiddenT -= dt; if (p.hiddenT <= 0) { p.hidden = false; p.s.visible = true; } continue; }
    p.s.position.set(p.x, 0.9 + Math.sin(p.t * 3) * 0.15, p.z); p.s.material.rotation = Math.sin(p.t * 2) * 0.3;
    if (!player.car && dist2(player.pos, p) < 1.3 && collect(p)) {
      if (p.respawn) { p.hidden = true; p.hiddenT = p.respawn; p.s.visible = false; } else { scene.remove(p.s); p.dead = true; }
    }
  }
  for (let i = pickups.length - 1; i >= 0; i--) if (pickups[i].dead) pickups.splice(i, 1);

  // ---- missions
  if (mission) mission.def.tick(mission, dt);
  if (mission && mission.contract) contractMate(dt);
  drunkTick(dt); barLife(dt);
  if (!mission) story.prompt = '';
  if (callout) tickCallout(dt);
  if (ride) tickRide(dt);
  if (job) tickJob(dt);
  updateCrew(dt); gpsTick(dt);
  { const pr = story.prompt || placePrompt(); $('prompt').innerHTML = TOUCH.text(pr); $('prompt').classList.toggle('hidden', !pr); }
  updateSounds(dt, driftAmt);
  switchFx = Math.max(0, switchFx - dt); shakeT = Math.max(0, shakeT - dt); if (shakeT <= 0) shakeAmt = 0;

  // ---- effects
  for (let i = particles.length - 1; i >= 0; i--) { const q = particles[i]; q.t += dt; const k = q.t / q.life; q.s.position.y += q.vy * dt; q.s.position.x += q.vx * dt; q.s.position.z += q.vz * dt; q.s.scale.setScalar(q.size * (1 + k * q.grow)); q.s.material.opacity = 1 - k; if (k >= 1) { scene.remove(q.s); q.s.material.dispose(); particles.splice(i, 1); } }
  for (let i = tracers.length - 1; i >= 0; i--) { const t = tracers[i]; t.t += dt; t.l.material.opacity = 1 - t.t / 0.07; if (t.t > 0.07) { scene.remove(t.l); t.l.geometry.dispose(); tracers.splice(i, 1); } }
  for (let i = floaters.length - 1; i >= 0; i--) { const fl = floaters[i]; fl.t += dt; fl.p.y += dt; const sp = toScreen(fl.p); fl.d.style.left = sp.x + 'px'; fl.d.style.top = sp.y + 'px'; fl.d.style.opacity = 1 - fl.t; fl.d.style.display = sp.vis ? '' : 'none'; if (fl.t > 1) { fl.d.remove(); floaters.splice(i, 1); } }
  if (subT > 0) { subT -= dt; if (subT <= 0) nextSub(); }
  if (bigT > 0) { bigT -= dt; $('big').classList.toggle('hidden', bigT <= 0); }
  marker.material.opacity = 0.25 + Math.sin(now * 4) * 0.1;

  // ---- camera
  updateCamera(dt); if (fly) flyCamera(dt);
  $('crosshair').classList.toggle('hidden', (!!player.car && !gunner()) || state.hp <= 0 || bigMap);
  $('area').textContent = areaName(player.pos.x, player.pos.z);
  if (Math.floor(now * 8) !== Math.floor((now - dt) * 8)) updateHud();
}
function updateCamera(dt = 0.016) {
  const fv = story.camFocus || player.car, fp = story.camFocus ? story.camFocus.pos : player.pos;
  let tx = fp.x, tz = fp.z, zoom = cam.zoom;
  if (fv && fv.speed != null) { const v = fv; tx += Math.sin(v.angle) * v.speed * 0.35; tz += Math.cos(v.angle) * v.speed * 0.35; zoom = cam.carZoom + Math.abs(v.speed) * 0.35; }
  if (story.zoom) zoom = story.zoom;
  const ty = chute && !player.car ? player.pos.y : 0; if (chute) zoom = Math.max(zoom, 30);
  if (switchFx > 0) zoom = Math.max(zoom, 30 + 60 * Math.sin(Math.min(1, switchFx / 1.3) * Math.PI));
  const k = Math.min(1, dt * (switchFx > 0 ? 3 : 6)); cam.tx = lerp(cam.tx, tx, k); cam.tz = lerp(cam.tz, tz, k); if (!isFinite(cam.tx) || !isFinite(cam.tz)) { cam.tx = fp.x; cam.tz = fp.z; }
  if (Math.abs(zoom - viewSize) > 0.05) setView(lerp(viewSize, zoom, Math.min(1, dt * 3)));
  const D = 400, cp = Math.cos(cam.pitch);
  camera.position.set(cam.tx + Math.sin(cam.yaw) * cp * D, Math.sin(cam.pitch) * D + ty, cam.tz + Math.cos(cam.yaw) * cp * D);
  camera.lookAt(cam.tx, ty, cam.tz);
  if (shakeT > 0) { camera.position.x += rand(-1, 1) * shakeAmt * 0.6; camera.position.z += rand(-1, 1) * shakeAmt * 0.6; }
  // fade buildings that hide the player
  const fpos = story.camFocus ? story.camFocus.pos : player.pos, o = new THREE.Vector3(fpos.x, 1, fpos.z), d = new THREE.Vector3(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp);
  for (const b of boxes) {
    if (!b.mats) continue;
    let hide = false;
    if (!fly && Math.abs(b.x0 + b.x1 - 2 * o.x) < 220 && Math.abs(b.z0 + b.z1 - 2 * o.z) < 220) {
      // check a few points around the player so nearby streets stay visible too
      const rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw), fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), R = player.car ? 9 : 5;
      for (const [ox, oz] of [[0, 0], [rx * R, rz * R], [-rx * R, -rz * R], [fx * R, fz * R], [-fx * R * 0.6, -fz * R * 0.6]]) {
        let t0 = 0, t1 = 1e9, ok = true; const lo = [b.x0 - 1, 0, b.z0 - 1], hi = [b.x1 + 1, b.h + 1, b.z1 + 1], oo = [o.x + ox, o.y, o.z + oz], dd = [d.x, d.y, d.z];
        for (let a = 0; a < 3; a++) { if (Math.abs(dd[a]) < 1e-8) { if (oo[a] < lo[a] || oo[a] > hi[a]) { ok = false; break; } continue; } let ta = (lo[a] - oo[a]) / dd[a], tb = (hi[a] - oo[a]) / dd[a]; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) { ok = false; break; } }
        if (ok) { hide = true; break; }
      }
    }
    if (hide !== !!b.faded) { b.faded = hide; for (const m of b.mats) { m.transparent = hide; m.opacity = hide ? 0.1 : 1; m.depthWrite = !hide; m.needsUpdate = true; } if (b.mesh) b.mesh.castShadow = !hide; if (b.bits) for (const o of b.bits) o.visible = !hide; }
  }
}
/* a wanted crew member you are not playing: cops hunt him, he can shake them off, and at 1-2 stars he can get busted */
function crewWanted(dt) {
  for (const c of crew) {
    if (c === player) continue;
    if (!validChase(c)) { if (c.heat > 0 && mission) c.heat = 0; continue; }
    const s = starsOf(c.heat), q = c.car ? c.car.pos : c.pos;
    let seen = false;
    for (const p of peds) if (p.role === 'cop' && !p.down && dist2(p.pos, q) < 38 && !segBlocked(p.pos.x, p.pos.z, q.x, q.z)) { seen = true; break; }
    if (!seen) for (const v of vehicles) if (v.alive && v.type === 'police' && v.driver && dist2(v.pos, q) < 45 && !segBlocked(v.pos.x, v.pos.z, q.x, q.z)) { seen = true; break; }
    c.evadeT = seen ? 0 : (c.evadeT || 0) + dt;
    if (c.evadeT > 9 + s * 3) { c.evadeT = 0; c.heat = s >= 2 ? STAR_AT[s - 2] : 0; if (!c.heat) toast(c.name + ' lost the cops'); continue; }
    c.copT = (c.copT || 0) - dt;
    if (c.copT <= 0 && !story.noCops) {
      c.copT = 3;
      const footWant = [0, 1, 2, 2, 3, 4][s], carWant = [0, 1, 1, 1, 2, 2][s];
      const foot = peds.filter(p => p.chase === c && !p.down).length, cars = vehicles.filter(v => v.alive && v.chaseC === c).length;
      if (foot < footWant) { const a = rand(0, TAU), r = rand(26, 40); const sp = { x: clamp(nearestBlock(q.x + Math.sin(a) * r) + RING * Math.sign(Math.sin(a) || 1), -EDGE, EDGE), z: clamp(q.z + Math.cos(a) * r, -EDGE, EDGE) };
        const cop = spawnPed('cop', sp.x, sp.z); cop.state = 'hostile'; cop.chase = c; }
      if (cars < carWant) { const v = spawnTraffic('police', 0); if (v) { const along = ROADS.reduce((a, b) => Math.abs(b - q.z) < Math.abs(a - q.z) ? b : a); v.pos.set(clamp(q.x + rand(-50, 50), -174, 174), 0, along); snapToLane(v); v.mode = 'police'; v.siren = true; v.driver = true; v.chaseC = c; } }
    }
    if (s <= 2 && !c.car) {
      const close = peds.some(p => p.chase === c && !p.down && dist2(p.pos, c.pos) < 1.7);
      c.bustT = close ? (c.bustT || 0) + dt : Math.max(0, (c.bustT || 0) - dt);
      if (c.bustT > 2.5 && bribeLook(c)) { c.bustT = 0; c.heat = 0; for (const p of peds) if (p.chase === c) { p.chase = null; setWalk(p); } }
      if (c.bustT > 2.5) { c.bustT = 0; c.heat = 0; c.foe = null; c.target = null; c.bx = null; c.pos.set(PLACES.police.x, 0, PLACES.police.z + 3); spawnOwnCar(c, CAR_SPOTS.police); toast(c.name + ' was busted', 'He walks out of the police station'); for (const p of peds) if (p.chase === c) { p.chase = null; setWalk(p); } }
    }
  }
}
const MAING = { step: 60, x: [-180, 180], z: [-180, 180] }, PSG = { step: 50, x: [PS.cx - 100, PS.cx + 100], z: [PS.cz - 100, PS.cz + 100] };
let faceT = 0;
function mooseTaken() { /* after Mission 20 Sully holds Moose: he's off the map until the story gets him back (replays still have him) */
  if (state.ricoTaken && !mission && !(SMALL.hidden && !SMALL.car)) { SMALL.hidden = true; SMALL.car = null; SMALL.setVisible(false); if (player === SMALL) { setPlayer(COP); cam.tx = COP.pos.x; cam.tz = COP.pos.z; } } /* after Mission 21 Sully holds Rico too */
  if (!state.taken || mission || BIG.hidden && !BIG.car) return; BIG.hidden = true; BIG.car = null; BIG.setVisible(false); if (player === BIG) { const to = state.ricoTaken ? COP : SMALL; setPlayer(to); cam.tx = to.pos.x; cam.tz = to.pos.z; } }
function wantedFaces(dt) { /* after Mission 18 every cop in the home city knows Moose and Rico by sight: one look and it's five stars */
  if (!state.exile || mission || job || story.noCops || fly || chute || stars() >= 5 || (player !== BIG && player !== SMALL) || inPS(player.pos) || state.hp <= 0) return;
  if ((faceT -= dt) > 0) return; faceT = 0.4; const P = player.pos;
  const cop = peds.find(p => p.role === 'cop' && !p.down && dist2(p.pos, P) < 26 && !segBlocked(p.pos.x, p.pos.z, P.x, P.z))
    || vehicles.find(v => v.alive && v.type === 'police' && v.driver && (v.mode === 'police' || v.mode === 'chase') && dist2(v.pos, P) < 30 && !segBlocked(v.pos.x, v.pos.z, P.x, P.z));
  if (!cop) return;
  state.heat = Math.max(state.heat, STAR_AT[4]); player.heat = state.heat; evadeT = 0; sfx.beep();
  toast('A cop recognized ' + player.name + '!', 'FIVE STARS: Moose and Rico are the most wanted men in the city');
  if (cop.role === 'cop') bark(cop.voice, 'spot', cop.pos, 1, 2);
}
function laneDrive(v, dt) {
  const D = DIRS[v.dirIdx];
  // police in chase range switch to direct pursuit
  if (v.mode === 'police' && v.siren && dist2(v.pos, chasePos(v)) < 32) { v.mode = 'chase'; return; }
  let target = v.mode === 'police' && v.siren ? 26 : v.cruise;
  v.ghostT -= dt;
  if (v.ghostT <= 0 && !v.flee) {
    let blocked = false, blocker = null;
    for (const o of vehicles) { if (o === v) continue; const rx = o.pos.x - v.pos.x, rz = o.pos.z - v.pos.z, al = rx * D[0] + rz * D[1]; if (al <= 0 || al > 4 + v.radius + o.radius) continue; const lat = -rx * D[1] + rz * D[0]; if (Math.abs(lat) < 2.4) { blocked = true; blocker = o; break; } }
    if (!blocked) for (const p of peds) { if (p.down) continue; const rx = p.pos.x - v.pos.x, rz = p.pos.z - v.pos.z, al = rx * D[0] + rz * D[1]; if (al <= 0 || al > 6) continue; if (Math.abs(-rx * D[1] + rz * D[0]) < 2) { blocked = true; break; } }
    if (!blocked && !player.car) { const rx = player.pos.x - v.pos.x, rz = player.pos.z - v.pos.z, al = rx * D[0] + rz * D[1]; if (al > 0 && al < 6 && Math.abs(-rx * D[1] + rz * D[0]) < 2) blocked = true; }
    const crewCar = v.mode === 'traffic' && crew.includes(v.driverSeat), Lx = D[1], Lz = -D[0], toI = Math.abs(v.nextI - (D[0] !== 0 ? v.pos.x : v.pos.z));
    const parkedAhead = blocked && blocker && blocker.mode !== 'traffic' && blocker.mode !== 'police' && Math.abs(blocker.speed) < 1; // a parked, crashed or stopped car in the lane
    if (crewCar || v.ovGoal || parkedAhead) { /* drive around it through the oncoming lane instead of waiting forever */
      if (blocked && blocker && !v.ovGoal && toI > (crewCar ? 22 : 12)) {
        const clear = !vehicles.some(o => { if (o === v || o === blocker) return false; const rx = o.pos.x - v.pos.x, rz = o.pos.z - v.pos.z, al = rx * D[0] + rz * D[1], lt = rx * Lx + rz * Lz; return al > -5 && al < 34 && Math.abs(lt - 2 * LANE) < 2.6; });
        if (clear) { v.ovGoal = 2 * LANE; v.ovBy = blocker; blocked = false; }
      }
      if (v.ovGoal) {
        const back = !vehicles.some(o => { if (o === v) return false; const rx = o.pos.x - v.pos.x, rz = o.pos.z - v.pos.z, al = rx * D[0] + rz * D[1], lt = rx * Lx + rz * Lz; return al > -(v.radius + o.radius + 2.5) && al < 5 + v.radius + o.radius && Math.abs(lt + (v.ov || 0)) < 2.4; });
        const passed = !v.ovBy || !v.ovBy.alive || ((v.ovBy.pos.x - v.pos.x) * D[0] + (v.ovBy.pos.z - v.pos.z) * D[1]) < -(v.radius + v.ovBy.radius + 1.5);
        if ((passed && back) || toI < 9) { v.ovGoal = 0; v.ovBy = null; }
        if (blocked && blocker && blocker !== v.ovBy) { v.ovGoal = 0; v.ovBy = null; } /* someone coming the other way: duck back */
      }
      if (blocked && blocker && crewCar) target = Math.max(0, Math.min(target, Math.abs(blocker.speed) - 1)); /* follow the car ahead */
    }
    if (blocked) { if (!crewCar || !blocker) target = 0; v.stuckT += dt; const wait = crewCar ? 8 : parkedAhead ? 1.5 : blocker ? 3 : 4; if (v.stuckT > wait && (!blocker || Math.abs(blocker.speed) < 1.5)) { v.ghostT = 2.5; v.stuckT = 0; } } else v.stuckT = Math.max(0, v.stuckT - dt);
  }
  if (v.ov || v.ovGoal) { const want = v.ovGoal || 0, cur = v.ov || 0, step = clamp(want - cur, -4.5 * dt, 4.5 * dt); v.ov = cur + step; v.pos.x += D[1] * step; v.pos.z += -D[0] * step; if (Math.abs(v.ov) < 1e-3 && !v.ovGoal) v.ov = 0; }
  if (v.stuckT < 0) { v.stuckT += dt; target = 0; }
  if (v.bumpT > 0) { v.bumpT -= dt; target = 0; }
  v.speed += clamp(target - v.speed, -22 * dt, 7 * dt);
  v.pos.x += D[0] * v.speed * dt; v.pos.z += D[1] * v.speed * dt;
  const axisX = D[0] !== 0, along = axisX ? v.pos.x : v.pos.z, sign = D[0] + D[1];
  if ((along - v.nextI) * sign >= 0) {
    const I = v.nextI, opts = [];
    for (const nd of [v.dirIdx, (v.dirIdx + 1) % 4, (v.dirIdx + 3) % 4]) {
      const N = DIRS[nd], nAxisX = N[0] !== 0, nSign = N[0] + N[1];
      const G = v.psg ? PSG : MAING, line = nAxisX === axisX ? v.line : I, next = (nAxisX === axisX ? I : v.line) + nSign * G.step, R = nAxisX ? G.x : G.z;
      if (next >= R[0] - 0.5 && next <= R[1] + 0.5) opts.push({ nd, line, next, w: nd === v.dirIdx ? 2 : 1 });
    }
    let o;
    if (!opts.length) { const nd = (v.dirIdx + 2) % 4, N = DIRS[nd]; o = { nd, line: v.line, next: I + (N[0] + N[1]) * (v.psg ? PSG.step : 60) }; }
    else if (v.mode === 'police' && v.siren) { const T = chasePos(v); o = opts.reduce((a, b) => { const pa = posOf(a), pb = posOf(b); return Math.hypot(pa.x - T.x, pa.z - T.z) < Math.hypot(pb.x - T.x, pb.z - T.z) ? a : b; }); }
    else { let sum = opts.reduce((a, b) => a + b.w, 0), rr = Math.random() * sum; o = opts.find(q => (rr -= q.w) < 0) || opts[0]; }
    function posOf(q) { const N = DIRS[q.nd]; return N[0] !== 0 ? { x: q.next, z: q.line } : { x: q.line, z: q.next }; }
    v.dirIdx = o.nd; v.line = o.line; v.nextI = o.next; v.ov = 0; v.ovGoal = 0; v.ovBy = null;
    const N = DIRS[o.nd];
    if (N[0] !== 0) v.pos.z = o.line + N[0] * LANE; else v.pos.x = o.line - N[1] * LANE;
  }
  v.angle += angDiff(v.angle, Math.atan2(DIRS[v.dirIdx][0], DIRS[v.dirIdx][1])) * Math.min(1, dt * 9);
}
function chaseDrive(v, dt) {
  if (v.chaseC && !validChase(v.chaseC)) { const c = v.chaseC; v.chaseC = null; if (c !== player || stars() === 0) { v.mode = 'police'; v.siren = false; snapToLane(v); return; } }
  const C = v.chaseC, T = chasePos(v), tx = T.x - v.pos.x, tz = T.z - v.pos.z, d = Math.hypot(tx, tz);
  if (d > 60 || (!C && stars() === 0)) { v.mode = 'police'; snapToLane(v); return; }
  const want = Math.atan2(tx, tz); v.angle += clamp(angDiff(v.angle, want), -2.2 * dt, 2.2 * dt);
  const target = d < 10 ? 0 : 24; v.speed += clamp(target - v.speed, -26 * dt, 12 * dt);
  v.pos.x += Math.sin(v.angle) * v.speed * dt; v.pos.z += Math.cos(v.angle) * v.speed * dt;
  if (resolveStatic(v.pos, v.radius)) { v.speed *= 0.6; v.stuckT += dt; if (v.stuckT > 2) { v.speed = -8; v.stuckT = -1; } }
  if (C) { if (C.car && d < v.radius + C.car.radius + 0.3 && Math.abs(v.speed) > 6) { damageCar(C.car, 6); v.speed *= 0.3; } }
  else if (player.car && d < v.radius + player.car.radius + 0.3 && Math.abs(v.speed) > 6) { damageCar(player.car, 6); hurtPlayer(4); v.speed *= 0.3; }
  if (d < 12 && Math.abs(v.speed) < 2 && (!v.dropT || now > v.dropT)) {
    v.dropT = now + 15;
    for (let i = 0; i < 2; i++) { const side = v.angle + (i ? 1 : -1) * Math.PI / 2; const cop = spawnPed('cop', v.pos.x + Math.sin(side) * (v.radius + 1), v.pos.z + Math.cos(side) * (v.radius + 1)); cop.state = 'hostile'; cop.chase = C || null; }
  }
}
function updatePed(p, dt, playerAlive) {
  p.holdGun = !!p.gun && p.state !== 'walk'; if (p.holdGun) pickWpn(p);
  if (p.ps && p.state === 'walk') { p.state = 'idle'; p.face = null; } /* Port Sable people never walk the home city's blocks */
  if (p.down) { p.downT += dt; p.update(dt); if (p.downT > 14 && dist2(p.pos, player.pos) > 30) removePed(p); return; }
  let mx = 0, mz = 0, sp = p.speed;
  const dP = dist2(p.pos, player.pos);
  if (p.state === 'walk') {
    const tx = p.target.x - p.pos.x, tz = p.target.z - p.pos.z, d = Math.hypot(tx, tz);
    if (d < 0.6) {
      const cur = corner(p.bx, p.bz, p.ci);
      if (Math.random() < 0.3 && !p.crossing) { // cross the street to the next block
        const opts = []; if (BLOCKS.includes(p.bx + cur.sx * 60)) opts.push([p.bx + cur.sx * 60, p.bz, -cur.sx, cur.sz]); if (BLOCKS.includes(p.bz + cur.sz * 60)) opts.push([p.bx, p.bz + cur.sz * 60, cur.sx, -cur.sz]);
        if (opts.length) { const [nbx, nbz, nsx, nsz] = pick(opts); p.bx = nbx; p.bz = nbz; p.ci = [[-1, -1], [1, -1], [1, 1], [-1, 1]].findIndex(q => q[0] === nsx && q[1] === nsz); p.target = corner(nbx, nbz, p.ci); p.crossing = true; }
        else { p.ci = (p.ci + p.dirStep) % 4; p.target = corner(p.bx, p.bz, p.ci); }
      } else { p.crossing = false; p.ci = (p.ci + p.dirStep) % 4; p.target = corner(p.bx, p.bz, p.ci); }
    } else { mx = tx / d; mz = tz / d; }
  } else if (p.state === 'flee') {
    p.fleeT -= dt; const ax = p.pos.x - p.threat.x, az = p.pos.z - p.threat.z, d = Math.hypot(ax, az) || 1; mx = ax / d; mz = az / d; sp = 6.5;
    if (p.fleeT <= 0) setWalk(p);
  } else if (p.state === 'guard') {
    if (dP < 28 && playerAlive) p.state = 'hostile';
  } else if (p.state === 'hostile') {
    if (!playerAlive) { if (p.role === 'cop') setWalk(p); return p.update(dt); }
    if (p.chase && !validChase(p.chase)) { const c = p.chase; p.chase = null; if (c !== player || stars() === 0) { setWalk(p); return p.update(dt); } }
    if (p.chase) {
      const c = p.chase, q = c.car ? c.car.pos : c.pos, tx = q.x - p.pos.x, tz = q.z - p.pos.z, d = Math.hypot(tx, tz) || 1;
      const shooter = starsOf(c.heat) >= 2 || !!c.car, keep = shooter ? 9 : 0.9; p.holdGun = shooter; if (shooter) pickWpn(p);
      if (d > keep) { mx = tx / d; mz = tz / d; sp = 5.8; }
      p.angle = Math.atan2(tx, tz); if (d < 25) bark(p.voice, 'shout', p.pos, 0.006, 4);
      p.shootCd -= dt;
      if (shooter && d < 30 && p.shootCd <= 0 && !segBlocked(p.pos.x, p.pos.z, q.x, q.z)) {
        p.shootCd = rand(0.9, 1.6); if (dist2(p.pos, player.pos) < 70) sfx.pistol(); const hit = Math.random() < 0.45;
        tracer(new THREE.Vector3(p.pos.x, 1.25, p.pos.z), new THREE.Vector3(q.x + (hit ? 0 : rand(-2, 2)), hit ? 1.1 : rand(0.3, 2.5), q.z + (hit ? 0 : rand(-2, 2))), 0xffb0a0);
        if (hit) { if (c.car) damageCar(c.car, 5); else hurtCrew(c, 7, Math.sign(q.x - p.pos.x) || 1); }
        if (!c.foe) c.foe = p;
      }
    } else {
    const T = p.hunt && !p.hunt.down && peds.includes(p.hunt) && dist2(p.pos, player.pos) > 2.2 ? p.hunt.pos : player.pos;
    const tx = T.x - p.pos.x, tz = T.z - p.pos.z, d = Math.hypot(tx, tz) || 1;
    const shooter = !p.melee && (p.role === 'gang' || (p.role === 'crim' && p.armed) || (p.role === 'cop' && stars() >= 2) || (p.role === 'cop' && player.car));
    const keep = shooter ? 9 : 0.9; p.holdGun = shooter; if (shooter) pickWpn(p);
    if (p.melee) { p.shootCd -= dt; if (d < 1.4 && p.shootCd <= 0) { p.shootCd = p.wrestler ? 1.3 : 1.2; p.punchT = PUNCH_T; sfx.punch(); bark(p.voice || 'thug', 'shout', p.pos, 0.3, 3); if (T === player.pos) { if (!player.car) hurtPlayer(p.dmg || 8); } else { p.hunt.hp -= p.dmg || 8; p.hunt.flash = 0.15; floatText('-' + (p.dmg || 8), p.hunt.pos, '#ff6a6a'); } } }
    if (d > keep) { mx = tx / d; mz = tz / d; sp = p.role === 'cop' ? 5.8 : 4.5; }
    p.angle = Math.atan2(tx, tz);
    if (p.role === 'cop' && d < 25) bark(p.voice, 'shout', p.pos, 0.006, 4);
    p.shootCd -= dt;
    if (!p.melee) p.shootCd += 0;
    if (shooter && d < 32 && p.shootCd <= 0 && !segBlocked(p.pos.x, p.pos.z, player.pos.x, player.pos.z)) {
      p.shootCd = rand(0.8, 1.5); sfx.pistol();
      // a crew member standing closer to the shooter than you draws the fire
      const cv = crew.find(c => c !== player && !c.car && !c.hidden && !c.down && dist2(c.pos, p.pos) < Math.min(d, 20) && !segBlocked(p.pos.x, p.pos.z, c.pos.x, c.pos.z) && (p.role !== 'cop' || c.heat > 0) && (c !== crew[2] || p.role !== 'cop'));
      if (cv) { const hitC = Math.random() < 0.45; tracer(new THREE.Vector3(p.pos.x, 1.25, p.pos.z), new THREE.Vector3(cv.pos.x + (hitC ? 0 : rand(-2, 2)), hitC ? 1.1 : rand(0.3, 2.5), cv.pos.z + (hitC ? 0 : rand(-2, 2))), 0xffb0a0); if (hitC) hurtCrew(cv, 8, Math.sign(cv.pos.x - p.pos.x) || 1); if (!cv.foe) cv.foe = p; }
      else {
      const from = new THREE.Vector3(p.pos.x, 1.25, p.pos.z), chance = clamp(0.7 - d * 0.015 - (player.moving ? 0.2 : 0) - (player.car ? 0.15 : 0), 0.12, 0.8);
      const hit = Math.random() < chance, to = new THREE.Vector3(player.pos.x + (hit ? 0 : rand(-2, 2)), hit ? 1.1 : rand(0.3, 2.5), player.pos.z + (hit ? 0 : rand(-2, 2)));
      tracer(from, to, 0xffb0a0);
      if (hit) { if (player.car) { damageCar(player.car, 7); hurtPlayer(6); } else hurtPlayer(p.role === 'gang' ? 9 : 8); }
      }
    }
    }
  } else if (p.state === 'goto') {
    const tx = p.goal.x - p.pos.x, tz = p.goal.z - p.pos.z, d = Math.hypot(tx, tz);
    if (d > 0.3) { mx = tx / d; mz = tz / d; sp = p.gotoSp || 4.5; } else { p.state = 'idle'; }
  } else if (p.state === 'idle') { if (p.face) p.angle = Math.atan2(p.face.x - p.pos.x, p.face.z - p.pos.z); }
  p.moving = mx !== 0 || mz !== 0; p.speedMul = sp / 2;
  if (p.moving) {
    p.pos.x += mx * sp * dt; p.pos.z += mz * sp * dt;
    if (p.state !== 'walk') resolveStatic(p.pos, 0.35); else { p.pos.x = clamp(p.pos.x, -EDGE, EDGE); p.pos.z = clamp(p.pos.z, -EDGE, EDGE); }
    if (p.state !== 'hostile') p.angle += angDiff(p.angle, Math.atan2(mx, mz)) * Math.min(1, dt * 10);
  }
  carPush(p.pos, 0.3);
  if (!player.car && dP < 0.75 && dP > 1e-3) { p.pos.x = player.pos.x + (p.pos.x - player.pos.x) / dP * 0.75; p.pos.z = player.pos.z + (p.pos.z - player.pos.z) / dP * 0.75; }
  // only draw people near the player
  const vis = dP < 160 || Math.hypot(p.pos.x - cam.tx, p.pos.z - cam.tz) < 80; p.setVisible(vis); if (vis) p.update(dt);
}

// ---------------------------------------------------------------- planes: parked airliners, one that lands and takes off all day, and a private jet
const planeMats = {}; const pmat = (c, o) => planeMats[c + (o ? 'e' : '')] || (planeMats[c + (o ? 'e' : '')] = new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {})));
function makePlane(kind = 'liner', livery = 0x2a6ab8) { /* nose points along +z */
  const jet = kind === 'jet', L = jet ? 13 : 24, r = jet ? 0.95 : 1.7, span = jet ? 11 : 20, g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const white = pmat(0xf2f4f6), dark = pmat(0x2a3440), liv = pmat(livery), grey = pmat(0xa8aeb6);
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; body.add(o); return o; };
  const fy = r + (jet ? 0.55 : 0.9);
  add(new THREE.CylinderGeometry(r, r, L * 0.7, 14), white, 0, fy, 0, Math.PI / 2);
  add(new THREE.SphereGeometry(r, 14, 10), white, 0, fy, L * 0.35).scale.set(1, 0.92, 1.6);
  add(new THREE.ConeGeometry(r, L * 0.3, 14), white, 0, fy + r * 0.25, -L * 0.5, -Math.PI / 2).scale.set(1, 1, 0.75);
  add(new THREE.BoxGeometry(r * 1.2, r * 0.32, 0.9), dark, 0, fy + r * 0.45, L * 0.35 + r * 1.05, -0.5);                       // cockpit windows
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.05, r * 0.22, L * 0.62), dark, s * r * 0.99, fy + r * 0.3, 0.2);            // cabin windows
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.06, r * 0.2, L * 0.7), liv, s * r * 0.99, fy - r * 0.15, 0);               // livery stripe
  const wingZ = jet ? -L * 0.12 : L * 0.02, w = add(new THREE.BoxGeometry(span, 0.22, jet ? 2.4 : 4.2), white, 0, fy - r * (jet ? 0.2 : 0.45), wingZ);
  w.geometry.translate(0, 0, 0); for (const s of [-1, 1]) add(new THREE.BoxGeometry(span * 0.46, 0.2, jet ? 2 : 3.4), white, s * span * 0.26, fy - r * (jet ? 0.2 : 0.45) + 0.02, wingZ - (jet ? 0.7 : 1.4), 0, s * 0.32, s * 0.04);
  if (!jet) for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.75, 0.65, 2.8, 12), grey, s * span * 0.24, fy - r - 0.35, wingZ + 1.2, Math.PI / 2); add(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 12), dark, s * span * 0.24, fy - r - 0.35, wingZ + 2.62, Math.PI / 2); }
  else for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.5, 0.45, 2.4, 12), grey, s * (r + 0.55), fy + 0.3, -L * 0.3, Math.PI / 2);
  add(new THREE.BoxGeometry(0.25, jet ? 2.6 : 4.4, jet ? 2.2 : 3.4), liv, 0, fy + r + (jet ? 1.1 : 1.9), -L * 0.47, -0.35);       // tail fin
  add(new THREE.BoxGeometry(jet ? 4.6 : 8, 0.18, jet ? 1.4 : 2.2), white, 0, fy + (jet ? r + 2.2 : r * 0.3), -L * 0.5);           // tail wings
  for (const [x, z] of [[0, L * 0.3], [-span * 0.12, wingZ - 0.4], [span * 0.12, wingZ - 0.4]]) { add(new THREE.CylinderGeometry(0.08, 0.08, fy - r, 6), grey, x, (fy - r) / 2, z); add(new THREE.CylinderGeometry(0.32, 0.32, 0.25, 10), dark, x, 0.32, z, 0, 0, Math.PI / 2); }
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff3a2a })); beacon.position.set(0, fy + r + 0.1, 0); body.add(beacon);
  scene.add(g); return { g, body, kind, L, span, pos: new THREE.Vector3(), y: 0, ang: 0, pitch: 0, speed: 0, gear: true, beacon };
}
function placePlane(p) { p.g.position.set(p.pos.x, p.y, p.pos.z); p.g.rotation.set(0, p.ang, 0); p.body.rotation.x = -p.pitch; p.body.rotation.z = p.roll || 0; p.beacon.visible = Math.floor(now * 1.5 + p.pos.x) % 2 === 0; }
const planes = [];
let flight = null, jetPlane = null;
function initPlanes() {
  const A = AIRPORT;
  for (const [x, liv] of [[45, 0x2a6ab8], [82, 0xc8322c]]) { const p = makePlane('liner', liv); p.pos.set(x, 0, -253); p.ang = Math.PI; placePlane(p); planes.push(p); addBox(x, -253, 4, 24, 6); }
  jetReset();
  flight = makePlane('liner', 0x3a8a4a); flight.phase = 'gone'; flight.t = rand(5, 25); flight.g.visible = false; planes.push(flight);
}
function jetReset() { const A = AIRPORT; if (!jetPlane) { jetPlane = makePlane('jet', 0x1e2a1e); planes.push(jetPlane); } const j = jetPlane; j.pos.set(A.jet.x, 0, A.jet.z); j.ang = Math.PI / 2; j.y = 0; j.pitch = 0; j.speed = 0; j.route = null; j.g.visible = true; placePlane(j); }
function planeSteer(p, tx, tz, sp, dt, turn = 0.8) { /* roll toward a point on the ground; true when there */
  const want = Math.atan2(tx - p.pos.x, tz - p.pos.z), d = angDiff(p.ang, want); p.ang += clamp(d, -turn * dt, turn * dt);
  p.speed += clamp(sp - p.speed, -6 * dt, 4 * dt); const k = Math.abs(d) > 0.6 ? 0.3 : 1;
  p.pos.x += Math.sin(p.ang) * p.speed * k * dt; p.pos.z += Math.cos(p.ang) * p.speed * k * dt; return Math.hypot(tx - p.pos.x, tz - p.pos.z) < 2.5;
}
function planeTakeoff(p, dt) { /* along the runway to the east, lift off, climb away */
  p.speed = Math.min(75, p.speed + 9 * dt); p.ang += angDiff(p.ang, Math.PI / 2) * Math.min(1, dt * 2);
  p.pos.x += Math.sin(p.ang) * p.speed * dt; p.pos.z += Math.cos(p.ang) * p.speed * dt;
  if (p.speed > 42) { p.pitch = Math.min(0.2, p.pitch + dt * 0.15); p.y += (p.speed - 40) * 0.22 * dt; }
  return p.pos.x > 1100;
}
function jetFly(cb) { /* the private jet taxis out by the west taxiway and takes off */ const A = AIRPORT; jetPlane.route = [{ x: -150, z: A.jet.z }, { x: -150, z: A.rw }, { x: -140, z: A.rw }]; jetPlane.ri = 0; jetPlane.cb = cb; jetPlane.speed = 0; }
function planeNoise(p, loud) { const d = Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z) + p.y; if (d > 220) return; p.snd = (p.snd || 0) - 1; if (p.snd > 0) return; p.snd = 12; noiseSound(0.5, loud ? 600 : 400, (loud ? 0.2 : 0.1) * (1 - d / 220)); }
function planesTick(dt) {
  if (!flight) return; const A = AIRPORT, f = flight;
  f.t -= dt;
  switch (f.phase) {
    case 'gone': if (f.t <= 0) { f.phase = 'approach'; f.g.visible = true; f.pos.set(-1100, 0, A.rw); f.y = 90; f.ang = Math.PI / 2; f.speed = 62; f.pitch = 0.05; } break;
    case 'approach': { f.pos.x += f.speed * dt; const k = clamp((f.pos.x - (A.rwx0 + 8)) / (-1100 - (A.rwx0 + 8)), 0, 1); f.y = 90 * k; if (f.pos.x > A.rwx0 + 8) { f.y = 0; f.phase = 'roll'; f.pitch = 0; sfx.thud(); } planeNoise(f, false); break; }
    case 'roll': f.speed = Math.max(6, f.speed - 14 * dt); f.pos.x += f.speed * dt; if (f.pos.x > 150) { f.phase = 'turn'; } break;
    case 'turn': { /* swing round on the runway itself, clear of the parked planes */ f.speed = Math.max(1.5, f.speed - 6 * dt); f.ang += angDiff(f.ang, -Math.PI / 2) * Math.min(1, dt * 0.9) + dt * 0.25 * Math.sign(angDiff(f.ang, -Math.PI / 2) || 1);
      f.pos.x += Math.sin(f.ang) * f.speed * dt; f.pos.z = A.rw; if (Math.abs(angDiff(f.ang, -Math.PI / 2)) < 0.05) { f.ang = -Math.PI / 2; f.phase = 'taxi'; } break; }
    case 'taxi': if (planeSteer(f, -150, A.rw, 9, dt, 0.5)) { f.phase = 'hold'; f.t = 5; f.speed = 0; } break;
    case 'hold': f.ang += angDiff(f.ang, Math.PI / 2) * Math.min(1, dt * 1.5); if (f.t <= 0) f.phase = 'takeoff'; break;
    case 'takeoff': planeNoise(f, true); if (planeTakeoff(f, dt)) { f.phase = 'gone'; f.t = rand(50, 80); f.g.visible = false; f.pitch = 0; f.y = 0; f.speed = 0; } break;
  }
  const j = jetPlane; if (j && j.route) { if (j.ri < j.route.length) { const q = j.route[j.ri]; if (planeSteer(j, q.x, q.z, 8, dt, 0.7)) j.ri++; } else { planeNoise(j, true); if (planeTakeoff(j, dt)) { j.route = null; j.g.visible = false; if (j.cb) { const c = j.cb; j.cb = null; c(); } } } }
  for (const p of planes) { if (!p.g.visible) continue; placePlane(p);
    if (fly && fly.p === p) continue;
    if (!fly && p.y < 1.5 && p.speed > 1) { /* rolling planes push people and cars out of the way */ for (const o of [player.car || player]) { const dx = o.pos.x - p.pos.x, dz = o.pos.z - p.pos.z, d = Math.hypot(dx, dz), R = p.kind === 'jet' ? 5 : 9; if (d < R && d > 0.01) { o.pos.x = p.pos.x + dx / d * R; o.pos.z = p.pos.z + dz / d * R; if (o.speed) o.speed *= 0.3; if (p.speed > 20 && !player.car) hurtPlayer(25); } } } }
}
// ---------------------------------------------------------------- flying (Rico, after Mission 15): small planes, a stunt biplane, cargo, the jet, an airliner
function makeSmallPlane(kind, livery) { /* prop trainer, stunt biplane or 4-engine cargo plane; nose along +z, with a spinning propeller */
  const stunt = kind === 'stunt', cargo = kind === 'cargo', L = cargo ? 24 : stunt ? 6.2 : 8, r = cargo ? 2.2 : stunt ? 0.55 : 0.7, span = cargo ? 30 : stunt ? 7.2 : 10.5;
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const white = pmat(cargo ? 0x8a929a : 0xf2f4f6), dark = pmat(0x2a3440), liv = pmat(livery), grey = pmat(0xa8aeb6), wingM = stunt ? liv : white;
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, par = body) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; par.add(o); return o; };
  const fy = r + (cargo ? 1.4 : 0.75);
  add(new THREE.CylinderGeometry(r, r * 0.55, L * 0.75, 12), stunt ? liv : white, 0, fy, -L * 0.05, Math.PI / 2);
  add(new THREE.SphereGeometry(r, 12, 8), stunt ? liv : white, 0, fy, L * 0.32).scale.set(1, 1, 1.3);
  add(new THREE.BoxGeometry(r * 1.6, r * 0.7, r * 1.6), dark, 0, fy + r * 0.75, L * 0.12);                                      // cockpit glass
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.05, r * 0.25, L * 0.5), liv, s * r * 0.98, fy - r * 0.1, 0);
  const hw = cargo || kind === 'prop', wy = hw ? fy + r * 0.95 : fy - r * 0.6;
  add(new THREE.BoxGeometry(span, 0.16, cargo ? 4 : 1.5), wingM, 0, wy, L * 0.08);
  if (stunt) { add(new THREE.BoxGeometry(span, 0.14, 1.4), wingM, 0, fy + r + 0.75, L * 0.12); for (const s of [-1, 1]) for (const z of [-0.4, 0.5]) add(new THREE.BoxGeometry(0.07, 1.4, 0.07), grey, s * span * 0.36, fy + 0.35, L * 0.1 + z); }
  if (kind === 'prop') for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.06, 1.1, 0.06), grey, s * 1.6, fy + 0.4, L * 0.08, 0, 0, s * 0.5);
  add(new THREE.BoxGeometry(0.14, cargo ? 4.6 : 1.1, cargo ? 3.6 : 1.2), liv, 0, cargo ? fy + r + 2.1 : fy + r * 0.55 + 0.45, -L * 0.4, -0.35);
  add(new THREE.BoxGeometry(cargo ? 11 : 3.2, 0.12, cargo ? 2.6 : 0.9), wingM, 0, fy + (cargo ? r + 4.2 : r * 0.2), -L * 0.42);
  const props = [], propAt = cargo ? [[-span * 0.18, wy - 0.7, L * 0.08 + 2.6], [span * 0.18, wy - 0.7, L * 0.08 + 2.6], [-span * 0.34, wy - 0.7, L * 0.08 + 2.4], [span * 0.34, wy - 0.7, L * 0.08 + 2.4]] : [[0, fy, L * 0.32 + r * 1.35]];
  for (const [x, y, z] of propAt) { if (cargo) add(new THREE.CylinderGeometry(0.6, 0.55, 3, 10), grey, x, y, z - 1.4, Math.PI / 2);
    const hub = new THREE.Group(); hub.position.set(x, y, z); body.add(hub); add(new THREE.ConeGeometry(cargo ? 0.35 : 0.22, 0.45, 8), dark, 0, 0, 0.1, Math.PI / 2, 0, 0, hub);
    for (let k = 0; k < (cargo ? 4 : 2); k++) { const b = add(new THREE.BoxGeometry(0.16, cargo ? 3.4 : 1.9, 0.06), dark, 0, 0, 0, 0, 0, k * Math.PI / (cargo ? 2 : 1), hub); b.geometry.translate(0, 0, 0); }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(cargo ? 1.7 : 0.95, 18), new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0, depthWrite: false })); hub.add(disc); hub.disc = disc; props.push(hub); }
  for (const [x, z] of [[0, L * 0.28], [-span * (cargo ? 0.08 : 0.12), L * 0.02], [span * (cargo ? 0.08 : 0.12), L * 0.02]]) { add(new THREE.CylinderGeometry(0.06, 0.06, fy - r, 6), grey, x, (fy - r) / 2, z); add(new THREE.CylinderGeometry(cargo ? 0.5 : 0.24, cargo ? 0.5 : 0.24, 0.2, 10), dark, x, cargo ? 0.5 : 0.24, z, 0, 0, Math.PI / 2); }
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff3a2a })); beacon.position.set(0, fy + r + 0.1, -L * 0.2); body.add(beacon);
  scene.add(g); return { g, body, kind, L, span, pos: new THREE.Vector3(), y: 0, ang: 0, pitch: 0, roll: 0, speed: 0, gear: true, beacon, props };
}
const PLANE_STATS = { // top speed, stall speed (m/s), turn, roll rate, acceleration, how high the gear sits
  prop: { name: 'Trainer', max: 46, stall: 16, turn: 0.95, roll: 1.8, acc: 7, cam: 13 },
  stunt: { name: 'Stunt biplane', max: 58, stall: 14, turn: 1.6, roll: 3.4, acc: 10, cam: 11 },
  jet: { name: 'Private jet', max: 105, stall: 30, turn: 0.62, roll: 1.5, acc: 13, cam: 20 },
  cargo: { name: 'Cargo plane', max: 64, stall: 24, turn: 0.42, roll: 0.9, acc: 5, cam: 34 },
  liner: { name: 'Airliner', max: 92, stall: 32, turn: 0.4, roll: 0.85, acc: 7, cam: 34 },
};
const flyables = []; let fly = null, flyHidden = [];
const flyCam = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.5, 4000);
const clouds = (() => { /* puffy clouds; only shown while flying so they don't hide the city from the normal view */
  const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8a8a90, flatShading: true }), geo = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 170; i++) { const c = new THREE.Group(), x = rand(-1600, 1600), z = rand(-3900, 1600), y = rand(110, 210), n = 4 + Math.floor(Math.random() * 5), s = rand(10, 22);
    for (let k = 0; k < n; k++) { const b = new THREE.Mesh(geo, m); b.position.set(rand(-1.6, 1.6) * s, rand(-0.25, 0.35) * s, rand(-1, 1) * s * 0.7); b.scale.set(s * rand(0.7, 1.2), s * rand(0.45, 0.7), s * rand(0.7, 1.1)); c.add(b); }
    c.position.set(x, y, z); g.add(c); }
  g.visible = false; scene.add(g); return g;
})();
function initFlyables() { /* the planes Rico can fly, parked along the apron */
  const A = AIRPORT;
  for (const [kind, x, z, ang, liv] of [['prop', -150, -252, Math.PI / 2, 0xe8b41e], ['stunt', -60, -252, Math.PI / 2, 0xd82a2a], ['cargo', 132, -252, -Math.PI / 2, 0x3a5a2a]]) {
    const p = makeSmallPlane(kind, liv); p.home = { x, z, ang }; p.pos.set(x, 0, z); p.ang = ang; placePlane(p); planes.push(p); flyables.push(p); }
  for (const [kind, z, liv] of [['prop', PS.cz + 64, 0x2a8ac8], ['stunt', PS.cz + 82, 0x8a3ad8]]) { /* two planes on Port Sable's airstrip apron */
    const p = makeSmallPlane(kind, liv); p.home = { x: 124, z, ang: Math.PI / 2 }; p.pos.set(124, 0, z); p.ang = Math.PI / 2; placePlane(p); planes.push(p); flyables.push(p); }
  const lin = planes.find(p => p.kind === 'liner' && Math.abs(p.pos.x - 82) < 1); if (lin) { lin.home = { x: lin.pos.x, z: lin.pos.z, ang: lin.ang }; flyables.push(lin); boxes.splice(boxes.findIndex(b => Math.abs((b.x0 + b.x1) / 2 - 82) < 1 && Math.abs((b.z0 + b.z1) / 2 + 253) < 1), 1); }
  if (jetPlane) { jetPlane.home = { x: A.jet.x, z: A.jet.z, ang: Math.PI / 2 }; flyables.push(jetPlane); }
}
function nearPlane() { let best = null, bd = 1e9; for (const p of flyables) { if (!p.g.visible || p.y > 0.5 || p.route) continue; const d = dist2(player.pos, p.pos), reach = p.L * 0.5 + 3; if (d < reach && d < bd) { bd = d; best = p; } } return best; }
function canFly() { return state.pilot || (mission && mission.def.fly); }
function tryBoardPlane() { /* E next to a parked plane */
  if (fly || player.car) return false; const p = nearPlane(); if (!p) return false;
  if (player !== SMALL) {
    if (!mission && state.pilot && !SMALL.hidden && !SMALL.down && !SMALL.cuffed && dist2(SMALL.car ? SMALL.car.pos : SMALL.pos, p.pos) < 30 && !(story.lockSwitch)) { /* Rico is close: he flies, you ride along */
      const me = player; SMALL.car = null; SMALL.escortT = 0; SMALL.call = null; const s = Math.sin(p.ang), c = Math.cos(p.ang); SMALL.pos.set(p.pos.x - c * 2, 0, p.pos.z + s * 2); setPlayer(SMALL); enterPlane(p); if (!(p.riders || []).includes(me)) { me.hidden = true; me.car = null; (p.riders = p.riders || []).push(me); }
      toast(me.name + ' rides with Rico', 'You fly as Rico now. E in the air: everyone jumps'); return true; }
    toast('Only Rico can fly', 'Bring Rico here (call him: ' + (crew.indexOf(player) + 1) + ' 2 ' + (crew.indexOf(player) + 1) + ' 2) or press 2 to switch, then you ride along'); return true; }
  if (!canFly()) { toast('Rico can\'t fly yet', 'Flying lessons: Mission 15 at the airport'); return true; }
  if (mission && mission.def.fly && mission.plane && p !== mission.plane) { toast('Take the trainer', 'Your instructor is waiting in the yellow plane'); return true; }
  enterPlane(p); return true;
}
function enterPlane(p) {
  fly = { p, S: PLANE_STATS[p.kind], throttle: 0, ground: true, vy: 0, camP: null, warnT: 0, crashT: 0 }; p.speed = 0; p.pitch = 0; p.roll = 0; p.y = 0;
  flyHidden = scene.children.filter(o => o.visible && o !== clouds && ((o.position.x > 250 && o.position.z > 250) || (o.isGroup && o.position.lengthSq() < 1 && o.children.length && o.children.every(q => q.position.x > 250 && q.position.z > 250)))); for (const o of flyHidden) o.visible = false; /* the building interiors out in the far corner of the sea */
  player.setVisible(false); player.moving = false; sfx.door(); initAudio(); flySoundOn(true); clouds.visible = true; scene.fog.near = 380; scene.fog.far = 1700;
  $('flyhud').classList.remove('hidden'); boardRiders(p); toast(fly.S.name, 'W/S throttle · A/D turn · Space nose up · Shift nose down · E get out when stopped, or jump with a parachute in the air');
}
function exitPlane(force) {
  if (!fly) return; const F = fly, p = F.p;
  if (!force && (!F.ground || Math.abs(p.speed) > 2)) { toast('Stop first', 'Land and slow down before getting out'); return; }
  const s = Math.sin(p.ang), c = Math.cos(p.ang), side = p.span * 0.5 + 1.5; player.pos.set(p.pos.x - c * side, 0, p.pos.z + s * side); resolveStatic(player.pos, 0.4);
  for (const o of flyHidden) o.visible = true; flyHidden = [];
  player.setVisible(true); if (p.riders && p.riders.length) unloadRiders(p); fly = null; flySoundOn(false); clouds.visible = false; scene.fog.near = 420; scene.fog.far = 900; $('flyhud').classList.add('hidden'); sfx.door();
}

// ---- passengers and parachutes: Moose (or Reyes) can ride along with Rico; anyone can jump out of a flying plane
let chute = null, ghostPlane = null;
const PASSENGERS = { prop: 1, stunt: 1, jet: 3, cargo: 2, liner: 2 };
function boardRiders(p) { /* free roam: friends standing next to the plane (or sitting in your car next to it) climb in */
  if (mission) return; p.riders = (p.riders || []).filter(c => c.hidden); const max = PASSENGERS[p.kind] || 1;
  for (const c of crew) { if (p.riders.length >= max) break; if (c === player || c.hidden || c.down || c.cuffed) continue;
    const at = c.car ? c.car.pos : c.pos; if (dist2(at, p.pos) > p.L * 0.5 + 8) continue;
    c.hidden = true; c.car = null; c.escortT = 0; c.call = null; c.moving = false; p.riders.push(c); sfx.door(); toast(c.name + ' climbs in', 'Passenger seat. Jump in the air with E and he jumps too'); }
}
function unloadRiders(p, list) { (list || p.riders || []).forEach((c, i) => { c.hidden = false; c.down = false; const a = player.angle + Math.PI / 2 + i * 0.9; c.pos.set(player.pos.x + Math.sin(a) * 1.8, 0, player.pos.z + Math.cos(a) * 1.8); c.pos.y = 0; resolveStatic(c.pos, 0.4); c.setVisible(true); }); if (!list) p.riders = []; }
function makeChute(cols) { const g = new THREE.Group();
  for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(2.6, 3, 5, i * TAU / 8, TAU / 8, 0, Math.PI / 2.4), new THREE.MeshLambertMaterial({ color: cols[i % 2], side: THREE.DoubleSide })); g.add(m); }
  g.children.forEach(m => m.scale.y = 0.55);
  const lm = new THREE.MeshBasicMaterial({ color: 0x333333 }); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 8, l = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.6, 0.04), lm); l.position.set(Math.cos(a) * 1.1, -0.9, Math.sin(a) * 1.1); l.rotation.z = Math.cos(a) * 0.45; l.rotation.x = -Math.sin(a) * 0.45; g.add(l); }
  g.visible = false; scene.add(g); return g; }
const chuteMesh = makeChute([0xff6a1a, 0xf4f4f0]), riderChutes = [makeChute([0x2a7aff, 0xf4f4f0]), makeChute([0x3ac85a, 0xf4f4f0]), makeChute([0xd8c030, 0x2a2a2a])];
function bailOut() {
  const F = fly, p = F.p; if (F.ground || p.y < 12) { toast('Too low to jump', 'Climb above 12 m, or land and stop to get out'); return; }
  if (mission && mission.def.fly) { toast('No jumping now', 'Finish the flight first'); return; }
  const riders = (p.riders || []).slice(); p.riders = []; const x = p.pos.x, z = p.pos.z, y = p.y;
  ghostPlane = { p, vy: F.vy || 0, speed: Math.max(p.speed, 12) };
  exitPlane(true); player.pos.set(x, y, z); player.vy = 0; player.angle = p.ang;
  chute = { open: false, riders }; chuteMesh.visible = false;
  riders.forEach((c, i) => { c.hidden = false; c.chuting = true; c.car = null; c.dx = (i ? 1 : -1) * rand(3, 4.5); c.dz = rand(-2, 2); c.pos.set(x + c.dx, y + 2, z + c.dz); c.setVisible(true); riderChutes[i].visible = false; }); shake(0.3, 0.4); noiseSound(0.6, 900, 0.5);
  toast('You jumped!', 'Space opens the parachute (it opens by itself at 60 m) · WASD steer');
}
function chuteTick(dt) {
  const C = chute; if (!C.open && (keys.has(' ') || player.pos.y < 60)) { C.open = true; chuteMesh.visible = true; noiseSound(0.4, 600, 0.35); C.t = 0; }
  const vt = C.open ? -4.2 : -30; player.vy += clamp(vt - player.vy, -12 * dt, C.open ? 40 * dt : 25 * dt);
  player.pos.y = Math.max(0, player.pos.y + player.vy * dt); C.t = (C.t || 0) + dt;
  chuteMesh.position.set(player.pos.x, player.pos.y + 3.2, player.pos.z); chuteMesh.rotation.y = player.angle; chuteMesh.rotation.z = Math.sin(now * 1.3) * 0.08; chuteMesh.scale.setScalar(C.open ? Math.min(1, C.t * 3) : 0.01);
  C.riders.forEach((c, i) => { /* your friend jumps right after you and drifts down beside you under his own canopy */ const ry = Math.max(0, player.pos.y + 1.5 + i); c.pos.x += (player.pos.x + c.dx - c.pos.x) * Math.min(1, dt * 2); c.pos.z += (player.pos.z + c.dz - c.pos.z) * Math.min(1, dt * 2); c.pos.y = ry; c.angle = player.angle; c.moving = false;
    const m = riderChutes[i]; m.visible = C.open; m.position.set(c.pos.x, ry + 3.2, c.pos.z); m.rotation.y = c.angle; m.rotation.z = Math.sin(now * 1.1 + i) * 0.09; m.scale.setScalar(C.open ? Math.min(1, Math.max(0, C.t - 0.3) * 3) : 0.01); });
  if (player.pos.y > 0) return;
  chute = null; chuteMesh.visible = false; for (const m of riderChutes) m.visible = false; for (const c of C.riders) { c.chuting = false; c.pos.y = 0; } player.pos.y = 0; const hard = player.vy < -12; player.vy = 0;
  if (!overLand(player.pos.x, player.pos.z)) { splashSound(0.8); const P = player.pos; if (P.z < -700) P.set(clamp(P.x, PS.x0 + 2, PS.x1 - 2), 0, clamp(P.z, PS.z0 + 2, PS.z1 - 2)); else P.set(clamp(P.x, -EDGE + 2, EDGE - 2), 0, clamp(P.z, Math.max(-EDGE + 2, AIRPORT.z0 + 2), EDGE - 2)); toast('Splash!', 'You swim to the nearest shore'); }
  resolveStatic(player.pos, 0.4); for (const c of C.riders) { c.down = false; c.hidden = false; c.pos.y = 0; if (!overLand(c.pos.x, c.pos.z)) c.pos.set(player.pos.x + c.dx * 0.5, 0, player.pos.z + c.dz * 0.5); resolveStatic(c.pos, 0.4); c.setVisible(true); } if (C.riders.length) toast(C.riders.map(c => c.name).join(' and ') + ' lands next to you');
  if (hard) { hurtPlayer(70); shake(0.6, 0.8); } else sfx.hit();
}
function ghostTick(dt) { /* the plane nobody flies any more */
  const G = ghostPlane; if (!G) return; const p = G.p;
  G.vy -= 9 * dt; p.y += G.vy * dt; p.pitch += (-0.6 - p.pitch) * Math.min(1, dt * 0.8); p.roll = (p.roll || 0) + dt * 0.7;
  p.pos.x += Math.sin(p.ang) * G.speed * dt; p.pos.z += Math.cos(p.ang) * G.speed * dt; placePlane(p);
  if (p.y > 0) return;
  const wet = !overLand(p.pos.x, p.pos.z); for (let i = 0; i < 18; i++) puff(p.pos.x + rand(-3, 3), rand(0, 3), p.pos.z + rand(-3, 3), wet ? 0xd8eef8 : pick([0xff8a2a, 0xffc04a, 0xff5a1a]), rand(2.5, 5), rand(0.5, 1), rand(1, 5), 2.5, !wet);
  for (let i = 0; i < 10; i++) puff(p.pos.x + rand(-2, 2), rand(1, 4), p.pos.z + rand(-2, 2), 0x333333, rand(3, 5), rand(1.5, 3), rand(2, 4), 2);
  if (wet) splashSound(1); else { sfx.boom(); for (const q of peds) if (!q.down && dist2(q.pos, p.pos) < 8) knockDown(q, true, q.pos.x - p.pos.x); for (const v of vehicles) if (v.alive && dist2(v.pos, p.pos) < 8) damageCar(v, 90, true); }
  if (dist2(player.pos, p.pos) < 25) shake(0.5, 0.7); if (dist2(player.pos, p.pos) < 7 && player.pos.y < 1) hurtPlayer(50);
  p.g.visible = false; p.y = 0; p.speed = 0; p.pitch = 0; p.roll = 0; p.respawnT = 20; ghostPlane = null;
}
let flyOsc = null, flyGain = null, flyOsc2 = null, flyFilt = null;
function flySoundOn(on) {
  if (!actx) return;
  if (on && !flyOsc) { flyOsc = actx.createOscillator(); flyOsc.type = 'sawtooth'; flyOsc2 = actx.createOscillator(); flyOsc2.type = 'square'; const f = flyFilt = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; f.Q.value = 2; flyGain = actx.createGain(); flyGain.gain.value = 0;
    const g2 = actx.createGain(); g2.gain.value = 0.6; flyOsc.connect(f); flyOsc2.connect(g2).connect(f); f.connect(flyGain).connect(sfxBus); flyOsc.start(); flyOsc2.start(); }
  if (!on && flyOsc) { try { flyOsc.stop(); flyOsc2.stop(); } catch (e) { /* stopped */ } flyOsc = null; flyOsc2 = null; flyGain = null; flyFilt = null; }
}
function overLand(x, z) { return (x > PS.x0 && x < PS.x1 && z > PS.z0 && z < PS.z1) || (x > ISLE.x0 && x < ISLE.x1 && z > ISLE.z0 && z < ISLE.z1) || (Math.abs(x) < EDGE + 4 && Math.abs(z) < EDGE + 4) || (z < -EDGE && z > AIRPORT.z0 && x > AIRPORT.x0 && x < AIRPORT.x1); }
function onRunway(x, z) { const A = AIRPORT; if (z < -700) return Math.abs(x - PS.rw.x) < 10 && z > PS.rw.z0 - 6 && z < PS.rw.z1 + 6; return Math.abs(z - A.rw) < 10 && x > A.rwx0 - 6 && x < A.rwx1 + 6; }
function flyCrash(why) {
  const F = fly, p = F.p, wet = !overLand(p.pos.x, p.pos.z);
  for (let i = 0; i < 18; i++) puff(p.pos.x + rand(-3, 3), p.y + rand(0, 3), p.pos.z + rand(-3, 3), wet ? 0xd8eef8 : pick([0xff8a2a, 0xffc04a, 0xff5a1a]), rand(2.5, 5), rand(0.5, 1), rand(1, 5), 2.5, !wet);
  for (let i = 0; i < 10; i++) puff(p.pos.x + rand(-2, 2), p.y + rand(1, 4), p.pos.z + rand(-2, 2), 0x333333, rand(3, 5), rand(1.5, 3), rand(2, 4), 2);
  if (wet) splashSound(1); else sfx.boom(); shake(0.9, 1.2);
  p.g.visible = false; p.speed = 0; p.y = 0; p.respawnT = 20; exitPlane(true); player.pos.set(p.pos.x, 0, p.pos.z); if (!overLand(player.pos.x, player.pos.z)) player.pos.set(clamp(p.pos.x, -EDGE, EDGE), 0, clamp(p.pos.z, -EDGE, EDGE));
  if (mission && mission.def.fly) { const m = mission; fail(why || 'You crashed the plane.'); }
  player.invuln = 0; state.hp = 0; wasted();
}
function flyTick(dt) {
  const F = fly, p = F.p, S = F.S, k = n => keys.has(n);
  const up = k('w') || k('arrowup'), down = k('s') || k('arrowdown'), steer = PAD.on ? PAD.x * Math.abs(PAD.x) : ((k('d') || k('arrowright')) ? 1 : 0) - ((k('a') || k('arrowleft')) ? 1 : 0), pin = PAD.on && Math.abs(PAD.y) > 0.3 ? PAD.y : (k(' ') ? 1 : 0) - (k('shift') ? 1 : 0), live = !story.lock;
  if (live) F.throttle = clamp(F.throttle + ((up ? 0.6 : 0) - (down ? 0.6 : 0)) * dt, 0, 1);
  const s = Math.sin(p.ang), c = Math.cos(p.ang);
  if (F.ground) {
    if (Math.abs(p.speed) < 2) boardRiders(p);
    const want = F.throttle * S.max * 0.7; p.speed += clamp(want - p.speed, -((down && F.throttle < 0.05) ? 14 : 2.5) * dt, S.acc * dt);
    if (live) p.ang -= steer * dt * clamp(p.speed / 6, 0, 1) * (p.speed < 18 ? 0.8 : 0.22);
    p.roll *= Math.pow(0.02, dt); p.pitch = live && pin > 0 && p.speed > S.stall * 0.8 ? Math.min(0.14, p.pitch + dt * 0.3) : p.pitch * Math.pow(0.05, dt);
    if (live && pin > 0 && p.speed >= S.stall * 1.08) { F.ground = false; p.pitch = 0.12; F.vy = 1; sfx.whoosh ? sfx.whoosh() : 0; }
    p.y = 0;
  } else {
    const stall = p.speed < S.stall;
    p.roll += clamp((live ? steer * 0.8 : 0) - p.roll, -S.roll * dt, S.roll * dt);
    if (live && pin) p.pitch += pin * dt * (0.55 + S.turn * 0.3); else p.pitch *= Math.pow(0.7, dt);
    if (stall) p.pitch -= 0.45 * dt; p.pitch = clamp(p.pitch, -0.65, 0.6);
    p.ang -= p.roll * dt * S.turn * 0.75 * clamp(p.speed / S.stall, 0.5, 1.3);
    const want = S.stall * 1.03 + F.throttle * (S.max - S.stall * 1.03) - p.pitch * S.max * 0.45; p.speed += clamp(want - p.speed, -6 * dt, S.acc * 0.55 * dt);
    F.vy = p.speed * Math.sin(p.pitch) * (stall ? 0.3 : 1) - (stall ? 7 : 0) - (1 - Math.cos(p.roll)) * p.speed * 0.12;
    p.y = Math.min(340, p.y + F.vy * dt);
    if (p.y <= 0) { // touching down
      const land = overLand(p.pos.x, p.pos.z), soft = F.vy > -5.5 && Math.abs(p.roll) < 0.35 && p.pitch > -0.22;
      if (!land) return flyCrash('You crashed into the sea.');
      if (!soft) return flyCrash('You hit the ground too hard.');
      F.ground = true; p.y = 0; p.pitch = 0; p.roll = 0; sfx.thud(); shake(0.15, 0.2); if (!onRunway(p.pos.x, p.pos.z)) p.speed *= 0.7;
    }
  }
  p.pos.x += s * p.speed * dt; p.pos.z += c * p.speed * dt;
  // hitting buildings, or rolling off the land
  for (const b of boxes) { if (p.y > b.h + 0.5) continue; const m = Math.min(2.5, p.span * 0.25); if (p.pos.x > b.x0 - m && p.pos.x < b.x1 + m && p.pos.z > b.z0 - m && p.pos.z < b.z1 + m) { if (F.ground && p.speed < 9) { p.pos.x -= s * p.speed * dt * 1.2; p.pos.z -= c * p.speed * dt * 1.2; p.speed = 0; } else return flyCrash('You flew into a building.'); } }
  if (F.ground && !overLand(p.pos.x, p.pos.z)) return flyCrash('You rolled off into the sea.');
  if (Math.hypot(p.pos.x, p.pos.z) > 1500 && !(Math.abs(p.pos.x) < 800 && p.pos.z < 0 && p.pos.z > PS.z0 - 500)) /* the open sky: round the home city, plus the corridor north to Port Sable */ { p.ang += angDiff(p.ang, Math.atan2(-p.pos.x, -p.pos.z)) * Math.min(1, dt * 0.8); if (!(F.warnT > now)) { F.warnT = now + 5; toast('Too far out', 'Turning back toward the city'); } }
  // effects: propellers, wingtip trails, engine sound
  for (const h of p.props || []) { h.rotation.z += dt * (8 + F.throttle * 60); if (h.disc) h.disc.material.opacity = Math.min(0.35, F.throttle * 0.5); }
  if (!F.ground && (Math.abs(p.roll) > 0.45 || pin > 0) && p.speed > S.stall * 1.3) { F.trailT = (F.trailT || 0) - dt; if (F.trailT <= 0) { F.trailT = 0.04; for (const sg of [-1, 1]) { const wx = p.pos.x - c * sg * p.span * 0.48, wz = p.pos.z + s * sg * p.span * 0.48; puff(wx, p.y + 1.2 - sg * p.roll * p.span * 0.45, wz, 0xffffff, 0.5, 0.7, 0, 1.5, false); } } }
  if (flyGain) { const base = p.kind === 'jet' || p.kind === 'liner' ? 90 : p.kind === 'cargo' ? 45 : 60; flyOsc.frequency.value = base + F.throttle * (p.kind === 'stunt' ? 120 : 80) + p.speed * 0.4; flyOsc2.frequency.value = flyOsc.frequency.value * 0.5 + Math.sin(now * 23) * 2; flyFilt.frequency.value = 450 + F.throttle * 1100 + p.speed * 3; flyGain.gain.value = muted ? 0 : (0.11 + F.throttle * 0.17) * settings.master / 100 * settings.sfx / 100; }
  player.pos.set(p.pos.x, 0, p.pos.z); player.angle = p.ang; player.setVisible(false);
  flyHud(F, pin);
}
function flyHud(F, pin) {
  const p = F.p, S = F.S, kmh = Math.round(p.speed * 3.6), alt = Math.round(p.y), stall = !F.ground && p.speed < S.stall, low = !F.ground && F.vy < -12 && p.y < 60;
  $('fh-spd').textContent = kmh; $('fh-alt').textContent = alt; $('fh-thr').style.height = Math.round(F.throttle * 100) + '%';
  $('fh-hdg').textContent = String(Math.round(((Math.PI - p.ang) * 180 / Math.PI + 360) % 360)).padStart(3, '0') + '°';
  $('fh-warn').textContent = stall ? 'STALL: more throttle, nose down' : low ? 'PULL UP' : F.ground ? (p.speed > S.stall * 0.8 ? 'Space to lift off' : 'On the ground') : '';
  $('fh-warn').className = stall || low ? 'bad' : '';
  $('fh-name').textContent = S.name;
}
function flyCamera(dt) {
  const F = fly, p = F.p, S = F.S, s = Math.sin(p.ang), c = Math.cos(p.ang), D = S.cam + p.speed * 0.06, H = S.cam * 0.32 + 2;
  const want = new THREE.Vector3(p.pos.x - s * D, p.y + H - Math.sin(p.pitch) * D * 0.5, p.pos.z - c * D); if (want.y < 1.5) want.y = 1.5;
  if (!F.camP) F.camP = want.clone(); F.camP.lerp(want, Math.min(1, dt * 4));
  flyCam.position.copy(F.camP); flyCam.up.set(Math.sin(p.roll) * 0.25 * -c, 1, Math.sin(p.roll) * 0.25 * s);
  flyCam.lookAt(p.pos.x + s * 8, p.y + S.cam * 0.12 + Math.sin(p.pitch) * 8, p.pos.z + c * 8);
  if (flyCam.aspect !== innerWidth / innerHeight) { flyCam.aspect = innerWidth / innerHeight; flyCam.updateProjectionMatrix(); }
}
function flyablesTick() { /* parked planes go back to their spot once Rico leaves them far away */
  for (const p of flyables) { if ((fly && fly.p === p) || (ghostPlane && ghostPlane.p === p)) continue; if (p.respawnT > 0) { p.respawnT -= 1 / 60; if (p.respawnT > 0) continue; }
    if (!p.home || p.route || (mission && mission.plane === p) || (inPS(p.pos) && inPS(player.pos))) continue; /* a plane flown to Port Sable waits there for the flight home */ const away = dist2(p.pos, p.home) > 3 || !p.g.visible;
    if (away && dist2(player.pos, p.home) > 140 && dist2(player.pos, p.pos) > 140) { p.pos.set(p.home.x, 0, p.home.z); p.ang = p.home.ang; p.y = 0; p.pitch = 0; p.roll = 0; p.speed = 0; p.g.visible = true; placePlane(p); } }
}
// ---------------------------------------------------------------- minimap
const MAPN = 600;
const mapBase = (() => {
  const c = canvas(MAPN, MAPN), x = c.getContext('2d'), w = v => (v + 300) / 600 * MAPN;
  x.fillStyle = '#2b4f74'; x.fillRect(0, 0, MAPN, MAPN);
  x.fillStyle = '#8f8c87'; x.fillRect(w(-206), w(-206), w(206) - w(-206), w(206) - w(-206));
  { const A = AIRPORT; x.fillStyle = '#6f8a58'; x.fillRect(w(A.x0), w(A.z0), w(A.x1) - w(A.x0), w(-206) - w(A.z0)); x.fillStyle = '#9a9890'; x.fillRect(w(A.x0 + 10), w(A.apron1), w(A.x1 - 10) - w(A.x0 + 10), w(A.apron0) - w(A.apron1)); x.fillRect(w(-100), w(A.front - 6.5), w(140) - w(-100), w(13) - w(0));
    x.fillStyle = '#3a3b40'; x.fillRect(w(A.rwx0 - 5), w(A.rw - 9), w(A.rwx1 + 5) - w(A.rwx0 - 5), w(18) - w(0)); x.fillStyle = '#2c2d31'; x.fillRect(w(-RHW), w(A.apron0), w(RHW) - w(-RHW), w(-186) - w(A.apron0)); }
  for (const cx of BLOCKS) for (const cz of BLOCKS) { const t = SPECIAL[cx + ',' + cz]; x.fillStyle = t === 'park' ? '#5f9a48' : t === 'plaza' ? '#c9b89a' : t === 'lot' ? '#55565b' : '#a6a29a'; x.fillRect(w(cx - 21), w(cz - 21), w(21) - w(-21), w(21) - w(-21)); }
  x.fillStyle = '#5c5f66'; for (const b of boxes) x.fillRect(w(b.x0), w(b.z0), w(b.x1) - w(b.x0), w(b.z1) - w(b.z0));
  x.fillStyle = '#2c2d31'; for (const r of ROADS) { x.fillRect(w(-186), w(r - RHW), w(186) - w(-186), w(RHW) - w(-RHW)); x.fillRect(w(r - RHW), w(-186), w(RHW) - w(-RHW), w(186) - w(-186)); }
  x.font = 'bold 11px Arial'; x.textAlign = 'center'; x.fillStyle = '#fff';
  const lbl = (t, px, pz, col) => { x.fillStyle = col; x.beginPath(); x.arc(w(px), w(pz), 6, 0, TAU); x.fill(); x.fillStyle = '#000'; x.font = 'bold 9px Arial'; x.fillText(t, w(px), w(pz) + 3); };
  const clean = canvas(MAPN, MAPN); clean.getContext('2d').drawImage(c, 0, 0);
  c.relabel = () => { x.drawImage(clean, 0, 0); x.textAlign = 'center';
    lbl('A', 60, AIRPORT.front, '#9adfff');  lbl('H', 150, -150, '#ff6a6a'); lbl('P', -150, -150, '#6aa8ff'); if (shopOpen('respray')) lbl('$', 150, 90, '#ff7ad8'); lbl('S', 90, 150, '#ffcc33'); if (shopOpen('diners')) for (const p of SHOPS.diners) lbl('D', p.x, p.z, '#ff8a6a'); if (shopOpen('cars')) for (const p of SHOPS.cars) lbl('W', p.x, p.z, '#3ad0ff'); if (shopOpen('bar')) lbl('B', BAR.door.x, BAR.door.z, '#ff4fa0'); if (shopOpen('threads')) for (const p of SHOPS.threads) lbl('C', p.x, p.z, '#c86bff'); if (shopOpen('guns')) for (const p of SHOPS.guns) lbl('G', p.x, p.z, '#ff3a3a'); if (shopOpen('safe')) for (const p of SHOPS.safe) lbl('S', p.x, p.z, '#ffcc33'); if (state.mission >= 8) for (const p of SHOPS.club) lbl('L', p.x, p.z, '#ffb030'); };
  c.relabel();
  return c;
})();
const PSMAP = { x0: -150, z0: PS.cz - 175, s: 350, img: (() => { /* Port Sable's own map */
  const N = 512, c = canvas(N, N), x = c.getContext('2d'), wx = v => (v + 150) / 350 * N, wz = v => (v - (PS.cz - 175)) / 350 * N, sc = N / 350;
  x.fillStyle = '#2b4f74'; x.fillRect(0, 0, N, N); x.fillStyle = '#8f8c87'; x.fillRect(wx(PS.x0), wz(PS.z0), (PS.x1 - PS.x0) * sc, (PS.z1 - PS.z0) * sc);
  x.fillStyle = '#6f8a58'; x.fillRect(wx(112), wz(PS.z0), (PS.x1 - 112) * sc, (PS.z1 - PS.z0) * sc);
  for (const b of boxes) if (b.z1 < -700) { x.fillStyle = '#5c5f66'; x.fillRect(wx(b.x0), wz(b.z0), (b.x1 - b.x0) * sc, (b.z1 - b.z0) * sc); }
  x.fillStyle = '#2c2d31'; for (const o of PS.offs) { x.fillRect(wx(-112), wz(PS.cz + o - RHW), 224 * sc, RHW * 2 * sc); x.fillRect(wx(PS.cx + o - RHW), wz(PS.cz - 112), RHW * 2 * sc, 224 * sc); }
  x.fillStyle = '#3a3b40'; x.fillRect(wx(PS.rw.x - 9), wz(PS.rw.z0 - 5), 18 * sc, (PS.rw.z1 - PS.rw.z0 + 10) * sc);
  x.fillStyle = '#5f9a48'; x.fillRect(wx(-43), wz(PS.cz + 7), 36 * sc, 36 * sc);
  x.font = 'bold 10px Arial'; x.fillStyle = '#fff'; x.textAlign = 'center';
  for (const st of PS_STREETS) { x.save(); if (st.z != null) { x.translate(wx(-60), wz(st.z) + 3.5); } else { x.translate(wx(st.x) + 3.5, wz(PS.cz + 75)); x.rotate(-Math.PI / 2); } x.fillText(st.n, 0, 0); x.restore(); }
  x.font = 'bold 16px Arial'; x.fillText('PORT SABLE', wx(30), wz(PS.z0) - 8);
  const lb = (t, q, col) => { x.fillStyle = col; x.beginPath(); x.arc(wx(q.x), wz(q.z), 8, 0, TAU); x.fill(); x.fillStyle = '#000'; x.font = 'bold 11px Arial'; x.fillText(t, wx(q.x), wz(q.z) + 4); };
  lb('P', PS_POLICE, '#5ab0ff'); for (const q of SHOPS.diners) if (q.ps) lb('D', q, '#ff8a6a'); for (const q of SHOPS.guns) if (q.ps) lb('G', q, '#ff3a3a'); for (const q of SHOPS.threads) if (q.ps) lb('C', q, '#ff7ad8'); for (const q of SHOPS.cars) if (q.ps) lb('W', q, '#3ad0ff'); for (const q of SHOPS.safe) if (q.ps) lb('S', q, '#ffcc33'); if (PS_BAR.door) lb('B', PS_BAR.door, '#ff4fa0'); lb('A', { x: 122, z: PS.cz + 70 }, '#9adfff');
  return c; })() };
const MAINMAP = { x0: -300, z0: -300, s: 600, img: null };
const mm = $('minimap').getContext('2d'), bm = $('bigmap-cv').getContext('2d');
function blips(ctx, w, s, wz = w) {
  const dot = (x, z, col, r) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(w(x), wz(z), r * s, 0, TAU); ctx.fill(); };
  for (const v of vehicles) if (v.siren) dot(v.pos.x, v.pos.z, Math.floor(now * 4) % 2 ? '#ff3a3a' : '#3a7aff', 3);
  for (const p of peds) if (!p.down && (p.state === 'hostile' || p.state === 'guard')) dot(p.pos.x, p.pos.z, p.role === 'cop' ? '#5a9aff' : '#ff4a4a', 2.4);
  for (const p of pickups) if (!p.hidden && p.respawn) dot(p.x, p.z, p.kind === 'health' ? '#4fe06a' : p.kind === 'armor' ? '#4a9bff' : '#ffffffaa', 1.6);
  if (state.exile && !mission) { dot(SULLY.x, SULLY.z, '#ffd23a', 5); ctx.fillStyle = '#000'; ctx.font = `bold ${Math.round(8 * s)}px Arial`; ctx.textAlign = 'center'; ctx.fillText('$', w(SULLY.x), wz(SULLY.z) + 3 * s); } /* Sully's contracts */
  if (beacon.visible) { dot(beacon.position.x, beacon.position.z, '#ff8a2a', 5); ctx.fillStyle = '#000'; ctx.font = `bold ${Math.round(8 * s)}px Arial`; ctx.textAlign = 'center'; ctx.fillText('M', w(beacon.position.x), wz(beacon.position.z) + 3 * s); }
  for (const c of crew) { if (c === player || c.hidden) continue; const q = c.car ? c.car.pos : c.pos; if (q.x > 280 && q.z > 280) continue; /* the other crew members, with their initial */
    const col = c === crew[0] ? '#ff8a2a' : c === crew[1] ? '#5ae06a' : '#4aa8ff'; ctx.strokeStyle = c.heat > 0 && Math.floor(now * 4) % 2 ? '#ff2a2a' : '#000'; ctx.lineWidth = 1.5 * s;
    dot(q.x, q.z, col, 5); ctx.beginPath(); ctx.arc(w(q.x), wz(q.z), 5 * s, 0, TAU); ctx.stroke(); ctx.fillStyle = '#000'; ctx.font = `bold ${Math.round(7 * s)}px Arial`; ctx.textAlign = 'center'; ctx.fillText(c === crew[0] ? 'M' : c === crew[1] ? 'R' : 'O', w(q.x), wz(q.z) + 2.5 * s); }
  if (viperSquad && viperSquad.state !== 'retreat') { const v = viperSquad.car, men = viperSquad.men.filter(g => !g.down && peds.includes(g)); for (const q of [v && v.alive && viperSquad.inCar !== false ? v.pos : null, ...men.map(g => g.pos)]) if (q) { dot(q.x, q.z, Math.floor(now * 4) % 2 ? '#2aff4a' : '#0a6a1a', 4); } } // the Vipers hunting you
  if (markerAt) { ctx.strokeStyle = '#000'; ctx.lineWidth = 2 * s; dot(markerAt.x, markerAt.z, '#ffcc33', 4.5); ctx.beginPath(); ctx.arc(w(markerAt.x), wz(markerAt.z), 4.5 * s, 0, TAU); ctx.stroke(); }
}
function drawGps(ctx, w, wz, s) { /* the GPS line to the player's waypoint, and a pin for every crew member's waypoint */
  if (gps && gps.route.length > 1) { ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
    for (const [col, lw] of [['#2a0a3a', 7], ['#c45aff', 4]]) { ctx.strokeStyle = col; ctx.lineWidth = lw * s; ctx.beginPath(); gps.route.forEach((q, i) => i ? ctx.lineTo(w(q.x), wz(q.z)) : ctx.moveTo(w(q.x), wz(q.z))); ctx.stroke(); }
    ctx.restore(); }
  for (const c of crew) { const q = wpOf(c); if (!q) continue; const col = c === player ? '#c45aff' : c === crew[0] ? '#ff8a2a' : c === crew[1] ? '#5ae06a' : '#4aa8ff', x = w(q.x), y = wz(q.z), r = 6 * s;
    ctx.fillStyle = col; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5 * s; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - r * 0.8, y - r * 1.4); ctx.arc(x, y - r * 1.7, r * 0.85, Math.PI * 0.8, Math.PI * 2.2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y - r * 1.7, r * 0.32, 0, TAU); ctx.fill(); }
}
function drawMaps() {
  const N = 220, ctx = mm; ctx.clearRect(0, 0, N, N); ctx.save();
  ctx.beginPath(); ctx.arc(N / 2, N / 2, N / 2, 0, TAU); ctx.clip();
  ctx.fillStyle = '#2b4f74'; ctx.fillRect(0, 0, N, N);
  const zoom = 1.25; // px per world unit
  ctx.translate(N / 2, N / 2); ctx.rotate(cam.yaw); ctx.scale(zoom, zoom); ctx.translate(-player.pos.x, -player.pos.z);
  const MB = inPS(player.pos) ? PSMAP : (MAINMAP.img = mapBase, MAINMAP); ctx.drawImage(MB.img, MB.x0, MB.z0, MB.s, MB.s);
  drawGps(ctx, v => v, v => v, 1 / zoom * 1.2);
  blips(ctx, v => v, 1 / zoom * 1.2);
  ctx.restore();
  { const q = wpOf(player); if (q) { const dx = q.x - player.pos.x, dz = q.z - player.pos.z, cs = Math.cos(cam.yaw), sn = Math.sin(cam.yaw), rx = dx * cs - dz * sn, rz = dx * sn + dz * cs, d = Math.hypot(rx, rz);
    if (d * zoom > N / 2 - 6) { const k = (N / 2 - 8) / d; mm.fillStyle = '#c45aff'; mm.strokeStyle = '#000'; mm.beginPath(); mm.arc(N / 2 + rx * k, N / 2 + rz * k, 6, 0, TAU); mm.fill(); mm.stroke(); } } } /* edge dot toward the waypoint */
  // edge arrow toward marker
  if (markerAt) {
    const dx = markerAt.x - player.pos.x, dz = markerAt.z - player.pos.z, cs = Math.cos(cam.yaw), sn = Math.sin(cam.yaw);
    const rx = dx * cs - dz * sn, rz = dx * sn + dz * cs, d = Math.hypot(rx, rz);
    if (d * zoom > N / 2 - 6) { const k = (N / 2 - 8) / d; mm.fillStyle = '#ffcc33'; mm.strokeStyle = '#000'; mm.beginPath(); mm.arc(N / 2 + rx * k, N / 2 + rz * k, 6, 0, TAU); mm.fill(); mm.stroke(); }
  }
  mm.save(); mm.translate(N / 2, N / 2); mm.rotate(cam.yaw - player.angle + Math.PI);
  mm.fillStyle = '#fff'; mm.strokeStyle = '#000'; mm.lineWidth = 1.5; mm.beginPath(); mm.moveTo(0, -8); mm.lineTo(6, 6); mm.lineTo(0, 3); mm.lineTo(-6, 6); mm.closePath(); mm.fill(); mm.stroke(); mm.restore();
  if (bigMap) {
    const B = 720, MB = inPS(player.pos) ? PSMAP : (MAINMAP.img = mapBase, MAINMAP), w = v => (v - MB.x0) / MB.s * B, wz = v => (v - MB.z0) / MB.s * B; bm.drawImage(MB.img, 0, 0, B, B); drawGps(bm, w, wz, 1.6); blips(bm, w, 1.6, wz);
    bm.save(); bm.translate(w(player.pos.x), wz(player.pos.z)); bm.rotate(-player.angle + Math.PI); bm.fillStyle = '#fff'; bm.strokeStyle = '#000'; bm.lineWidth = 2; bm.beginPath(); bm.moveTo(0, -11); bm.lineTo(8, 8); bm.lineTo(0, 4); bm.lineTo(-8, 8); bm.closePath(); bm.fill(); bm.stroke(); bm.restore();
    bm.font = 'bold 14px Arial'; bm.fillStyle = '#fff'; bm.textAlign = 'left'; bm.fillText('H Hospital   P Police   $ Fresh Coat (clears stars, $100)   S Hideout   D Diner   C Clothes   W Cars   B Bar   A Airport   M/R/O Crew   yellow = objective', 10, B - 10); bm.fillText(TOUCH.text('Click the map to set a waypoint (purple GPS line). Click it again or right-click to remove it'), 10, 22);
  }
}

// ---------------------------------------------------------------- save / load
/* players: everybody who shares this phone or computer picks a name and has a save of their own (kept on this device only) */
const PLAYERS_KEY = 'breakout-players-v1', MAX_PLAYERS = 6, saveKeyOf = id => 'breakout-save-v1' + (id ? '-' + id : ''); /* player 0 keeps the save from before there were names */
const who = (() => { try { const d = JSON.parse(localStorage.getItem(PLAYERS_KEY)); if (d && Array.isArray(d.list) && d.list.length) return d; } catch (e) { /* first time */ } return { cur: 0, list: [] }; })();
if (!who.list.some(p => p.id === who.cur)) who.cur = who.list.length ? who.list[0].id : 0;
function savePlayers() { try { localStorage.setItem(PLAYERS_KEY, JSON.stringify(who)); } catch (e) { /* storage blocked */ } }
const SAVE_KEY = saveKeyOf(who.cur);
function save() { try { if (player) state.wallet[charKey(player)] = state.money; localStorage.setItem(SAVE_KEY, JSON.stringify({ boatLicense: state.boatLicense, pilot: state.pilot, bribe: state.bribe, gang: state.gang, clock: state.clock, vipHit: state.vipHit, vipers: state.vipers, mods: state.mods, cars: state.cars, myCar: state.myCar, wallet: state.wallet, mission: state.mission, owned: state.owned, wear: state.wear, exile: state.exile, suspended: state.suspended, fund: state.fund, cdone: state.cdone, taken: state.taken, sullyBad: state.sullyBad, ricoTaken: state.ricoTaken, verdict: state.verdict, sullyDead: state.sullyDead, rewind: state.rewind, tut: state.tut, tutSeen: state.tutSeen })); } catch (e) { /* storage blocked */ } }
function load() { try { const d = JSON.parse(localStorage.getItem(SAVE_KEY)); if (!d) return; if (!d.wallet) { const m = d.money || 0; d.wallet = { moose: m, rico: m, reyes: m }; } delete d.money; if (d.tut == null) d.tut = d.mission > 1 ? d.mission : 0; Object.assign(state, d); state.money = state.wallet[charKey(player)] ?? 0; } catch (e) { /* ignore */ } applyAllOutfits(); }
try { if (localStorage.getItem(SAVE_KEY)) $('btn-continue').classList.remove('hidden'); } catch (e) { /* ignore */ }
setInterval(() => { if (started && state.hp > 0) save(); }, 10000);

// ---------------------------------------------------------------- world population
for (let i = 0; i < 42; i++) spawnTraffic();
initPlanes(); initFlyables();
for (const [x, z, a, t] of parkedSpots) new Vehicle(t || pick(TRAFFIC_TYPES), x, z, a, 'parked');
new Vehicle('ice-cream-truck', -14, -30, 0, 'parked');
new Vehicle('sports-car', -40, -56, Math.PI / 2, 'parked');
for (let i = 0; i < 55; i++) { const sp = sidewalkPoint(); spawnPed('civ', sp.x, sp.z); }
barReset();

let paused = false;
function start(cont, free) {
  if (cont || free) load(); else { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } }
  if (free) state.mission = Math.max(state.mission, 1);
  initAudio(); started = true; $('title').classList.add('hidden');
  for (const id of ['topright', 'bottomleft', 'help', 'crosshair', 'mission', 'crew']) $(id).classList.remove('hidden');
  helpOn = settings.help && !TOUCH.on; $('help').classList.toggle('hidden', !helpOn);
  setView(cam.zoom);
  if (MISSIONS[state.mission] && !MISSIONS[state.mission].trigger && !MISSIONS[state.mission].manual) startMission(); else freeRoam();
  placeStory();
  updateHud(); save();
  setTimeout(() => { if (helpOn) { helpOn = false; $('help').classList.add('hidden'); } }, 30000);
}
function placeStory() { /* where the crew belong in free roam at this point of the story */
  if (state.taken) { /* after Mission 20 Rico and Reyes look after Lena and Maya */ const H = M13.home; if (player === BIG) setPlayer(SMALL); SMALL.pos.set(H.x + 1, 0, H.z + 2.5); COP.pos.set(H.x - 1, 0, H.z + 2.5); BIG.hidden = true; if (player !== COP) { cam.tx = player.pos.x; cam.tz = player.pos.z; } }
  if (state.ricoTaken) { /* after Mission 21 only Reyes is free; Lena and Maya hide in the old hideout */ SMALL.hidden = true; BIG.hidden = true; setPlayer(COP); COP.pos.set(HOME.out.x + 2, 0, HOME.out.z - 2); cam.tx = COP.pos.x; cam.tz = COP.pos.z; }
  if (state.exile) { /* after Mission 18 Moose and Rico live in Port Sable, Reyes stays home */ BIG.pos.set(SULLY.x + 4, 0, SULLY.z - 3); SMALL.pos.set(SULLY.x + 6, 0, SULLY.z - 3); if (player !== COP) { cam.tx = player.pos.x; cam.tz = player.pos.z; } }
}
function quitMission() { /* pause menu: walk away from a story mission you started by accident. Progress and checkpoints are kept */
  if (!mission || mission.replay) return; if (mission.contract) { abandonMission(); return; }
  const def = mission.def; abandonMission(true); if (CINE.on) CINE.skip(); fade(false); renderer.domElement.style.filter = ''; callOffCops(); state.heat = 0;
  if (fly) { try { exitPlane(); } catch (e) { /* ignore */ } }
  freeRoam(); placeStory(); updateHud(); save();
  toast('Mission quit', def.trigger || def.manual ? 'Come back to the mission marker when you are ready' : 'It will come back later in the story');
}
function setPaused(on) {
  if (!started || state.hp <= 0) return;
  paused = on; keys.clear(); mouseDown = false;
  $('pause').classList.toggle('hidden', !on);
  $('btn-restart-job').classList.toggle('hidden', !(job || callout));
  $('btn-replay').classList.toggle('hidden', !(state.mission > 0) || !!(mission && !mission.replay));
  $('btn-tour').classList.toggle('hidden', !state.mission || !!(mission || job || callout || ride || fly || CINE.on));
  $('btn-end-replay').classList.toggle('hidden', !(mission && mission.replay));
  $('btn-quit-mission').classList.toggle('hidden', !(mission && !mission.replay && (mission.contract || mission.idx > 0)));
  if (!on) { $('title').classList.add('hidden'); $('title').classList.remove('paused-sub'); }
  if (actx) { if (on) actx.suspend(); else actx.resume(); }
  if (lineAudio) { if (on) lineAudio.pause(); else if (!lineAudio.ended) lineAudio.play().catch(() => {}); }
  clock.getDelta();
}
// ---------------------------------------------------------------- main menu
function showMenu(id) {
  for (const el of document.querySelectorAll('#title .menu-list, #title .menu-panel')) el.classList.toggle('hidden', el.id !== id);
  menuSel = -1; for (const b of document.querySelectorAll('#title button.sel')) b.classList.remove('sel');
}
let menuSel = -1;
function menuBack() { if (paused) { $('title').classList.add('hidden'); $('title').classList.remove('paused-sub'); $('pause').classList.remove('hidden'); } else showMenu('menu-main'); }
function hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }
function initPlayers() { /* "Who is playing?" on the title screen */
  const me = who.list.find(p => p.id === who.cur), info = id => { try { const d = JSON.parse(localStorage.getItem(saveKeyOf(id))); return d ? (MISSIONS[d.mission] ? MISSIONS[d.mission].title : 'Story finished') : 'New player'; } catch (e) { return 'New player'; } };
  $('btn-who').firstChild.textContent = me ? me.name : 'Player 1'; let editing = null;
  const go = id => { who.cur = id; savePlayers(); try { sessionStorage.setItem('breakout-in', '1'); } catch (e) { /* ignore */ } location.reload(); };
  const ask = p => { editing = p; $('name-title').textContent = p ? 'Change name' : 'What is your name?'; $('name-in').value = p ? p.name : ''; $('name-no').classList.toggle('hidden', !who.list.length); showMenu('menu-name'); if (!TOUCH.on) $('name-in').focus(); };
  const list = () => { const box = $('who-list'); box.innerHTML = '';
    for (const p of who.list) { const r = document.createElement('div'), b = document.createElement('button'), s = document.createElement('small'), x = document.createElement('button'); r.className = 'who-row'; b.textContent = p.name; s.textContent = info(p.id); b.appendChild(s); b.classList.toggle('me', p.id === who.cur); b.onclick = () => go(p.id);
      x.className = 'who-x'; x.textContent = '\u2715'; x.title = 'Remove ' + p.name; x.onclick = () => { $('del-ask').textContent = 'Remove ' + p.name + '? Their saved progress will be lost.'; $('btn-del-yes').onclick = () => { try { localStorage.removeItem(saveKeyOf(p.id)); } catch (e) { /* ignore */ } who.list = who.list.filter(q => q !== p); if (p.id === who.cur) { if (who.list.length) who.cur = who.list[0].id; else who.cur = 0; savePlayers(); location.reload(); return; } savePlayers(); list(); showMenu('menu-who'); }; showMenu('menu-del'); };
      r.append(b, x); box.appendChild(r); }
    $('btn-who-new').classList.toggle('hidden', who.list.length >= MAX_PLAYERS); };
  const open = () => { list(); showMenu('menu-who'); };
  const done = () => { const n = $('name-in').value.replace(/\s+/g, ' ').trim().slice(0, 14); if (!n) { $('name-in').focus(); return; }
    if (editing) { editing.name = n; savePlayers(); if (editing.id === who.cur) $('btn-who').firstChild.textContent = n; open(); return; }
    if (!who.list.length) { who.list.push({ id: 0, name: n }); go(0); return; }
    const id = Math.max(...who.list.map(p => p.id)) + 1; who.list.push({ id, name: n }); go(id); };
  $('btn-who').onclick = () => { if (me) open(); else ask(null); }; $('btn-who-new').onclick = () => ask(null); $('btn-who-name').onclick = () => ask(who.list.find(p => p.id === who.cur));
  $('name-ok').onclick = done; $('name-no').onclick = open; $('btn-del-no').onclick = open; $('name-in').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); done(); } else if (e.key === 'Escape' && who.list.length) open(); });
  let inside = false; try { inside = !!sessionStorage.getItem('breakout-in'); } catch (e) { /* ignore */ }
  if (!who.list.length && !hasSave()) ask(null); else if (who.list.length > 1 && !inside) open(); /* first visit: ask the name; more than one player: ask who it is */
}
(function initMenu() {
  try { const d = JSON.parse(localStorage.getItem(SAVE_KEY)); if (d) { $('btn-continue').classList.remove('hidden'); $('save-info').textContent = (MISSIONS[d.mission] ? MISSIONS[d.mission].title : 'Free roam') + '  \u00b7  $' + (d.money || 0); } } catch (e) { /* ignore */ }
  $('btn-new').onclick = () => { if (hasSave()) showMenu('menu-confirm'); else start(false); };
  $('btn-new-yes').onclick = () => start(false);
  $('btn-continue').onclick = () => start(true);
  $('btn-free').onclick = () => start(false, true);
  for (const b of document.querySelectorAll('#title [data-panel]')) b.onclick = () => showMenu(b.dataset.panel);
  for (const b of document.querySelectorAll('#title .back')) b.onclick = menuBack;
  initPlayers();
  // settings
  const bind = (id, key, ev, get, put) => { const el = $(id); put(el, settings[key]); el.addEventListener(ev, () => { settings[key] = get(el); saveSettings(); applySettings(); }); };
  for (const [id, key] of [['set-master', 'master'], ['set-voice', 'voice'], ['set-sfx', 'sfx'], ['set-music', 'music']]) bind(id, key, 'input', el => +el.value, (el, v) => { el.value = v; });
  bind('set-drive', 'drive', 'change', el => el.value, (el, v) => { el.value = v; });
  bind('set-subs', 'subs', 'change', el => el.checked, (el, v) => { el.checked = v; });
  bind('set-help', 'help', 'change', el => el.checked, (el, v) => { el.checked = v; });
  $('set-voice').addEventListener('change', () => { const v = VO.barks.moose && VO.barks.moose.switch; if (v && v.length) playClip(pick(v).src); });
  $('set-sfx').addEventListener('change', () => { initAudio(); sfx.cash && sfx.cash(); });
  // pause menu
  $('btn-resume').onclick = () => setPaused(false);
  $('btn-restart-job').onclick = () => { setPaused(false); restartSide(); };
  $('btn-replay').onclick = () => { setPaused(false); replayMenu(); };
  $('btn-tour').onclick = () => { setPaused(false); tutMenu(); };
  $('btn-end-replay').onclick = () => { setPaused(false); abandonMission(); };
  $('btn-quit-mission').onclick = () => { setPaused(false); quitMission(); };
  const sub = id => { $('pause').classList.add('hidden'); $('title').classList.remove('hidden'); $('title').classList.add('paused-sub'); showMenu(id); };
  $('btn-p-controls').onclick = () => sub('menu-controls');
  $('btn-p-settings').onclick = () => sub('menu-settings');
  $('btn-quit').onclick = () => { save(); location.reload(); };
  // keyboard: arrows + enter on the menu, Esc goes back
  addEventListener('keydown', e => {
    const k = e.key; if (started && !paused) return;
    const list = [...document.querySelectorAll(paused && $('title').classList.contains('hidden') ? '#pause .menu-list button' : '#title .menu-list:not(.hidden) button, #title .menu-panel:not(.hidden) .back')].filter(b => !b.classList.contains('hidden'));
    if (started && paused && k === 'Escape' && !$('title').classList.contains('hidden')) { menuBack(); return; }
    if (!started && k === 'Escape') { showMenu('menu-main'); return; }
    if (!list.length) return;
    if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); menuSel = (menuSel + (k === 'ArrowDown' ? 1 : list.length - 1) + (menuSel < 0 && k === 'ArrowUp' ? 1 : 0)) % list.length; list.forEach((b, i) => b.classList.toggle('sel', i === menuSel)); }
    if (k === 'Enter' && menuSel >= 0 && list[menuSel]) { e.preventDefault(); list[menuSel].click(); }
  });
  applySettings();
})();
function applySettings() {
  applyVolume(); classicDrive = settings.drive !== 'screen';
  document.body.classList.toggle('nosubs', !settings.subs);
}
// animated crew on the title screen
const menuCvs = [...document.querySelectorAll('.menu-crew canvas')];
function drawMenuCrew() {
  const f = Math.floor(now * 10);
  for (const cv of menuCvs) {
    const im = SHEET_IMG[cv.dataset.set] && SHEET_IMG[cv.dataset.set].walk; if (!im || !im.complete || !im.width) continue;
    const cols = 12, fw = im.width / cols, fh = im.height / 8, g = cv.getContext('2d');
    g.clearRect(0, 0, 128, 128); g.drawImage(im, (f % cols) * fw, 0, fw, fh, 0, 0, 128, 128);
  }
}

// ---------------------------------------------------------------- time of day: a 24 h clock (1 real second = 1 game minute), moving sun, night lights
const MIN_PER_SEC = 1, lampPools = (() => { /* warm pools of light under every street lamp and in front of every shop door */
  const spots = lampSpots.map(([x, z, vert]) => { const near = vert ? nearRoad(x) : nearRoad(z); return vert ? [x + (x > near ? -1.3 : 1.3), z, 7] : [x, z + (z > near ? -1.3 : 1.3), 7]; });
  for (const k in SHOPS) for (const sp of SHOPS[k]) spots.push([sp.x, sp.z - 0.6, 9]);
  for (const k in PLACES) { const q = PLACES[k]; if (q && q.x != null && Math.abs(q.x) < EDGE && Math.abs(q.z) < EDGE) spots.push([q.x, q.z, 8]); }
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffc070, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const im = new THREE.InstancedMesh(geo, mat, spots.length), m = new THREE.Matrix4();
  spots.forEach(([x, z, r], i) => { m.makeScale(r * 2, 1, r * 2); m.setPosition(x, 0.07, z); im.setMatrixAt(i, m); });
  im.renderOrder = -2; im.frustumCulled = false; scene.add(im); return im;
})();
const DAY_COL = { hemiDay: new THREE.Color(0xdfe8ff), hemiNight: new THREE.Color(0x6a78b0), hemiDusk: new THREE.Color(0xffc8a0), fogDay: new THREE.Color(0xc8d8e8), fogDusk: new THREE.Color(0xe8b9a0), fogNight: new THREE.Color(0x141a2c), sunDay: new THREE.Color(0xfff0d8), sunDusk: new THREE.Color(0xffa860), headOff: new THREE.Color(0x9a9890), headOn: new THREE.Color(0xffe6b0) };
const _c = new THREE.Color();
function timeText(m) { const h = Math.floor(m / 60), mm = Math.floor(m % 60 / 5) * 5; return `${h % 12 || 12}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; }
let lastClockTxt = '';
function dayNight() {
  const t = state.clock / 60, alt = Math.sin((t - 6) / 12 * Math.PI); // sun height: 0 at 6 AM and 6 PM, 1 at noon
  const indoor = player && player.pos.x > 270 && player.pos.z > 270; /* the interiors live far out at x, z > 280 */
  const day = indoor ? 0.85 : THREE.MathUtils.smoothstep(alt, -0.28, 0.25), night = 1 - day, dusk = indoor ? 0 : Math.max(0, 1 - Math.abs(alt) / 0.3) * (alt > -0.2 ? 1 : 0);
  hemi.intensity = 0.5 + 0.3 * day; hemi.color.copy(DAY_COL.hemiNight).lerp(DAY_COL.hemiDay, day).lerp(DAY_COL.hemiDusk, dusk * 0.35);
  sun.intensity = 0.12 + 0.36 * day; sun.color.copy(DAY_COL.sunDay).lerp(DAY_COL.sunDusk, dusk * 0.6).lerp(DAY_COL.hemiNight, night);
  const sunUp = !indoor && alt > 0.02; sunSh.visible = sunUp; sunSh.castShadow = sunUp;
  if (sunUp) { /* sun travels east to west; never below ~25 degrees so shadows stay short */
    const az = (t - 6) / 12 * Math.PI, el = Math.max(0.45, Math.sin(az)), tx = cam.tx || 0, tz = cam.tz || 0;
    sunSh.position.set(tx + Math.cos(az) * 120, 300 + el * 200, tz + 50); // high sun: short shadows sunSh.target.position.set(tx, 0, tz); sunSh.target.updateMatrixWorld();
    sunSh.intensity = 0.42 * THREE.MathUtils.smoothstep(alt, 0.02, 0.25); sunSh.color.copy(DAY_COL.sunDay).lerp(DAY_COL.sunDusk, dusk * 0.7);
  }
  scene.fog.color.copy(DAY_COL.fogNight).lerp(DAY_COL.fogDay, day).lerp(DAY_COL.fogDusk, dusk * 0.6);
  if (scene.background && scene.background.isColor) scene.background.copy(scene.fog.color); else scene.background = scene.fog.color.clone();
  const glow = indoor ? 0 : THREE.MathUtils.smoothstep(night, 0.35, 0.85); // lights come on at dusk
  for (const M of nightMats) M.emissiveIntensity = M.transparent ? 0 : glow * 0.85;
  lampPools.material.opacity = glow * 0.55; beamMat.opacity = glow * 0.65;
  if (lampHeads) lampHeads.material.color.copy(DAY_COL.headOff).lerp(DAY_COL.headOn, glow);
  SPR_TINT.setScalar(1).lerp(_c.setRGB(0.62, 0.66, 0.85), night * 0.9);
  { const U = waterMat.uniforms, fx = CINE.on ? CINE.camera.position.x : cam.tx || 0, fz = CINE.on ? CINE.camera.position.z : cam.tz || 0; U.uT.value = now; U.uDay.value = day;
    waveMesh.position.x = Math.round(fx / 3) * 3; waveMesh.position.z = Math.round(fz / 3) * 3;
    if (sunUp) { U.uSunDir.value.copy(sunSh.position).sub(sunSh.target.position).normalize(); U.uSunI.value = 0.6 + 0.4 * day; } else { U.uSunDir.value.set(-0.3, 0.6, -0.5).normalize(); U.uSunI.value = 0.18; }
    U.uSky.value.copy(DAY_COL.hemiNight).lerp(_c.setHex(0xb8d4f4), day).lerp(_c.setHex(0xffc49a), dusk * 0.5); }
  const txt = timeText(state.clock); if (txt !== lastClockTxt) { lastClockTxt = txt; const el = $('clock'); if (el) el.textContent = txt; }
}
// ---------------------------------------------------------------- cutscenes (js/cine.js)
let cineHidden = [], cinePR = 1;
const CINE = window.makeCine(THREE, scene, renderer, {
  begin(def) { preVoice(def.steps.filter(s => s.s).map(s => s.s)); document.body.classList.add('cine'); cinePR = renderer.getPixelRatio(); renderer.setPixelRatio(Math.min(cinePR, 1) * 0.62); /* softer on purpose, and cheap on phones */
    cineHidden = []; for (const q of [...peds, ...crew]) if (q.sprite.visible) { q.setVisible(false); cineHidden.push(q); } keys.clear(); mouseDown = false; subQ = []; subT = 0; nextSub();
    if (def.at) { cam.tx = def.at.x; cam.tz = def.at.z; } for (const v of def.hideCars || []) v.model.visible = false; },
  end() { document.body.classList.remove('cine'); renderer.setPixelRatio(cinePR); for (const q of cineHidden) if (!q.hidden && (q.car == null || q.car.isBike)) q.setVisible(true); cineHidden = []; for (const v of vehicles) v.model.visible = true; },
  blocked: (ax, az, bx, bz) => segBlocked(ax, az, bx, bz), say: l => say(l), subsBusy: () => subT > 0 || subQ.length > 0, clearSubs: () => { subQ = []; subT = 0; nextSub(); if (lineAudio) lineAudio.pause(); }, sfx: k => sfx[k] && sfx[k](),
});
function cinema(def, done) { CINE.play(def, done); }
/* cineSay: a story conversation as a cutscene. The people who are really standing there are cast in 3D at
   their own spots, and their gestures and faces come from what they say. Falls back to plain subtitles when
   the scene happens in a car or nobody who speaks is nearby. */
let cinePending = null;
function cineSay(lines, opt = {}) { if (cinePending) { cinePending.lines.push(...lines); return; } cinePending = { lines: [...lines], opt }; }
function cine3dLook(q) {
  if (q === BIG) return BIG.look === LOOKS.moosevet ? 'moosevet' : 'moose'; if (q === SMALL) return SMALL.look === LOOKS.ricoyoung ? 'ricoyoung' : 'rico'; if (q === COP) return q.look === LOOKS.hood ? 'reyesplain' : 'reyes'; if (q.look === LOOKS.sully) return 'sully'; if (q.look === LOOKS.crooked) return 'crooked';
  const L = q.look; if (L === LOOKS.kane) return 'kane'; if (L === LOOKS.viper) return 'viper'; if (LOOKS.vipers.includes(L)) return 'vipers'; if (L === LOOKS.lord) return 'lord'; if (L === LOOKS.dex) return 'dex';
  if (L === LOOKS.kade) return 'kade'; if (L === LOOKS.nico) return 'nico'; if (LOOKS.wardens.includes(L)) return 'warden'; if (L === LOOKS.guard) return 'guard'; if (L === LOOKS.marlow) return 'marlow'; if (LOOKS.gang.includes(L)) return 'suspect';
  if (LOOKS.cop.includes(L)) return q.name === 'Officer Tate' ? 'tate' : 'cop'; return LOOKS.civ.indexOf(L) % 2 ? 'civb' : 'civa';
}
function cineFind(name, near) {
  const alive = q => q && !q.down && !q.hidden && !(q.car && !q.car.isBike) && dist2(q.pos, near) < 13;
  if (name === 'Moose') return alive(BIG) ? BIG : null; if (name === 'Rico') return alive(SMALL) ? SMALL : null; if (name === 'Officer Reyes') return alive(COP) ? COP : null;
  const by = f => { let b = null, bd = 1e9; for (const q of peds) if (alive(q) && f(q)) { const d = dist2(q.pos, near); if (d < bd) { bd = d; b = q; } } return b; };
  if (/Cross/.test(name)) return by(q => q.look === LOOKS.kane);
  if (name === 'Voss' || name === 'Viper') return by(q => q.name === 'Voss') || by(q => q.look === LOOKS.viper) || by(q => LOOKS.vipers.includes(q.look));
  if (name === 'Police') return by(q => q.role === 'cop' && q.look !== LOOKS.kane);
  if (name === 'Warden') return by(q => q.name === 'Warden') || by(q => LOOKS.wardens.includes(q.look));
  if (name === 'Guard') return by(q => q.look === LOOKS.guard);
  return by(q => q.name === name);
}
const HOSTILE = /Cross|Viper|Voss|Police|Guard|Salazar/;
function cineMood(name, t) { /* pick a face and a gesture from the words */
  const x = t.toLowerCase(), hostile = HOSTILE.test(name);
  if (/\(phone\)/.test(x)) return ['neutral', 'phone'];
  if (/^\s*\(?(clapping)/.test(x)) return ['smirk', 'cheer'];
  if (/what the|\.\.\.\?|you actually|really\?|wait/.test(x)) return ['surprised', 'talk'];
  if (/ha!|haha|\bhah\b|laugh/.test(x)) return ['laugh', 'talk'];
  if (/sorry|fifteen years|never committed|took my|lost|nothing personal/.test(x)) return [hostile ? 'smirk' : 'sad', 'talk'];
  if (/thank|good\.|nice|glad|friend|not bad|welcome/.test(x)) return ['happy', 'talk'];
  if (/there he is|there\.|that's him|over here|look|black car|green sports car/.test(x)) return ['determined', 'point'];
  if (/no idea|who knows|how\?|why\?/.test(x)) return ['worried', 'shrug'];
  if (/!/.test(t)) return [hostile ? 'angry' : 'determined', hostile ? 'angry' : 'talk'];
  if (/\?$/.test(t.trim())) return ['worried', 'talk'];
  return [hostile ? 'smirk' : 'neutral', 'talk'];
}
function cineStartPending() {
  const P = cinePending; cinePending = null; const lines = P.lines, opt = P.opt;
  const near = (opt.at ? new THREE.Vector3(opt.at.x, 0, opt.at.z) : story.camFocus && story.camFocus.pos ? story.camFocus.pos.clone() : player.pos.clone()), spk = [], walkers = []; const withPlayer = !player.car && dist2(player.pos, near) < 13; let ok = state.hp > 0;
  const nameOf = l => { const m = /^<b>([^<]*):<\/b>/.exec(l); return m ? m[1] : null; };
  const cast = {}, ids = new Map(); let n = 0;
  const add = q => { if (ids.has(q) || n >= 6) return; const id = 'a' + (n++); ids.set(q, id); cast[id] = { look: cine3dLook(q), x: q.pos.x, z: q.pos.z, ang: q.angle, anim: q.down ? 'down' : 'idle' }; if (q.state === 'goto' && q.goal && !q.down) walkers.push([q, id, q.goal.x, q.goal.z]); };
  if (ok) { if (withPlayer && !opt.noCrew) add(player); for (const l of lines) { const nm = nameOf(l); const q = nm && cineFind(nm, near); if (q) { add(q); spk.push(nm); } } }
  if (!ok || !spk.some(nm => nm !== player.name || lines.some(l => /\(phone\)|\(radio\)/.test(l)))) { say(lines); if (opt.done) opt.done(); return; }
  for (const q of [...(opt.noCrew ? [] : crew), ...peds]) if (q !== player && !ids.has(q) && !q.down && !q.hidden && !(q.car && !q.car.isBike) && dist2(q.pos, near) < 6 && (crew.includes(q) || q.name || q.role === 'vee')) add(q);
  { let cx = 0, cz = 0; for (const id in cast) { cx += cast[id].x; cz += cast[id].z; } cx /= n; cz /= n; /* everyone turns to the group */
    for (const id in cast) { const c = cast[id]; if (c.anim !== 'down' && Math.hypot(cx - c.x, cz - c.z) > 0.3) c.ang = Math.atan2(cx - c.x, cz - c.z); } }
  const who = {}; for (const [q, id] of ids) if (q.name) who[q.name] = id;
  for (const l of lines) { const nm = nameOf(l); const q = nm && cineFind(nm, near); if (q && ids.has(q)) who[nm] = ids.get(q); }
  const pid = ids.get(player) || Object.values(ids)[0], steps = [{ shot: 'wide', d: 1.0, m: walkers.length ? Object.fromEntries(walkers.map(w => [w[1], [w[2], w[3]]])) : undefined }]; let lastId = null;
  for (const l of lines) {
    const nm = nameOf(l), id = nm && who[nm], t = l.replace(/<[^>]+>/g, ''), [f, a] = cineMood(nm || '', t), st = { s: l };
    if (!id) { if (/\(phone\)/.test(t) || /\(radio\)/.test(t)) { st.a = { [pid]: 'phone' }; st.on = pid; st.shot = 'close'; } else { st.shot = 'wide'; } }
    else { st.a = { [id]: id === pid && /\(phone\)|\(radio\)/.test(t) ? 'phone' : a }; st.f = { [id]: f };
      const other = lastId && lastId !== id ? lastId : Object.keys(cast).find(k => k !== id); if (other) { st.l = { [id]: other, [other]: id }; st.to = other; }
      if (a === 'point' || a === 'angry') st.shot = 'low'; }
    lastId = id || lastId; steps.push(st);
  }
  if (opt.end) steps.push(...opt.end); steps.push({ shot: 'two', d: 0.8 });
  CINE.play({ at: { x: near.x, z: near.z }, who, cast, steps, wideAng: player.angle + Math.PI * 0.75, main: pid }, sk => { for (const [q, , gx, gz] of walkers) if (peds.includes(q) || crew.includes(q)) { q.pos.set(gx, 0, gz); } if (opt.done) opt.done(sk); });
}
function cineTick(dt) { now += dt; wakeTick(dt); for (const q of peds) if (q.sprite.visible) { q.setVisible(false); if (!cineHidden.includes(q)) cineHidden.push(q); } for (const q of crew) if (q.sprite.visible) { q.setVisible(false); if (!cineHidden.includes(q)) cineHidden.push(q); } CINE.update(dt); if (subT > 0) { subT -= dt; if (subT <= 0) nextSub(); } if (bigT > 0) { bigT -= dt; $('big').classList.toggle('hidden', bigT <= 0); }
  for (let i = particles.length - 1; i >= 0; i--) { const q = particles[i]; q.t += dt; if (q.t > q.life) { scene.remove(q.s); particles.splice(i, 1); } } }
// ---------------------------------------------------------------- music: which song fits this moment (js/music.js plays it)
const HERO_SONG = { moose: 'moose', rico: 'rico', reyes: 'reyes' }, HERO_STATION = { moose: 0, rico: 3, reyes: 4 }; /* everybody has his own theme, and his own favorite station until you change it */
const MISSION_SONG = { 'Mission 11': 'happy', 'Mission 13': 'sad', 'Mission 20': 'suspense', 'Mission 21': 'suspense', 'Mission 22': 'suspense', 'Mission 23': 'suspense', 'Mission 24': 'suspense' }; /* quiet moments of these missions; the others use 'plan' */
let musShopT = 0, musSting = null, musStingT = 0, musSit = null, musSitT = 0, musLookT = 0, radioCar = null, radioForce = false, radioHints = 0; const radioIdx = {};
const musicVol = () => muted ? 0 : settings.master / 100 * settings.music / 100;
function musicSting(name) { if (!window.Music || !musicVol()) return false; musSting = name; musStingT = name === 'win' ? 6 : name === 'buy' ? 3.2 : 5; Music.restart(name); return true; }
function musicSituation() { /* what is going on around the player right now; null = nothing special */
  const at = player.car ? player.car.pos : player.pos, st = stars();
  if (viperSquad && viperSquad.state === 'out') return 'fight'; if (viperSquad && viperSquad.state === 'hunt' && viperSquad.car && dist2(viperSquad.car.pos, at) < 70) return 'panic';
  for (const g of peds) if (g.state === 'hostile' && !g.down && dist2(g.pos, at) < 26) return player.car ? 'panic' : 'fight';
  if (st >= 2 || (st && seen)) return 'panic'; if (st) return 'suspense';
  if (callout) return /chase|catch|stop|run/i.test(callout.obj || '') ? 'panic' : 'suspense';
  const m = mission; if (!m) return fly ? 'fly' : null;
  const o = (m.obj || '').replace(/<[^>]+>/g, '');
  if (/\b(sneak|crouch|hide\b|stay out of|sight cone|from behind|without being seen|don't be seen|not too close|follow (his|him|her|them|voss|cross)\b|watch\b|listen|van is)/i.test(o)) return 'suspense';
  if (/^run\b|\b(chase|catch|hurry|outrun|spotted)\b/i.test(o)) return 'panic';
  if (/\b(beat|fight|knock (him|them|out)|defend|hold them|wave \d|take (down|out)|riot)\b/i.test(o)) return 'fight';
  if (/\b(lose the|escape|run!|get away|get out (of|through)|verdict|seconds|on your tail|keep up|ram the|get back in the (getaway|van)|stop the armored)/i.test(o)) return 'panic';
  if (fly) return 'fly'; return MISSION_SONG[m.def.title.split(':')[0]] || 'plan';
}
const radioOf = c => { const v = (settings.radio || {})[charKey(c)]; return v == null || v < 0 ? HERO_STATION[charKey(c)] : v; };
const radioSongOf = i => Music.STATIONS[i].songs[(radioIdx[i] || 0) % Music.STATIONS[i].songs.length];
function radioToast() { const i = radioOf(player); if (settings.radioMute) return toast('Radio off', 'O: turn it on'); toast(Music.STATIONS[i].name, `"${radioSongOf(i)[1]}"` + (radioHints++ < 4 ? '<br>N: next station &middot; U: next song &middot; O: radio off' : '')); }
function radioStation() {
  if (!window.Music || !player.car || fly) return; const n = Music.STATIONS.length; const i = (radioOf(player) + 1) % n; settings.radioMute = false;
  settings.radio = Object.assign({}, settings.radio, { [charKey(player)]: i }); saveSettings(); radioForce = true; initAudio(); noiseSound(0.22, 3500, 0.12); Music.tuneIn(radioSongOf(i)[0]); radioToast();
}
function radioMute() { /* O: only the radio goes quiet; the music of a chase or a fight still plays */ if (!window.Music || !player.car || fly) return; settings.radioMute = !settings.radioMute; saveSettings(); radioForce = !settings.radioMute; radioToast(); }
function radioSong() { if (!window.Music || !player.car || fly) return; const i = radioOf(player); settings.radioMute = false; saveSettings(); radioIdx[i] = (radioIdx[i] || 0) + 1; radioForce = true; Music.restart(radioSongOf(i)[0]); radioToast(); }
function musicWant(dt) {
  if (!started) return 'title';
  if (CINE.on) return Music.sceneSong(CINE.state); if (cinePending) return Music.now;
  if (musSting) { musStingT -= dt; if (musStingT > 0) return musSting; musSting = null; }
  if (uiMenu && /^(THREADS|WHEELS|CUSTOMIZE)/.test(uiMenu.title || '')) musShopT = 0.6; else if (uiMenu && musShopT > 0) musShopT = 0.6; else musShopT -= dt; /* the "buy it?" question belongs to the shop too */
  if (musShopT > 0) return 'shop'; if (atBar()) return null; /* the Anchor has its own jukebox */
  if (state.hp <= 0) return 'lose' === Music.now ? 'lose' : null;
  if (player.car !== radioCar) { const was = radioCar; radioCar = player.car; radioForce = false; if (radioCar && !was) { const i = radioOf(player); radioIdx[i] = Math.floor(Math.random() * 2); Music.tuneIn(radioSongOf(i)[0]); if (!mission && !settings.radioMute) radioToast(); } }
  musLookT -= dt; musSitT -= dt; if (musLookT <= 0) { musLookT = 0.3; const q = musicSituation(); if (q !== musSit) { const hot = musSit === 'fight' || musSit === 'panic'; if (musSitT <= 0 || !hot || q === 'fight') { musSit = q; musSitT = q === 'fight' || q === 'panic' ? 5 : 0; } } else if (q === 'fight' || q === 'panic') musSitT = 5; } /* a fight song does not stop the second the last man falls */
  if (player.car && !fly) { const i = radioOf(player), calm = !musSit || musSit === 'plan' || musSit === 'happy'; if (calm || radioForce) return settings.radioMute ? null : radioSongOf(i)[0]; }
  return musSit || (inPS(player.pos) ? 'island' : HERO_SONG[charKey(player)]);
}
let musLast = 0;
function musicTick() {
  if (!window.Music) return; const t = performance.now(), dt = Math.min(0.25, (t - musLast) / 1000); musLast = t; /* real time, so fades last the same on a slow computer */ const want = started && paused ? 'pause' : musicWant(dt); /* the pause menu has its own song */
  Music.tick(dt, want, musicVol(), started && !paused && subT > 0);
  $('music-hint').classList.toggle('hidden', started || !Music.waiting); /* browsers keep quiet until the first click or key */
}
if (window.Music) Music.onEnd = name => { const i = Music.STATIONS.findIndex(q => q.songs.some(x => x[0] === name)); if (i < 0) return; radioIdx[i] = (radioIdx[i] || 0) + 1; Music.restart(radioSongOf(i)[0]); if (player && player.car && !mission && !CINE.on) radioToast(); }; /* the station plays its next song */
// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
function touchInfo() { /* what the phone buttons need to know */
  const v = player.car, W = WEAPONS[state.cur] || WEAPONS.fists;
  return { started, paused, menu: !!uiMenu, cine: CINE.on, map: bigMap, chute: !!chute, cop: isCop(), crouch: crouching, gun: !W.melee, guns: W_ORDER.filter(w => state.weapons[w]).length,
    mode: mission && mission.phase === 'van' && mission.sw != null ? 'slam' : fly ? 'plane' : v ? 'car' : 'foot', gunner: !!(v && gunner()), nos: !$('nos-bar').classList.contains('hidden'), pedals: classicDrive && !!v && v.driverSeat === player, boat: !!(v && v.boat) };
}
/* phones: watch the frame rate and step the picture quality down until it runs smoothly */
const QUAL = [[1.5, 1], [1.25, 1], [1, 1], [1, 0], [0.8, 0]]; let qual = 0, qN = 0, qT = 0, frameNo = 0;
function setQual(i) { qual = i; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUAL[i][0])); const s = !!QUAL[i][1]; if (renderer.shadowMap.enabled !== s) { renderer.shadowMap.enabled = s; scene.traverse(o => { if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.needsUpdate = true; }); } }
function phoneQuality(raw) {
  renderer.shadowMap.needsUpdate = frameNo++ % 2 === 0; if (raw > 0.4 || CINE.on || !started || paused || uiMenu) { qN = qT = 0; return; }
  qN++; qT += raw; if (qT < 3) return; const fps = qN / qT; qN = qT = 0; if (fps < 32 && qual < QUAL.length - 1) setQual(qual + 1);
}
if (PHONE) { renderer.shadowMap.autoUpdate = false; cam.zoom = 15; cam.carZoom = 28; }
renderer.domElement.addEventListener('webglcontextlost', () => { if (window.WEB) location.reload(); }); /* a phone that ran out of memory: start again from the last save */
function frame() {
  const raw = clock.getDelta(), dt = Math.min(raw, 0.05); if (PHONE) phoneQuality(raw); musicTick();
  if (started) { if (!paused && !uiMenu) { const c0 = CINE.on || !!cinePending; update(dt); if (!c0 && !CINE.on) drawMaps(); }
    else if (uiMenu && !paused) barLife(dt);
    if (started && uiMenu && uiMenu.view) { const V = uiMenu.view, f = Math.min(1, dt * 5); cam.tx += (V.x - cam.tx) * f; cam.tz += (V.z - cam.tz) * f;
      const cp = Math.cos(cam.pitch); camera.position.set(cam.tx + Math.sin(cam.yaw) * cp * 400, Math.sin(cam.pitch) * 400, cam.tz + Math.cos(cam.yaw) * cp * 400); camera.lookAt(cam.tx, 0, cam.tz);
      if (V.car && vehicles.includes(V.car)) { if (!V.still) V.car.angle += dt * 0.7; V.car.render(); } } }
  else {
    drawMenuCrew();
    now += dt; cam.tx = Math.sin(now * 0.05) * 60; cam.tz = Math.cos(now * 0.05) * 60; if (viewSize !== 110) setView(110);
    for (const v of [...vehicles]) { if (v.mode === 'traffic') laneDrive(v, dt); v.render(); }
    for (const p of [...peds]) updatePed(p, dt, false);
    { const cp = Math.cos(cam.pitch); camera.position.set(cam.tx + Math.sin(cam.yaw) * cp * 400, Math.sin(cam.pitch) * 400, cam.tz + Math.cos(cam.yaw) * cp * 400); camera.lookAt(cam.tx, 0, cam.tz); }
  }
  dayNight();
  renderer.render(scene, CINE.on ? CINE.camera : fly ? flyCam : camera);
  requestAnimationFrame(frame);
}
window.__game = { touchInfo, setPaused, setQual, get qual() { return qual; }, renderer, M6_HIDE, M6_WALK, segBlocked, Vehicle, musicWant, musicSituation, musicSting, settings, pass, setPlayer, nextStep, tutorial, tutMenu, shopOpen, closedShop, doorRings, mapBase, get crouching() { return crouching; }, WP, wpOf, setWaypoint, get gps() { return gps; }, rowIn, fireCore, ISLE, psLife, PS, enterExit, get chute() { return chute; }, get ghostPlane() { return ghostPlane; }, damageCar, startContract, CONTRACTS, SULLY, placePrompt, get stars() { return stars(); }, get fly() { return fly; }, tryBoardPlane, exitPlane, flyables, clouds, M13, AIRPORT, get flight() { return flight; }, get jetPlane() { return jetPlane; }, jetFly, jetReset, planes, get subsBusy() { return subT > 0 || subQ.length > 0; }, areaName, cineSay, valetSeat, tailMeter, Vehicle_: Vehicle, applyDecal, callMyCar, get valet() { return valet; }, modsOf, SHIP, onShip, m12Alarm: (m, w) => m12Alarm(m, w), segBlocked, get cinePending() { return cinePending; }, licResult: m => licResult(m), m10Talk: m => m10Talk(m), CINE, cinema, cineTick, MARINA, PIER, LIC_STAGES, waterClamp, get marinaBoat() { return marinaBoat; }, payrollMenu, bribeLook, bribeChance, M10, jobPass: () => jobPass(), BOSS_JOBS, KADE, explode, startMission: i => startMission(i), gangCall, startGangJob, get allies() { return allies; }, GANG_JOBS, set gangCd(v) { gangCd = v; }, phoneCall, get phone() { return phone; }, get playerFoe() { return playerFoe; }, dayNight, timeText, sunSh, nightMats, gunMenu, garageMenu, spawnPed: (...a) => spawnPed(...a), get homeOut() { return homeOut; }, get viperSquad() { return viperSquad; }, set viperCd(x) { viperCd = x; }, get viperCd() { return viperCd; }, vipersTick, viperEnd, pass_: () => pass(), replayMenu, replayMission, abandonMission, callCrew, numKey, BAR, barIn, FACTORY, FACT, factIn, DOCK, get checkpoint() { return checkpoint; }, set checkpoint(v) { checkpoint = v; }, customMenu, get previewV() { return previewV; }, spawnOwnCar, CAR_SPOTS, carShopMenu, respawnAt, PLACES, SHOPS, HOME, homeIn, placeAction, placePrompt, get uiMenu() { return uiMenu; }, menuPick, closeMenu, OUTFITS, validChase, save, get ride_() { return ride; }, hurtPed, BANK, bankIn, voByText, plainText, restartSide, settings, setPaused, get paused() { return paused; }, autoTarget, get lockT() { return lockT; }, get driftAmt() { return driftAmt; }, get ride() { return ride; }, callRide, rideTo, get job() { return job; }, startJob, JOBS, get callout() { return callout; }, startCallout, tryArrest, hurt: hurtPlayer, state, get player() { return player; }, crew, story, switchTo, MISSIONS_: () => MISSIONS, peds, vehicles, cam, update, start, enterExit, tryFire, keys, pickups, MISSIONS, get mission() { return mission; }, stars, scene, camera, renderer, setMouse: v => { mouseDown = v; } };
if (TOUCH.boot) TOUCH.boot();
frame();
})();
