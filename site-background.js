(() => {
  const root = document.documentElement;
  const storageKey = 'jami-site-background';
  const darkStorageKey = storageKey + ':Halloween';
  const valid = ['theme', 'stars', 'blank'];
  const darkValid = ['twill', 'inkfold', 'diamonds', 'stars', 'blank'];
  let theme = root.dataset.theme;
  let choice = 'theme';
  let darkChoice = 'twill';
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
