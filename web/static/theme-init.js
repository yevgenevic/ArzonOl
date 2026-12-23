/* Тема до первой отрисовки — иначе тёмная мигает светлой. Подключается в <head>
   синхронно и отдельным файлом: CSP (script-src 'self') запрещает inline-скрипты.

   Явный выбор человека — в arzonol:theme-choice. Из старых ключей верим только
   'dark': 'light' туда писался по умолчанию. Нет выбора — системная тема.
   Та же логика — readThemeChoice() / applyTheme() в app.js */
(function () {
  var choice = null;
  try {
    choice = JSON.parse(localStorage.getItem('arzonol:theme-choice'));
    if (choice !== 'light' && choice !== 'dark') {
      var legacy = JSON.parse(localStorage.getItem('arzonol:theme') || localStorage.getItem('bozor:theme'));
      choice = legacy === 'dark' ? 'dark' : null;
    }
  } catch (e) { choice = null; }

  var theme = choice || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', theme);

  // Явный выбор красит строку браузера при любой системной теме
  if (choice) {
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (meta) {
      meta.setAttribute('content', choice === 'dark' ? '#121317' : '#ffffff');
    });
  }
})();
