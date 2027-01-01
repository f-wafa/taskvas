// Runs before the stylesheet paints so the stored (or system) theme is applied without a flash.
(function () {
  var theme = 'dark';
  var stored = null;
  try {
    stored = window.localStorage.getItem('taskvas.theme');
  } catch (error) {
    stored = null;
  }
  if (stored === 'light' || stored === 'dark') {
    theme = stored;
  } else if (
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: light)').matches
  ) {
    theme = 'light';
  }
  document.documentElement.dataset.theme = theme;
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#f2eee5' : '#0a0a0b');
})();
