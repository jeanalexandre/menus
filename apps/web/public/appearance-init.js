// Applies the stored appearance before first paint. Classic script in <head>: the CSP
// forbids inline scripts. Keep the key and values in line with src/appearance/appearance.ts.
(function () {
  var theme = 'system';
  var accent = 'green';
  try {
    var stored = JSON.parse(localStorage.getItem('menus.appearance') || '{}');
    if (['dark', 'light'].indexOf(stored.theme) >= 0) theme = stored.theme;
    if (['green', 'blue', 'violet', 'pink', 'orange', 'teal'].indexOf(stored.accent) >= 0)
      accent = stored.accent;
  } catch (e) {
    // Corrupt or unavailable storage: keep the defaults.
    void e;
  }
  var root = document.documentElement;
  if (theme !== 'system') root.setAttribute('data-theme', theme);
  root.setAttribute('data-accent', accent);
})();
