(() => {
  const exhibits = window.EXHIBITS || [];
  const wall = document.getElementById('wall');
  const counter = document.getElementById('counter');
  const prevBtn = document.getElementById('prev');
  const nextBtn = document.getElementById('next');

  const viewer = document.getElementById('viewer');
  const viewerFrame = document.getElementById('viewer-frame');
  const loading = document.getElementById('loading');
  const placard = document.getElementById('placard');
  const infoToggle = document.getElementById('info-toggle');
  const closeBtn = document.getElementById('close');

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DEFAULT_PAGE = { width: 800, height: 800 };

  // ---------- helpers ----------
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };

  // A quiet field of dots + the title, shown before the live preview loads.
  function stillLife(cols, rows, seed, word) {
    let s = seed * 9301 + 49297;
    const rand = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const chars = ' .  .:  ·';
    const lines = [];
    for (let y = 0; y < rows; y++) {
      let line = '';
      for (let x = 0; x < cols; x++) line += chars[(rand() * chars.length) | 0];
      lines.push(line);
    }
    if (word) {
      const y = rows >> 1, x = Math.max(0, (cols - word.length) >> 1);
      lines[y] = lines[y].slice(0, x) + word + lines[y].slice(x + word.length);
    }
    return lines.join('\n');
  }

  function cropOf(ex) {
    const page = ex.preview || DEFAULT_PAGE;
    const crop = page.crop || { x: 0, y: 0, w: page.width, h: page.height };
    return { page, crop };
  }

  // ---------- build the wall ----------
  const cards = [];

  exhibits.forEach((ex, i) => {
    const { crop } = cropOf(ex);
    const item = el('article', 'exhibit');
    item.id = 'wall-' + ex.id;

    const frame = el('button', 'frame');
    frame.type = 'button';
    frame.setAttribute('aria-label', `Open ${ex.title} by ${ex.artist}`);

    const canvas = el('div', 'canvas');
    canvas.style.aspectRatio = `${crop.w} / ${crop.h}`;
    canvas.appendChild(el('pre', 'still', stillLife(60, 44, i + 1, ex.title.toUpperCase())));
    frame.appendChild(canvas);
    frame.appendChild(el('span', 'enter-tag', 'Step inside'));
    frame.addEventListener('click', () => openExhibit(ex));

    const label = el('div', 'label');
    label.appendChild(el('h2', '', ex.title));
    label.appendChild(el('p', '', [ex.artist, ex.year].filter(Boolean).join(', ')));

    item.append(frame, label);
    wall.appendChild(item);
    cards.push({ item, canvas, ex });
  });

  const empties = Math.max(0, window.EMPTY_FRAMES | 0);
  for (let i = 0; i < empties; i++) {
    const item = el('article', 'exhibit empty');
    const frame = el('div', 'frame');
    const canvas = el('div', 'canvas');
    canvas.style.aspectRatio = i % 2 ? '4 / 5' : '1 / 1';
    canvas.appendChild(el('pre', 'still', stillLife(60, 44, 40 + i, 'COMING SOON')));
    frame.appendChild(canvas);
    const label = el('div', 'label');
    label.appendChild(el('h2', '', 'Reserved'));
    label.appendChild(el('p', '', 'A new work arrives soon'));
    item.append(frame, label);
    wall.appendChild(item);
    cards.push({ item, canvas, ex: null });
  }

  // ---------- live previews (load only when a frame is on screen) ----------
  function fitPreview(card) {
    const iframe = card.canvas.querySelector('iframe');
    if (!iframe) return;
    const { page, crop } = cropOf(card.ex);
    const scale = card.canvas.clientWidth / crop.w;
    iframe.style.transform = `scale(${scale}) translate(${-crop.x}px, ${-crop.y}px)`;
  }

  function mountPreview(card) {
    if (card.canvas.querySelector('iframe')) return;
    const { page } = cropOf(card.ex);
    const iframe = document.createElement('iframe');
    iframe.src = card.ex.previewSrc || card.ex.src;
    iframe.width = page.width;
    iframe.height = page.height;
    iframe.setAttribute('scrolling', 'no');
    iframe.setAttribute('tabindex', '-1');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.addEventListener('load', () => {
      clearTimeout(card.slowTimer);
      card.canvas.classList.add('live');
    });
    // If the preview is slow or blocked, say so instead of showing an empty frame.
    card.slowTimer = setTimeout(() => {
      const still = card.canvas.querySelector('.still');
      if (!card.canvas.classList.contains('live') && still) {
        still.textContent = stillLife(60, 44, 7, 'TAP TO VIEW');
      }
    }, 10000);
    card.canvas.appendChild(iframe);
    fitPreview(card);
  }

  function unmountPreview(card) {
    const iframe = card.canvas.querySelector('iframe');
    if (iframe) iframe.remove();
    clearTimeout(card.slowTimer);
    card.canvas.classList.remove('live');
  }

  const previewObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const card = cards.find((c) => c.item === entry.target);
      if (!card || !card.ex) return;
      if (entry.isIntersecting) mountPreview(card);
      else unmountPreview(card); // frees memory + restarts the animation next visit
    });
  }, { root: wall, rootMargin: '0px 40% 0px 40%' });

  cards.forEach((c) => previewObserver.observe(c.item));
  addEventListener('resize', () => cards.forEach((c) => c.ex && fitPreview(c)));

  // ---------- wall navigation ----------
  let current = 0;

  function closestIndex() {
    const mid = wall.scrollLeft + wall.clientWidth / 2;
    let best = 0, bestDist = Infinity;
    cards.forEach((c, i) => {
      const center = c.item.offsetLeft + c.item.offsetWidth / 2;
      const d = Math.abs(center - mid);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    return best;
  }

  function updateCounter() {
    current = closestIndex();
    counter.textContent = `${current + 1} / ${cards.length}`;
    prevBtn.disabled = current === 0;
    nextBtn.disabled = current === cards.length - 1;
  }

  function goTo(i) {
    i = Math.max(0, Math.min(cards.length - 1, i));
    const c = cards[i].item;
    wall.scrollTo({ left: c.offsetLeft + c.offsetWidth / 2 - wall.clientWidth / 2, behavior: reducedMotion ? 'auto' : 'smooth' });
  }

  let ticking = false;
  wall.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { updateCounter(); ticking = false; });
  }, { passive: true });

  prevBtn.addEventListener('click', () => goTo(current - 1));
  nextBtn.addEventListener('click', () => goTo(current + 1));

  // Mouse wheel scrolls the wall sideways, one painting per gesture.
  let wheelLock = 0;
  wall.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // trackpad already sideways
    e.preventDefault();
    const now = performance.now();
    if (now < wheelLock || Math.abs(e.deltaY) < 4) return;
    wheelLock = now + 450;
    goTo(current + (e.deltaY > 0 ? 1 : -1));
  }, { passive: false });

  addEventListener('keydown', (e) => {
    if (!viewer.hidden) {
      if (e.key === 'Escape') closeExhibit();
      return;
    }
    if (e.key === 'ArrowRight') { goTo(current + 1); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { goTo(current - 1); e.preventDefault(); }
  });

  // ---------- viewer ----------
  let lastFocus = null;
  let loadTimer = 0;
  const loadingText = loading.querySelector('p');

  function fillPlacard(ex) {
    document.getElementById('viewer-title').textContent = ex.title;
    document.getElementById('viewer-artist').textContent = [ex.artist, ex.year].filter(Boolean).join(', ');
    document.getElementById('placard-title').textContent = ex.title;
    document.getElementById('placard-original').textContent = ex.original || '';

    const facts = document.getElementById('placard-facts');
    facts.replaceChildren();
    [['Artist', ex.artist], ['Date', ex.year], ['Medium', ex.medium], ['Collection', ex.home]]
      .filter(([, v]) => v)
      .forEach(([k, v]) => { facts.append(el('dt', '', k), el('dd', '', v)); });

    document.getElementById('placard-text').textContent = ex.blurb || '';

    const credit = document.getElementById('placard-credit');
    credit.replaceChildren();
    if (ex.credit) {
      if (ex.credit.url) {
        const a = el('a', '', ex.credit.text);
        a.href = ex.credit.url;
        a.target = '_blank';
        a.rel = 'noopener';
        credit.appendChild(a);
      } else credit.textContent = ex.credit.text;
    }
  }

  function setPlacard(open) {
    placard.hidden = !open;
    infoToggle.setAttribute('aria-expanded', String(open));
  }

  function openExhibit(ex, { push = true } = {}) {
    lastFocus = document.activeElement;
    fillPlacard(ex);
    setPlacard(false);

    loading.classList.remove('done');
    loadingText.textContent = 'Hanging the painting…';
    loading.querySelector('.loading-art').textContent = '  .:*~*:.\n .:*◆*:.\n  ˙:*~*:˙';
    clearTimeout(loadTimer);
    viewerFrame.title = `${ex.title} by ${ex.artist}`;
    viewerFrame.onload = () => { clearTimeout(loadTimer); loading.classList.add('done'); };
    viewerFrame.src = ex.src;
    // If the page is slow or blocked, offer a direct link.
    loadTimer = setTimeout(() => {
      loadingText.innerHTML = '';
      loadingText.append('Taking a while… ');
      const a = el('a', '', 'open it directly');
      a.href = ex.src; a.target = '_blank'; a.rel = 'noopener';
      loadingText.appendChild(a);
    }, 8000);

    viewer.hidden = false;
    document.body.style.overflow = 'hidden';
    closeBtn.focus();
    if (push && location.hash !== '#' + ex.id) history.pushState({ id: ex.id }, '', '#' + ex.id);
  }

  function closeExhibit({ pop = false } = {}) {
    if (viewer.hidden) return;
    clearTimeout(loadTimer);
    viewer.hidden = true;
    viewerFrame.onload = null;
    viewerFrame.src = 'about:blank';
    document.body.style.overflow = '';
    if (!pop && location.hash) history.pushState({}, '', location.pathname + location.search);
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }

  closeBtn.addEventListener('click', () => closeExhibit());
  infoToggle.addEventListener('click', () => setPlacard(placard.hidden));

  function syncWithHash() {
    const id = location.hash.slice(1);
    const ex = exhibits.find((e) => e.id === id);
    if (ex) {
      goTo(exhibits.indexOf(ex));
      openExhibit(ex, { push: false });
    } else closeExhibit({ pop: true });
  }
  addEventListener('popstate', syncWithHash);

  // ---------- start ----------
  updateCounter();
  if (location.hash) syncWithHash();
})();
