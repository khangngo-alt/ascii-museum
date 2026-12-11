/*
 * Impression, Sunrise (Claude Monet, 1872), redrawn in animated ASCII.
 *
 * The painting that named Impressionism: Le Havre harbor in morning fog, a small
 * orange sun, its broken reflection, ships fading into the haze, three rowboats.
 * Monet painted the *feeling* of light, not outlines, so nothing here is outlined:
 * every cell is a dab of color, and the characters follow the brush (- ~ = :).
 *
 * Build-up: gray-blue wash -> harbor emerges from fog -> boats row in -> sun rises
 * (its reflection lengthens as it climbs). Then the water keeps shimmering. Move
 * the pointer over the water to stir it.
 */

const canvas = document.getElementById('art');
const ctx = canvas.getContext('2d', { alpha: false });
const W = canvas.width, H = canvas.height;
const COLS = 126, ROWS = 72, N = COLS * ROWS;
const CW = W / COLS, CH = H / ROWS;
const ASPECT = W / H;

// ---------- helpers ----------
const clamp = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
function rnd(a, b) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul((b | 0) + 0x165667b1, 0x61c88647);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
const box = (u, v, u0, u1, v0, v1) => u >= u0 && u <= u1 && v >= v0 && v <= v1;

const U = new Float32Array(N), V = new Float32Array(N), PX = new Float32Array(N), PY = new Float32Array(N);
for (let i = 0; i < N; i++) {
  PX[i] = ((i % COLS) + 0.5) * CW; PY[i] = (Math.floor(i / COLS) + 0.5) * CH;
  U[i] = PX[i] / W; V[i] = PY[i] / H;
}

// ---------- colors ----------
const C = {
  skyTop: hex('#8fa5ad'), skyMid: hex('#b4bfb5'), skyLow: hex('#d2c9ab'), cloud: hex('#9a9aa0'),
  halo: hex('#f2b58a'), sun: hex('#f2511f'), sunCore: hex('#ff8a3a'),
  water: hex('#5f8190'), waterDark: hex('#35505f'), waterLight: hex('#86a3a8'), glint: hex('#f08a4a'),
  ship: hex('#4a5d6e'), shipFar: hex('#8c9ea4'), boat: hex('#1a2a3a'), rower: hex('#101c28'),
};
const HZ = 0.47;                           // horizon
const SUN = { u: 0.575, v0: 0.5, v1: 0.372, r: 0.034 };

// ---------- the harbor silhouettes (worked out once as darkness 0..1) ----------
// near ships fade into the fog; the ones in the middle distance barely show
function harbor(u, v) {
  let d = 0;
  const hull = (u0, u1, v0, v1, a) => { if (box(u, v, u0, u1, v0, v1)) d = Math.max(d, a); };
  const mast = (mu, v0, v1, a, w = 0.0035) => { if (Math.abs(u - mu) < w && v > v0 && v < v1) d = Math.max(d, a); };
  const line = (u0, v0, u1, v1, a, w = 0.004) => { // a thin diagonal rigging line
    const t = clamp(((u - u0) * (u1 - u0) + (v - v0) * (v1 - v0)) / ((u1 - u0) ** 2 + (v1 - v0) ** 2));
    if (Math.hypot((u - (u0 + t * (u1 - u0))) * ASPECT, v - (v0 + t * (v1 - v0))) < w) d = Math.max(d, a);
  };
  // left: big hulls, masts and a crane
  hull(0.0, 0.27, 0.405, 0.47, 0.75); hull(0.03, 0.12, 0.375, 0.41, 0.6); hull(0.17, 0.215, 0.385, 0.41, 0.55);
  mast(0.06, 0.22, 0.38, 0.65); mast(0.105, 0.28, 0.38, 0.6); mast(0.19, 0.2, 0.385, 0.6); mast(0.235, 0.3, 0.405, 0.5);
  line(0.19, 0.22, 0.27, 0.4, 0.5); line(0.06, 0.25, 0.14, 0.38, 0.45);
  // middle distance: faint hulls and a pale mast
  hull(0.3, 0.5, 0.435, 0.47, 0.32); mast(0.36, 0.34, 0.44, 0.28); mast(0.42, 0.37, 0.44, 0.25);
  // right: hulls, two smokestacks, masts
  hull(0.7, 1.0, 0.4, 0.47, 0.8); hull(0.78, 0.9, 0.37, 0.4, 0.65);
  mast(0.795, 0.25, 0.4, 0.75, 0.009); mast(0.865, 0.29, 0.4, 0.7, 0.008);
  mast(0.93, 0.22, 0.4, 0.6); mast(0.965, 0.3, 0.4, 0.5);
  line(0.93, 0.22, 0.99, 0.38, 0.45); line(0.795, 0.25, 0.73, 0.39, 0.4);
  return d;
}

// ---------- the three rowboats ----------
const BOATS = [
  { u: 0.30, v: 0.80, s: 0.105, row: 1, seed: 0 },   // the big one in front
  { u: 0.56, v: 0.655, s: 0.065, row: -1, seed: 1 },
  { u: 0.69, v: 0.585, s: 0.042, row: 1, seed: 2 },
];

// ---------- the pointer stirs the water ----------
const ptr = { u: -1, v: -1, on: false };
canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  ptr.u = (e.clientX - r.left) / r.width; ptr.v = (e.clientY - r.top) / r.height; ptr.on = true;
});
canvas.addEventListener('pointerleave', () => { ptr.on = false; });

// ---------- per frame ----------
const colors = new Array(N), forced = new Array(N), glow = new Float32Array(N);
let T = 0;
const STAGE = { wash: 0, harbor: 2.6, boats: 5.2, sun: 7.2 };
const FINISHED = 11;

function compose() {
  const t = T;
  colors.fill(undefined); forced.fill(undefined); glow.fill(0);
  const washIn = ease((t - STAGE.wash) / 2.4), harborIn = ease((t - STAGE.harbor) / 2.6), sunUp = ease((t - STAGE.sun) / 3.4);
  const sunV = SUN.v0 + (SUN.v1 - SUN.v0) * sunUp;
  const sunPower = 0.35 + 0.65 * sunUp;

  for (let i = 0; i < N; i++) {
    const u = U[i], v = V[i];
    if (rnd(i, 5) > washIn * 1.25 - 0.1) continue;
    let c, g;
    if (v < HZ) {
      // sky: pearly layers, lighter toward the horizon, clouds drifting
      const k = v / HZ;
      c = mix(mix(C.skyTop, C.skyMid, clamp(k * 1.4)), C.skyLow, clamp((k - 0.55) * 2));
      const cl = Math.sin(u * 9 + v * 24 + T * 0.12) * Math.sin(u * 4 - v * 11 + T * 0.07);
      if (cl > 0.25) c = mix(c, C.cloud, (cl - 0.25) * 0.9);
      const d = Math.hypot((u - SUN.u) * ASPECT, v - sunV);
      const halo = Math.exp(-((d / 0.2) ** 2)) * sunPower;
      c = mix(c, C.halo, halo * 0.75);
      { const q = rnd(i, 9); g = cl > 0.45 ? (q < 0.5 ? '~' : '=') : q < 0.45 ? '-' : q < 0.75 ? ':' : q < 0.9 ? '~' : '.'; }
      c = mix(c, C.skyLow, (rnd(i, 21) - 0.5) * 0.18);
      // the sun: a small flat disc, not outlined
      if (d < SUN.r * 1.25 && sunV < HZ + 0.02) {
        const e = clamp(1 - d / (SUN.r * 1.25));
        c = mix(C.sun, C.sunCore, e); g = '@'; glow[i] = 0.9 * sunPower;
      }
    } else {
      // water: horizontal broken dabs
      const k = (v - HZ) / (1 - HZ);
      const ripple = Math.sin(v * 95 + Math.sin(u * 9 + T * 0.2) * 2.2 - T * 0.7);
      c = mix(mix(C.waterLight, C.water, clamp(k * 3)), C.waterDark, clamp(k * 1.1) * 0.6);
      c = mix(c, ripple > 0 ? C.waterLight : C.waterDark, 0.25 * Math.abs(ripple));
      { const q = rnd(i, 11); g = ripple > 0.45 ? (q < 0.6 ? '-' : '~') : ripple < -0.55 ? (q < 0.5 ? '~' : '=') : q < 0.3 ? '=' : q < 0.6 ? '-' : q < 0.85 ? ':' : '~'; }
      c = mix(c, C.waterLight, (rnd(i, 23) - 0.5) * 0.3);
      // the sun's orange path, broken into dashes and widening as it comes toward us
      const width = (0.02 + k * 0.17) * (0.6 + 0.4 * Math.sin(v * 70 - T * 0.9));
      const reach = (0.25 + 0.75 * sunUp) * 0.95;
      const dx = Math.abs(u - SUN.u + 0.012 * Math.sin(v * 50 + T * 0.8)), broken = Math.sin(u * 140 + v * 90 - T * 1.4) + (rnd(i, 31) - 0.5);
      if (k < reach && dx < width && broken > -0.3) {
        const e = (1 - dx / width) * (1 - k / reach) * sunPower;
        c = mix(c, C.glint, clamp(e * 1.6)); g = e > 0.45 ? '=' : '-'; glow[i] = Math.max(0, (e - 0.35)) * 0.8;
      }
      // reflections of the ships, wobbling sideways
      const wob = 0.006 * Math.sin(v * 130 + T * 1.1);
      const rd = harbor(u + wob, 2 * HZ - v);
      if (rd > 0) c = mix(c, C.ship, rd * 0.55 * (1 - k * 1.4 > 0 ? 1 - k * 1.4 : 0));
    }
    // ships emerge from the fog (drawn over sky and water's top edge)
    if (v <= HZ + 0.002) {
      const d = harbor(u, v);
      if (d > 0 && harborIn > 0) {
        const fog = ease(harborIn * 1.4 - (1 - d) * 0.4) * (0.78 + 0.2 * Math.sin(T * 0.15 + u * 5)) * (0.75 + 0.5 * rnd(i, 27));
        c = mix(c, C.ship, clamp(d * fog)); g = rnd(i, 29) < 0.5 ? '=' : '%';
      }
    }
    // pointer: little glints in the water near the cursor
    if (ptr.on && v >= HZ) {
      const pd = Math.hypot((u - ptr.u) * ASPECT, (v - ptr.v) * 1.6);
      if (pd < 0.09) {
        const s = Math.sin(pd * 120 - T * 8) * (1 - pd / 0.09);
        if (s > 0.1) { c = mix(c, C.waterLight, clamp(s * 1.6)); g = '~'; glow[i] = Math.max(glow[i], s * 0.5); }
      }
    }
    colors[i] = c; forced[i] = g;
  }

  // the rowboats, each with a standing figure and a sweeping oar
  const boatsIn = ease((t - STAGE.boats) / 2);
  if (boatsIn > 0) BOATS.forEach((b, k) => {
    const bob = 0.004 * Math.sin(T * 1.1 + k * 2) * (1 + (ptr.on ? 0.5 : 0));
    const bu = b.u + (1 - boatsIn) * 0.12 * (k % 2 ? 1 : -1) + 0.003 * Math.sin(T * 0.4 + k), bv = b.v + bob;
    const hh = b.s * 0.28 / ASPECT * ASPECT;   // hull height in v
    const stroke = Math.sin(T * 1.2 + k * 1.7);  // -1..1 through the rowing stroke
    for (let y = Math.floor((bv - 0.14) * ROWS); y <= Math.min(ROWS - 1, Math.ceil((bv + 0.09) * ROWS)); y++) {
      for (let x = Math.max(0, Math.floor((bu - b.s * 1.1) * COLS)); x <= Math.min(COLS - 1, Math.ceil((bu + b.s * 1.1) * COLS)); x++) {
        const i = y * COLS + x, du = (U[i] - bu) / b.s, dv = V[i] - bv;
        if (rnd(i, 17 + k) > boatsIn * 1.5) continue;
        // hull: a flat crescent, riding high at both ends
        const sheer = 0.018 * du * du;
        if (Math.abs(du) < 1 && dv > -sheer && dv < hh * (1 - du * du * 0.55)) { colors[i] = C.boat; forced[i] = '#'; continue; }
        // its dark reflection, smeared sideways
        if (Math.abs(du) < 0.85 && dv > hh && dv < hh + 0.035 && Math.sin(V[i] * 160 + T * 2 + k) > -0.2) {
          colors[i] = mix(colors[i] || C.water, C.boat, 0.55); forced[i] = '=';
        }
        // the rower: a thin dark figure with a head
        const fu = (U[i] - (bu - b.row * b.s * 0.15)) * ASPECT;
        if (dv < -sheer && dv > -b.s * 0.95 && Math.abs(fu) < 0.006 + (dv > -b.s * 0.22 ? 0.003 : 0)) { colors[i] = C.rower; forced[i] = '#'; }
        // his oar: from the hands down into the water, swinging with each stroke
        const hx = bu - b.row * b.s * 0.15, hy = bv - b.s * 0.42;
        const ox = hx + b.row * (b.s * 0.9) * (0.5 + 0.4 * stroke), oy = bv + hh * 0.9;
        const tt = clamp(((U[i] - hx) * (ox - hx) + (V[i] - hy) * (oy - hy) / ASPECT ** 2) / ((ox - hx) ** 2 + (oy - hy) ** 2 / ASPECT ** 2));
        if (Math.hypot((U[i] - (hx + tt * (ox - hx))) * ASPECT, V[i] - (hy + tt * (oy - hy))) < 0.0035) { colors[i] = C.rower; forced[i] = b.row * (ox - hx) > 0 ? '\\' : '/'; }
      }
    }
  });
}

// ---------- painting the grid onto the canvas ----------
const RAMP = ' .:-=+*#%@';
const tiles = document.createElement('canvas'); tiles.width = COLS; tiles.height = ROWS;
const tilesCtx = tiles.getContext('2d'); const tileImage = tilesCtx.createImageData(COLS, ROWS);
const lights = document.createElement('canvas'); lights.width = COLS; lights.height = ROWS;
const lightsCtx = lights.getContext('2d'); const lightImage = lightsCtx.createImageData(COLS, ROWS);
const soft = document.createElement('canvas'); soft.width = COLS; soft.height = ROWS;
const softCtx = soft.getContext('2d'); const canBlur = 'filter' in softCtx;
const BASE = hex('#0e1317');
const styleCache = new Map();

function paint() {
  const tp = tileImage.data, lp = lightImage.data;
  const buckets = new Map();
  for (let i = 0; i < N; i++) {
    const c = colors[i], o = i * 4;
    tp[o + 3] = 255; lp[o + 3] = 0;
    if (!c) { tp[o] = BASE[0]; tp[o + 1] = BASE[1]; tp[o + 2] = BASE[2]; continue; }
    // Impressionist: the tiles carry a lot of color, the characters are soft dabs on top
    tp[o] = BASE[0] + (c[0] - BASE[0]) * 0.7;
    tp[o + 1] = BASE[1] + (c[1] - BASE[1]) * 0.7;
    tp[o + 2] = BASE[2] + (c[2] - BASE[2]) * 0.7;
    if (glow[i]) { lp[o] = c[0]; lp[o + 1] = c[1]; lp[o + 2] = c[2]; lp[o + 3] = Math.min(1, glow[i]) * 255; }
    const ch = forced[i] || RAMP[4];
    const r = Math.min(255, c[0] * 1.2 + 14) >> 3, g = Math.min(255, c[1] * 1.2 + 14) >> 3, b = Math.min(255, c[2] * 1.2 + 14) >> 3;
    const key = (r << 10) | (g << 5) | b;
    let style = styleCache.get(key);
    if (!style) { style = `rgb(${r << 3},${g << 3},${b << 3})`; styleCache.set(key, style); }
    let list = buckets.get(style);
    if (!list) buckets.set(style, (list = []));
    list.push(i, ch);
  }
  tilesCtx.putImageData(tileImage, 0, 0);
  ctx.imageSmoothingEnabled = true;       // soft tiles: dabs blend into each other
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
  ctx.globalAlpha = 0.8;
  ctx.drawImage(soft, 0, 0, W, H);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

ctx.font = `bold ${Math.round(CH * 1.0)}px ui-monospace, "JetBrains Mono", Menlo, Consolas, monospace`;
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
  if (moving || time < FINISHED) frameId = requestAnimationFrame(frame);
}
function replay() { cancelAnimationFrame(frameId); start = undefined; frameId = requestAnimationFrame(frame); }
document.getElementById('replay').addEventListener('click', replay);
if (reducedMotion.matches) render(FINISHED);
else frameId = requestAnimationFrame(frame);
