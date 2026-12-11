/*
 * The Scream (Edvard Munch, 1893), redrawn in animated ASCII.
 *
 * Munch painted the scream as something you could almost see: a cry passing
 * through nature, bending the sky and the water. Here it literally does. Each
 * scream sends rings of sound out from the figure's mouth that warp and light up
 * everything they pass through. Tap the painting to make him scream again.
 *
 * Build-up: sky -> fjord and hills -> bridge -> two walkers -> the figure -> scream
 *
 * The landscape is drawn with long wavy strokes ( ~ - / \ ) following its flow,
 * like Munch's brushwork; the figure uses density shading ( .:-=+*#%@ ).
 */

const canvas = document.getElementById('art');
const ctx = canvas.getContext('2d', { alpha: false });
const W = canvas.width, H = canvas.height;
const COLS = 106, ROWS = 90, N = COLS * ROWS;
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
// distance inside an ellipse in u,v (1 = on the edge), corrected for the canvas shape
const ell = (u, v, cu, cv, ru, rv) => Math.sqrt(((u - cu) / ru) ** 2 + ((v - cv) / rv) ** 2);
// a stroke character for a direction (dx, dy in screen space)
function stroke(dx, dy) {
  let a = Math.atan2(dy, dx); if (a < 0) a += Math.PI;
  const k = Math.round(a / (Math.PI / 4)) % 4;
  return k === 0 ? '~' : k === 1 ? '\\' : k === 2 ? '|' : '/';
}

const U = new Float32Array(N), V = new Float32Array(N), PX = new Float32Array(N), PY = new Float32Array(N);
for (let i = 0; i < N; i++) {
  PX[i] = ((i % COLS) + 0.5) * CW; PY[i] = (Math.floor(i / COLS) + 0.5) * CH;
  U[i] = PX[i] / W; V[i] = PY[i] / H;
}

// ---------- colors ----------
const SKY = ['#b8261c', '#d8441e', '#ec7a26', '#f2a83a', '#e9c25a', '#ec7a26', '#d8441e'].map(hex);
const SKY_LOW = hex('#3f8a8a'); // blue-green streaks near the horizon
const C = {
  water: hex('#1c3b72'), waterLight: hex('#34609a'), waterDeep: hex('#10244d'),
  hillWarm: hex('#a6602a'), hillGreen: hex('#4d6b3a'), hillDark: hex('#263a32'), shore: hex('#c7843a'),
  deck: hex('#a2602c'), deckDark: hex('#6d3c1a'), rail: hex('#3b2010'), railLight: hex('#c98a4a'),
  walker: hex('#151622'),
  robe: hex('#1e2436'), robeBlue: hex('#2e3b5c'),
  skull: hex('#d4c08c'), skullShade: hex('#97986e'), hand: hex('#c8b98e'),
  hollow: hex('#2a2418'), mouth: hex('#1a1410'),
  boat: hex('#e8d8b0'),
  ring: hex('#fff0b0'),
};

// ---------- the composition (u, v from 0 to 1) ----------
// The bridge starts in the middle distance on the left and sweeps down across the foreground.
const railTop = (u) => 0.455 + 0.36 * u;               // top rail
const horizon = (u) => 0.39 + 0.025 * Math.sin(u * 5 + 1);
const VP = { u: -0.04, v: 0.44 };                       // where the planks converge
const FIG = { u: 0.5, v: 0.595 };                         // center of the figure's head
const MOUTH = { u: 0.5, v: 0.672 };

// ---------- the scream: rings of sound ----------
const rings = [];          // start times of each scream
let lastScream = -99;
function scream() { if (T - lastScream > 0.8 && T > STAGE.figure + 1) { rings.push(T); lastScream = T; } }
canvas.addEventListener('pointerdown', scream);
addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') scream(); });

// ---------- per frame ----------
const colors = new Array(N), forced = new Array(N), glow = new Float32Array(N);
let T = 0;
const STAGE = { sky: 0, land: 2.2, bridge: 4.2, walkers: 6.0, figure: 7.6, scream: 10.2 };
const FINISHED = 13;
const SCREAM_EVERY = 6.5;

function compose() {
  const t = T;
  colors.fill(undefined); forced.fill(undefined); glow.fill(0);

  // automatic screams once the figure is there
  if (t > STAGE.scream && (rings.length === 0 || T - rings[rings.length - 1] > SCREAM_EVERY) && T - lastScream > SCREAM_EVERY) { rings.push(T); lastScream = T; }
  while (rings.length && T - rings[0] > 4) rings.shift();
  const screaming = rings.reduce((m, s) => Math.max(m, Math.exp(-((((T - s) - 0.5) / 0.6) ** 2))), 0); // 0..1

  const skyIn = ease((t - STAGE.sky) / 2.2), landIn = ease((t - STAGE.land) / 2), bridgeIn = ease((t - STAGE.bridge) / 1.6);

  for (let i = 0; i < N; i++) {
    let u = U[i], v = V[i];
    // sound rings push everything outward a little and light it up as they pass
    let ringGlow = 0;
    for (const s of rings) {
      const age = T - s, r = Math.hypot((u - MOUTH.u) * ASPECT, v - MOUTH.v);
      const front = age * 0.55, d = r - front;
      const k = Math.exp(-((d / 0.035) ** 2)) * Math.max(0, 1 - age / 3.2);
      if (k > 0.01) {
        const nx = (u - MOUTH.u) * ASPECT / (r + 1e-4), ny = (v - MOUTH.v) / (r + 1e-4);
        u += nx * k * 0.025 / ASPECT; v += ny * k * 0.025;
        ringGlow = Math.max(ringGlow, k);
      }
    }
    const n = rnd(i, 3);
    let c = null, g;

    const rt = railTop(u);
    if (v < rt - 0.004) {
      const hz = horizon(u);
      if (v < hz) {
        // 1) the burning sky, in waves that keep flowing
        if (rnd(i, 5) < skyIn * 1.3 - (1 - v / hz) * 0.3) {
          const phase = v * 30 + 2.4 * Math.sin(u * 3.2 + v * 5 + T * 0.32) - T * 0.55;
          c = SKY[Math.floor(((phase % SKY.length) + SKY.length) % SKY.length)];
          if (v > hz - 0.07 && Math.sin(u * 20 + phase) > 0.3) c = mix(c, SKY_LOW, 0.7);
          const slope = 2.4 * 3.2 * Math.cos(u * 3.2 + v * 5 + T * 0.32); // how the bands tilt
          g = stroke(30, -slope * 0.25 * ASPECT);
        }
      } else if (landIn > 0 && v < hz + landIn * (rt - hz)) {
        // 2) fjord and hills, rippling down from the horizon
        const water = ell(u, v, 0.66, 0.47, 0.42, 0.085) < 1 || (u > 0.32 && u < 0.78 && v > hz + 0.012 && v < 0.5);
        const rightHill = u > 0.72 && v < 0.43 + 0.08 * (u - 0.72) + 0.012 * Math.sin(u * 40);
        if (water && !rightHill) {
          const swirl = Math.sin(u * 26 + Math.sin(v * 60 + T * 0.4) * 1.8 - T * 0.3);
          c = mix(C.water, swirl > 0.5 ? C.waterLight : C.waterDeep, Math.abs(swirl) * 0.6);
          g = swirl > 0.7 ? '~' : swirl < -0.7 ? '-' : stroke(1, 0.3 * Math.cos(v * 60));
          // two little boats
          if (Math.hypot((u - 0.52) * ASPECT, v - 0.43) < 0.009 || Math.hypot((u - 0.61) * ASPECT, v - 0.415) < 0.007) { c = C.boat; g = '='; }
        } else {
          const contour = Math.sin(v * 70 - u * 9 + Math.sin(u * 7) * 2);
          c = u > 0.6 ? mix(C.hillWarm, C.hillGreen, 0.5 + 0.5 * Math.sin(u * 11 + v * 30)) : mix(C.hillDark, C.hillGreen, 0.4 + 0.3 * contour);
          if (Math.abs(ell(u, v, 0.66, 0.47, 0.42, 0.085) - 1.05) < 0.06) c = C.shore;
          g = contour > 0.3 ? '~' : contour < -0.5 ? '-' : stroke(1, -0.4);
        }
      }
    } else if (bridgeIn > 0) {
      // 3) the bridge: rails and planks shoot out from the vanishing point
      const reach = bridgeIn * 1.15;
      if (u < reach) {
        const below = v - rt, gap = 0.012 + 0.03 * u;
        if (below < gap * 2.2) {
          const line = Math.floor(below / (gap * 0.75));
          const onRail = Math.abs(below / (gap * 0.75) - line - 0.5) < 0.36;
          c = onRail ? (line % 2 ? C.rail : C.railLight) : mix(C.deckDark, C.rail, 0.5);
          g = onRail ? '\\' : ':';
        } else {
          const ang = Math.atan2(v - VP.v, u - VP.u);
          const plank = Math.sin(ang * 70);
          c = mix(C.deck, C.deckDark, 0.35 + 0.35 * plank + 0.1 * n);
          g = plank < -0.8 ? '.' : stroke(Math.cos(ang), Math.sin(ang));
        }
      }
    }
    if (c && ringGlow > 0.05) { c = mix(c, C.ring, ringGlow * 0.55); glow[i] = ringGlow * 0.45; }
    colors[i] = c; forced[i] = g;
  }

  // 4) two dark figures walk in along the bridge
  if (t > STAGE.walkers) {
    const walk = ease((t - STAGE.walkers) / 2);
    [[0.105, 0.46, 0.06], [0.175, 0.475, 0.07]].forEach(([wu, wv, h], k) => {
      const cu = -0.05 + (wu + 0.05) * walk + 0.002 * Math.sin(T * 0.8 + k);
      for (let y = Math.floor((wv - h) * ROWS); y <= wv * ROWS; y++) {
        for (let x = Math.floor((cu - 0.02) * COLS); x <= (cu + 0.02) * COLS; x++) {
          if (x < 0 || x >= COLS) continue;
          const i = y * COLS + x, du = (U[i] - cu) * ASPECT, dv = (V[i] - (wv - h)) / h; // 0 top .. 1 feet
          const half = dv < 0.12 ? 0.012 : dv < 0.2 ? 0.007 : 0.008 + 0.01 * Math.sin(Math.min(1, dv) * 2.6);
          if (Math.abs(du) < half) { colors[i] = C.walker; forced[i] = dv < 0.12 ? '=' : '#'; }
        }
      }
    });
  }

  // 5) the figure rises into view, then screams
  const figIn = ease((t - STAGE.figure) / 1.6);
  if (figIn > 0) {
    const tremble = screaming * 0.003 * Math.sin(T * 40);
    const open = 0.55 + 0.45 * screaming;
    const squeeze = 1 - 0.08 * screaming;
    for (let i = 0; i < N; i++) {
      const u = U[i] - tremble, v = V[i];
      if (v < FIG.v - 0.09) continue;
      if (rnd(i, 13) > figIn * 1.4 - (v - 0.5) * 0.3) continue;
      let c = null, g;
      // body: a dark robe swaying in an S down to the bottom edge
      if (v > 0.69) {
        const k = (v - 0.69) / 0.31;
        const center = 0.5 + 0.045 * Math.sin(k * 3.4 + 0.6 + T * 0.4) - 0.04 * k;
        const half = 0.045 + 0.075 * Math.pow(k, 0.9);
        if (Math.abs(u - center) < half) {
          const fold = Math.sin((u - center) * 60 + k * 8 + T * 0.4);
          c = mix(C.robe, C.robeBlue, 0.3 + 0.3 * fold); g = fold > 0.6 ? '(' : fold < -0.6 ? ')' : undefined;
        }
      }
      // arms bent up to the face
      for (const side of [-1, 1]) {
        const ex = 0.5 + side * 0.105, ey = 0.73;
        const along = clamp((v - (FIG.v + 0.02)) / (ey - FIG.v - 0.02));
        const ax = 0.5 + side * (0.075 * squeeze) + (ex - 0.5 - side * 0.075) * along;
        if (v > FIG.v + 0.02 && v < ey + 0.02 && Math.abs(u - ax) < 0.022) { c = shade(C.robe, 1.2); g = side < 0 ? '/' : '\\'; }
      }
      // skull-like head: wide at the top, narrow chin
      const dv = (v - FIG.v) / 0.105;
      const pinch = 1 - 0.2 * Math.exp(-(((dv - 0.25) / 0.3) ** 2)); // cheeks squeezed by the hands
      const halfW = 0.068 * Math.sqrt(Math.max(0, 1 - dv * dv)) * (dv < 0 ? 1.06 : 1 - 0.3 * dv) * pinch * squeeze;
      if (Math.abs(dv) < 1 && Math.abs(u - FIG.u) < halfW) {
        c = mix(C.skull, C.skullShade, clamp((u - FIG.u) * 9 + 0.35 + dv * 0.2)); g = undefined;
        // hollow eyes, nostrils, the open mouth
        for (const side of [-1, 1]) {
          const e = ell(u, v, FIG.u + side * 0.026, FIG.v - 0.012, 0.015, 0.024);
          if (e < 1) { c = e < 0.6 ? C.hollow : mix(C.skull, hex('#f2e6c4'), 0.6); g = e < 0.6 ? '@' : 'o'; }
          if (ell(u, v, FIG.u + side * 0.007, FIG.v + 0.03, 0.005, 0.006) < 1) { c = C.hollow; g = '.'; }
        }
        const m = ell(u, v, MOUTH.u, MOUTH.v - 0.008 * (open - 0.55), 0.019 * open, 0.034 * open);
        if (m < 1) { c = m < 0.75 ? C.mouth : shade(C.skullShade, 0.7); g = m < 0.75 ? '@' : 'O'; }
      }
      // long hands pressed against the cheeks
      for (const side of [-1, 1]) {
        const hu = FIG.u + side * 0.06 * squeeze;
        if (ell(u, v, hu, FIG.v + 0.025, 0.014, 0.065) < 1) { c = mix(C.hand, C.skullShade, 0.3 + 0.3 * Math.sin(v * 200)); g = '|'; }
      }
      if (c) { colors[i] = c; forced[i] = g; }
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
const BASE = hex('#1a0d08');
const styleCache = new Map();

function paint() {
  const tp = tileImage.data, lp = lightImage.data;
  const buckets = new Map();
  for (let i = 0; i < N; i++) {
    const c = colors[i], o = i * 4;
    tp[o + 3] = 255; lp[o + 3] = 0;
    if (!c) { tp[o] = BASE[0]; tp[o + 1] = BASE[1]; tp[o + 2] = BASE[2]; continue; }
    tp[o] = BASE[0] + (c[0] - BASE[0]) * 0.36;
    tp[o + 1] = BASE[1] + (c[1] - BASE[1]) * 0.36;
    tp[o + 2] = BASE[2] + (c[2] - BASE[2]) * 0.36;
    if (glow[i]) { lp[o] = c[0]; lp[o + 1] = c[1]; lp[o + 2] = c[2]; lp[o + 3] = glow[i] * 255; }
    let ch = forced[i];
    if (!ch) {
      const lum = (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255;
      ch = RAMP[Math.min(RAMP.length - 1, Math.max(0, Math.floor((lum * 1.1 + (rnd(i, 2) - 0.5) * 0.1) * RAMP.length)))];
      if (ch === ' ') continue;
    }
    const r = Math.min(255, c[0] * 1.12) >> 3, g = Math.min(255, c[1] * 1.12) >> 3, b = Math.min(255, c[2] * 1.12) >> 3;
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

function render(time) { T = time; compose(); paint(); }

// ---------- playback ----------
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let start, frameId, last = 0;
function frame(now) {
  start ??= now;
  if (now - last < 30) { frameId = requestAnimationFrame(frame); return; }
  last = now;
  const time = (now - start) / 1000;
  // with reduced motion: finish the build-up, then hold still (no automatic screams)
  if (reducedMotion.matches && time > FINISHED && !rings.length) { render(FINISHED); return; }
  render(time);
  frameId = requestAnimationFrame(frame);
}
function replay() { cancelAnimationFrame(frameId); start = undefined; rings.length = 0; lastScream = -99; frameId = requestAnimationFrame(frame); }
document.getElementById('replay').addEventListener('click', replay);
frameId = requestAnimationFrame(frame);
