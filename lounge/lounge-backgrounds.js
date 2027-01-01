(() => {
  const picker = document.getElementById('loungeBackgroundPicker');
  if (!picker) return;
  const key = 'lounge_background_v1';
  const choices = ['stars', 'none'];
  let selected = 'stars';
  try { selected = localStorage.getItem(key) || 'stars'; } catch {}
  function select(value) {
    selected = choices.includes(value) ? value : 'stars';
    document.body.dataset.loungeBackground = selected;
    picker.querySelectorAll('button[data-background]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.background === selected));
    });
    try { localStorage.setItem(key, selected); } catch {}
  }
  picker.addEventListener('click', event => {
    const button = event.target.closest('button[data-background]');
    if (button && picker.contains(button)) select(button.dataset.background);
  });
  select(selected);
})();
