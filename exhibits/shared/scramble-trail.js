/*
 * Scramble trail: a shared effect any ASCII painting can switch on.
 *
 * Move the mouse over the painting and the characters under it scramble, get
 * dragged along with your motion, and then slowly heal back into the picture.
 * Hovering without moving makes the spot under the cursor flicker gently.
 *
 * Usage, inside a painting's script:
 *
 *   const trail = ScrambleTrail.attach(canvas, { cols: COLS, rows: ROWS });
 *   // every frame, after the layers have filled glyphs/colors, before painting:
 *   trail.apply(glyphs, colors, glow);
 *
 * Options (all optional):
 *   radius     how wide the trail is, in cells                       (default 2.5)
 *   heal       seconds for a disturbed spot to calm back down        (default 1.6)
 *   chars      the random characters a glitch shows                  (default '#%&01*+')
 *   swirl      true: the trail curls around like wind (strokes spin)
 *              false: it smears straight along your motion          (default false)
 *   tint       (color, amount 0..1) => color, to light up hot cells  (default: unchanged)
 *   touch      also react to finger drags on touch screens          (default false)
 */
(function () {
  const STROKES = ['-', '\\', '|', '/'];

  function attach(canvas, options = {}) {
    const cols = options.cols, rows = options.rows, n = cols * rows;
    const radius = options.radius ?? 2.5;
    const heal = options.heal ?? 1.6;
    const chars = options.chars ?? '#%&01*+';
    const swirl = options.swirl ?? false;
    const tint = options.tint ?? ((c) => c);
    const touch = options.touch ?? false;

    const heat = new Float32Array(n);   // 0 = calm, 1 = fully scrambled
    const flowX = new Float32Array(n);  // which way the paint was pushed
    const flowY = new Float32Array(n);
    const srcGlyph = new Array(n), srcColor = new Array(n);
    const snapped = new Uint32Array(n); // which frame each snapshot is from
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');

    let pointer = null;      // last pointer position, in cells
    let hovering = false;
    let lastTime = performance.now();
    let tick = 0;

    function toCells(e) {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width * cols, y: (e.clientY - r.top) / r.height * rows };
    }

    // Heat up every cell near the segment from a to b.
    function stamp(a, b, strength) {
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
      const steps = Math.max(1, Math.ceil(len / 0.5));
      // swirl pushes paint sideways to the motion (so it curls); smear pushes along it
      const ux = len ? dx / len : 0, uy = len ? dy / len : 0;
      const px = swirl ? -uy : ux, py = swirl ? ux : uy;
      for (let s = 0; s <= steps; s++) {
        const cx = a.x + dx * s / steps, cy = a.y + dy * s / steps;
        const x0 = Math.max(0, Math.floor(cx - radius)), x1 = Math.min(cols - 1, Math.ceil(cx + radius));
        const y0 = Math.max(0, Math.floor(cy - radius)), y1 = Math.min(rows - 1, Math.ceil(cy + radius));
        for (let y = y0; y <= y1; y++) {
          for (let x = x0; x <= x1; x++) {
            const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.4) / radius;
            if (d >= 1) continue;
            const i = y * cols + x, h = strength * (1 - d * d);
            if (h > heat[i]) heat[i] = h;
            // which side of the path this cell is on decides which way it curls
            const side = swirl ? Math.sign((x + 0.5 - cx) * uy - (y + 0.5 - cy) * ux) || 1 : 1;
            flowX[i] = px * side; flowY[i] = py * side;
          }
        }
      }
    }

    function move(e) {
      if (reduced.matches) return;
      if (e.pointerType === 'touch' && !touch) return;
      const p = toCells(e);
      if (pointer) {
        const speed = Math.hypot(p.x - pointer.x, p.y - pointer.y);
        stamp(pointer, p, Math.min(1, 0.6 + speed * 0.15));
      }
      pointer = p;
      hovering = true;
    }
    canvas.addEventListener('pointermove', move, { passive: true });
    canvas.addEventListener('pointerleave', () => { hovering = false; pointer = null; });

    // Call once per frame, after drawing the layers and before painting the canvas.
    function apply(glyphs, colors, glow) {
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;
      tick++;

      // a gentle flicker right under a resting cursor
      if (hovering && pointer) stamp(pointer, pointer, 0.35);

      const fade = Math.exp(-dt * 1.6 / heal);
      for (let i = 0; i < n; i++) {
        if (heat[i] < 0.02) { heat[i] = 0; continue; }
        srcGlyph[i] = glyphs[i]; srcColor[i] = colors[i]; snapped[i] = tick;
      }
      for (let i = 0; i < n; i++) {
        const h = heat[i];
        if (!h) continue;
        const x = i % cols, y = (i / cols) | 0;
        // drag paint in from upstream, farther the hotter it is
        const reach = h * 3;
        const sx = Math.round(x - flowX[i] * reach), sy = Math.round(y - flowY[i] * reach);
        let g, c;
        if (sx >= 0 && sy >= 0 && sx < cols && sy < rows) {
          const j = sy * cols + sx;
          const fresh = snapped[j] === tick;
          g = fresh ? srcGlyph[j] : glyphs[j];
          c = fresh ? srcColor[j] : colors[j];
        }
        if (!g) { g = glyphs[i]; c = colors[i]; }
        // the hotter the cell, the more often it shows a glitch character
        const r = Math.abs(Math.sin(i * 12.9898 + tick * 78.233)) % 1;
        const glitched = r < h * 1.1;
        if (glitched) {
          g = swirl && r < h * 0.5
            ? STROKES[(Math.floor(Math.atan2(flowY[i], flowX[i]) / (Math.PI / 4) + tick / 3) % 4 + 4) % 4]
            : chars[Math.floor(r * 997) % chars.length];
        }
        if (g && c) {
          glyphs[i] = g;
          colors[i] = tint(c, glitched ? Math.min(1, 0.5 + h) : h * 0.6);
          if (glow && h > 0.35) glow[i] = Math.max(glow[i] || 0, (h - 0.35) * 0.9);
        }
        heat[i] = h * fade - dt * 0.05;
      }
    }

    return { apply, heat };
  }

  window.ScrambleTrail = { attach };
})();
