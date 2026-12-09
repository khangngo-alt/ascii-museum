/*
 * Mona Lisa (Leonardo da Vinci, c. 1503–1519), redrawn in animated ASCII.
 *
 * Unlike The Starry Night (where each character is a brush stroke), this portrait
 * uses classic ASCII shading: the brighter a spot, the denser its character
 * ( .:-=+*#%@ ). Everything is described as soft shapes in u, v coordinates
 * (0 to 1 across and down the canvas), worked out once, then revealed in stages:
 *
 *   ground layer -> landscape -> underdrawing -> light falls -> eyes open -> smile
 *
 * Afterwards: mist drifts, water shimmers, her eyes follow your pointer, and her
 * smile is strongest when you are NOT looking at her mouth (as in the real painting,
 * where the smile lives in the soft shadows your peripheral vision picks up).
 */

const canvas = document.getElementById('art');
const ctx = canvas.getContext('2d', { alpha: false });
const W = canvas.width, H = canvas.height;
const COLS = 96, ROWS = 96, N = COLS * ROWS;
const CW = W / COLS, CH = H / ROWS;

// ---------- helpers ----------
const clamp = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const smooth = (a, b, x) => ease((x - a) / (b - a));
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

function rnd(a, b) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul((b | 0) + 0x165667b1, 0x61c88647);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

// Soft ellipse: 1 inside, 0 outside, blurred edge (Leonardo's sfumato).
function blob(u, v, cx, cy, rx, ry, soft = 0.25, tilt = 0) {
  let du = u - cx, dv = v - cy;
  if (tilt) { const c = Math.cos(tilt), s = Math.sin(tilt); [du, dv] = [du * c + dv * s, dv * c - du * s]; }
  const e = Math.sqrt((du / rx) ** 2 + (dv / ry) ** 2);
  return 1 - smooth(1 - soft, 1 + soft, e);
}

// ---------- colors ----------
const C = {
  ground: hex('#8a6a30'),
  skyTop: hex('#c3c79e'), skyLow: hex('#a9b89a'),
  mountain: hex('#7f9c88'), mountainDeep: hex('#5d7865'),
  water: hex('#bcc3a2'),
  rock: hex('#6f6b45'), earth: hex('#7c5e33'), road: hex('#ab894d'),
  bridge: hex('#8a6a3a'), arch: hex('#3a3020'),
  ledge: hex('#4c3d24'),
  hair: hex('#22160b'), hairLight: hex('#523619'),
  dress: hex('#2a2412'), dressFold: hex('#3d3418'),
  sleeve: hex('#6e5226'), sleeveDark: hex('#3e2c13'),
  gold: hex('#b08a3e'),
  skin: hex('#e3bb7a'), skinShadow: hex('#9a7343'), skinDeep: hex('#6f4f2a'),
  eye: hex('#4a2f17'), iris: hex('#24150a'),
  lip: hex('#8c4a2e'), lipShadow: hex('#5f3a20'),
  wood: hex('#4f3618'),
  mist: hex('#ddd8b2'),
  varnish: hex('#c9a65a'),
};

// ---------- the cell grid ----------
const PX = new Float32Array(N), PY = new Float32Array(N), U = new Float32Array(N), V = new Float32Array(N);
for (let i = 0; i < N; i++) {
  PX[i] = ((i % COLS) + 0.5) * CW; PY[i] = (Math.floor(i / COLS) + 0.5) * CH;
  U[i] = PX[i] / W; V[i] = PY[i] / H;
}

// ---------- the landscape (worked out once) ----------
const LAND = new Array(N);
const WATER = new Uint8Array(N);
const farRidge = (u) => 0.165 + 0.045 * Math.sin(u * 9 + 1) + 0.025 * Math.sin(u * 23 + 0.5) - 0.02 * u;
const midRidge = (u) => 0.30 + 0.03 * Math.sin(u * 12 + 2) - 0.05 * (u > 0.5 ? 1 : 0) * smooth(0.5, 0.7, u);

for (let i = 0; i < N; i++) {
  const u = U[i], v = V[i], n = rnd(i, 3);
  let c;
  if (v < farRidge(u)) {
    c = mix(C.skyTop, C.skyLow, v / 0.22);
  } else if (v < midRidge(u)) {
    const k = (v - farRidge(u)) / (midRidge(u) - farRidge(u));
    c = mix(C.mountain, C.mountainDeep, k * 0.8 + 0.2 * Math.sin(u * 40 + v * 30));
  } else {
    c = mix(C.rock, C.earth, smooth(0.35, 0.6, v));
    c = shade(c, 0.85 + 0.25 * Math.sin(u * 37 + Math.sin(v * 50) * 2));
  }
  // lakes: left lies lower than right (one of the painting's famous oddities)
  const lakeL = u < 0.36 && v > 0.315 && v < 0.355 + 0.01 * Math.sin(u * 30);
  const lakeR = u > 0.64 && v > 0.27 && v < 0.30 + 0.008 * Math.sin(u * 25);
  if (lakeL || lakeR) { c = mix(C.water, C.skyLow, n * 0.3); WATER[i] = 1; }
  // winding road on the left
  const roadU = 0.13 + 0.07 * Math.sin(v * 28 + 1.5);
  if (v > 0.40 && v < 0.62 && Math.abs(u - roadU) < 0.018 + (v - 0.4) * 0.04) c = C.road;
  // the bridge on the right
  if (u > 0.80 && v > 0.465 && v < 0.52) {
    c = C.bridge;
    const a = ((u - 0.80) % 0.055) / 0.055;
    if (v > 0.485 && Math.hypot((a - 0.5) * 1.4, (v - 0.52) / 0.035) < 0.6) c = C.arch;
  }
  // low stone ledge she sits in front of
  if (v > 0.6 && v < 0.635) c = mix(C.ledge, C.earth, 0.3 * n);
  if (v >= 0.635) c = shade(C.ledge, 0.7);
  LAND[i] = mix(c, C.varnish, 0.12); // old yellow varnish over everything
}

// ---------- the sitter (worked out once) ----------
// FIG: her color, FIGA: how much she covers the cell, SKIN: how much is lit skin.
const FIG = new Array(N), FIGA = new Float32Array(N), SKIN = new Float32Array(N), EDGE = new Uint8Array(N);
const FACE = { u: 0.505, v: 0.255, ru: 0.098, rv: 0.125, tilt: -0.07 };
const EYES = [{ u: 0.457, v: 0.236, w: 0.034 }, { u: 0.56, v: 0.240, w: 0.030 }];
const MOUTH = { u: 0.508, v: 0.334, w: 0.044 };

const neckline = (u) => 0.505 - 0.035 * ((u - 0.5) / 0.17) ** 2;
const shoulder = (u) => 0.395 + 0.5 * Math.max(0, Math.abs(u - 0.5) - 0.05) ** 1.3;

for (let i = 0; i < N; i++) {
  const u = U[i], v = V[i], du = u - 0.5;
  let c = null, a = 0, skin = 0;
  const over = (col, m) => { if (m <= 0) return; c = c ? mix(c, col, m) : col; a = Math.max(a, m); };

  // body and dress
  const body = v > shoulder(u) ? smooth(0, 0.012, Math.min(v - shoulder(u), 0.38 + (v - 0.5) * 0.8 - Math.abs(du))) : 0;
  if (body > 0) {
    const fold = 0.5 + 0.5 * Math.sin(u * 70 + v * 18 + Math.sin(v * 25) * 2);
    over(mix(C.dress, C.dressFold, fold * 0.7), body);
    // golden-brown sleeves with pleats
    const sleeveM = smooth(0.17, 0.21, Math.abs(du) - (v - 0.5) * 0.25) * smooth(0.53, 0.58, v);
    if (sleeveM > 0) {
      const pleat = 0.5 + 0.5 * Math.sin((u * 1.6 + v) * 120 + Math.sin(u * 30) * 3);
      over(mix(C.sleeveDark, C.sleeve, pleat), sleeveM * body);
    }
  }
  // chest and neckline embroidery
  if (v > 0.395 && Math.abs(du) < 0.12 + (v - 0.40) * 0.9) {
    const m = smooth(0, 0.008, neckline(u) - v) * smooth(0.395, 0.42, v);
    over(mix(C.skin, C.skinShadow, 0.25 + (v - 0.4) * 2), m); skin = Math.max(skin, m);
    if (Math.abs(v - neckline(u)) < 0.005) over(C.gold, 0.9);
  }
  // hair: around the head and falling past the shoulders
  const hairM = Math.max(
    blob(u, v, 0.50, 0.225, 0.152, 0.165, 0.12),
    blob(u, v, 0.392, 0.355, 0.062, 0.125, 0.25, 0.12),
    blob(u, v, 0.618, 0.355, 0.058, 0.125, 0.25, -0.12));
  if (hairM > 0) {
    const curl = 0.5 + 0.5 * Math.sin(u * 160 + v * 60 + Math.sin(v * 90) * 2);
    over(mix(C.hair, C.hairLight, curl * 0.6 * smooth(0.25, 0.45, v)), hairM);
  }
  // neck
  const neck = blob(u, v, 0.50, 0.385, 0.06, 0.07, 0.3);
  if (neck > 0) { over(mix(C.skinShadow, C.skin, smooth(0.36, 0.42, v) * 0.8 + du * 2), neck); skin = Math.max(skin, neck); }
  // face: lit from the upper left, shadowed toward the right
  const face = blob(u, v, FACE.u, FACE.v, FACE.ru, FACE.rv, 0.18, FACE.tilt);
  if (face > 0) {
    let f = mix(C.skin, C.skinShadow, clamp((u - FACE.u + 0.04) * 6) * 0.8);
    // eye sockets, nose shadow, nostrils, chin shadow
    for (const e of EYES) f = mix(f, C.skinShadow, 0.5 * blob(u, v, e.u, e.v - 0.004, e.w * 1.5, 0.022, 0.5));
    if (v > 0.255 && v < 0.305 && u > 0.516 && u < 0.53) f = mix(f, C.skinDeep, 0.45);
    f = mix(f, C.skinDeep, 0.7 * blob(u, v, 0.512, 0.303, 0.014, 0.006, 0.4));
    f = mix(f, C.skinShadow, 0.4 * blob(u, v, 0.51, 0.36, 0.05, 0.012, 0.6));
    over(f, face); skin = Math.max(skin, face);
  }
  // the chair's armrest, then her folded hands (right hand over left)
  if (v > 0.815 && v < 0.84 && u < 0.33) over(C.wood, 1);
  const hands = Math.max(
    blob(u, v, 0.395, 0.845, 0.10, 0.038, 0.3, 0.15),
    blob(u, v, 0.53, 0.872, 0.135, 0.034, 0.3, -0.05),
    blob(u, v, 0.67, 0.855, 0.05, 0.04, 0.3));
  if (hands > 0) {
    const knuckle = 0.5 + 0.5 * Math.sin(u * 150);
    over(mix(C.skin, C.skinShadow, 0.2 + 0.3 * knuckle * smooth(0.86, 0.9, v)), hands);
    skin = Math.max(skin, hands);
  }

  FIG[i] = c; FIGA[i] = a; SKIN[i] = skin;
}
// her outline, for the underdrawing stage
for (let i = 0; i < N; i++) {
  const x = i % COLS;
  const r = x < COLS - 1 ? FIGA[i + 1] : 0, d = i + COLS < N ? FIGA[i + COLS] : 0;
  if ((FIGA[i] > 0.5) !== (r > 0.5) || (FIGA[i] > 0.5) !== (d > 0.5)) EDGE[i] = 1;
}

// ---------- where you are looking ----------
const look = { u: 0.5, v: 0.45, active: false, eyeU: 0, eyeV: 0, smile: 0 };
function aim(e) {
  const r = canvas.getBoundingClientRect();
  look.u = (e.clientX - r.left) / r.width;
  look.v = (e.clientY - r.top) / r.height;
  look.active = true;
}
addEventListener('pointermove', aim, { passive: true });
addEventListener('pointerdown', aim, { passive: true });
document.addEventListener('pointerleave', () => { look.active = false; });

// ---------- per-frame drawing ----------
const colors = new Array(N);
const glow = new Float32Array(N);
const forced = new Array(N); // a specific character instead of the shading ramp
let T = 0;

const STAGES = { ground: 0, land: 1.8, under: 4.6, light: 7.8, eyes: 10.6, smile: 12.0 };
const FINISHED = 15;

function compose() {
  const t = T;
  forced.fill(undefined);
  glow.fill(0);

  // follow the pointer (or drift gently when nobody is pointing)
  const tu = look.active ? look.u : 0.5 + 0.08 * Math.sin(T * 0.4);
  const tv = look.active ? look.v : 0.4 + 0.03 * Math.sin(T * 0.3);
  look.eyeU += (clamp((tu - 0.5) * 1.6 + 0.5) - 0.5 - look.eyeU) * 0.12;
  look.eyeV += (clamp((tv - 0.24) * 2 + 0.5) - 0.5 - look.eyeV) * 0.12;
  const atMouth = look.active ? Math.exp(-(((tu - MOUTH.u) / 0.09) ** 2 + ((tv - MOUTH.v) / 0.06) ** 2)) : 0;
  const smileTarget = ease((t - STAGES.smile) / 1.8) * (1 - 0.75 * atMouth) * (0.9 + 0.1 * Math.sin(T * 0.7));
  look.smile += (smileTarget - look.smile) * 0.06;

  const landReach = ease((t - STAGES.land) / 2.6) * 0.72;
  const underT = t - STAGES.under;
  const lightT = t - STAGES.light;

  for (let i = 0; i < N; i++) {
    const u = U[i], v = V[i], n = rnd(i, 1);
    let c = null;

    // 1) warm ground layer, dabbed on
    if (rnd(i, 5) < (t - STAGES.ground) / 1.6) c = shade(C.ground, 0.45 + 0.2 * n);

    // 2) the landscape emerges from the haze, far to near
    if (v + n * 0.05 < landReach) {
      c = LAND[i];
      const mist = Math.sin(u * 7 + v * 22 - T * 0.35 + Math.sin(u * 3 + T * 0.2) * 2);
      if (v < 0.6 && mist > 0.75) c = mix(c, C.mist, 0.3 * (mist - 0.75) * 4);
      if (WATER[i]) {
        const sh = Math.sin(u * 90 - T * 1.5 + v * 200);
        forced[i] = sh > 0.7 ? '~' : undefined;
        if (sh > 0.85) glow[i] = 0.3;
      }
    }

    // 3) underdrawing: her outline is traced top to bottom, then filled in shadow
    if (FIGA[i] > 0.02 && underT > 0) {
      const traced = EDGE[i] && v < underT / 1.4;
      const filled = rnd(i, 9) < (underT - 1.2 - v) / 1.4;
      if (filled) c = c ? mix(c, shade(FIG[i], 0.55), FIGA[i]) : shade(FIG[i], 0.55);
      else if (traced) { c = hex('#2a1d10'); forced[i] = '*'; }

      // 4) light falls from the upper left and brings out her skin
      if (filled && SKIN[i] > 0) {
        const lit = clamp((lightT * 0.9 - (u * 0.5 + v * 1.2) + 0.2) * 2.2);
        if (lit > 0) c = mix(c, FIG[i], lit * FIGA[i]);
      } else if (filled) {
        c = mix(c, FIG[i], clamp(lightT / 2) * FIGA[i]);
      }
    }
    colors[i] = c;
  }

  // 5) eyes open, then follow you
  const open = ease((t - STAGES.eyes) / 0.9);
  if (t > STAGES.eyes - 0.6) {
    EYES.forEach((e, k) => {
      const blink = Math.sin(T * 0.9 + k * 0.2) > 0.995 ? 0.15 : 1; // an occasional blink
      const hh = 0.015 * Math.max(0.12, open * blink);
      for (let y = Math.floor((e.v - 0.03) * ROWS); y <= (e.v + 0.03) * ROWS; y++) {
        for (let x = Math.floor((e.u - e.w * 1.3) * COLS); x <= (e.u + e.w * 1.3) * COLS; x++) {
          const i = y * COLS + x, du = (U[i] - e.u) / e.w, dv = V[i] - e.v;
          if (Math.abs(du) > 1) continue;
          const lid = hh * (1 - du * du);
          if (Math.abs(dv) > lid + 0.004) continue;
          const irisU = e.u + look.eyeU * e.w * 0.9, irisV = e.v + look.eyeV * hh * 0.8;
          const inIris = Math.hypot((U[i] - irisU) / (e.w * 0.42), (V[i] - irisV) / Math.max(hh, 0.006)) < 1;
          if (open < 0.2) { colors[i] = C.eye; forced[i] = '-'; }
          else if (inIris) { colors[i] = C.iris; forced[i] = '@'; }
          else if (Math.abs(dv) > lid - 0.004) { colors[i] = C.eye; forced[i] = du < -0.6 ? '(' : du > 0.6 ? ')' : '-'; }
          else { colors[i] = mix(C.skin, C.skinShadow, 0.15); forced[i] = '-'; }
        }
      }
    });
  }

  // 6) the smile: corners lift (and soften when you stare at them)
  if (t > STAGES.light + 1.8) {
    const s = look.smile;
    for (let y = Math.floor((MOUTH.v - 0.02) * ROWS); y <= (MOUTH.v + 0.02) * ROWS; y++) {
      for (let x = Math.floor((MOUTH.u - MOUTH.w) * COLS); x <= (MOUTH.u + MOUTH.w) * COLS; x++) {
        const i = y * COLS + x, du = (U[i] - MOUTH.u) / MOUTH.w;
        if (Math.abs(du) > 1) continue;
        const curve = MOUTH.v - s * 0.011 * du * du + 0.002;
        if (Math.abs(V[i] - curve) > 0.0055) continue;
        const corner = Math.abs(du) > 0.62 && s > 0.25;
        colors[i] = corner ? mix(C.lipShadow, C.skinShadow, 1 - s) : mix(C.lip, C.lipShadow, Math.abs(du));
        forced[i] = corner ? (du < 0 ? '\\' : '/') : (Math.abs(du) < 0.3 ? '=' : '-');
      }
    }
  }
}

// ---------- painting the grid onto the canvas ----------
const RAMP = ' .:-=+*#%@';
const tiles = document.createElement('canvas'); tiles.width = COLS; tiles.height = ROWS;
const tilesCtx = tiles.getContext('2d'); const tileImage = tilesCtx.createImageData(COLS, ROWS);
const lights = document.createElement('canvas'); lights.width = COLS; lights.height = ROWS;
const lightsCtx = lights.getContext('2d'); const lightImage = lightsCtx.createImageData(COLS, ROWS);
const soft = document.createElement('canvas'); soft.width = COLS; soft.height = ROWS;
const softCtx = soft.getContext('2d'); const canBlur = 'filter' in softCtx;
const BASE = hex('#14100a');
const styleCache = new Map();

function paint() {
  const tp = tileImage.data, lp = lightImage.data;
  const buckets = new Map();
  for (let i = 0; i < N; i++) {
    const c = colors[i], o = i * 4;
    tp[o + 3] = 255; lp[o + 3] = 0;
    if (!c) { tp[o] = BASE[0]; tp[o + 1] = BASE[1]; tp[o + 2] = BASE[2]; continue; }
    tp[o] = BASE[0] + (c[0] - BASE[0]) * 0.34;
    tp[o + 1] = BASE[1] + (c[1] - BASE[1]) * 0.34;
    tp[o + 2] = BASE[2] + (c[2] - BASE[2]) * 0.34;
    if (glow[i]) { lp[o] = c[0]; lp[o + 1] = c[1]; lp[o + 2] = c[2]; lp[o + 3] = glow[i] * 255; }

    let ch = forced[i];
    if (!ch) {
      const lum = (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255;
      ch = RAMP[Math.min(RAMP.length - 1, Math.max(0, Math.floor((lum * 0.98 + (rnd(i, 2) - 0.5) * 0.1) * RAMP.length)))];
      if (ch === ' ') continue;
    }
    // brighten the ink a little (a character only covers part of its cell), then group by color
    const r = Math.min(255, c[0] * 1.15) >> 3, g = Math.min(255, c[1] * 1.15) >> 3, b = Math.min(255, c[2] * 1.15) >> 3;
    const key = (r << 10) | (g << 5) | b;
    let style = styleCache.get(key);
    if (!style) { style = `rgb(${r << 3},${g << 3},${b << 3})`; styleCache.set(key, style); }
    let list = buckets.get(style);
    if (!list) buckets.set(style, (list = []));
    list.push(i, ch);
  }
  tilesCtx.putImageData(tileImage, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tiles, 0, 0, W, H);
  for (const [style, list] of buckets) {
    ctx.fillStyle = style;
    for (let k = 0; k < list.length; k += 2) ctx.fillText(list[k + 1], PX[list[k]], PY[list[k]] + CH * 0.06);
  }
  lightsCtx.putImageData(lightImage, 0, 0);
  softCtx.clearRect(0, 0, COLS, ROWS);
  if (canBlur) softCtx.filter = 'blur(0.8px)';
  softCtx.drawImage(lights, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.7;
  ctx.drawImage(soft, 0, 0, W, H);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

ctx.font = `bold ${Math.round(CH * 1.0)}px ui-monospace, "JetBrains Mono", Menlo, Consolas, monospace`;
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';

function render(time) {
  T = time;
  compose();
  paint();
}

// ---------- playback ----------
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let start, frameId, last = 0;

function frame(now) {
  start ??= now;
  if (now - last < 30) { frameId = requestAnimationFrame(frame); return; } // ~30 fps is plenty
  last = now;
  const time = (now - start) / 1000;
  // With reduced motion, finish the build-up and then only follow the pointer.
  render(reducedMotion.matches ? Math.max(time, FINISHED) : time);
  frameId = requestAnimationFrame(frame);
}

function replay() {
  cancelAnimationFrame(frameId);
  start = undefined;
  look.smile = 0;
  frameId = requestAnimationFrame(frame);
}

document.getElementById('replay').addEventListener('click', replay);
frameId = requestAnimationFrame(frame);
