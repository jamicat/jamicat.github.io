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
  const pastel = ['#efbed0','#d2bce5','#c5dce9','#c0d8bd','#e0c68a'];
  const greens = ['#718d73','#64816d','#819875','#5d8177'];
  const sequence = [0,1,2,3,1,4,0,3,4,2,1,0,2,0,4,1];
  const surfaces = new Map();
  let frame = 0;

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
    const pattern = root.classList.contains('theme-pastel') ? 'notebook' : root.classList.contains('theme-default') ? 'leaves' : '';
    if (!pattern || root.dataset.siteBackground !== 'theme') return;
    const step = pattern === 'notebook' ? 26 : 48;
    const dy = pattern === 'notebook' ? 26 : 46;
    for (const [surface, state] of surfaces) {
      if (surface.classList.contains('is-video-playing') || surface.classList.contains('is-video-popout')) continue;
      const cols = Math.ceil(surface.clientWidth / step) + 1;
      const rows = Math.ceil(surface.clientHeight / dy) + 1;
      if (!surface.clientWidth || !surface.clientHeight || (state.pattern === pattern && state.cols === cols && state.rows === rows)) continue;
      state.pattern = pattern;
      state.cols = cols;
      state.rows = rows;
      state.layer.dataset.pattern = pattern;
      const fragment = document.createDocumentFragment();
      for (let row = 0; row < rows; row++) {
        for (let col = pattern === 'leaves' ? -1 : 0; col < cols; col++) {
          if (pattern === 'notebook') {
            if ((col + row * 3 + Math.floor(row / 2)) % 3 !== 1) continue;
            const phase = (col + row * 5) % sequence.length;
            const idx = sequence[phase];
            const mark = (col + row * 2) % 3 === 1 ? 'dot' : 'sparkle';
            add(fragment, 13 + 26 * col, 13 + 26 * row, pastel[idx], pastel[(idx + 1 + phase % 2) % pastel.length], 0, mark);
          } else {
            const phase = (col + row * 3 + 32) % 4;
            const angle = (col + row + 32) % 2 === 0 ? -17 : 43;
            const mark = (col + row + 32) % 3 === 0 ? 'filled' : 'outline';
            add(fragment, 24 + 48 * col + (row % 2 ? 24 : 0), 23 + 46 * row, greens[phase], greens[(phase + 1) % 4], angle, mark);
          }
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
