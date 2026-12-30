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
  const colors = ['var(--desktop-pattern)', 'var(--desktop-sparkle-lilac)', 'var(--desktop-sparkle-blue)', 'var(--desktop-sparkle-mint)'];
  const sequence = [0,1,2,3,1,3,0,2,3,2,1,0,2,0,3,1];
  const surfaces = new Map();
  let frame = 0;

  function draw() {
    frame = 0;
    if (!root.classList.contains('theme-pastel') || root.dataset.siteBackground !== 'theme') return;
    for (const [surface, state] of surfaces) {
      if (surface.classList.contains('is-video-playing') || surface.classList.contains('is-video-popout')) continue;
      const cols = Math.ceil(surface.clientWidth / 52) + 1;
      const rows = Math.ceil(surface.clientHeight / 46) + 1;
      if (!surface.clientWidth || !surface.clientHeight || (state.cols === cols && state.rows === rows)) continue;
      state.cols = cols;
      state.rows = rows;
      const fragment = document.createDocumentFragment();
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const motif = document.createElement('span');
          const phase = (x + 5 * y) % sequence.length;
          const color = sequence[phase];
          motif.style.left = (26 + 52 * x + (y % 2 ? 26 : 0)) + 'px';
          motif.style.top = (24 + 46 * y) + 'px';
          motif.style.setProperty('--stardust-large', colors[color]);
          motif.style.setProperty('--stardust-small', colors[(color + 1 + phase % 2) % colors.length]);
          fragment.appendChild(motif);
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
        layer.className = 'site-pastel-stardust';
        layer.setAttribute('aria-hidden', 'true');
        surface.prepend(layer);
        surfaces.set(surface, { layer, cols: 0, rows: 0 });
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
