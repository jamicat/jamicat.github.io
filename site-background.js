(() => {
  const root = document.documentElement;
  const storageKey = 'jami-site-background';
  const darkStorageKey = storageKey + ':Halloween';
  const valid = ['theme', 'stars', 'blank'];
  const darkValid = ['diamonds', 'stars', 'blank'];
  let theme = root.dataset.theme;
  let choice = 'theme';
  let darkChoice = 'diamonds';
  try {
    theme ||= localStorage.getItem('theme');
    const stored = localStorage.getItem(storageKey);
    const darkStored = localStorage.getItem(darkStorageKey);
    if (valid.includes(stored)) choice = stored;
    if (darkValid.includes(darkStored)) darkChoice = darkStored;
  } catch {}
  function refresh() {
    const dark = theme === 'Halloween';
    const active = dark ? darkChoice : choice;
    root.dataset.siteBackground = active;
    document.querySelectorAll('#siteBackgroundSelector [data-background-choice]').forEach(button => {
      const value = button.dataset.backgroundChoice;
      button.hidden = !(dark ? darkValid : valid).includes(value);
      button.setAttribute('aria-pressed', String(value === active));
    });
    window.dispatchEvent(new CustomEvent('site-background-change', { detail: { choice: active } }));
  }
  function select(value) {
    const dark = theme === 'Halloween';
    if (!(dark ? darkValid : valid).includes(value)) return;
    if (dark) darkChoice = value;
    else choice = value;
    try { localStorage.setItem(dark ? darkStorageKey : storageKey, value); } catch {}
    refresh();
  }
  window.addEventListener('site-theme-change', event => {
    theme = event.detail?.themeName || root.dataset.theme;
    refresh();
  });
  refresh();
  function init() {
    const selector = document.getElementById('siteBackgroundSelector');
    if (!selector) return;
    theme = root.dataset.theme || theme;
    refresh();
    selector.addEventListener('click', e => {
      const button = e.target.closest('button[data-background-choice]');
      if (button && selector.contains(button) && !button.hidden) select(button.dataset.backgroundChoice);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();


(() => {
  const root = document.documentElement;
  const themes = ['Pastel', 'Halloween', 'Default'];
  const choices = ['fredoka', 'retro', 'serif', 'fink', 'dynapuff', 'nunito', 'sans'];
  const key = 'jami-site-heading-font';
  let selected = 'fredoka';
  let initialized = false;

  function currentTheme() {
    return root.dataset.theme || 'Pastel';
  }

  function loadSelection() {
    if (initialized) return;
    initialized = true;
    try {
      const saved = localStorage.getItem(key);
      if (choices.includes(saved)) {
        selected = saved;
      } else {
        const theme = root.dataset.theme || localStorage.getItem('theme') || 'Pastel';
        const legacy = localStorage.getItem(key + ':' + theme);
        if (choices.includes(legacy)) selected = legacy;
        else if (legacy === 'original') selected = theme === 'Default' ? 'fink' : 'dynapuff';
        localStorage.setItem(key, selected);
      }
    } catch {}
  }

  function refresh() {
    loadSelection();
    root.dataset.siteHeading = themes.includes(currentTheme()) ? selected : 'original';
    const menu = document.getElementById('siteHeadingFont');
    if (menu && themes.includes(currentTheme())) menu.value = selected;
  }

  root.dataset.siteHeading = 'fredoka';
  window.addEventListener('site-theme-change', refresh);
  function init() {
    refresh();
    const menu = document.getElementById('siteHeadingFont');
    if (!menu) return;
    menu.addEventListener('change', () => {
      if (!themes.includes(currentTheme()) || !choices.includes(menu.value)) return;
      selected = menu.value;
      try { localStorage.setItem(key, selected); } catch {}
      refresh();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();


(() => {
  function initClock() {
    const clock = document.getElementById('siteClock');
    if (!clock) return;
    const formatter = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    let timer;
    function tick() {
      clearTimeout(timer);
      if (document.hidden) return;
      const now = new Date();
      clock.textContent = formatter.format(now);
      clock.dateTime = now.toISOString();
      clock.hidden = false;
      timer = setTimeout(tick, 60000 - now.getTime() % 60000);
    }
    document.addEventListener('visibilitychange', tick);
    tick();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initClock, { once: true });
  else initClock();
})();


(() => {
  const root = document.documentElement;
  const greens = ['#718d73','#64816d','#819875','#5d8177'];
  const surfaces = new Map();
  let frame = 0;
  let smokeTile;

  function getSmokeTile() {
    if (smokeTile) return smokeTile;
    const tile = document.createElement('canvas');
    const w = 480, h = 384, tau = Math.PI * 2;
    tile.width = w * 2;
    tile.height = h * 2;
    const ctx = tile.getContext('2d');
    if (!ctx) return null;
    ctx.scale(2, 2);
    let seed = 951;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    ctx.fillStyle = '#8299b4';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h * .5; i++) {
      ctx.fillStyle = random() > .5 ? 'rgba(193,213,227,.085)' : 'rgba(49,72,90,.075)';
      ctx.fillRect(random() * w, random() * h, .5 + random(), .4 + random() * .65);
    }
    const colors = ['rgba(190,208,226,.58)', 'rgba(197,215,221,.45)', 'rgba(210,190,216,.46)', 'rgba(178,203,206,.47)'];
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let row = -1; row <= 4; row++) {
      const center = row * 96 + 45;
      const phase = row * tau / 4;
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        for (let x = -2; x <= w + 2; x += 2) {
          const a = x / w * tau;
          const flow = 19 * Math.sin(a * 2 + phase) + 10 * Math.sin(a * 3 - phase) + 5 * Math.sin(a * 5 + phase);
          const spacing = 3.4 + 1.8 * Math.sin(a + phase) + .8 * Math.cos(3 * a + phase);
          const y = center + flow + k * spacing;
          if (x === -2) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = colors[(row + 8) % 4];
        ctx.lineWidth = k === 0 ? .85 : .62;
        ctx.stroke();
      }
    }
    const grains = ['#b8cddc66','#ceb4ce55','#cadbb85a'];
    for (let i = 0; i < 35; i++) {
      const x = random() * w, y = random() * h;
      ctx.fillStyle = grains[Math.floor(random() * 3)];
      ctx.fillRect(x, y, 1, 1);
    }
    smokeTile = tile;
    return smokeTile;
  }

  function drawSmoke(surface, state) {
    const width = surface.clientWidth;
    const height = surface.clientHeight;
    if (!width || !height) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(8000000 / (width * height)));
    if (state.pattern === 'smoke' && state.width === width && state.height === height && state.dpr === dpr) return;
    const tile = getSmokeTile();
    if (!tile) return;
    const canvas = state.pattern === 'smoke' ? state.layer.querySelector('canvas') : document.createElement('canvas');
    if (!canvas) return;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    const pattern = ctx.createPattern(tile, 'repeat');
    if (!pattern) return;
    if (typeof pattern.setTransform === 'function' && typeof DOMMatrix === 'function') {
      pattern.setTransform(new DOMMatrix().scale(.5));
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, width, height);
    } else {
      for (let y = 0; y < height; y += 384) {
        for (let x = 0; x < width; x += 480) ctx.drawImage(tile, x, y, 480, 384);
      }
    }
    state.layer.replaceChildren(canvas);
    state.layer.dataset.pattern = 'smoke';
    state.pattern = 'smoke';
    state.width = width;
    state.height = height;
    state.dpr = dpr;
  }

  function add(fragment, x, y, color, other, angle, mark) {
    const motif = document.createElement('span');
    motif.dataset.mark = mark;
    motif.style.left = x + 'px';
    motif.style.top = y + 'px';
    motif.style.setProperty('--pattern-ink', color);
    motif.style.setProperty('--pattern-other', other);
    motif.style.setProperty('--pattern-angle', angle + 'deg');
    fragment.appendChild(motif);
  }

  function draw() {
    frame = 0;
    const pattern = root.classList.contains('theme-pastel') ? 'smoke' : root.classList.contains('theme-default') ? 'leaves' : '';
    if (!pattern || root.dataset.siteBackground !== 'theme') return;
    const step = 48;
    const dy = 46;
    for (const [surface, state] of surfaces) {
      if (surface.classList.contains('is-video-playing') || surface.classList.contains('is-video-popout')) continue;
      if (pattern === 'smoke') {
        drawSmoke(surface, state);
        continue;
      }
      const cols = Math.ceil(surface.clientWidth / step) + 1;
      const rows = Math.ceil(surface.clientHeight / dy) + 1;
      if (!surface.clientWidth || !surface.clientHeight || (state.pattern === pattern && state.cols === cols && state.rows === rows)) continue;
      state.pattern = pattern;
      state.cols = cols;
      state.rows = rows;
      state.layer.dataset.pattern = pattern;
      const fragment = document.createDocumentFragment();
      for (let row = 0; row < rows; row++) {
        for (let col = -1; col < cols; col++) {
          const phase = (col + row * 3 + 32) % 4;
          const angle = (col + row + 32) % 2 === 0 ? -17 : 43;
          const mark = (col + row + 32) % 3 === 0 ? 'filled' : 'outline';
          add(fragment, 24 + 48 * col + (row % 2 ? 24 : 0), 23 + 46 * row, greens[phase], greens[(phase + 1) % 4], angle, mark);
        }
      }
      state.layer.replaceChildren(fragment);
    }
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function init() {
    const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
    const changes = new MutationObserver(schedule);
    const bind = () => {
      for (const id of ['bgndVideo', 'siteVideoWallpaper']) {
        const surface = document.getElementById(id);
        if (!surface || surfaces.has(surface)) continue;
        const layer = document.createElement('div');
        layer.className = 'site-theme-wallpaper-pattern';
        layer.setAttribute('aria-hidden', 'true');
        surface.prepend(layer);
        surfaces.set(surface, { layer, cols: 0, rows: 0, pattern: '' });
        resize?.observe(surface);
        changes.observe(surface, { attributes: true, attributeFilter: ['class'] });
      }
      schedule();
    };
    changes.observe(root, { attributes: true, attributeFilter: ['class', 'data-site-background'] });
    const wallpaperObserver = new MutationObserver(() => {
      bind();
      if (document.getElementById('siteVideoWallpaper')) wallpaperObserver.disconnect();
    });
    if (!document.getElementById('siteVideoWallpaper')) wallpaperObserver.observe(document.body, { childList: true });
    bind();
    window.addEventListener('resize', schedule, { passive: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
