/*
 * The Starry Night (Vincent van Gogh, 1889), redrawn in animated ASCII.
 *
 * The painting is a grid of COLS x ROWS character cells. Each frame, the layers
 * below "paint" into that grid with put(). Layers start one after another, so the
 * painting builds itself up, then everything keeps moving:
 *
 *   sky -> currents -> hills -> village -> stars -> moon -> cypress
 *
 * Coordinates are canvas pixels (px, py) of each cell's center, so shapes don't
 * depend on how many cells there are.
 */

const canvas = document.getElementById('art');
const ctx = canvas.getContext('2d', { alpha: false });
const W = canvas.width, H = canvas.height;
const COLS = 128, ROWS = 72, N = COLS * ROWS;
const CW = W / COLS, CH = H / ROWS;

// ---------- small math helpers ----------
const clamp = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const pick = (pal, t) => pal[Math.min(pal.length - 1, Math.max(0, Math.floor(t * pal.length)))];

// Repeatable "random" number in [0, 1) for a pair of integers.
function rnd(a, b) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul((b | 0) + 0x165667b1, 0x61c88647);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

// ---------- palettes ----------
const BASE = '#070c1d';
const SKY = ['#0a1640', '#0f2058', '#152b70', '#1c3787', '#25469c', '#3157ad'];
const SWIRL = ['#4f7fc4', '#6d9fd6', '#93c0e3', '#bfdcec', '#e6f3f1'];
const WIND_TEAL = ['#3d7f9e', '#58a0b3', '#7fbfc2'];
const STAR = ['#fffbe0', '#ffe873', '#f7cf45', '#e4c947', '#bccb5e', '#8fb7a0'];
const MOON = ['#fff0a8', '#ffd84a', '#ffbd2e', '#f29b22'];
const HILL = ['#1d3780', '#284b9c', '#365fb3', '#5079c4', '#8fb0de'];
const NEAR_HILL = ['#0f1d45', '#162a5a', '#1f3a6d'];
const GROUND = ['#0b1830', '#10233d', '#16304b', '#1f3f5a'];
const WALL = ['#21345c', '#2e4470', '#455a82'];
const ROOF = ['#17254a', '#24365f', '#34497a'];
const WINDOW = ['#ffd84a', '#ffe98a'];
const CYPRESS = ['#0a140e', '#122016', '#1c2e19', '#2a3f1f', '#3d4d24', '#5a5a2a', '#7a6c34'];

// ---------- the cell grid ----------
const glyphs = new Array(N);
const colors = new Array(N);
const glow = new Float32Array(N);
const PX = new Float32Array(N), PY = new Float32Array(N);
for (let i = 0; i < N; i++) {
  PX[i] = ((i % COLS) + 0.5) * CW;
  PY[i] = (Math.floor(i / COLS) + 0.5) * CH;
}

function put(i, glyph, color, light = 0) {
  glyphs[i] = glyph;
  colors[i] = color;
  glow[i] = light;
}
const cellAt = (px, py) => {
  const x = Math.floor(px / CW), y = Math.floor(py / CH);
  return x < 0 || y < 0 || x >= COLS || y >= ROWS ? -1 : y * COLS + x;
};

// ---------- composition ----------
// Horizon of the far hills, and the nearer hill line in front of the village.
const ridge = (px) => H * (0.635 - 0.06 * px / W + 0.035 * Math.sin(px / W * 5.4 + 0.5) + 0.016 * Math.sin(px / W * 15 + 2));
const nearRidge = (px) => ridge(px) + H * (0.12 + 0.025 * Math.sin(px / W * 7 + 1.3));
const RIDGE = Float32Array.from({ length: COLS }, (_, x) => ridge((x + 0.5) * CW));
const NEAR = Float32Array.from({ length: COLS }, (_, x) => nearRidge((x + 0.5) * CW));

// The swirling wind: a steady breeze plus whirlpools (the great double swirl in the middle).
const VORTICES = [
  { x: 0.43 * W, y: 0.37 * H, r: 150, spin: 1.0 },
  { x: 0.60 * W, y: 0.43 * H, r: 105, spin: -1.0 },
  { x: 0.27 * W, y: 0.20 * H, r: 70, spin: 0.8 },
  { x: 0.76 * W, y: 0.25 * H, r: 80, spin: -0.7 },
];

// Brush-stroke direction at every cell, turned into a character: - \ | /
const STROKE = new Array(N);
const STROKE_CHARS = ['-', '\\', '|', '/'];
for (let i = 0; i < N; i++) {
  let vx = 1, vy = 0.35 * Math.sin(PX[i] / 150 + PY[i] / 220);
  for (const v of VORTICES) {
    const dx = PX[i] - v.x, dy = PY[i] - v.y, r = Math.hypot(dx, dy) + 1;
    const pull = 3.2 * v.spin * Math.exp(-(r * r) / (v.r * v.r * 1.6));
    vx += (-dy / r) * pull;
    vy += (dx / r) * pull;
  }
  let a = Math.atan2(vy, vx);
  if (a < 0) a += Math.PI;
  STROKE[i] = STROKE_CHARS[Math.round(a / (Math.PI / 4)) % 4];
}

// Stars: [x, y, halo radius] as fractions of the canvas, radius in pixels.
const STARS = [
  [0.07, 0.11, 34], [0.235, 0.33, 44], [0.30, 0.09, 30], [0.43, 0.15, 26],
  [0.535, 0.075, 32], [0.655, 0.20, 40], [0.745, 0.085, 26], [0.715, 0.48, 36],
  [0.925, 0.40, 32], [0.85, 0.30, 22], [0.35, 0.52, 24],
].map(([x, y, r]) => ({ x: x * W, y: y * H, r }));

const MOON_AT = { x: 0.875 * W, y: 0.135 * H, r: 40, halo: 92 };

// The village: houses scattered below the hills, plus the church and its steeple.
const HOUSES = [];
for (let k = 0; k < 30; k++) {
  const x = W * (0.30 + 0.66 * rnd(k, 1));
  const base = H * (0.80 + 0.17 * rnd(k, 2));
  HOUSES.push({ x, base, w: 22 + 26 * rnd(k, 3), h: 16 + 16 * rnd(k, 4), roof: 9 + 7 * rnd(k, 5), seed: k });
}
HOUSES.push({ x: 0.555 * W, base: 0.88 * H, w: 34, h: 42, roof: 10, seed: 99, church: true });
HOUSES.sort((a, b) => a.base - b.base); // farther houses first, nearer ones overlap them

// ---------- layers ----------
let T = 0; // seconds since start (keeps running after the build-up, for motion)

function sky(t) {
  // night sky goes on stroke by stroke
  for (let i = 0; i < N; i++) {
    const x = i % COLS;
    if (PY[i] > RIDGE[x] + 4) continue;
    if (rnd(i, 7) > t / 2) continue;
    const depth = PY[i] / H * 1.15 + 0.18 * Math.sin(PX[i] / 130 + PY[i] / 85 + T * 0.35);
    put(i, STROKE[i], pick(SKY, depth));
  }
}

function currents(t) {
  // light rolls through the sky in waves, and the whirlpools start turning
  const reach = ease(t / 2.6);
  for (let i = 0; i < N; i++) {
    const x = i % COLS, px = PX[i], py = PY[i];
    if (py > RIDGE[x] + 4) continue;
    let band = 0.55 * Math.sin(py / 26 + 2.2 * Math.sin(px / 180 + T * 0.22) - T * 0.8)
      + 0.14 * Math.sin(px / 60 + py / 40 + T * 0.4) - 0.02;
    let inside = 0;
    if (px > W * reach * 1.15) band = -1;
    let teal = false;
    for (const v of VORTICES) {
      const dx = px - v.x, dy = py - v.y, r = Math.hypot(dx, dy);
      if (r > v.r * 1.3 * reach) continue;
      const arm = Math.sin(r / (v.r * 0.11) - Math.atan2(dy, dx) * 2 * v.spin - T * 1.3);
      const fade = Math.exp(-(r * r) / (v.r * v.r * 0.9));
      band = Math.max(band, (0.55 + 0.6 * arm) * fade + 0.2 * fade);
      if (arm < -0.6 && fade > 0.4) teal = true;
      inside = Math.max(inside, fade);
    }
    if (teal && band < 0.4) { put(i, STROKE[i], pick(WIND_TEAL, rnd(i, 3))); continue; }
    if (band < 0.35) { if (inside > 0.35) put(i, STROKE[i], SKY[4]); continue; }
    const s = clamp((band - 0.35) / 0.75);
    put(i, s > 0.85 ? '~' : STROKE[i], pick(SWIRL, s), s > 0.9 ? 0.25 : 0);
  }
}

function hills(t) {
  // the hills rise out of the dark, the nearer slope in front
  const rise = ease(t / 1.8);
  for (let i = 0; i < N; i++) {
    const x = i % COLS, py = PY[i];
    const top = H - rise * (H - RIDGE[x]);
    if (rise > 0.98 && py < RIDGE[x] && py > RIDGE[x] - CH * 1.1) { put(i, '~', '#0d1a46'); continue; }
    if (py < top) continue;
    if (py < NEAR[x]) {
      const fromTop = (py - RIDGE[x]) / (NEAR[x] - RIDGE[x]);
      const ripple = Math.sin(PX[i] / 30 - py / 7 + T * 0.6);
      const edge = py - RIDGE[x] < CH * 1.2;
      const slope = RIDGE[Math.min(COLS - 1, x + 1)] - RIDGE[Math.max(0, x - 1)];
      const ch = edge ? '~' : ripple > 0.35 ? (slope < -2 ? '/' : slope > 2 ? '\\' : '~') : '-';
      put(i, ch, edge ? HILL[4] : pick(HILL, 0.85 - fromTop * 0.8 + ripple * 0.15), edge ? 0.12 : 0);
    } else {
      const sway = Math.sin(PX[i] / 40 + py / 14 + T * 0.9);
      put(i, sway > 0.5 ? '*' : sway < -0.5 ? '%' : '-', pick(GROUND, 0.5 + sway * 0.4 + rnd(i, 9) * 0.2));
    }
    if (py < NEAR[x] + 8 && py >= NEAR[x] - 2 && py > top) put(i, '~', NEAR_HILL[2]);
  }
}

function village(t) {
  // houses appear one by one, then their windows light up
  HOUSES.forEach((hs, n) => {
    const shown = t - n * 0.07;
    if (shown < 0) return;
    const lit = clamp((shown - 0.6) / 0.6);
    const left = hs.x - hs.w / 2, right = hs.x + hs.w / 2, top = hs.base - hs.h;
    for (let py = top - hs.roof; py <= hs.base; py += CH) {
      for (let px = left - CW; px <= right + CW; px += CW) {
        const i = cellAt(px, py);
        if (i < 0) continue;
        const cx = PX[i], cy = PY[i];
        if (cy < top) { // pitched roof
          const half = (hs.w / 2 + CW * 0.6) * (cy - (top - hs.roof)) / hs.roof;
          if (Math.abs(cx - hs.x) > half) continue;
          const edge = Math.abs(Math.abs(cx - hs.x) - half) < CW;
          put(i, edge ? (cx < hs.x ? '/' : '\\') : '=', pick(ROOF, rnd(i, hs.seed)));
        } else if (cx >= left && cx <= right) { // walls and windows
          const win = rnd(i, hs.seed + 50) < 0.22 && cy < hs.base - CH * 0.6 && Math.abs(cx - hs.x) < hs.w / 2 - CW * 0.5;
          if (win && lit > rnd(i, 11)) {
            const flicker = 0.85 + 0.15 * Math.sin(T * 3 + i);
            put(i, '#', WINDOW[rnd(i, 12) < 0.5 ? 0 : 1], 0.55 * flicker);
          } else put(i, cx === left ? '[' : '#', pick(WALL, rnd(i, hs.seed + 1)));
        }
      }
    }
    if (hs.church) { // the steeple, pointing up past the hills
      const tipY = H * 0.585;
      for (let py = tipY; py < top - hs.roof + CH; py += CH) {
        const i = cellAt(hs.x, py);
        if (i >= 0 && shown > 0.3) put(i, py < tipY + CH * 2 ? '^' : '|', '#5d74a6');
      }
    }
  });
}

function stars(t) {
  // each star ignites, and its halo ripples outward forever
  STARS.forEach((s, n) => {
    const grow = ease((t - n * 0.13) / 0.9);
    if (grow <= 0) return;
    const R = s.r * grow;
    const pulse = 1 + 0.08 * Math.sin(T * 2.2 + n * 1.7);
    for (let py = s.y - R * 1.4; py <= s.y + R * 1.4; py += CH) {
      for (let px = s.x - R * 1.4; px <= s.x + R * 1.4; px += CW) {
        const i = cellAt(px, py);
        if (i < 0) continue;
        const d = Math.hypot(PX[i] - s.x, (PY[i] - s.y) * 1.05) / (R * pulse);
        if (d > 1.15) continue;
        if (d < 0.18) put(i, '@', STAR[0], 1);
        else if (d < 0.42) put(i, '*', STAR[1], 0.8);
        else {
          const ring = Math.floor(d * 5 - T * 1.6) & 3;
          if (rnd(i, n) < 0.12 && d > 0.8) continue;
          const tone = Math.min(STAR.length - 1, 2 + Math.floor((d - 0.42) * 4) + (ring === 0 ? -1 : 0));
          put(i, 'oO0o'[ring], STAR[tone], d < 0.7 ? 0.35 : 0.12);
        }
      }
    }
  });
}

function moon(t) {
  // the crescent moon, wrapped in its own burning halo
  const m = MOON_AT, grow = ease(t / 1.4);
  if (grow <= 0) return;
  const halo = m.halo * grow;
  for (let py = m.y - halo; py <= m.y + halo; py += CH) {
    for (let px = m.x - halo; px <= m.x + halo; px += CW) {
      const i = cellAt(px, py);
      if (i < 0) continue;
      const dx = PX[i] - m.x, dy = PY[i] - m.y, d = Math.hypot(dx, dy);
      if (d > halo) continue;
      const inDisc = d < m.r * grow;
      const inShadow = Math.hypot(dx + m.r * 0.5, dy + m.r * 0.3) < m.r * 0.82 * grow;
      if (inDisc && !inShadow) put(i, '@', d < m.r * 0.6 ? MOON[0] : MOON[1], 1);
      else if (inDisc) put(i, '%', '#c7861f', 0.35);
      else {
        const swirl = Math.sin(d / 9 - Math.atan2(dy, dx) * 3 - T * 1.4);
        const k = (d - m.r) / (m.halo - m.r);
        if (swirl < -0.2 && k > 0.4) continue;
        put(i, swirl > 0.3 ? 'o' : '~', pick(MOON.slice(1), k + 0.1 * swirl), 0.45 * (1 - k));
      }
    }
  }
}

function cypress(t) {
  // the cypress grows up from the ground like a dark flame
  const top = H - ease(t / 2.4) * H * 0.97;
  const foot = H, height = foot - H * 0.03;
  for (let i = 0; i < N; i++) {
    const py = PY[i];
    if (py < top) continue;
    const h = (foot - py) / height; // 0 at the ground, 1 at the tip
    const lick = Math.sin(py / 26 + T * 1.3) * 0.22 + Math.sin(py / 11 - T * 0.9) * 0.1;
    const tongue = 0.35 * Math.max(0, Math.sin(py / 38 + T * 1.2 + h * 4));
    const half = W * 0.072 * Math.pow(Math.max(0, 1 - h), 0.8) * (1 + lick + tongue) + (h < 0.05 ? W * 0.012 : 0);
    const center = W * 0.17 + 16 * Math.sin(py / 95 + T * 0.5) * h + W * 0.015 * h;
    const off = PX[i] - center;
    if (Math.abs(off) > half) continue;
    const across = off / (half + 1);
    const curl = Math.sin(py / 18 + across * 3 + T * 1.1);
    const ch = Math.abs(across) > 0.75 ? (across < 0 ? '(' : ')') : curl > 0.45 ? ')' : curl < -0.45 ? '(' : '|';
    const lightSide = across > 0.35 ? 0.3 : across < -0.6 ? -0.1 : 0; // moonlight catches the right edge
    const vein = Math.sin(py / 7 + across * 5 - T * 0.8) > 0.7 ? 0.25 : 0;
    put(i, ch, pick(CYPRESS, 0.15 + lightSide + vein + 0.4 * (curl * 0.5 + 0.5) * rnd(i, 21)));
  }
}

// Order and start time (seconds) of each layer.
const LAYERS = [
  [0, sky], [2.2, currents], [4.9, hills], [6.6, village],
  [9.4, stars], [12.0, moon], [13.6, cypress],
];
const FINISHED = 17;

// ---------- painting the grid onto the canvas ----------
// 1) a dim tile behind every character, 2) the characters, 3) a soft glow for lights.
const tiles = document.createElement('canvas');
tiles.width = COLS; tiles.height = ROWS;
const tilesCtx = tiles.getContext('2d');
const tileImage = tilesCtx.createImageData(COLS, ROWS);
const lights = document.createElement('canvas');
lights.width = COLS; lights.height = ROWS;
const lightsCtx = lights.getContext('2d');
const lightImage = lightsCtx.createImageData(COLS, ROWS);
const soft = document.createElement('canvas');
soft.width = COLS; soft.height = ROWS;
const softCtx = soft.getContext('2d');
const canBlur = 'filter' in softCtx;

const rgbCache = new Map();
const rgb = (hex) => {
  let v = rgbCache.get(hex);
  if (!v) { const n = parseInt(hex.slice(1), 16); v = [n >> 16, (n >> 8) & 255, n & 255]; rgbCache.set(hex, v); }
  return v;
};
const baseRGB = rgb(BASE);

function paint() {
  const tp = tileImage.data, lp = lightImage.data;
  const buckets = new Map();
  for (let i = 0; i < N; i++) {
    const c = colors[i], o = i * 4;
    if (!glyphs[i]) {
      tp[o] = baseRGB[0]; tp[o + 1] = baseRGB[1]; tp[o + 2] = baseRGB[2]; tp[o + 3] = 255;
      lp[o + 3] = 0;
      continue;
    }
    const [r, g, b] = rgb(c);
    tp[o] = baseRGB[0] + (r - baseRGB[0]) * 0.3;
    tp[o + 1] = baseRGB[1] + (g - baseRGB[1]) * 0.3;
    tp[o + 2] = baseRGB[2] + (b - baseRGB[2]) * 0.3;
    tp[o + 3] = 255;
    lp[o] = r; lp[o + 1] = g; lp[o + 2] = b; lp[o + 3] = glow[i] * 255;
    let list = buckets.get(c);
    if (!list) buckets.set(c, (list = []));
    list.push(i);
  }
  tilesCtx.putImageData(tileImage, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tiles, 0, 0, W, H);

  for (const [c, list] of buckets) {
    ctx.fillStyle = c;
    for (const i of list) ctx.fillText(glyphs[i], PX[i], PY[i] + CH * 0.06);
  }

  lightsCtx.putImageData(lightImage, 0, 0);
  softCtx.clearRect(0, 0, COLS, ROWS);
  if (canBlur) softCtx.filter = 'blur(0.8px)';
  softCtx.drawImage(lights, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.75;
  ctx.drawImage(soft, 0, 0, W, H);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

ctx.font = `bold ${Math.round(CH * 0.98)}px ui-monospace, "JetBrains Mono", Menlo, Consolas, monospace`;
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';

function render(time) {
  T = time;
  glyphs.fill(undefined);
  for (const [start, layer] of LAYERS) if (T >= start) layer(T - start);
  if (T < 1.4) { // a few first sparks in the dark
    for (let k = 0; k < 40; k++) {
      const s = Math.sin(T * 3 + k * 2.1);
      const i = Math.floor(rnd(k, 31) * N);
      if (s > 0.6) put(i, s > 0.9 ? '*' : '+', STAR[1], s);
    }
  }
  trail.apply(glyphs, colors, glow);
  paint();
}

// ---------- the scramble trail (see ../shared/scramble-trail.js) ----------
// Your cursor stirs the sky like another gust of wind: characters spin into
// brush strokes and glitch symbols, light up, then heal back into the painting.
const tintCache = new Map();
function brighten(hex, amount) {
  const step = Math.min(4, Math.round(amount * 4));
  const key = hex + step;
  let out = tintCache.get(key);
  if (!out) {
    const n = parseInt(hex.slice(1), 16), k = step * 0.18;
    const ch = (v, to) => Math.round(v + (to - v) * k).toString(16).padStart(2, '0');
    out = '#' + ch(n >> 16, 0xe6) + ch((n >> 8) & 255, 0xf3) + ch(n & 255, 0xff);
    tintCache.set(key, out);
  }
  return out;
}
// If the shared trail script didn't load, paint normally without it.
const trail = !window.ScrambleTrail ? { apply() {} } : ScrambleTrail.attach(canvas, {
  cols: COLS, rows: ROWS, radius: 3.5, heal: 1.8, swirl: true,
  chars: '#%&01*+@~', tint: brighten,
});

// ---------- playback ----------
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let start, frameId;

let last = 0;
function frame(now) {
  start ??= now;
  if (now - last < 30) { frameId = requestAnimationFrame(frame); return; }
  last = now;
  const time = (now - start) / 1000;
  const moving = !reducedMotion.matches;
  render(moving ? time : Math.min(time, FINISHED));
  if (moving || time < FINISHED) frameId = requestAnimationFrame(frame);
}

function replay() {
  cancelAnimationFrame(frameId);
  start = undefined;
  frameId = requestAnimationFrame(frame);
}

document.getElementById('replay').addEventListener('click', replay);
if (reducedMotion.matches) render(FINISHED);
else frameId = requestAnimationFrame(frame);
