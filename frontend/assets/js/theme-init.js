/* Тема до первой отрисовки — иначе тёмная мигает светлой. Подключается в <head>
   синхронно и отдельным файлом: CSP (script-src 'self') запрещает inline-скрипты.

   Явный выбор человека — в arzonol:theme-choice. Из старых ключей верим только
   'dark': 'light' туда писался по умолчанию. Нет выбора — светлая,
   какой бы ни была тема устройства.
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

  document.documentElement.setAttribute('data-theme', choice || 'light');

  // В разметке строка браузера светлая
  if (choice === 'dark') {
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (meta) {
      meta.setAttribute('content', '#0f1110');
    });
  }
})();
