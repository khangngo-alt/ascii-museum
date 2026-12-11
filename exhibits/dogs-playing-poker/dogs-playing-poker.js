/*
 * A Friend in Need (Cassius Marcellus Coolidge, 1903), the most famous of the
 * "Dogs Playing Poker" series, staged in animated ASCII.
 *
 * Like the Mona Lisa, shading comes from character density ( .:-=+*#%@ ), lit by
 * the hanging lamp. Each dog is built from soft shapes (skull, muzzle, ears, nose)
 * with settings per breed. The build-up:
 *
 *   room -> lamp -> table -> dogs take their seats -> cards dealt -> cigars lit
 *
 * Then the gag loops: under the table, the bulldog on the left slips an ace to his
 * partner with his hind paw, while the Great Dane's eyes narrow suspiciously.
 */

const canvas = document.getElementById('art');
const ctx = canvas.getContext('2d', { alpha: false });
const W = canvas.width, H = canvas.height;
const COLS = 140, ROWS = 70, N = COLS * ROWS;
const CW = W / COLS, CH = H / ROWS;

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
// inside a (possibly tilted) ellipse? returns 0..1 with a soft edge
function oval(x, y, cx, cy, rx, ry, soft = 0.12) {
  const e = Math.sqrt(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2);
  return clamp((1 + soft - e) / (2 * soft));
}
const cellAt = (px, py) => {
  const x = Math.floor(px / CW), y = Math.floor(py / CH);
  return x < 0 || y < 0 || x >= COLS || y >= ROWS ? -1 : y * COLS + x;
};

const PX = new Float32Array(N), PY = new Float32Array(N);
for (let i = 0; i < N; i++) { PX[i] = ((i % COLS) + 0.5) * CW; PY[i] = (Math.floor(i / COLS) + 0.5) * CH; }

// ---------- colors ----------
const C = {
  wall: hex('#5a2419'), wallStripe: hex('#6e3020'), panel: hex('#3e2614'), panelLine: hex('#26170c'),
  floor: hex('#24160c'), under: hex('#120a06'), frameGold: hex('#a07a35'), frameIn: hex('#2a1c12'),
  felt: hex('#2f7a45'), feltDark: hex('#1d5230'), rim: hex('#5a3418'), rimLight: hex('#8a5426'), leg: hex('#3a2212'),
  card: hex('#f2ead8'), pip: hex('#b8322a'), black: hex('#16100a'),
  chips: [hex('#c0392b'), hex('#ece4d0'), hex('#2f5aa8')],
  shade: hex('#2e7d40'), shadeGlow: hex('#f2d27a'), cord: hex('#1a1209'),
  cigar: hex('#6b4423'), ember: hex('#ff7a2a'), smoke: hex('#b9b0a2'),
  eyeWhite: hex('#efe3c4'), eye: hex('#2a1608'), nose: hex('#17100a'), visor: hex('#3f9a52'),
  chair: hex('#6a3420'), chairRim: hex('#8f5a2c'),
};

// ---------- the cast ----------
// x, y: head center (fractions); s: head size in px; fur/fur2: main and white coat;
// mask: muzzle color; ears: 'flop' | 'point' | 'rose'; snout: 'long' | 'short' | 'flat'
const DOGS = [
  { name: 'collie', x: 0.165, y: 0.40, s: 44, end: -1, fur: '#b8803c', fur2: '#f1e6ca', mask: null, ears: 'point', snout: 'long', blaze: true, chest: true },
  { name: 'dane', x: 0.355, y: 0.27, s: 46, fur: '#c99f62', fur2: null, mask: '#5a3c26', ears: 'point', snout: 'short', tall: true },
  { name: 'stbernard', x: 0.5, y: 0.28, s: 50, fur: '#94501f', fur2: '#f2e8d4', mask: null, ears: 'flop', snout: 'short', blaze: true, chest: true, patches: '#3a1e0c', visor: true, dealer: true },
  { name: 'pointer', x: 0.645, y: 0.27, s: 44, fur: '#efe6d2', fur2: null, mask: null, ears: 'flop', snout: 'long', spot: '#6a3f1e' },
  { name: 'mastiff', x: 0.835, y: 0.40, s: 46, end: 1, fur: '#ae7a40', fur2: null, mask: '#4a3020', ears: 'rose', snout: 'short', cigar: 1 },
  // the two bulldogs in front: the cheat and his partner
  { name: 'bulldogL', x: 0.40, y: 0.705, s: 54, fur: '#ece0c8', fur2: null, mask: null, ears: 'rose', snout: 'flat', spot: '#7a5532', front: true, cigar: 1 },
  { name: 'bulldogR', x: 0.60, y: 0.705, s: 54, fur: '#b08050', fur2: '#ece0c8', mask: null, ears: 'rose', snout: 'flat', blaze: true, front: true, cigar: -1 },
].map((d) => ({ ...d, cx: d.x * W, cy: d.y * H, furC: hex(d.fur), fur2C: d.fur2 && hex(d.fur2), maskC: d.mask && hex(d.mask), spotC: d.spot && hex(d.spot), patchC: d.patches && hex(d.patches) }));

// the table
const TABLE = { cx: 0.5 * W, cy: 0.6 * H, rx: 0.3 * W, ry: 0.125 * H };
const tableTop = (px) => TABLE.cy - TABLE.ry * Math.sqrt(Math.max(0, 1 - ((px - TABLE.cx) / TABLE.rx) ** 2));
const LAMP = { x: 0.5 * W, y: 0.17 * H };

// ---------- worked out once: room, table, dogs ----------
const ROOM = new Array(N);
const TABLE_C = new Array(N);
const LIGHT = new Float32Array(N);

for (let i = 0; i < N; i++) {
  const px = PX[i], py = PY[i], u = px / W, v = py / H;
  let c;
  if (v < 0.58) {
    c = Math.sin(px / 9) > 0.55 ? C.wallStripe : C.wall;
    if (Math.sin(px / 9) > 0.55 && Math.sin(py / 13 + px / 40) > 0.6) c = mix(c, hex('#8a4a2a'), 0.5); // damask
  } else if (v < 0.93) {
    c = px % 70 < 4 ? C.panelLine : mix(C.panel, C.panelLine, 0.15 * Math.sin(py / 7 + px / 23));
    if (Math.abs(v - 0.6) < 0.008) c = C.rimLight; // chair rail
  } else c = C.floor;
  // a small framed picture on the wall
  if (u > 0.035 && u < 0.115 && v > 0.07 && v < 0.21) c = (u < 0.045 || u > 0.105 || v < 0.085 || v > 0.195) ? C.frameGold : C.frameIn;
  ROOM[i] = c;

  // table: felt top, wooden rim, dark space underneath, two legs
  const inTop = ((px - TABLE.cx) / TABLE.rx) ** 2 + ((py - TABLE.cy) / TABLE.ry) ** 2;
  if (inTop < 0.84) TABLE_C[i] = mix(C.felt, C.feltDark, clamp(inTop * 0.9 + 0.12 * Math.sin(px / 15 + py / 11)));
  else if (inTop < 1.0) TABLE_C[i] = py < TABLE.cy ? C.rimLight : C.rim;
  else if (py > TABLE.cy && py < TABLE.cy + TABLE.ry + 18 && Math.abs(px - TABLE.cx) < TABLE.rx * Math.sqrt(Math.max(0, 1 - ((py - TABLE.cy) / (TABLE.ry + 18)) ** 2)))
    TABLE_C[i] = C.rim; // apron
  else if (py > TABLE.cy && py < 0.95 * H && Math.abs(px - TABLE.cx) < TABLE.rx * 0.82) {
    TABLE_C[i] = (Math.abs(px - (TABLE.cx - TABLE.rx * 0.55)) < 9 || Math.abs(px - (TABLE.cx + TABLE.rx * 0.55)) < 9) ? C.leg : C.under;
  }

  // the lamp's pool of light
  const lx = (px - LAMP.x) / 330, ly = (py - (LAMP.y + 0.33 * H)) / 260;
  LIGHT[i] = 0.55 + 0.7 * Math.exp(-(lx * lx + ly * ly));
}

// Each dog's cells: [cell, color, glyph or undefined]. Eyes are drawn live.
function buildDog(d) {
  const S = d.s, out = [];
  const x0 = Math.max(0, Math.floor((d.cx - 1.7 * S) / CW)), x1 = Math.min(COLS - 1, Math.ceil((d.cx + 1.7 * S) / CW));
  const y0 = Math.max(0, Math.floor((d.cy - 1.9 * S) / CH)), y1 = Math.min(ROWS - 1, Math.ceil((d.cy + 3.4 * S) / CH));
  const bully = d.snout === 'flat';
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * COLS + x;
      const l = (PX[i] - d.cx) / S, m = (PY[i] - d.cy) / S;
      let c = null, g;
      const fur = d.furC, n = rnd(i, 4);
      // his own high-backed leather chair (lower for the bulldogs, so the table shows)
      const chairTop = d.front ? 0.9 : -0.85, chairW = 1.38;
      const inChair = Math.abs(l) < chairW && m < 3.6 && (m > chairTop || oval(l, m, 0, chairTop, chairW, 0.32) > 0.5);
      if (inChair) {
        const rim = Math.abs(l) > chairW - 0.18 || (m < chairTop + 0.15 && m > chairTop - 0.32);
        const tuft = Math.abs(Math.sin(l * 6.5)) < 0.18 && Math.abs(Math.sin(m * 6.5)) < 0.18;
        c = rim ? C.chairRim : tuft ? shade(C.chair, 0.6) : C.chair;
        if (rim) g = Math.abs(l) > chairW - 0.18 ? '|' : '=';
      }
      // body and chest
      if (oval(l, m, 0, 2.0, bully ? 1.4 : 1.15, 1.25) > 0.5) {
        c = shade(fur, 0.62 + 0.1 * n); g = undefined;
        if (d.chest && oval(l, m, 0, 1.5, 0.4, 0.5) > 0.5) c = shade(d.fur2C, 0.85);
        if (m < 1.05) c = shade(c, 0.6); // shadow under the chin
        if (d.spotC && oval(l, m, 0.5, 2.1, 0.5, 0.45) > 0.5) c = d.spotC;
      }
      // pointy ears go behind the head
      if (d.ears === 'point') {
        for (const side of [-1, 1]) {
          const ex = l * side, top = d.tall ? -1.75 : -1.45;
          if (m < -0.35 && m > top && ex > 0.28 && ex < 0.82 - (top - m) * -0.0) {
            const w = (m - top) / (-0.35 - top); // 0 at tip, 1 at base
            if (Math.abs(ex - 0.55) < 0.3 * w + 0.03) c = shade(fur, 0.8);
            if (d.name === 'collie' && m < top + 0.25) c = shade(fur, 0.55); // folded tips
          }
        }
      }
      // skull
      const skull = oval(l, m, 0, -0.05, bully ? 0.98 : 0.82, bully ? 0.8 : 0.84);
      if (skull > 0.5) {
        c = shade(fur, 1.02 - 0.12 * m + 0.08 * n); g = undefined;
        if (d.patchC && (oval(l, m, -0.34, -0.12, 0.3, 0.26) > 0.5 || oval(l, m, 0.34, -0.12, 0.3, 0.26) > 0.5)) c = d.patchC;
        if (d.spotC && oval(l, m, 0.36, -0.2, 0.34, 0.3) > 0.5) c = d.spotC;
        if (d.blaze && Math.abs(l) < 0.09 + Math.max(0, m + 0.1) * 0.25 && m > -0.8) c = d.fur2C;
      }
      // rose ears: small folds on top of the head
      if (d.ears === 'rose' && (oval(l, m, -0.72, -0.62, 0.26, 0.16) > 0.5 || oval(l, m, 0.72, -0.62, 0.26, 0.16) > 0.5)) c = shade(fur, 0.6);
      // muzzle (bulldogs get wide, droopy jowls)
      const mz = bully
        ? Math.max(oval(l, m, 0, 0.42, 0.78, 0.42), oval(l, m, -0.45, 0.66, 0.36, 0.3), oval(l, m, 0.45, 0.66, 0.36, 0.3))
        : oval(l, m, 0, d.snout === 'long' ? 0.5 : 0.42, d.snout === 'long' ? 0.42 : 0.5, d.snout === 'long' ? 0.45 : 0.36);
      if (mz > 0.5) {
        c = d.maskC || d.fur2C || shade(fur, 1.1); g = undefined;
        if (bully) c = shade(d.fur2C || fur, 0.95 + 0.1 * Math.sin(m * 18)); // wrinkles
      }
      // floppy ears hang over the sides of the head
      if (d.ears === 'flop') {
        for (const side of [-1, 1]) {
          if (oval(l * side, m, 0.82, 0.12, 0.27, 0.58) > 0.5) c = d.spotC || d.patchC || shade(fur, 0.68);
        }
      }
      // nose and mouth
      const noseY = bully ? 0.24 : d.snout === 'long' ? 0.38 : 0.3;
      if (oval(l, m, 0, noseY, bully ? 0.17 : 0.14, 0.09) > 0.5) { c = C.nose; g = '@'; }
      else if (mz > 0.5 && Math.abs(l) < 0.28 && Math.abs(m - (noseY + 0.24 + 0.15 * Math.abs(l))) < 0.06) { c = shade(C.nose, 1.6); g = '-'; }
      // the dealer's green eyeshade
      if (d.visor && m > -0.66 && m < -0.42 && Math.abs(l) < 0.86) { c = C.visor; g = m > -0.52 ? '=' : '-'; }
      if (c) out.push(i, c, g);
    }
  }
  return out;
}
DOGS.forEach((d) => { d.cells = buildDog(d); });

// where each seat's cards sit on the table (front bulldogs hold theirs at the rim)
DOGS.forEach((d) => {
  d.cardX = d.front ? d.cx + (d.cx < W / 2 ? -1.0 : 1.0) * d.s : d.end ? d.cx - d.end * 1.15 * d.s : d.cx;
  d.cardY = d.front ? d.cy + 0.75 * d.s : tableTop(d.cardX) + (d.end ? 14 : 22);
});
const DEALER = DOGS.find((d) => d.dealer);
const CHIPS = [];
for (let k = 0; k < 16; k++) {
  const a = rnd(k, 1) * Math.PI * 2, r = 0.15 + 0.35 * rnd(k, 2);
  CHIPS.push({ x: TABLE.cx + Math.cos(a) * TABLE.rx * r, y: TABLE.cy + Math.sin(a) * TABLE.ry * r * 0.8, h: 1 + Math.floor(rnd(k, 3) * 3), c: C.chips[k % 3] });
}

// ---------- per frame ----------
const colors = new Array(N), forced = new Array(N), glow = new Float32Array(N);
let T = 0;
const STAGE = { room: 0, lamp: 1.4, table: 2.8, dogs: 4.2, chips: 7.6, deal: 8.2, cigars: 10.6, cheat: 12 };
const FINISHED = 14;
const CHEAT_EVERY = 7;

function put(i, c, g, light) { if (i < 0) return; colors[i] = c; forced[i] = g; if (light) glow[i] = light; }
function card(px, py, face, light = 0) { // a little 2x2 card
  const i = cellAt(px, py);
  if (i < 0) return;
  put(i, C.card, face || '['); put(i + 1, C.card, face ? '*' : ']', light);
  if (i + COLS < N) { put(i + COLS, C.card, '['); put(i + COLS + 1, C.card, ']'); }
}

function compose() {
  const t = T;
  colors.fill(undefined); forced.fill(undefined); glow.fill(0);

  // 1) the room appears in the gloom
  for (let i = 0; i < N; i++) if (rnd(i, 7) < (t - STAGE.room) / 1.3) colors[i] = ROOM[i];

  // 2) the lamp drops in and switches on
  const lampOn = ease((t - STAGE.lamp - 0.5) / 0.8) * (0.94 + 0.06 * Math.sin(T * 13) * Math.sin(T * 3.1));
  const sway = Math.sin(T * 0.7) * 4;
  if (t > STAGE.lamp) {
    const drop = ease((t - STAGE.lamp) / 0.6);
    for (let py = 0; py < LAMP.y - 0.06 * H; py += CH) put(cellAt(LAMP.x + sway * py / LAMP.y, py * drop), C.cord, '|');
    for (let py = LAMP.y - 0.06 * H; py <= LAMP.y; py += CH) {
      const k = (py - (LAMP.y - 0.06 * H)) / (0.06 * H), half = 0.035 * W + k * 0.045 * W;
      for (let px = -half; px <= half; px += CW) {
        const edge = py + CH > LAMP.y;
        put(cellAt(LAMP.x + sway + px, py - (1 - drop) * 60), edge ? C.shadeGlow : mix(C.shade, C.shadeGlow, 0.25 * lampOn * (1 - Math.abs(px) / half)), edge ? '=' : '#', edge ? 0.7 * lampOn : 0);
      }
    }
  }

  // 3) the table spreads out under the light
  const tableR = ease((t - STAGE.table) / 1.2);
  for (let i = 0; i < N; i++) {
    if (!TABLE_C[i]) continue;
    if (Math.hypot((PX[i] - TABLE.cx) / TABLE.rx, (PY[i] - TABLE.cy) / (TABLE.ry * 2.6)) < tableR * 1.05) colors[i] = TABLE_C[i];
  }

  // 4) dogs take their seats, back row first (behind the table), then the bulldogs in front
  const drawDog = (d, k) => {
    const grow = ease((t - STAGE.dogs - k * 0.4) / 0.6);
    if (grow <= 0) return;
    const R = grow * d.s * 3.6;
    for (let j = 0; j < d.cells.length; j += 3) {
      const i = d.cells[j];
      if (Math.hypot(PX[i] - d.cx, PY[i] - d.cy) > R) continue;
      // the back row hides behind the table; the bulldogs sit in front of it
      if (!d.front && TABLE_C[i] && tableR > 0.9 && PY[i] > tableTop(PX[i]) - 2) continue;
      colors[i] = d.cells[j + 1]; forced[i] = d.cells[j + 2];
    }
  };
  DOGS.forEach((d, k) => { if (!d.front) drawDog(d, k); });

  // 5) chips, then cards dealt from the St. Bernard to every seat
  CHIPS.forEach((ch, k) => {
    if (t < STAGE.chips + k * 0.05) return;
    for (let s = 0; s < ch.h; s++) { const i = cellAt(ch.x, ch.y - s * CH); put(i, ch.c, '='); }
  });
  DOGS.forEach((d, k) => {
    const dt = t - STAGE.deal - k * 0.3;
    if (dt < 0 || d.dealer && dt < 0) return;
    const f = ease(dt / 0.45);
    const sx = DEALER.cx, sy = tableTop(DEALER.cx) + 26;
    card(sx + (d.cardX - sx) * f, sy + (d.cardY - sy) * f - Math.sin(f * Math.PI) * 30);
    if (f >= 1 && !d.front) card(d.cardX + 14, d.cardY);
  });
  // back-row paws resting on the table edge, holding their cards
  DOGS.forEach((d, k) => {
    if (d.front || t < STAGE.dogs + k * 0.4 + 0.6 || tableR < 0.9) return;
    for (const side of [-1, 1]) {
      const px = d.end ? d.cx - d.end * (0.95 + 0.4 * (side + 1) / 2) * d.s : d.cx + side * 0.55 * d.s, py = tableTop(px) + 4;
      for (let dx = -1; dx <= 1; dx++) put(cellAt(px + dx * CW, py), shade(d.fur2C || d.furC, 0.95), dx ? 'o' : 'O');
    }
  });

  // 6) the bulldogs in front, and the trick under the table
  DOGS.forEach((d, k) => { if (d.front) drawDog(d, k); });
  if (t > STAGE.cheat) {
    const p = ((t - STAGE.cheat) % CHEAT_EVERY) / CHEAT_EVERY; // 0..1 through one pass
    const L = DOGS.find((d) => d.name === 'bulldogL'), R = DOGS.find((d) => d.name === 'bulldogR');
    const y = 0.9 * H;
    const hipL = L.cx + 1.15 * L.s, hipR = R.cx - 1.15 * R.s, meet = (hipL + hipR) / 2;
    // left paw slides out with the ace and comes back empty; right paw reaches in and takes it home
    const outL = ease((p - 0.12) / 0.18) * (1 - ease((p - 0.5) / 0.14));
    const outR = ease((p - 0.32) / 0.12) * (1 - ease((p - 0.52) / 0.16));
    const pawL = hipL + (meet - CW * 0.6 - hipL) * outL, pawR = hipR + (meet + CW * 0.6 - hipR) * outR;
    const limb = (from, to, dog) => {
      const dir = Math.sign(to - from);
      for (let px = from; dir && (to - px) * dir > CW * 0.5; px += dir * CW) put(cellAt(px, y), shade(dog.furC, 0.8), '=');
      put(cellAt(to, y), shade(dog.furC, 0.95), 'o');
    };
    if (outL > 0.03) limb(hipL, pawL, L);
    if (outR > 0.03) limb(hipR, pawR, R);
    // the ace rides on top of whichever paw has it
    const handed = p > 0.46;
    const holding = handed ? outR > 0.05 : outL > 0.05;
    if (holding) {
      const ax = handed ? pawR : pawL;
      const glint = Math.sin(T * 8) > 0.6 ? 0.9 : 0.4;
      const i = cellAt(ax - CW * 0.5, y - 2 * CH);
      if (i >= 0) {
        put(i, C.card, 'A', glint); put(i + 1, C.card, '*', glint);
        if (i + COLS < N) { put(i + COLS, C.card, '['); put(i + COLS + 1, C.card, ']'); }
      }
    }
    compose.watching = holding ? (handed ? pawR : pawL) : null; // the Great Dane is watching
  } else compose.watching = null;

  // 7) eyes (blinking, glancing at their cards, and one suspicious look)
  DOGS.forEach((d, k) => {
    if (t < STAGE.dogs + k * 0.4 + 0.6) return;
    const S = d.s;
    let gx = Math.sin(T * 0.5 + k * 1.9) > 0.85 ? Math.sign(Math.sin(k * 7 + T * 0.1)) : 0;
    let gy = d.front ? 0 : 0.6; // the back row looks down at the cards
    if (d.name === 'dane' && compose.watching) { gx = compose.watching < d.cx ? -1 : 1; gy = 1; }
    const blink = Math.sin(T * 0.8 + k * 2.3) > 0.985;
    const squint = d.name === 'dane' && compose.watching;
    for (const side of [-1, 1]) {
      const ex = d.cx + side * 0.33 * S * (d.snout === 'flat' ? 1.15 : 1), ey = d.cy - 0.13 * S;
      const i = cellAt(ex, ey);
      if (i < 0) continue;
      if (blink || squint) { put(i, C.eye, '-'); put(i + (side < 0 ? -1 : 1), C.eye, '-'); continue; }
      put(i, C.eyeWhite, 'o'); put(i + (side < 0 ? -1 : 1), C.eyeWhite, 'o');
      const pupil = cellAt(ex + gx * CW * 0.8 + (side < 0 ? -CW * 0.5 : CW * 0.5), ey + gy * 2);
      put(pupil, C.eye, '@');
    }
  });

  // 8) cigars glow, and smoke curls up into the lamplight
  if (t > STAGE.cigars) {
    DOGS.forEach((d, k) => {
      if (!d.cigar) return;
      const S = d.s, dir = d.cigar;
      const mx = d.cx + dir * 0.32 * S, my = d.cy + (d.snout === 'flat' ? 0.55 : 0.62) * S;
      for (let s = 0; s < 4; s++) put(cellAt(mx + dir * s * CW, my), C.cigar, '=');
      const tipX = mx + dir * 4 * CW, puff = 0.7 + 0.3 * Math.sin(T * 2.5 + k);
      put(cellAt(tipX, my), C.ember, '*', puff);
      for (let p = 0; p < 14; p++) {
        const age = ((T * 0.45 + p / 14 + k * 0.37) % 1);
        if (rnd(p, k) < (t - STAGE.cigars) / 2 - 0.2) {
          const sx = tipX + Math.sin(age * 9 + p + T) * 10 * age + dir * age * 14, sy = my - 8 - age * 120;
          const i = cellAt(sx, sy);
          if (i >= 0 && age < 0.9) put(i, mix(colors[i] || C.under, C.smoke, 0.75 * (1 - age)), age < 0.3 ? '~' : age < 0.6 ? '(' : ')');
        }
      }
    });
  }

  // lamplight over everything (things far from the lamp sink into shadow)
  for (let i = 0; i < N; i++) {
    const c = colors[i];
    if (!c) continue;
    const k = 0.35 + (LIGHT[i] - 0.35) * (t < STAGE.lamp ? 0.25 : 0.25 + 0.75 * lampOn);
    colors[i] = shade(c, glow[i] ? Math.max(1, k) : k);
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
const BASE = hex('#120a07');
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
    if (glow[i]) { lp[o] = Math.min(255, c[0]); lp[o + 1] = Math.min(255, c[1]); lp[o + 2] = Math.min(255, c[2]); lp[o + 3] = glow[i] * 255; }
    let ch = forced[i];
    if (!ch) {
      const lum = (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255;
      ch = RAMP[Math.min(RAMP.length - 1, Math.max(0, Math.floor((lum * 1.15 + (rnd(i, 2) - 0.5) * 0.1) * RAMP.length)))];
      if (ch === ' ') continue;
    }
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
  ctx.globalAlpha = 0.75;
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
