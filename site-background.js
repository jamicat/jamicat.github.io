(() => {
  const storageKey = 'jami-site-background';
  const valid = ['theme', 'stars', 'blank'];
  const root = document.documentElement;
  let choice = 'theme';
  try {
    const stored = localStorage.getItem(storageKey);
    if (valid.includes(stored)) choice = stored;
  } catch {}
  function select(value, persist = true) {
    if (!valid.includes(value)) return;
    choice = value;
    root.dataset.siteBackground = value;
    document.querySelectorAll('#siteBackgroundSelector [data-background-choice]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.backgroundChoice === value));
    });
    if (persist) {
      try { localStorage.setItem(storageKey, value); } catch {}
    }
    window.dispatchEvent(new CustomEvent('site-background-change', { detail: { choice: value } }));
  }
  select(choice, false);
  function init() {
    const selector = document.getElementById('siteBackgroundSelector');
    if (!selector) return;
    select(choice, false);
    selector.addEventListener('click', e => {
      const button = e.target.closest('button[data-background-choice]');
      if (button && selector.contains(button)) select(button.dataset.backgroundChoice);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();


(() => {
  const root = document.documentElement;
  const themes = ['Pastel', 'Halloween', 'Default'];
  const choices = ['fredoka', 'retro', 'serif', 'fink', 'original'];
  const key = 'jami-site-heading-font:';
  function currentTheme() {
    return root.dataset.theme || 'Pastel';
  }
  function refresh(override) {
    const theme = currentTheme();
    let selected = themes.includes(theme) ? 'fredoka' : 'original';
    try {
      const saved = localStorage.getItem(key + theme);
      if (themes.includes(theme) && choices.includes(saved)) selected = saved;
    } catch {}
    if (themes.includes(theme) && choices.includes(override)) selected = override;
    root.dataset.siteHeading = selected;
    const menu = document.getElementById('siteHeadingFont');
    if (menu) {
      const original = menu.querySelector('option[value="original"]');
      const fink = menu.querySelector('option[value="fink"]');
      if (original) {
        original.textContent = theme === 'Default' ? 'fink' : 'dynapuff';
        original.hidden = theme === 'Default' && selected === 'fink';
      }
      if (fink) fink.hidden = theme === 'Default' && selected !== 'fink';
      menu.value = selected;
    }
  }
  root.dataset.siteHeading = 'fredoka';
  window.addEventListener('site-theme-change', refresh);
  function init() {
    refresh();
    const menu = document.getElementById('siteHeadingFont');
    if (!menu) return;
    menu.addEventListener('change', () => {
      const theme = currentTheme();
      if (!themes.includes(theme) || !choices.includes(menu.value)) return;
      root.dataset.siteHeading = menu.value;
      try { localStorage.setItem(key + theme, menu.value); } catch {}
      refresh(menu.value);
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
