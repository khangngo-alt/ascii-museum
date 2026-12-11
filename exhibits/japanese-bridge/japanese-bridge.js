/*
 * Water Lilies and Japanese Bridge (Claude Monet, 1899), redrawn in animated ASCII.
 *
 * Monet's garden at Giverny: an arched green footbridge, a wall of foliage, and a
 * pond of lilies below. Like Impression, Sunrise nothing is outlined: every cell is
 * a dab of color and the characters are brush marks.
 *
 * Build-up: foliage wash -> pond -> the bridge is laid plank by plank -> lilies open.
 * Then the leaves sway, dappled light drifts across the pond and the lilies bob.
 * Tap or drag across the water to send ripples out; the lilies ride them.
 * Three frogs hop between pads and flick their tongues at flies. Tap a frog and it
 * hops away; tap the water and a fly lands there, and the nearest frog comes for it.
 */

const canvas = document.getElementById('art');
const ctx = canvas.getContext('2d', { alpha: false });
const W = canvas.width, H = canvas.height;
const COLS = 114, ROWS = 80, N = COLS * ROWS;
const CW = W / COLS, CH = H / ROWS;
const ASPECT = W / H;

// ---------- helpers ----------
const clamp = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
function rnd(a, b) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul((b | 0) + 0x165667b1, 0x61c88647);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

const U = new Float32Array(N), V = new Float32Array(N), PX = new Float32Array(N), PY = new Float32Array(N);
const NZ = new Float32Array(N), NZ2 = new Float32Array(N);   // fixed per-cell randomness
for (let i = 0; i < N; i++) {
  PX[i] = ((i % COLS) + 0.5) * CW; PY[i] = (Math.floor(i / COLS) + 0.5) * CH;
  U[i] = PX[i] / W; V[i] = PY[i] / H; NZ[i] = rnd(i, 3); NZ2[i] = rnd(i, 8);
}
const cellAt = (u, v) => {
  const x = Math.floor(u * COLS), y = Math.floor(v * ROWS);
  return x < 0 || y < 0 || x >= COLS || y >= ROWS ? -1 : y * COLS + x;
};

// ---------- colors ----------
const LEAF = ['#1f4a2a', '#2f6a35', '#4a8a3a', '#78a844', '#a8c456', '#d2d878'].map(hex);
const C = {
  violet: hex('#4c5f92'), flower: hex('#d8789e'), flowerWhite: hex('#f6ecdc'), yellow: hex('#f2d45a'),
  bridgeDark: hex('#24573a'), bridgeMid: hex('#3d8a52'), bridgeLight: hex('#7fc080'),
  waterTeal: hex('#2f7a72'), waterDeep: hex('#1b4a48'), waterSky: hex('#7a86c0'), waterGreen: hex('#3c8a52'),
  pad: hex('#4f9a3e'), padDark: hex('#2c6a34'), padLight: hex('#9acc58'),
  ring: hex('#e8f4e0'),
};

// ---------- composition ----------
const WL = 0.63;                                   // where the arch meets the pond
const deckAt = (u) => { const x = (u - 0.5) / 0.47; return Math.abs(x) > 1 ? null : 0.6 - 0.17 * (1 - x * x); };

// 0 none, 1 rail, 2 post, 3 deck (plank lines), 4 deck underside
function bridgeCode(u, v) {
  const d = deckAt(u);
  if (d === null) return 0;
  if (Math.abs(v - (d - 0.092)) < 0.008) return 1;                 // top rail
  if (Math.abs(v - (d - 0.048)) < 0.005) return 1;                 // mid rail
  if (v > d - 0.092 && v < d - 0.01 && (u / 0.052) % 1 < 0.13) return 2; // posts
  if (v >= d - 0.012 && v < d + 0.012) return 3;                    // deck
  if (v >= d + 0.012 && v < d + 0.03) return 4;                     // underside
  return 0;
}

// foliage fills everything above the deck, and bushes crowd both ends of the pond
function isFoliage(u, v) {
  const d = deckAt(u);
  if (d === null) return v < 0.72 + 0.035 * Math.sin(u * 37) + 0.02 * Math.sin(u * 91);
  if (v < d + 0.03) return true;
  return false;
}

// ---------- the lilies ----------
const LILIES = [];
for (let k = 0; k < 34; k++) {
  const v = 0.69 + 0.28 * Math.pow(rnd(k, 2), 0.9), depth = (v - 0.66) / 0.34;
  LILIES.push({
    u: 0.05 + 0.9 * rnd(k, 1), v, ru: 0.022 + 0.04 * depth * (0.6 + 0.5 * rnd(k, 3)),
    flower: rnd(k, 4) > 0.5, white: rnd(k, 5) > 0.7, bloom: 7.5 + 4 * rnd(k, 6), notch: rnd(k, 7) * 6.28, seed: k,
  });
}

// ---------- ripples (tap or drag across the water) ----------
const rings = [];
function addRing(e) {
  const r = canvas.getBoundingClientRect();
  const u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
  if (e.type === 'pointerdown' && tapFrog(u, v)) return;   // tapping a frog sends it hopping
  if (v < WL - 0.04) return;
  rings.push({ t: T, u, v });
  if (rings.length > 9) rings.shift();
  if (e.type === 'pointerdown') spawnFly(u, v);              // ...and a fly lands where you tapped
}
let lastDrag = 0;
canvas.addEventListener('pointerdown', addRing);
canvas.addEventListener('pointermove', (e) => { if (T - lastDrag > 0.4 && (e.buttons || e.pointerType === 'mouse')) { lastDrag = T; addRing(e); } });
function ringAt(u, v) {            // how strongly ripples are passing this spot (0..1)
  let k = 0;
  for (const g of rings) {
    const age = T - g.t; if (age > 3.2) continue;
    const dist = Math.hypot((u - g.u) * W, (v - g.v) * H / 0.42) / W;
    k = Math.max(k, Math.exp(-(((dist - age * 0.22) / 0.014) ** 2)) * (1 - age / 3.2));
  }
  return k;
}

// ---------- per frame ----------
const colors = new Array(N), forced = new Array(N), glow = new Float32Array(N);
let T = 0;
const STAGE = { leaves: 0, pond: 2.2, bridge: 4.4, lilies: 7.5 };
const FINISHED = 12;
const LEAF_MARKS = ['%', '&', '*', '"', '#', '+', ':', '%'];


// ---------- frogs and flies ----------
const frogs = [], flies = [];
const ELIG = LILIES.filter((L) => L.ru > 0.03);          // pads big enough to sit on
const FROG = { s: 0.034, hop: 0.75, tongue: 0.5, reach: 0.13 };
const dist = (au, av, bu, bv) => Math.hypot((au - bu) * ASPECT, av - bv);
const padPos = (L) => ({
  u: L.u + 0.004 * Math.sin(T * 0.6 + L.seed * 2),
  v: L.v + 0.004 * Math.sin(T * 1.3 + L.seed) - ringAt(L.u, L.v) * 0.012 - L.ru * 0.12,
});
const flyPos = (f) => ({
  u: f.u + 0.012 * Math.sin(T * 4 + f.seed * 9) + 0.01 * Math.sin(T * 2.3 + f.seed * 4),
  v: f.v + 0.008 * Math.cos(T * 5 + f.seed * 5) + 0.006 * Math.sin(T * 1.7 + f.seed),
});
const busy = (L) => frogs.some((f) => f.pad === L || f.target === L);
function freePadsNear(u, v, maxD, except) {
  return ELIG.filter((L) => L !== except && !busy(L) && dist(L.u, L.v, u, v) < maxD);
}
function spawnFly(u, v) {
  if (T < 10) return;
  flies.push({ u, v: Math.max(0.58, v), seed: Math.random() * 10, claim: -1 });
  if (flies.length > 8) flies.shift();
}
function startHop(f, L) {
  const from = padPos(f.pad);
  f.from = from; f.target = L; f.state = 'hop'; f.t0 = T;
  f.dir = Math.sign(L.u - from.u) || f.dir;
}
function tapFrog(u, v) {                                  // returns true if a frog was hit
  for (const f of frogs) {
    const p = f.state === 'hop' ? f.cur : padPos(f.pad);
    if (!p || dist(u, v, p.u, p.v) > 0.055) continue;
    if (f.state === 'sit') {
      const opts = freePadsNear(p.u, p.v, 0.4, f.pad);
      if (opts.length) startHop(f, opts[Math.floor(Math.random() * opts.length)]);
    }
    return true;
  }
  return false;
}
let nextFly = 0;
function updateFrogs() {
  if (T < 10) return;
  if (!frogs.length) {                                   // three frogs, one per third of the pond
    [0.28, 0.55, 0.8].forEach((x, k) => {
      const L = ELIG.filter((p) => !busy(p)).sort((a, b) => Math.abs(a.u - x) - Math.abs(b.u - x))[0];
      if (L) frogs.push({ pad: L, state: 'sit', t0: 0, next: T + 1 + k * 1.3, dir: k % 2 ? -1 : 1, from: null, target: null, fly: null, cur: null });
    });
  }
  if (flies.length < 4 && T > nextFly) {                 // a fly turns up over some pad now and then
    const L = ELIG[Math.floor(Math.random() * ELIG.length)];
    if (L) spawnFly(L.u + (Math.random() - 0.5) * 0.16, L.v - 0.03 - Math.random() * 0.04);
    nextFly = T + 2 + Math.random() * 3;
  }
  frogs.forEach((f, k) => {
    if (f.state === 'sit' && T >= f.next) {
      const me = padPos(f.pad);
      const mine = flies.filter((fl) => fl.claim < 0 || fl.claim === k)
        .sort((a, b) => dist(a.u, a.v, me.u, me.v) - dist(b.u, b.v, me.u, me.v))[0];
      const d = mine ? dist(mine.u, mine.v, me.u, me.v) : 9;
      if (mine && d < FROG.reach) {                       // close enough: flick the tongue
        mine.claim = k; f.fly = mine; f.state = 'tongue'; f.t0 = T;
        f.dir = Math.sign(mine.u - me.u) || f.dir;
      } else if (mine && d < 0.6) {                      // hop to the pad nearest the fly
        const opts = freePadsNear(mine.u, mine.v, 0.3, f.pad).sort((a, b) => dist(a.u, a.v, mine.u, mine.v) - dist(b.u, b.v, mine.u, mine.v));
        mine.claim = k;
        if (opts.length && dist(opts[0].u, opts[0].v, mine.u, mine.v) < d) startHop(f, opts[0]);
        else { mine.claim = -1; f.next = T + 1.5; }
      } else {                                            // nothing to eat: wander to a neighbouring pad
        const opts = freePadsNear(me.u, me.v, 0.3, f.pad);
        if (opts.length) startHop(f, opts[Math.floor(Math.random() * opts.length)]); else f.next = T + 1;
      }
    }
    if (f.state === 'hop') {
      const q = (T - f.t0) / FROG.hop, to = padPos(f.target);
      if (q >= 1) {
        f.pad = f.target; f.target = null; f.state = 'sit'; f.next = T + 0.5 + Math.random() * 2.5; f.cur = null;
        rings.push({ t: T, u: to.u, v: to.v + 0.02 }); if (rings.length > 9) rings.shift();
      } else {
        const e = ease(q);
        f.cur = { u: f.from.u + (to.u - f.from.u) * e, v: f.from.v + (to.v - f.from.v) * e - 0.075 * Math.sin(Math.PI * q), air: Math.sin(Math.PI * q) };
      }
    }
    if (f.state === 'tongue') {
      const q = (T - f.t0) / FROG.tongue;
      if (q > 0.45 && f.fly) { const at = flies.indexOf(f.fly); if (at >= 0) flies.splice(at, 1); f.fly = null; f.ate = (f.ate || 0) + 1; }
      if (q >= 1) { f.state = 'sit'; f.next = T + 1.5 + Math.random() * 2.5; }
    }
  });
}

// draw an ellipse of cells; fn(cellIndex, e, du, dv) decides what each cell looks like
function blob(cu, cv, ru, rv, fn) {
  for (let y = Math.floor((cv - rv) * ROWS) - 1; y <= Math.ceil((cv + rv) * ROWS) + 1; y++) {
    for (let x = Math.floor((cu - ru) * COLS) - 1; x <= Math.ceil((cu + ru) * COLS) + 1; x++) {
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      const i = y * COLS + x, du = (U[i] - cu) / ru, dv = (V[i] - cv) / rv, e = Math.hypot(du, dv);
      if (e <= 1) fn(i, e, du, dv);
    }
  }
}
const put = (i, c, g, l = 0) => { colors[i] = c; forced[i] = g; glow[i] = l; };
const FROG_GREEN = hex('#8ee040'), FROG_LIGHT = hex('#d4f26a'), FROG_DARK = hex('#2a6a22'), FROG_RIM = hex('#10301a'), FROG_EYE = hex('#f6e86a'), TONGUE = hex('#ee7a92'), FLY = hex('#f4f0d0');

function drawFrog(fu, fv, dir, air, blink) {
  const s = FROG.s;
  blob(fu + dir * s * 0.2, fv + s * 0.05, s * (1.5 + 0.3 * air), s * (1.0 - 0.2 * air), (i) => put(i, FROG_RIM, '#'));   // dark shadow so the frog stands out from the pad
  blob(fu - dir * s * 0.55, fv + s * 0.2 * (1 - air), s * (0.5 + 0.35 * air), s * 0.34, (i) => put(i, FROG_DARK, '='));      // folded hind leg
  blob(fu, fv, s * (1 + 0.3 * air), s * (0.7 - 0.25 * air), (i, e, du, dv) =>
    put(i, NZ[i] < 0.18 ? FROG_DARK : mix(FROG_GREEN, FROG_LIGHT, clamp(0.35 - dv * 0.5)), NZ[i] < 0.18 ? '%' : '0'));    // body
  blob(fu + dir * s * 0.75, fv - s * 0.1, s * 0.5, s * 0.45, (i, e, du, dv) => put(i, mix(FROG_GREEN, FROG_LIGHT, 0.3 - dv * 0.3), '0'));  // head
  if (air > 0.1) for (let k = 1; k <= 3; k++) { const i = cellAt(fu - dir * (s * 1.1 + k * 0.011), fv + 0.004 * k); if (i >= 0) put(i, FROG_DARK, '='); }   // legs trailing
  for (const o of [0.5, 0.88]) {                                                                                             // bulging eyes
    const i = cellAt(fu + dir * s * o, fv - s * 0.58);
    if (i >= 0) put(i, blink ? FROG_DARK : FROG_EYE, blink ? '-' : '@', blink ? 0 : 0.45);
  }
}

function drawFrogsAndFlies() {
  // flies first, so frogs and tongues are drawn over them
  flies.forEach((f) => {
    const p = flyPos(f), i = cellAt(p.u, p.v);
    if (i >= 0) put(i, FLY, Math.sin(T * 40 + f.seed * 7) > 0 ? ':' : '.', 0.5);
  });
  frogs.forEach((f, k) => {
    const blink = Math.sin(T * 0.9 + k * 2.1) > 0.985;
    if (f.state === 'hop' && f.cur) { drawFrog(f.cur.u, f.cur.v, f.dir, f.cur.air, false); return; }
    const p = padPos(f.pad);
    drawFrog(p.u, p.v, f.dir, 0, blink);
    if (f.state === 'tongue') {
      const q = (T - f.t0) / FROG.tongue, ext = q < 0.45 ? ease(q / 0.45) : 1 - ease((q - 0.45) / 0.55);
      const from = { u: p.u + f.dir * FROG.s * 1.15, v: p.v - FROG.s * 0.1 };
      const target = f.fly ? flyPos(f.fly) : { u: from.u + f.dir * 0.08, v: from.v - 0.04 };
      for (let n = 0; n <= 14; n++) {
        const a = n / 14 * ext, i = cellAt(from.u + (target.u - from.u) * a, from.v + (target.v - from.v) * a);
        if (i >= 0) put(i, TONGUE, n === 14 || (n > 0 && a >= ext * 0.97) ? '@' : '-', 0.3);
      }
    }
  });
}

function compose() {
  const t = T;
  colors.fill(undefined); forced.fill(undefined); glow.fill(0);
  while (rings.length && T - rings[0].t > 3.3) rings.shift();
  const leafIn = ease((t - STAGE.leaves) / 2.4), pondIn = ease((t - STAGE.pond) / 2.2);
  const reach = ease((t - STAGE.bridge) / 2.8) * 1.1;      // the bridge is built left to right

  for (let i = 0; i < N; i++) {
    const u = U[i], v = V[i], n = NZ[i];
    let c, g, lit = 0;
    const bc = u < reach ? bridgeCode(u, v) : 0;

    if (bc) {
      // the green bridge, lit from above
      c = bc === 1 ? mix(C.bridgeMid, C.bridgeLight, 0.4 + 0.5 * n) : bc === 2 ? C.bridgeDark : bc === 3 ? mix(C.bridgeMid, C.bridgeDark, 0.35 + 0.3 * Math.sin(u * 160 + n)) : shade(C.bridgeDark, 0.8);
      g = bc === 2 ? '|' : bc === 3 ? (n < 0.5 ? '=' : '#') : bc === 4 ? '%' : '#';
    } else if (isFoliage(u, v)) {
      if (n > leafIn * 1.35) continue;
      // a wall of leaf dabs: deep green below, sunlit yellow-green above
      const sway = Math.sin(u * 16 + v * 9 + T * 0.55) * Math.sin(u * 7 - v * 13 + T * 0.4);
      let k = 0.45 + 0.35 * sway + (0.5 - v) * 0.5 + (n - 0.5) * 0.5;
      c = LEAF[Math.min(5, Math.max(0, Math.floor(k * 6)))];
      const d = deckAt(u), nearBridge = d !== null ? clamp(1 - (d - 0.1 - v) / 0.18) : 0;
      c = mix(c, C.violet, nearBridge * 0.45 * (0.5 + 0.5 * NZ2[i]));       // blue shadows behind the rail
      if (NZ2[i] > 0.965 && v < 0.5) c = mix(c, C.flower, 0.85);             // a few blossoms
      g = LEAF_MARKS[Math.floor(NZ2[i] * 8)];
      lit = Math.max(0, Math.sin(u * 11 + Math.sin(v * 7 + T * 0.2) * 1.5 + T * 0.15) * Math.sin(v * 9 - u * 5 + T * 0.12) - 0.6) * 0.6;
    } else if (v >= WL - 0.01 || deckAt(u) !== null) {
      // the pond: teal water with sky-violet and leaf-green reflections
      if (n > pondIn * 1.4) continue;
      const wob = 0.004 * Math.sin(v * 120 + T * 0.9);
      const band = Math.sin(u * 8 + v * 30 - T * 0.25), band2 = Math.sin(u * 15 - v * 40 + T * 0.18);
      c = mix(C.waterTeal, C.waterDeep, clamp((v - WL) * 2.2 + (v < WL ? 0.4 : 0)));
      c = mix(c, C.waterSky, clamp(band * 0.5) * 0.45);
      c = mix(c, C.waterGreen, clamp(band2 * 0.5) * 0.4);
      // the bridge's wavering reflection
      const rb = bridgeCode(u + wob, 2 * WL - v);
      if (v > WL && v < WL + 0.17 && rb) c = mix(c, rb === 1 ? C.bridgeMid : C.bridgeDark, 0.6);
      const ripple = Math.sin(v * 110 + Math.sin(u * 9) * 2 - T * 0.7);
      g = ripple > 0.5 ? '-' : ripple < -0.5 ? '~' : NZ2[i] < 0.5 ? '=' : ':';
      lit = Math.max(0, Math.sin(u * 11 + Math.sin(v * 7 + T * 0.2) * 1.5 + T * 0.15) * Math.sin(v * 9 - u * 5 + T * 0.12) - 0.55) * 0.9;
    } else continue;

    if (lit > 0) { c = mix(c, C.yellow, Math.min(0.55, lit * 0.7)); glow[i] = lit * 0.35; }
    if (v > WL - 0.02) {                       // ripples passing through the pond
      const rk = ringAt(u, v);
      if (rk > 0.04) { c = mix(c, C.ring, Math.min(0.8, rk)); g = '~'; glow[i] = Math.max(glow[i], rk * 0.6); }
    }
    colors[i] = c; forced[i] = g;
  }

  // lily pads and blossoms, riding the ripples
  if (t > STAGE.lilies - 1) LILIES.forEach((L) => {
    const grow = ease((t - STAGE.lilies + 1 - L.seed * 0.04) / 1.5);
    if (grow <= 0) return;
    const rk = ringAt(L.u, L.v);
    const pv = L.v + 0.004 * Math.sin(T * 1.3 + L.seed) - rk * 0.012, pu = L.u + 0.004 * Math.sin(T * 0.6 + L.seed * 2);
    const ru = L.ru * grow, rv = ru * 0.4;
    for (let y = Math.floor((pv - rv) * ROWS) - 1; y <= Math.ceil((pv + rv) * ROWS) + 1; y++) {
      for (let x = Math.floor((pu - ru) * COLS) - 1; x <= Math.ceil((pu + ru) * COLS) + 1; x++) {
        if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
        const i = y * COLS + x, du = (U[i] - pu) / Math.max(ru, 1e-4), dv = (V[i] - pv) / Math.max(rv, 1e-4);
        const e = Math.hypot(du, dv);
        if (e > 1) continue;
        const ang = Math.atan2(dv, du);
        if (Math.abs(((ang - L.notch + 9.42) % 6.283) - 3.14) < 0.16 && e > 0.3) continue;   // the pad's notch
        colors[i] = mix(C.pad, e > 0.75 ? C.padDark : C.padLight, e > 0.75 ? 0.6 : 0.35 * (1 - dv));
        forced[i] = NZ[i] < 0.5 ? 'o' : '0';
        glow[i] = 0;
      }
    }
    // the blossom opens petal by petal
    if (L.flower && t > L.bloom) {
      const open = ease((t - L.bloom) / 1.8);
      const fu = pu + ru * 0.18, fv = pv - rv * 0.25, fr = ru * 0.5 * open;
      for (let y = Math.floor((fv - fr * 0.5) * ROWS) - 1; y <= Math.ceil((fv + fr * 0.5) * ROWS) + 1; y++) {
        for (let x = Math.floor((fu - fr) * COLS) - 1; x <= Math.ceil((fu + fr) * COLS) + 1; x++) {
          if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
          const i = y * COLS + x, du = (U[i] - fu) / Math.max(fr, 1e-4), dv = (V[i] - fv) / Math.max(fr * 0.45, 1e-4);
          const e = Math.hypot(du, dv), a = Math.atan2(dv, du);
          if (e > 1 + 0.25 * Math.sin(a * 6 + L.seed)) continue;
          const core = e < 0.3;
          colors[i] = core ? C.yellow : mix(L.white ? C.flowerWhite : C.flower, C.flowerWhite, e * 0.5);
          forced[i] = core ? '*' : '@';
          glow[i] = core ? 0.6 : 0.2;
        }
      }
    }
  });
  updateFrogs();
  drawFrogsAndFlies();
}

// ---------- painting the grid onto the canvas ----------
const tiles = document.createElement('canvas'); tiles.width = COLS; tiles.height = ROWS;
const tilesCtx = tiles.getContext('2d'); const tileImage = tilesCtx.createImageData(COLS, ROWS);
const lights = document.createElement('canvas'); lights.width = COLS; lights.height = ROWS;
const lightsCtx = lights.getContext('2d'); const lightImage = lightsCtx.createImageData(COLS, ROWS);
const soft = document.createElement('canvas'); soft.width = COLS; soft.height = ROWS;
const softCtx = soft.getContext('2d'); const canBlur = 'filter' in softCtx;
const BASE = hex('#0e1a14');
const styleCache = new Map();

function paint() {
  const tp = tileImage.data, lp = lightImage.data;
  const buckets = new Map();
  for (let i = 0; i < N; i++) {
    const c = colors[i], o = i * 4;
    tp[o + 3] = 255; lp[o + 3] = 0;
    if (!c) { tp[o] = BASE[0]; tp[o + 1] = BASE[1]; tp[o + 2] = BASE[2]; continue; }
    tp[o] = BASE[0] + (c[0] - BASE[0]) * 0.68;
    tp[o + 1] = BASE[1] + (c[1] - BASE[1]) * 0.68;
    tp[o + 2] = BASE[2] + (c[2] - BASE[2]) * 0.68;
    if (glow[i]) { lp[o] = c[0]; lp[o + 1] = c[1]; lp[o + 2] = c[2]; lp[o + 3] = Math.min(1, glow[i]) * 255; }
    const r = Math.min(255, c[0] * 1.2 + 16) >> 3, g = Math.min(255, c[1] * 1.2 + 16) >> 3, b = Math.min(255, c[2] * 1.2 + 16) >> 3;
    const key = (r << 10) | (g << 5) | b;
    let style = styleCache.get(key);
    if (!style) { style = `rgb(${r << 3},${g << 3},${b << 3})`; styleCache.set(key, style); }
    let list = buckets.get(style);
    if (!list) buckets.set(style, (list = []));
    list.push(i, forced[i] || '-');
  }
  tilesCtx.putImageData(tileImage, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(tiles, 0, 0, W, H);
  for (const [style, list] of buckets) {
    ctx.fillStyle = style;
    for (let k = 0; k < list.length; k += 2) ctx.fillText(list[k + 1], PX[list[k]], PY[list[k]] + CH * 0.06);
  }
  lightsCtx.putImageData(lightImage, 0, 0);
  softCtx.clearRect(0, 0, COLS, ROWS);
  if (canBlur) softCtx.filter = 'blur(0.9px)';
  softCtx.drawImage(lights, 0, 0);
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.75;
  ctx.drawImage(soft, 0, 0, W, H);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

ctx.font = `bold ${Math.round(CH * 0.95)}px ui-monospace, "JetBrains Mono", Menlo, Consolas, monospace`;
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';

function render(time) { T = time; compose(); paint(); }

// ---------- playback ----------
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let start, frameId, last = 0;
function frame(now) {
  start ??= now;
  if (now - last < 30) { frameId = requestAnimationFrame(frame); return; }
  last = now;
  const time = (now - start) / 1000;
  const moving = !reducedMotion.matches;
  render(moving ? time : Math.min(time, FINISHED));
  if (moving || time < FINISHED || rings.length) frameId = requestAnimationFrame(frame);
}
function replay() { cancelAnimationFrame(frameId); start = undefined; rings.length = 0; frameId = requestAnimationFrame(frame); }
document.getElementById('replay').addEventListener('click', replay);
frameId = requestAnimationFrame(frame);
