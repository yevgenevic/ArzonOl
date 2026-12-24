/* Страница /{язык}/analytics демо-версии: разметку и цифры отдаёт сервер, здесь — графики,
   период и тема. Файл не проходит через сборку, поэтому не утяжеляет витрину.
   Сервер — web/src/lib/server/demo/demand-page.ts */
import { renderDemand } from './admin-demand.js';

const root = document.documentElement;
const reports = JSON.parse(document.getElementById('demand-data').textContent);
const body = document.getElementById('analytics-body');
const periods = [...document.querySelectorAll('[data-days]')];
const themeButton = document.getElementById('demand-theme');

const shopIcon = id =>
  `<img class="marketplace-card__avatar marketplace-card__avatar--xs" src="/logos/${id}.webp" alt="" width="20" height="20">`;

function show(days) {
  for (const button of periods) button.setAttribute('aria-pressed', String(button.dataset.days === days));
  // Период остаётся при смене языка: она открывает страницу заново
  for (const link of document.querySelectorAll('.admin-lang-btn')) link.search = days === '30' ? '' : `?days=${days}`;
  renderDemand(body, reports[days], { lang: root.lang, shopIcon });
}

for (const button of periods) {
  button.addEventListener('click', () => {
    const { days } = button.dataset;
    history.replaceState(null, '', days === '30' ? location.pathname : `?days=${days}`);
    show(days);
  });
}

/* Тема: до первой отрисовки её ставит /theme-init.js, выбор общий с витриной */
const dark = () => root.dataset.theme === 'dark';
const nameTheme = () => { themeButton.textContent = dark() ? themeButton.dataset.light : themeButton.dataset.dark; };
themeButton.addEventListener('click', () => {
  root.dataset.theme = dark() ? 'light' : 'dark';
  try { localStorage.setItem('arzonol:theme-choice', JSON.stringify(root.dataset.theme)); } catch { /* хранилище недоступно */ }
  nameTheme();
});

nameTheme();
const asked = new URLSearchParams(location.search).get('days');
show(reports[asked] ? asked : '30');
root.dataset.hydrated = ''; // страница ожила: этой пометки ждут тесты
