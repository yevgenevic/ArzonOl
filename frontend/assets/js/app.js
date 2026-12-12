/* ==========================================================================
   Bozor — Агрегатор цен в Узбекистане
   Основная логика витрины, сравнения, истории цен, фильтрации и тем
   ========================================================================== */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// byId объявлен в data.js — здесь только категории
const catOf = id => CATEGORIES.find(c => c.id === id);

const icon = name => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;

const starsHTML = rating => {
  const full = Math.round(rating);
  return `<span class="stars" aria-hidden="true">${[1, 2, 3, 4, 5].map(n => `<svg class="${n <= full ? '' : 'is-empty'}"><use href="#i-star"/></svg>`).join('')
    }</span>`;
};

const num = n => n.toLocaleString('ru-RU');

/* --------------------------------------------------------------------------
   Хранилище и состояние
   -------------------------------------------------------------------------- */

const store = {
  read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  },
  write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
  }
};

/* Явный выбор темы или null — тогда следуем системной. Раньше по умолчанию
   записывался 'light', и системная тёмная тема не применялась никогда.
   Поэтому из старых ключей верим только 'dark'. Та же логика — в <head> index.html */
const THEME_KEY = 'arzonol:theme-choice';

function readThemeChoice() {
  const choice = store.read(THEME_KEY, null);
  if (choice === 'light' || choice === 'dark') return choice;
  return store.read('arzonol:theme', store.read('bozor:theme', null)) === 'dark' ? 'dark' : null;
}

const state = {
  favorites: new Set(store.read('arzonol:favorites', store.read('bozor:favorites', []))),
  compare: new Set(store.read('arzonol:compare', store.read('bozor:compare', []))),
  region: store.read('arzonol:region', store.read('bozor:region', 'tashkent')),
  theme: readThemeChoice(),
  sort: store.read('arzonol:sort', store.read('bozor:sort', 'priceAsc')),
  inStockOnly: false,
  platformFilter: null,
  filter: null,
  query: ''
};

const persist = () => {
  store.write('arzonol:favorites', [...state.favorites]);
  store.write('arzonol:compare', [...state.compare]);
  store.write('arzonol:region', state.region);
  store.write('arzonol:sort', state.sort);
};

/* --------------------------------------------------------------------------
   Авторизация

   Токен непрозрачный, живёт в localStorage и уходит в заголовке Authorization.
   Цены гейтятся на сервере: у гостя их нет в ответе API вообще, поэтому
   размытие — только визуальная часть, а не защита.
   -------------------------------------------------------------------------- */

let currentUser = null;

async function restoreSession() {
  localStorage.removeItem('arzonol:token'); // Retire legacy script-readable sessions.
  try {
    const { user } = await api('/api/auth/me');
    currentUser = user;
  } catch (error) {
    if (error.status !== 401) throw error;
    currentUser = null;
  }
}

async function doAuth(mode, payload) {
  const { user } = await api(`/api/auth/${mode}`, { method: 'POST', body: payload, auth: false });
  currentUser = user;
  aiCache.clear();

  // после входа каталог перезапрашивается — теперь с ценами
  const wasUnlocked = CATALOG_UNLOCKED;
  await loadCatalog();
  await pullUserData();
  if (!wasUnlocked && CATALOG_UNLOCKED) playUnlock();
  renderAll();

  // Регистрируются чаще всего прямо из гейта в карточке товара. Если её не
  // перерисовать, человек увидит тот же размытый блок и решит, что ничего
  // не произошло — ровно так этот баг и выглядел.
  if (openProductId) fillSheet(byId(openProductId));

  closeAuthModal();
  checkNotifications();
  toast(t(mode === 'register' ? 'auth.registered' : 'auth.loggedIn'));
}

/* Цены открылись впервые: цена, выгода, график и предложения проявляются по
   очереди, когда окно входа уже гаснет (.is-unlocking в theme-tsennik.css).
   Только здесь: регион и язык тоже перерисовывают карточку, но цены там
   не новые — повторять этот момент на каждую перерисовку нельзя */
let unlockTimer = 0;

function playUnlock() {
  const root = document.documentElement;
  clearTimeout(unlockTimer);
  root.classList.add('is-unlocking');
  // Самая поздняя строка заканчивает на 645 мс — с запасом
  unlockTimer = setTimeout(() => root.classList.remove('is-unlocking'), 900);
}

async function logout() {
  try {
    await api('/api/auth/logout', { method: 'POST' });
  } catch (error) {
    toast(error.message, { error: true });
    return;
  }
  currentUser = null;
  state.favorites.clear();
  state.compare.clear();
  compareConfirmed = null;
  aiCache.clear();
  persist();
  // Immediately remove privileged data even if the reload fails.
  PRODUCTS = PRODUCTS.map(p => ({ ...p, offers: [], history: [] }));
  CATALOG_UNLOCKED = false;
  if (openProductId) closeSheet();
  $('#cabinet').hidden = true;
  try { await loadCatalog(); } catch (error) { toast(error.message, { error: true }); }
  renderAll();
  renderNotifications([]);
  toast(t('auth.loggedOut'));
}

/* Сработавшие цели по цене. Показываем при входе — это замыкает цикл:
   человек назвал цену, мы следили, цена достигнута. */
async function checkNotifications() {
  if (!currentUser) return;
  try {
    const { notifications } = await api('/api/notifications');
    // Закрытую плашку опрос раз в минуту не возвращает. Новая цель — новый ключ
    const dismissed = new Set(store.read(NOTIF_DISMISSED_KEY, []));
    if (currentUser) renderNotifications(notifications.filter(n => !dismissed.has(notifKey(n))));
  } catch { /* не критично */ }
}

const NOTIF_DISMISSED_KEY = 'arzonol:notif-dismissed';
const notifKey = n => `${n.product_id}:${n.target}`;
let shownNotifications = [];

function dismissNotifications() {
  const keys = new Set([...store.read(NOTIF_DISMISSED_KEY, []), ...shownNotifications.map(notifKey)]);
  store.write(NOTIF_DISMISSED_KEY, [...keys].slice(-100));
  collapseNotifications();
}

/* Плашка не исчезает рывком, а схлопывается — страница под ней подъезжает.
   Длительность берём из CSS (.notif.is-closing), как у окон */
let notifCloseTimer = 0;

function collapseNotifications() {
  const box = $('#notifications');
  if (!box || box.hidden || box.classList.contains('is-closing')) return;
  box.classList.add('is-closing');
  notifCloseTimer = setTimeout(() => {
    box.hidden = true;
    box.classList.remove('is-closing');
    box.innerHTML = '';
  }, exitDuration(box) + 20);
}

function renderNotifications(list) {
  const box = $('#notifications');
  if (!box) return;
  // Новое — то, чего не было в прошлой отрисовке. Опрос раз в минуту
  // приносит тот же набор, и проигрывать появление заново нельзя
  const seen = new Set(shownNotifications.map(notifKey));
  shownNotifications = list;

  if (!list.length) { collapseNotifications(); return; }

  // Пришло новое посреди закрытия — плашка разворачивается обратно с текущего кадра
  clearTimeout(notifCloseTimer);
  box.classList.remove('is-closing');
  const items = list.filter(n => byId(n.product_id));
  const fresh = items.some(n => !seen.has(notifKey(n)));

  // Высота разворачивается сама (@starting-style у .notif), когда плашка
  // была скрыта. Строки и колокольчик помечаем, только если есть новое
  box.innerHTML = `
    <div class="notif__inner">
      <div class="notif__head">
        <svg class="notif__icon${fresh ? ' is-ringing' : ''}"><use href="#i-bell"/></svg>
        <span>${t('notif.title')}</span>
        <button class="notif__close" type="button" data-close-notif aria-label="${t('sheet.close')}">
          <svg><use href="#i-close"/></svg>
        </button>
      </div>
      <div class="notif__list">
        ${items.map((n, i) => {
    const p = byId(n.product_id);
    const isNew = !seen.has(notifKey(n));
    return `
            <button class="notif__item${isNew ? ' is-new' : ''}" type="button" data-open="${escapeHTML(p.id)}" style="--i:${Math.min(i, 5)}">
              <img src="${escapeHTML(p.thumbs[0] || p.image)}" alt="" loading="lazy">
              <span class="notif__text">
                <span class="notif__name">${escapeHTML(p.brand)} — ${escapeHTML(tr(p.title))}</span>
                <span class="notif__prices">${t('notif.reached')} ${money(n.current)}
                  <s>${money(n.target)}</s></span>
              </span>
            </button>`;
  }).join('')}
      </div>
    </div>`;
  box.hidden = false;
}

/* Отслеживаемые и сравнение переезжают на сервер, как только человек вошёл */
async function pullUserData() {
  if (!currentUser) return;
  try {
    const [{ tracked }, { compare }] = await Promise.all([api('/api/tracked'), api('/api/compare')]);
    state.favorites = new Set(tracked.map(r => r.product_id));
    state.compare = new Set(compare);
    compareConfirmed = [...compare];
    persist();
  } catch { /* не критично для показа каталога */ }
}

/* Буква для аватара. Эмодзи, знак или пусто — '' (вызывающий покажет иконку) */
function initialOf(name) {
  const first = firstGrapheme(name);
  return /^[\p{L}\p{N}]/u.test(first) ? first.toLocaleUpperCase() : '';
}

/* Содержимое аватара как HTML: буква или иконка человека */
const avatarHTML = user => {
  const letter = initialOf(user.name || user.email);
  return letter ? escapeHTML(letter) : icon('user');
};

function renderAuthUI() {
  const box = $('#auth-actions');
  if (!box) return;

  box.innerHTML = currentUser
    ? `<button class="topnav__user" type="button" id="user-menu-btn" title="${escapeHTML(currentUser.email)}">
         <span class="topnav__user-avatar">${avatarHTML(currentUser)}</span>
         <span class="topnav__user-name">${escapeHTML(currentUser.name || currentUser.email.split('@')[0])}</span>
       </button>`
    : `<button class="topnav__btn" type="button" data-auth="login" data-i18n-attr="title:nav.account,aria-label:nav.account" title="${t('nav.account')}">
         <svg><use href="#i-user"/></svg>
       </button>`;
}

/* --------------------------------------------------------------------------
   Темы оформления
   -------------------------------------------------------------------------- */

/* Цвет строки браузера — фон шапки темы «Ценник» */
const THEME_COLORS = { light: '#edefee', dark: '#0f1110' };
const DARK_QUERY = '(prefers-color-scheme: dark)';

const effectiveTheme = () => state.theme ?? (matchMedia(DARK_QUERY).matches ? 'dark' : 'light');

/* Программная прокрутка плавная, только если человек не просил убрать
   движение. Спрашиваем в момент прокрутки: настройку меняют на лету */
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const scrollBehavior = () => (matchMedia(REDUCED_MOTION).matches ? 'auto' : 'smooth');

function applyTheme() {
  document.documentElement.dataset.theme = effectiveTheme();
  // Явный выбор красит строку браузера при любой системной теме,
  // без выбора каждая метка отвечает за свою схему
  $$('meta[name="theme-color"]').forEach(meta => {
    meta.content = THEME_COLORS[state.theme ?? (meta.media.includes('dark') ? 'dark' : 'light')];
  });
}

function toggleTheme() {
  state.theme = effectiveTheme() === 'dark' ? 'light' : 'dark';
  store.write(THEME_KEY, state.theme);
  // Раньше фон и шапка плавно перетекали, а остальное менялось мгновенно —
  // кроссфейд рвался. View Transition сводит смену в один снимок (200 мс,
  // см. ::view-transition в styles.css). Это только прозрачность, поэтому и при
  // reduced-motion: резкий скачок яркости хуже мягкого перехода
  // Повторный клик посреди перехода прерывает прошлый снимок — его ready
  // отклоняется с AbortError; это штатно, в консоль не пишем
  if (document.startViewTransition) document.startViewTransition(applyTheme).ready.catch(() => {});
  else applyTheme();
}

/* --------------------------------------------------------------------------
   Шаблоны карточек
   -------------------------------------------------------------------------- */

function orbitHTML({ id, kind, w }, index, clone) {
  const p = byId(id);
  if (!p) return '';
  const bare = kind === 'bare';
  const style = `--w:${w}px;animation-delay:${(-index * 0.9).toFixed(1)}s`;
  const hidden = clone ? ' tabindex="-1" aria-hidden="true"' : '';
  const alt = `${p.brand} — ${tr(p.title)}`;

  const inner = bare
    ? `<img src="${escapeHTML(p.image)}" alt="${escapeHTML(alt)}" loading="lazy">`
    : `<div class="orbit__media"><img src="${escapeHTML(p.image)}" alt="${escapeHTML(alt)}" loading="lazy"></div>
       <div class="orbit__meta">
         <div class="orbit__brand">${escapeHTML(p.brand)}</div>
         <div class="orbit__rating">${starsHTML(p.rating)}<span>${num(p.reviews)}</span></div>
       </div>`;

  return `<button class="orbit orbit--${kind}" type="button" data-open="${escapeHTML(p.id)}" style="${style}"${hidden}>${inner}</button>`;
}

/* Цена для гостя закрыта: показываем призыв войти, а не «от 0 сум» */
const priceLabel = p => {
  if (!CATALOG_UNLOCKED) return `<span class="price-locked">${t('gate.showPrices')}</span>`;
  const best = bestOffer(p);
  return best ? formatPriceFrom(best.price) : escapeHTML(t('sheet.outOfStock'));
};

const fill = (key, vars) => t(key).replace(/\{(\w+)\}/g, (_, k) => vars[k]);

/* Ценник: для гостя — наличие по площадкам, после входа — цена и разброс по магазинам */
function tagHTML(p) {
  if (!CATALOG_UNLOCKED) {
    const avail = p.availability || [];
    const inStock = avail.filter(a => a.inStock).length;
    // Монограмма в цвете магазина; нет в наличии — серая и зачёркнутая
    const dots = avail.map(a => {
      const plat = platformOf(a.platform);
      return `<span class="tag__shop${a.inStock ? '' : ' is-out'}" style="--shop:${escapeHTML(plat.color)}" title="${escapeHTML(plat.name)}">${escapeHTML(firstGrapheme(plat.name))}</span>`;
    }).join('');
    return `
      <div class="tag tag--locked">
        <div class="tag__lock">${icon('lock')}${escapeHTML(t('gate.showPrices'))}</div>
        <div class="tag__avail" aria-hidden="true">${dots}</div>
        <div class="tag__legend"><span>${escapeHTML(fill('tag.inStock', { n: inStock, m: avail.length || offersCount(p) }))}</span></div>
      </div>`;
  }

  const pool = (p.offers || []).filter(o => o && o.inStock);
  if (!pool.length) {
    return `<div class="tag tag--locked"><div class="tag__lock">${escapeHTML(t('sheet.outOfStock'))}</div></div>`;
  }

  const { min, max } = priceRange(p);
  const best = bestOffer(p);
  const span = max - min;
  const ticks = pool
    .filter(o => o !== best)
    .map(o => `<span class="tag__tick" style="left:${span ? ((o.price - min) / span * 100).toFixed(1) : 0}%"></span>`)
    .join('');
  const digits = num(min).replace(/\s/g, ' ');
  const from = `<span class="tag__unit">${escapeHTML(t('price.from'))}</span>`;
  const gap = savings(p).percent;

  return `
    <div class="tag">
      <div class="tag__price">
        ${LANG === 'uz' ? '' : from}<span class="tag__num" style="--len:${digits.length}">${digits}</span><span class="tag__unit">${escapeHTML(t('currency'))}</span>${LANG === 'uz' ? from : ''}
      </div>
      <div class="tag__rail" aria-hidden="true">${ticks}<span class="tag__tick tag__tick--best" style="left:0"></span></div>
      <div class="tag__legend">
        <span>${escapeHTML(t('tag.cheapestAt'))} <b>${escapeHTML(platformOf(best.platform).name)}</b></span>
        ${gap > 0 ? `<span class="tag__gap">${escapeHTML(fill('tag.gap', { n: gap }))}</span>` : ''}
      </div>
    </div>`;
}

function cardHTML(p, rank) {
  const on = state.favorites.has(p.id) ? ' is-on' : '';
  const badge = rank ? `<span class="card__rank" aria-hidden="true">${rank}</span>` : '';

  return `
    <div class="card" data-id="${escapeHTML(p.id)}">
      ${badge}
      <button class="fav${on}" type="button" data-fav="${escapeHTML(p.id)}" aria-label="${t('sheet.trackPrice')}" aria-pressed="${on ? 'true' : 'false'}">${icon('heart')}</button>
      <button class="card__open" type="button" data-open="${escapeHTML(p.id)}">
        <div class="card__media"><img src="${escapeHTML(p.image)}" alt="${escapeHTML(p.brand)} — ${escapeHTML(tr(p.title))}" loading="lazy"></div>
        <div class="card__body">
          <div class="card__meta">
            <span class="card__brand">${escapeHTML(p.brand)}</span>
            <span class="card__rating">${starsHTML(p.rating)}<span>${num(p.reviews)}</span></span>
          </div>
          <div class="card__title">${escapeHTML(tr(p.title))}</div>
        </div>
        ${tagHTML(p)}
      </button>
    </div>`;
}

/* --------------------------------------------------------------------------
   Рендер главной
   -------------------------------------------------------------------------- */

function renderHero() {
  const set = CONSTELLATION.map((item, i) => orbitHTML(item, i, false)).join('');
  const clone = CONSTELLATION.map((item, i) => orbitHTML(item, i, true)).join('');
  $('#constellation').innerHTML = set + clone;
}

function renderLangSwitch() {
  // На мобильном три кнопки не помещаются в шапку, поэтому там показывается одна:
  // подписана текущим языком, а ведёт на следующий по кругу
  const next = LANGS[(LANGS.findIndex(l => l.id === LANG) + 1) % LANGS.length];
  const current = LANGS.find(l => l.id === LANG) ?? LANGS[0];

  $('#lang').innerHTML = LANGS.map(l => `
    <button class="lang__btn${l.id === LANG ? ' is-active' : ''}" type="button"
            data-lang="${l.id}" title="${l.name}" aria-pressed="${l.id === LANG}">${l.label}</button>`).join('')
    + `<button class="lang__cycle" type="button" data-lang="${next.id}"
               title="${next.name}" aria-label="${next.name}">${current.label}</button>`;
}

function renderRegionSelector() {
  const current = regionOf(state.region);
  $('#region-current-label').textContent = tr(current.name);

  $('#region-dropdown').innerHTML = REGIONS.map(r => `
    <button class="region-opt${r.id === state.region ? ' is-active' : ''}" type="button" data-region="${escapeHTML(r.id)}" role="option">
      <span>${escapeHTML(tr(r.name))}</span>
      ${r.id === state.region ? icon('check') : ''}
    </button>`).join('');
}

function renderPlatformFilterChips() {
  $('#platform-chips').innerHTML = PLATFORMS.map(p => `
    <button class="platform-chip${state.platformFilter === p.id ? ' is-active' : ''}" type="button" data-platform-filter="${escapeHTML(p.id)}">
      ${escapeHTML(p.name)}
    </button>`).join('');
}

function renderNav() {
  const links = ({ home, cls }) => [
    `<button class="${cls}${!state.filter && !state.query ? ' is-active' : ''}" type="button" data-nav="home">${home}</button>`,
    ...CATEGORIES.map(c =>
      `<button class="${cls}${state.filter === c.id ? ' is-active' : ''}" type="button" data-cat="${escapeHTML(c.id)}">${escapeHTML(tr(c.label))}</button>`)
  ].join('');

  $('#topnav-cats').innerHTML = links({ home: t('nav.home'), cls: 'topnav__link' });

  // Мобильный бар навигации (5 табов)
  $('#rail').innerHTML = `
    <button class="rail__link${!state.filter && !state.query ? ' is-active' : ''}" type="button" data-nav="home">
      ${icon('house')}
      <span>${t('nav.home')}</span>
    </button>
    <button class="rail__link${state.filter ? ' is-active' : ''}" type="button" data-open-catalog>
      ${icon('grid')}
      <span>${t('nav.catalog')}</span>
    </button>
    <button class="rail__link" type="button" data-nav="favorites">
      ${icon('heart')}
      <span>${t('nav.favorites')}</span>
      <span class="rail__badge" id="rail-badge-fav" ${state.favorites.size ? '' : 'hidden'}>${state.favorites.size}</span>
    </button>
    <button class="rail__link" type="button" data-open-compare>
      ${icon('compare')}
      <span>${t('nav.compare')}</span>
      <span class="rail__badge" id="rail-badge-compare" ${state.compare.size ? '' : 'hidden'}>${state.compare.size}</span>
    </button>
    <button class="rail__link" type="button" data-nav="account">
      ${icon('user')}
      <span>${t('nav.account')}</span>
    </button>
  `;
}

function renderCatalogDrawer() {
  const el = $('#catalog-drawer-list');
  if (!el) return;
  el.innerHTML = CATEGORIES.map(c => {
    const count = PRODUCTS.filter(p => p.cat === c.id).length;
    const isAct = state.filter === c.id;
    return `
      <button class="catalog-drawer__item${isAct ? ' is-active' : ''}" type="button" data-cat="${escapeHTML(c.id)}" style="--cat:${escapeHTML(c.icon)}">
        <span class="catalog-drawer__item-icon">${icon(c.glyph)}</span>
        <div class="catalog-drawer__item-info">
          <span class="catalog-drawer__item-name">${escapeHTML(tr(c.label))}</span>
          <span class="catalog-drawer__item-meta">${count} ${plural('count', count)} · ${escapeHTML(tr(c.hint))}</span>
        </div>
        <svg class="catalog-drawer__item-arrow"><use href="#i-chevron-right"/></svg>
      </button>`;
  }).join('');
}

function openCatalogModal() {
  renderCatalogDrawer();
  const modal = $('#catalog-modal');
  if (!modal) return;
  lastFocused = document.activeElement;
  revealOverlay(modal);
  document.body.classList.add('no-scroll');
  openDialog(modal);
}

function closeCatalogModal() {
  const modal = $('#catalog-modal');
  if (!modal) return;
  closeDialog();
  dismissOverlay(modal, () => {
    document.body.classList.remove('no-scroll');
  });
}

function renderCategories() {
  $('#categories').innerHTML = CATEGORIES.map(c => `
    <button class="pill" type="button" data-cat="${escapeHTML(c.id)}" aria-pressed="${state.filter === c.id}">
      <span class="pill__icon" style="background:${escapeHTML(c.icon)}"></span>${escapeHTML(tr(c.label))}
    </button>`).join('');

  $('#cats-grid').innerHTML = CATEGORIES.map(c => {
    const count = PRODUCTS.filter(p => p.cat === c.id).length;
    return `
      <button class="cat" type="button" data-cat="${escapeHTML(c.id)}" style="--cat:${escapeHTML(c.icon)}">
        <span class="cat__blob" aria-hidden="true"></span>
        <span class="cat__icon">${icon(c.glyph)}</span>
        <span class="cat__name">${escapeHTML(tr(c.label))}</span>
        <span class="cat__meta">${count} ${plural('count', count)} · ${escapeHTML(tr(c.hint))}</span>
      </button>`;
  }).join('');

  syncCatState();
}

const syncCatState = () => {
  $$('[data-cat]').forEach(b => {
    const active = b.dataset.cat === state.filter;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-pressed', String(active));
  });
  $$('[data-nav="home"]').forEach(b => b.classList.toggle('is-active', !state.filter && !state.query));
  $$('[data-open-catalog]').forEach(b => b.classList.toggle('is-active', Boolean(state.filter)));
};

const sectionHead = (title, count, sub) => `
  <div class="section__head">
    <h2 class="section__title">${escapeHTML(title)}</h2>
    <span class="section__chevron">${icon('chevron-right')}</span>
    <span class="section__count">${escapeHTML(sub ?? `${count} ${plural('count', count)}`)}</span>
  </div>`;

function renderSections() {
  const blocks = SECTIONS.map(cat => {
    let items = PRODUCTS.filter(p => p.cat === cat);
    items = sortAndFilterItems(items);
    return `
      <section class="section">
        ${sectionHead(tr(catOf(cat).label), items.length)}
        ${railHTML(items.map(p => cardHTML(p)).join(''))}
      </section>`;
  });

  const best = sortAndFilterItems([...PRODUCTS]).slice(0, 8);
  blocks.push(`
    <section class="section">
      ${sectionHead(t('bestsellers.title'), best.length, t('bestsellers.sub'))}
      ${railHTML(best.map((p, i) => cardHTML(p, i + 1)).join(''))}
    </section>`);

  $('#sections').innerHTML = blocks.join('');
  $$('.scroller').forEach(initScroller);
}

const railHTML = inner => `
  <div class="scroller">
    <button class="scroller__arrow scroller__arrow--prev" type="button" data-scroll="-1" aria-label="${escapeHTML(t('search.clear'))}">${icon('chevron-left')}</button>
    <div class="scroller__track">${inner}</div>
    <button class="scroller__arrow scroller__arrow--next" type="button" data-scroll="1" aria-label="${escapeHTML(t('search.submit'))}">${icon('chevron-right')}</button>
  </div>`;

/* Буква на фирменном цвете: берём тот цвет текста, что контрастнее */
function inkOn(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return (lum + 0.05) / 0.05 > 1.05 / (lum + 0.05) ? '#000000' : '#ffffff';
}

function renderPartners() {
  const box = $('#partners-groups');
  if (!box) return;

  const chip = p => `
    <li class="brand-chip">
      <span class="brand-chip__mark" style="background:${escapeHTML(p.color)};color:${inkOn(p.color)}" aria-hidden="true">${escapeHTML(firstGrapheme(p.name))}</span>
      <span class="brand-chip__name">${escapeHTML(p.name)}</span>
    </li>`;

  const group = (kind, label) => {
    const items = PARTNERS.filter(p => p.kind === kind);
    return `
      <div class="partners__group">
        <h3 class="partners__group-title">${escapeHTML(t(label))}<span class="partners__group-count">${items.length}</span></h3>
        <ul class="partners__chips">${items.map(chip).join('')}</ul>
      </div>`;
  };

  box.innerHTML = group('market', 'partners.markets') + group('brand', 'partners.brands');
}

function initScroller(scroller) {
  const track = $('.scroller__track', scroller);
  const prev = $('[data-scroll="-1"]', scroller);
  const next = $('[data-scroll="1"]', scroller);
  if (!track || !prev || !next) return;

  const sync = () => {
    const max = track.scrollWidth - track.clientWidth - 1;
    prev.disabled = track.scrollLeft <= 0;
    next.disabled = track.scrollLeft >= max;
  };

  [prev, next].forEach(btn => btn.addEventListener('click', () => {
    track.scrollBy({ left: Number(btn.dataset.scroll) * track.clientWidth * 0.8, behavior: scrollBehavior() });
  }));

  track.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', sync);
  sync();
}

/* --------------------------------------------------------------------------
   Сортировка и фильтрация
   -------------------------------------------------------------------------- */

/* Нижний бар должен показывать, где пользователь сейчас */
function setRailActive(selector) {
  $$('#rail .rail__link').forEach(b => {
    const on = b.matches(selector);
    b.classList.toggle('is-active', on);
    on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  });
}

/* Полный футер — только на главной; на остальных экранах остаётся оговорка о ценах */
const setFooterCompact = on => $('.footer')?.classList.toggle('is-compact', on);

function applyView() {
  setRailActive(state.filter ? '[data-open-catalog]' : '[data-nav="home"]');
  const results = $('#results');
  const sections = $('#sections');

  if (!state.query && !state.filter) {
    results.hidden = true;
    sections.hidden = false;
    $('#cats').hidden = false;
    $('#cabinet').hidden = true;
    setFooterCompact(false);
    renderSections();
    return;
  }

  let items = PRODUCTS;
  let title = '';
  let fullTitle = '';

  if (state.filter) {
    items = items.filter(p => p.cat === state.filter);
    title = fullTitle = tr(catOf(state.filter).label);
  }
  if (state.query) {
    const needle = state.query.trim().toLowerCase();
    items = items.filter(p => match(p, needle));
    // Вставленная ссылка в заголовке растягивала страницу вбок. Полный текст
    // остаётся в поле поиска и в подсказке заголовка
    const quoted = q => (title ? `${title} · «${q}»` : `«${q}»`);
    fullTitle = quoted(state.query);
    title = quoted(truncateMiddle(state.query, 40));
  }

  const found = items;
  items = sortAndFilterItems(items);

  // Пусто из-за быстрых фильтров («в наличии», площадка), а не из-за запроса —
  // так и говорим и даём снять фильтры, а не советуем искать другой бренд
  if (!items.length && found.length && (state.inStockOnly || state.platformFilter)) {
    const action = `<button class="btn btn--ghost" type="button" data-reset-filters>${escapeHTML(t('empty.resetFilters'))}</button>`;
    renderResults(title, items, t('empty.filtered'), fullTitle, action);
    return;
  }
  renderResults(title, items, t('empty.search'), fullTitle);
}

/* Снимает быстрые фильтры. Кнопка, по которой нажали, исчезает вместе с
   пустым состоянием — фокус переходит на заголовок результатов */
function resetQuickFilters() {
  state.inStockOnly = false;
  state.platformFilter = null;
  const stockBtn = $('#filter-stock');
  stockBtn.classList.remove('is-active');
  stockBtn.setAttribute('aria-pressed', 'false');
  renderPlatformFilterChips();
  applyView();
  $('#results-title').focus({ preventScroll: true });
}

/* Обрезка посередине: у ссылок и длинных запросов различается и начало, и конец */
function truncateMiddle(text, max) {
  const chars = [...String(text ?? '')];
  if (chars.length <= max) return chars.join('');
  const head = Math.ceil((max - 1) / 2);
  const tail = Math.floor((max - 1) / 2);
  return `${chars.slice(0, head).join('')}…${chars.slice(chars.length - tail).join('')}`;
}

function renderResults(title, items, emptyText, fullTitle = title, emptyAction = '') {
  setFooterCompact(true);
  disarmClear();
  $('#results-clear').hidden = true;
  $('#results-title').textContent = title;
  $('#results-title').title = fullTitle !== title ? fullTitle : '';
  $('#results-count').textContent = `${items.length} ${plural('count', items.length)}`;
  $('#results-grid').innerHTML = items.length
    ? items.map(p => cardHTML(p)).join('')
    : emptyAction
    ? `<div class="empty empty--action" style="grid-column:1/-1"><p class="empty__text">${escapeHTML(emptyText)}</p>${emptyAction}</div>`
    : `<p class="empty" style="grid-column:1/-1">${emptyText}</p>`;

  $('#results').hidden = false;
  $('#sections').hidden = true;
  $('#cats').hidden = true;
  $('#cabinet').hidden = true;
}

/* К результатам прокручиваем только по явному запросу: отправка поиска,
   выбор категории, «Мои цены», повтор запроса из истории. Фильтры, сортировка,
   язык, вход и выход перерисовывают список на месте — раньше каждый такой клик
   плавно уводил страницу, и панель уезжала из-под курсора.
   И только если заголовок не на виду: уже видимый список не дёргаем.
   Отступ под липкую шапку даёт scroll-padding-top у html */
function revealResults() {
  const results = $('#results');
  if (results.hidden) return;
  const top = results.getBoundingClientRect().top;
  const header = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  // Заголовок ниже шапки и в верхней половине экрана — результаты уже перед глазами
  if (top >= header - 1 && top <= innerHeight / 2) return;
  results.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
}

/* История поиска — персонализация, поэтому хранится только при согласии «Принять всё» */
const RECENT_KEY = 'arzonol:recent-searches';
const canRemember = () => store.read('arzonol:cookies', null) === 'accept';
const recentSearches = () => (canRemember() ? store.read(RECENT_KEY, []) : []);

function rememberSearch(q) {
  if (!canRemember() || !q) return;
  const list = [q, ...recentSearches().filter(s => s.toLowerCase() !== q.toLowerCase())].slice(0, 5);
  store.write(RECENT_KEY, list);
}

const suggestItemHTML = p => `
    <button class="suggest__item" type="button" data-suggest="${escapeHTML(p.id)}" role="option" tabindex="-1">
      <img class="suggest__thumb" src="${escapeHTML(p.thumbs[0] || p.image)}" alt="" loading="lazy">
      <span>
        <span class="suggest__title">${escapeHTML(tr(p.title))}</span><br>
        <span class="suggest__brand">${escapeHTML(p.brand)} · ${priceLabel(p)}</span>
      </span>
    </button>`;

const popularProducts = () => [...PRODUCTS].sort((a, b) => (b.sold || 0) - (a.sold || 0)).slice(0, 4);

function renderSuggest(q, box) {
  // До ответа API подсказывать нечем, а «ничего не нашлось» было бы неправдой
  if (!PRODUCTS.length) { setSuggestOpen(box, false); return; }

  const query = q.trim();
  const popular = () => popularProducts().map(suggestItemHTML).join('');

  if (!query) {
    const recent = recentSearches();
    box.innerHTML = `
      ${recent.length ? `
        <div class="suggest__group" role="group" aria-label="${escapeHTML(t('suggest.recent'))}">
          <div class="suggest__label" aria-hidden="true">${escapeHTML(t('suggest.recent'))}</div>
          <div class="suggest__chips">${recent.map(s =>
            `<button class="suggest__chip" type="button" role="option" tabindex="-1" data-recent="${escapeHTML(s)}" title="${escapeHTML(s)}">${escapeHTML(s)}</button>`).join('')}</div>
        </div>` : ''}
      <div class="suggest__group" role="group" aria-label="${escapeHTML(t('suggest.popular'))}">
        <div class="suggest__label" aria-hidden="true">${escapeHTML(t('suggest.popular'))}</div>
        ${popular()}
      </div>`;
  } else {
    const hits = search(query).slice(0, 6);
    box.innerHTML = hits.length
      ? hits.map(suggestItemHTML).join('')
      : `<p class="suggest__empty" role="status">${escapeHTML(fill('suggest.nothing', { q: query }))}</p>
         <div class="suggest__group" role="group" aria-label="${escapeHTML(t('suggest.popular'))}">
           <div class="suggest__label" aria-hidden="true">${escapeHTML(t('suggest.popular'))}</div>
           ${popular()}
         </div>`;
  }

  // id нужны для aria-activedescendant; набор перерисован — активного варианта нет
  $$('[role="option"]', box).forEach((option, i) => {
    option.id = `${box.id}-opt-${i}`;
    option.setAttribute('aria-selected', 'false');
  });
  setActiveOption(box, null);
  setSuggestOpen(box, true);
}

/* Подсказки — комбобокс: фокус остаётся в поле, ↑/↓ двигают активный вариант,
   диктор узнаёт о нём через aria-activedescendant, Enter открывает его */
const inputOfBox = box => $(SEARCH_FIELDS.find(f => f.suggest === `#${box.id}`).input);

function setSuggestOpen(box, open) {
  box.hidden = !open;
  inputOfBox(box).setAttribute('aria-expanded', String(open));
  if (!open) setActiveOption(box, null);
}

function setActiveOption(box, option) {
  $$('[role="option"]', box).forEach(o => {
    const on = o === option;
    o.classList.toggle('is-active', on);
    o.setAttribute('aria-selected', String(on));
  });
  const input = inputOfBox(box);
  if (option) {
    input.setAttribute('aria-activedescendant', option.id);
    option.scrollIntoView({ block: 'nearest' });
  } else {
    input.removeAttribute('aria-activedescendant');
  }
}

function moveActiveOption(box, step) {
  const options = $$('[role="option"]', box);
  if (!options.length) return;
  const current = options.findIndex(o => o.classList.contains('is-active'));
  const next = current < 0
    ? (step > 0 ? 0 : options.length - 1)
    : (current + step + options.length) % options.length;
  setActiveOption(box, options[next]);
}

/* --------------------------------------------------------------------------
   Отслеживание цен и Сравнение
   -------------------------------------------------------------------------- */

function toggleFav(id) {
  // Отслеживание цены без аккаунта бессмысленно — некуда слать уведомление
  if (!currentUser) { openAuthModal('register'); return; }

  const on = state.favorites.has(id);
  // Сервер — источник правды; интерфейс обновляем сразу, чтобы не ждать сеть,
  // а при ошибке откатываем (см. syncFav)
  setFavState(id, !on);
  syncFav(id, on);
  toast(on ? t('toast.favOff') : t('toast.favOn'));
}

/* Отметка ♡ во всех местах сразу: карточки, шторка, счётчики */
function setFavState(id, on) {
  on ? state.favorites.add(id) : state.favorites.delete(id);
  persist();

  $$(`[data-fav="${escapeHTML(id)}"]`).forEach(btn => {
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', String(on));
  });

  const sheetFav = $('#sheet-fav');
  if (sheetFav && sheetFav.dataset.id === id) sheetFav.classList.toggle('is-on', on);

  syncBadges();
}

/* Запросы по одному товару идут строго друг за другом, и на сервер уходит
   последнее намерение: два быстрых нажатия больше не гонятся между собой.
   Ошибка — откат к тому, что сервер подтвердил, и честное сообщение */
const favSync = new Map();

/* Промис завершается, когда сервер принял последнее намерение или случился
   откат. Кабинет ждёт его, прежде чем перечитать список с сервера */
function syncFav(id, before) {
  if (favSync.has(id)) return favSync.get(id).done; // идущий цикл сам заберёт новое состояние
  const sync = { confirmed: before };
  favSync.set(id, sync);
  sync.done = (async () => {
    try {
      while (currentUser && state.favorites.has(id) !== sync.confirmed) {
        const want = state.favorites.has(id);
        await (want
          ? api('/api/tracked', { method: 'POST', body: { product_id: id } })
          : api(`/api/tracked/${encodeURIComponent(id)}`, { method: 'DELETE' }));
        sync.confirmed = want;
      }
    } catch (err) {
      console.error('Не удалось сохранить отслеживание:', err);
      // После выхода откатывать нечего — данные пользователя уже стёрты
      if (currentUser) {
        setFavState(id, sync.confirmed);
        toast(t('toast.saveFailed'), { error: true });
      }
    } finally {
      favSync.delete(id);
    }
  })();
  return sync.done;
}

/* Больше четырёх колонок таблица не вмещает, и сервер больше не примет */
const COMPARE_LIMIT = 4;

/* Сравнение вошедшего живёт на сервере — иначе после перезагрузки откатится.
   PUT отправляет весь список, поэтому параллельные запросы перезаписывали
   друг друга в случайном порядке. Теперь в полёте не больше одного, а изменения,
   сделанные за это время, уходят следующим запросом — побеждает последнее.
   Ошибка — откат к списку, который сервер подтвердил */
let compareConfirmed = null;
let compareSaving = false;
let compareDirty = false;

function saveCompare() {
  persist();
  if (!currentUser) return;
  compareDirty = true;
  if (!compareSaving) flushCompare();
}

async function flushCompare() {
  compareSaving = true;
  try {
    while (compareDirty && currentUser) {
      compareDirty = false;
      const list = [...state.compare];
      await api('/api/compare', { method: 'PUT', body: list });
      compareConfirmed = list;
    }
  } catch (err) {
    console.error('Не удалось сохранить сравнение:', err);
    compareDirty = false;
    if (currentUser) {
      if (compareConfirmed) {
        state.compare = new Set(compareConfirmed);
        persist();
        refreshCompareUI();
      }
      toast(t('toast.saveFailed'), { error: true });
    }
  } finally {
    compareSaving = false;
  }
}

/* Всё, что показывает состав сравнения */
function refreshCompareUI() {
  renderCompareDrawer();
  syncBadges();
  if (openProductId) updateSheetCompareBtn(openProductId);
  if ($('#compare-modal').classList.contains('is-open')) renderCompareTable();
}

function toggleCompare(id) {
  const on = state.compare.has(id);
  if (!on && state.compare.size >= COMPARE_LIMIT) {
    toast(t('toast.compareLimit'));
    return;
  }

  on ? state.compare.delete(id) : state.compare.add(id);
  saveCompare();

  updateSheetCompareBtn(id);
  renderCompareDrawer();
  syncBadges();

  if ($('#compare-modal').classList.contains('is-open')) {
    renderCompareTable();
  }

  toast(on ? t('toast.compareOff') : t('toast.compareOn'));
}

function clearCompare() {
  state.compare.clear();
  saveCompare();

  renderCompareDrawer();
  syncBadges();
  if (openProductId) updateSheetCompareBtn(openProductId);
  closeCompareModal();
  toast(t('toast.compareCleared'));
}

function updateSheetCompareBtn(id) {
  const btn = $('#sheet-compare');
  const label = $('#sheet-compare-label');
  if (!btn || btn.dataset.id !== id) return;

  const inCompare = state.compare.has(id);
  btn.classList.toggle('is-active', inCompare);
  label.textContent = inCompare ? t('sheet.compareRemove') : t('sheet.compareAdd');
}

/* Удаление строки из списка (сравнение, кабинет). Сначала строка гаснет и
   чуть смещается, затем схлопывается её место вместе с зазором списка —
   соседи подъезжают, а не прыгают. Отрицательный margin, а не height: строка
   уже прозрачна, и её паддинги с рамкой не надо отдельно сводить в ноль.
   При reduced-motion — только угасание, место освобождается сразу после.
   Промис — когда строка ушла: тогда вызывающий перерисовывает список */
function leaveRow(row) {
  return new Promise(resolve => {
    if (!matchMedia(REDUCED_MOTION).matches) {
      const gap = parseFloat(getComputedStyle(row.parentElement).rowGap) || 0;
      row.style.marginBottom = `${-(row.offsetHeight + gap)}px`;
    }
    row.classList.add('is-leaving');
    setTimeout(resolve, exitDuration(row) + 20);
  });
}

/* Фокус был на кнопке удалённой строки: после перерисовки он падал на body
   и выпадал из окна. Ставим его на ту же позицию в новом списке */
function refocusAfterRemoval(list, selector, index, fallback) {
  if (document.activeElement && document.activeElement !== document.body) return;
  const buttons = $$(selector, list);
  (buttons[Math.min(index, buttons.length - 1)] || fallback)?.focus();
}

function removeCompareRow(row, id) {
  if (row.classList.contains('is-leaving')) return;
  const list = row.parentElement;
  const hadFocus = row.contains(document.activeElement);
  const index = $$('.compare-item', list).indexOf(row);
  leaveRow(row).then(() => {
    // Ушедшая строка уже ничего не занимает (margin съел высоту и зазор), её
    // снятие ничего не сдвинет. А пока она в DOM, список считал бы, что уход идёт
    row.remove();
    renderCompareDrawer();
    if (hadFocus) refocusAfterRemoval(list, '[data-del-compare]', index, $('#drawer .drawer__close'));
  });
  toggleCompare(id);
}

function renderCompareDrawer() {
  const list = $('#compare-list');
  const ids = [...state.compare].filter(id => byId(id));

  // Строка ещё уходит — список перерисует removeCompareRow, когда она уйдёт:
  // иначе анимация оборвётся. Итоги и кнопки ниже обновляем сразу
  const leaving = list.querySelector?.('.is-leaving');
  if (!leaving) list.innerHTML = ids.length
    ? ids.map(id => {
      const p = byId(id);
      const sav = savings(p);
      const savText = sav.amount > 0 ? ` · ${formatSavings(sav.amount, sav.percent)}` : '';
      return `
          <div class="compare-item" data-id="${escapeHTML(id)}">
            <img src="${escapeHTML(p.thumbs[0] || p.image)}" alt="" loading="lazy">
            <div class="compare-item__meta">
              <div class="compare-item__brand">${escapeHTML(p.brand)}</div>
              <div class="compare-item__title">${escapeHTML(tr(p.title))}</div>
              <div class="compare-item__price">${priceLabel(p)}<span style="color:var(--color-success-green)">${savText}</span></div>
            </div>
            <button class="compare-item__del" type="button" data-del-compare="${escapeHTML(id)}" aria-label="${t('compare.remove')}">
              <svg><use href="#i-trash"/></svg>
            </button>
          </div>`;
    }).join('')
    : `<p class="empty">${t('compare.empty')}</p>`;

  // Калькулятор общей выгоды комплекта
  const bundleBox = $('#drawer-bundle');
  if (CATALOG_UNLOCKED && ids.length >= 2) {
    const calc = totalBundleSavings(ids);
    bundleBox.hidden = false;
    bundleBox.innerHTML = `
      <div class="bundle-row"><span>${t('compare.totalBest')}</span><strong>${money(calc.bestTotal)}</strong></div>
      <div class="bundle-row bundle-row--saved"><span>${t('compare.totalSaved')}</span><span>${money(calc.savedAmount)} (${calc.savedPercent}%)</span></div>
    `;
  } else {
    bundleBox.hidden = true;
    bundleBox.innerHTML = '';
  }

  $('#open-compare-modal').disabled = !ids.length;
  $('#clear-compare').disabled = !ids.length;
}

function syncBadges() {
  const favCount = state.favorites.size;
  const compCount = state.compare.size;

  const badgeFav = $('#badge-fav');
  if (badgeFav) {
    badgeFav.textContent = String(favCount);
    badgeFav.hidden = favCount === 0;
  }

  const badgeComp = $('#badge-compare');
  if (badgeComp) {
    badgeComp.textContent = String(compCount);
    badgeComp.hidden = compCount === 0;
  }

  const railBadgeFav = $('#rail-badge-fav');
  if (railBadgeFav) {
    railBadgeFav.textContent = String(favCount);
    railBadgeFav.hidden = favCount === 0;
  }

  const railBadgeComp = $('#rail-badge-compare');
  if (railBadgeComp) {
    railBadgeComp.textContent = String(compCount);
    railBadgeComp.hidden = compCount === 0;
  }
}

/* --------------------------------------------------------------------------
   Модалка товара: блок сравнения + SVG-график цен
   -------------------------------------------------------------------------- */

let lastFocused = null;
let openProductId = null;

/* --------------------------------------------------------------------------
   Фокус в диалогах

   Открытое окно должно забирать фокус, удерживать его по Tab и возвращать
   на кнопку, которая его вызвала. Фон помечаем inert, чтобы скринридер
   не читал страницу за окном.
   -------------------------------------------------------------------------- */

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

function focusablesIn(root) {
  // tabindex="-1" — неактивные вкладки: в Tab их нет, границей ловушки они быть не могут
  return $$(FOCUSABLE, root).filter(el => el.tabIndex >= 0 && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
}

/* Возврат фокуса после закрытия окна. Поле поиска при этом не должно снова
   раскрывать подсказки — человек их уже закрыл, выбрав вариант */
let restoringFocus = false;

function restoreFocus(el) {
  restoringFocus = true;
  try { el?.focus(); } finally { restoringFocus = false; }
}

function trapFocus(e, dialog) {
  if (e.key !== 'Tab') return;
  const items = focusablesIn(dialog);
  if (!items.length) return;

  const first = items[0], last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

let activeDialog = null;

// An overlay can be reopened while its exit transition is still running.
// Cancel the stale hide so the transition retargets from its current frame.
const overlayCloseTimers = new WeakMap();
const overlayOpenFrames = new WeakMap();

function revealOverlay(overlay) {
  clearTimeout(overlayCloseTimers.get(overlay));
  cancelAnimationFrame(overlayOpenFrames.get(overlay));
  overlayCloseTimers.delete(overlay);
  delete overlay.dataset.closing;
  overlay.hidden = false;
  // Закрытое состояние должно успеть посчитаться: иначе снятие hidden и .is-open
  // попадают в один пересчёт стилей, и окно появляется без перехода — колбэк
  // rAF выполняется до пересчёта, а не после
  void overlay.offsetWidth;
  overlayOpenFrames.set(overlay, requestAnimationFrame(() => {
    overlayOpenFrames.delete(overlay);
    if (!overlay.hidden) overlay.classList.add('is-open');
  }));
}

/* Сколько идёт выход окна — самый долгий переход у оверлея и его детей.
   Берём из CSS, а не держим числа в JS: таймер не разойдётся с переходами
   ни при reduced-motion, ни после жеста шторки (там длительность своя) */
function exitDuration(overlay) {
  const toMs = list => list.split(',').map(v => (parseFloat(v) || 0) * (/ms\s*$/.test(v) ? 1 : 1000));
  let longest = 0;
  for (const el of [overlay, ...overlay.children]) {
    const style = getComputedStyle(el);
    const durations = toMs(style.transitionDuration);
    const delays = toMs(style.transitionDelay);
    durations.forEach((d, i) => { longest = Math.max(longest, d + delays[i % delays.length]); });
  }
  return longest;
}

function dismissOverlay(overlay, onHidden) {
  cancelAnimationFrame(overlayOpenFrames.get(overlay));
  overlayOpenFrames.delete(overlay);
  clearTimeout(overlayCloseTimers.get(overlay));
  overlay.dataset.closing = 'true';
  overlay.classList.remove('is-open');
  // Выход быстрее входа (--dur-exit). +20 мс — таймер не обгоняет последний кадр
  const delay = exitDuration(overlay) + 20;
  overlayCloseTimers.set(overlay, setTimeout(() => {
    overlayCloseTimers.delete(overlay);
    if (overlay.classList.contains('is-open')) return;
    overlay.hidden = true;
    onHidden?.();
  }, delay));
}

// Открыто касанием или мышью — фокус на само окно, без обводки крестика.
// С клавиатуры — как раньше, на первый элемент.
let openedByPointer = false;

function openDialog(dialog) {
  closeAssistant();
  activeDialog = dialog;
  $('.shell')?.setAttribute('inert', '');
  $('.topnav')?.setAttribute('inert', '');
  // ждём кадр: до снятия hidden элементы ещё не имеют размеров
  requestAnimationFrame(() => {
    if (activeDialog !== dialog || dialog.dataset.closing) return;
    const first = focusablesIn(dialog)[0];
    if (openedByPointer || !first) {
      if (!dialog.hasAttribute('tabindex')) dialog.setAttribute('tabindex', '-1');
      dialog.focus({ preventScroll: true });
    } else {
      first.focus();
    }
  });
}

function closeDialog() {
  activeDialog = null;
  $('.shell')?.removeAttribute('inert');
  $('.topnav')?.removeAttribute('inert');
  restoreFocus(lastFocused);
}

/* Страховка: если окно закрылось в обход closeDialog, страница осталась бы
   inert и полностью неработоспособной. Цена ошибки слишком велика, поэтому
   сверяемся с фактическим состоянием окон. */
function syncDialogState() {
  // .map($) передал бы индекс во второй параметр $ (root) — отсюда обёртка
  const open = ['#auth-modal', '#alert-modal', '#compare-modal', '#bundle-modal', '#catalog-modal', '#overlay'].map(sel => $(sel)).find(el => el && !el.hidden && !el.dataset.closing)
    || ($('#drawer').classList.contains('is-open') ? $('#drawer') : null);
  if (!open && activeDialog) closeDialog();
  else if (open) activeDialog = open;
}

function isOverlayActive(selector) {
  const overlay = $(selector);
  return overlay && !overlay.hidden && !overlay.dataset.closing;
}

function openSheet(id, updateURL = true) {
  const p = byId(id);
  if (!p) return;
  const wasOpen = Boolean(openProductId);
  lastFocused = document.activeElement;
  openProductId = id;
  if (updateURL) {
    const url = new URL(location.href);
    url.searchParams.set("product", id);
    // Своя запись истории — одна на шторку: «назад» на телефоне её закрывает.
    // Пометка в state говорит closeSheet, что запись наша и её можно снять
    if (url.href !== location.href) {
      if (wasOpen && history.state?.sheet) history.replaceState({ sheet: id }, "", url);
      else history.pushState({ sheet: id }, "", url);
    }
  }

  fillSheet(p);

  const overlay = $('#overlay');
  clearSheetDrag();
  revealOverlay(overlay);
  document.body.style.overflow = 'hidden';
  openDialog(overlay);

  // Помощник должен советовать по тому товару, который перед глазами
  renderAssistantContext();
  renderAssistantPrompts();

  // Просмотры пишутся и для гостей, как и поисковые запросы: на них держатся
  // «Недавно просмотренные» в кабинете и статистика в админке
  api(`/api/analytics/view/${encodeURIComponent(id)}`, { method: 'POST' })
    .catch(() => { /* аналитика не должна ломать карточку */ });
}

function fillSheet(p) {
  $('#sheet-image').src = p.image;
  $('#sheet-image').alt = `${p.brand} — ${tr(p.title)}`;
  // Миниатюры — кнопки: до них доходит Tab, диктор слышит «Фото 2, нажата»
  $('#sheet-thumbs').innerHTML = [p.image, ...p.thumbs]
    .map((src, i) => `
      <button class="sheet__thumb" type="button" data-swap="${escapeHTML(src)}" aria-pressed="${i === 0}"
              aria-label="${escapeHTML(fill('sheet.photo', { n: i + 1 }))}">
        <img src="${escapeHTML(src)}" alt="" loading="lazy">
      </button>`).join('');
  $('#sheet-brand').textContent = p.brand;
  $('#sheet-title').textContent = tr(p.title);
  // Без отзывов «0 · 0 отзывов» и пустые звёзды выглядят как плохая оценка
  $('#sheet-rating').innerHTML = p.reviews > 0
    ? `${starsHTML(p.rating)}<span>${escapeHTML(p.rating)} · ${num(p.reviews)} ${escapeHTML(plural('sheet.reviews', p.reviews))}</span>`
    : `<span>${escapeHTML(t('sheet.noReviews'))}</span>`;

  const best = bestOffer(p);
  const sav = savings(p);

  // Цена, выгода и график — часть закрытого блока
  $('#sheet-price').textContent = CATALOG_UNLOCKED ? (best ? formatPriceFrom(best.price) : t('sheet.outOfStock')) : t('gate.pricesHidden');
  $('#sheet-price').classList.toggle('is-hidden-price', !CATALOG_UNLOCKED);

  const savBadge = $('#sheet-savings');
  savBadge.hidden = !CATALOG_UNLOCKED || sav.amount <= 0;
  if (!savBadge.hidden) savBadge.textContent = formatSavings(sav.amount, sav.percent);

  $('#sheet-chart-box').hidden = !CATALOG_UNLOCKED;
  if (CATALOG_UNLOCKED) renderPriceChart(p);

  // Сортировка предложений
  const sortedOffers = [...p.offers].sort((a, b) => {
    if (a.inStock === b.inStock) return a.price - b.price;
    return a.inStock ? -1 : 1;
  });

  // Гость: цен нет в данных вообще, поэтому рисуем заглушки по offersCount
  // и накрываем их гейтом. Число строк настоящее — видно, что предложений много.
  // Предложений нет совсем — так и пишем, а не рисуем три выдуманные строки.
  const total = offersCount(p);
  const locked = !CATALOG_UNLOCKED && total > 0;
  $('#offers-gate').hidden = !locked;
  $('#sheet-offers').classList.toggle('is-locked', locked);

  $('#sheet-offers').innerHTML = !total
    ? `<p class="offers-empty">${escapeHTML(t('sheet.noOffers'))}</p>`
    : locked
    ? Array.from({ length: total }, () => `
        <div class="offer-row offer-row--skeleton" aria-hidden="true">
          <div class="offer-row__platform"><span class="offer-row__dot"></span><span class="skeleton-bar" style="width:88px"></span></div>
          <div class="offer-row__meta"><span class="skeleton-bar" style="width:64px"></span></div>
          <div class="offer-row__price"><span class="skeleton-bar" style="width:104px"></span></div>
          <div class="offer-row__action"><span class="skeleton-bar" style="width:72px;height:30px"></span></div>
        </div>`).join('')
    : sortedOffers.map((o, i) => {
      const plat = platformOf(o.platform);
      const isBest = o === best;
      const rowClass = `offer-row ${isBest ? 'offer-row--best' : ''} ${!o.inStock ? 'offer-row--out' : ''}`;
      const bestBadge = isBest ? `<span class="offer-row__best-badge">${t('sheet.bestPrice')}</span>` : '';
      const stockStatus = o.inStock
        ? `<span class="offer-row__stock">${t('sheet.inStock')}</span>`
        : `<span class="offer-row__stock is-out">${t('sheet.outOfStock')}</span>`;

      // Пересчёт срока доставки для выбранного региона
      const deliveryDays = calcDeliveryDays(o, state.region);
      const delivery = `<span class="offer-row__delivery">${t('sheet.delivery')} ${formatDelivery(deliveryDays)}</span>`;

      const action = o.inStock
        ? (o.url.startsWith('#') ? `<button class="offer-row__btn" type="button" disabled><span class="offer-row__btn-full">${t('demo.offer')}</span><span class="offer-row__btn-short">${t('demo.offerShort')}</span></button>` : `<a class="offer-row__btn" href="${escapeHTML(safeURL(o.url))}" target="_blank" rel="noopener noreferrer">${t('sheet.visit')}<svg><use href="#i-external"/></svg></a>`)
        : `<button class="offer-row__btn is-disabled" type="button" disabled>${t('sheet.visit')}</button>`;

      // --i — место в очереди проявления после входа: цена 0, строки 1…5
      return `
      <div class="${rowClass}" style="--i:${Math.min(i + 1, 5)}">
        <div class="offer-row__platform">
          <span class="offer-row__dot" style="background:${escapeHTML(plat.color)}"></span>
          <span class="offer-row__name">${escapeHTML(plat.name)}</span>
          ${bestBadge}
        </div>
        <div class="offer-row__meta">
          ${stockStatus}
          ${delivery}
        </div>
        <div class="offer-row__price">${money(o.price)}</div>
        <div class="offer-row__action">${action}</div>
      </div>`;
    }).join('');

  // Кнопка сравнения
  const compareBtn = $('#sheet-compare');
  compareBtn.dataset.id = p.id;
  updateSheetCompareBtn(p.id);

  // Кнопка подписки на цену
  const alertBtn = $('#sheet-alert-btn');
  alertBtn.dataset.id = p.id;

  // Кнопка отслеживания
  const fav = $('#sheet-fav');
  fav.dataset.id = p.id;
  fav.classList.toggle('is-on', state.favorites.has(p.id));

  // ИИ-разбор сворачиваем при каждом открытии и грузим только по клику:
  // раньше две модели дёргались на каждую карточку и лимит запросов
  // заканчивался после десятка просмотров.
  collapseSheetAi();
}

/* Сворачивает ИИ-панель карточки и очищает содержимое от прошлого товара */
function collapseSheetAi() {
  const panel = $('#sheet-ai-panel');
  const toggle = $('#sheet-ai-toggle');
  if (!panel || !toggle) return;
  panel.hidden = true;
  toggle.setAttribute('aria-expanded', 'false');
  toggle.classList.remove('is-open');
  $('#sheet-ai-advisor').innerHTML = '';
  $('#sheet-ai-advisor').hidden = true;
  $('#sheet-ai-reviews').innerHTML = '';
  $('#sheet-ai-reviews').hidden = true;
}

async function toggleSheetAi() {
  const panel = $('#sheet-ai-panel');
  const toggle = $('#sheet-ai-toggle');
  if (!panel || !openProductId) return;

  if (!panel.hidden) {
    collapseSheetAi();
    return;
  }

  panel.hidden = false;
  toggle.setAttribute('aria-expanded', 'true');
  toggle.classList.add('is-open');
  await Promise.all([
    loadAiPriceAdvisor(openProductId),
    loadAiReviewsSummary(openProductId),
  ]);

  // На невысоких экранах разбор не помещается целиком — подводим его к глазам,
  // чтобы не пришлось искать прокруткой то, что только что раскрыли
  panel.scrollIntoView({ behavior: scrollBehavior(), block: 'nearest' });
}

/* --------------------------------------------------------------------------
   График истории цен. Рисуется в настоящих пикселях ширины блока: во viewBox
   340 подписи на телефоне ужимались до 9px. Ширину знает только видимый блок,
   поэтому ResizeObserver перерисовывает график, когда шторка показалась или
   блок поменял ширину. Подписи: максимум и минимум — над и под пунктиром
   уровней слева, текущая цена — у последней точки, даты — без наложений
   -------------------------------------------------------------------------- */

const CHART_H = 124;
let chartObserver = null;
let chartDrawnWidth = 0;
let chartMeasure = null;

/* Дата точки: история помесячная («2025-09») или по дням («2025-09-26»).
   Короткая — для оси («сент.», «26 сент.»), полная — для подсказки и диктора.
   UTC — иначе пояс устройства сдвигал бы первое число в прошлый месяц */
const UZ_MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const UZ_MONTHS_SHORT = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];

function chartDate(raw, full = false) {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(String(raw ?? ''));
  if (!m) return String(raw ?? '');
  // Узбекские месяцы — свои: в браузерах с урезанными данными ICU (Android,
  // Electron) Intl отдаёт «M09 26». Формат — как в CLDR: «26-sen», «sentabr, 2025»
  if (LANG === 'uz') {
    const month = (full ? UZ_MONTHS : UZ_MONTHS_SHORT)[+m[2] - 1];
    const head = m[3] ? `${+m[3]}-${month}` : month;
    return full ? `${head}, ${m[1]}` : head;
  }
  const date = new Date(Date.UTC(+m[1], +m[2] - 1, m[3] ? +m[3] : 1));
  const month = full ? 'long' : 'short';
  const parts = m[3] ? { day: 'numeric', month } : { month };
  if (full) parts.year = 'numeric';
  return new Intl.DateTimeFormat(LANG, { ...parts, timeZone: 'UTC' }).format(date);
}

/* Ширина подписи 12px — чтобы подписи не налезали друг на друга на 320px.
   Запас 6%: canvas не знает tabular-nums, а табличные цифры чуть шире */
function chartTextWidth(text, weight, family) {
  chartMeasure ??= document.createElement('canvas').getContext('2d');
  if (!chartMeasure) return [...text].length * 7.2;
  chartMeasure.font = `${weight} 12px ${family}`;
  return chartMeasure.measureText(text).width * 1.06;
}

function watchChartWidth(box) {
  if (chartObserver || typeof ResizeObserver === 'undefined') return;
  chartObserver = new ResizeObserver(entries => {
    const w = Math.round(entries[0].contentRect.width);
    if (!w || w === chartDrawnWidth || !openProductId || !CATALOG_UNLOCKED) return;
    const p = byId(openProductId);
    if (p) renderPriceChart(p);
  });
  chartObserver.observe(box);
}

function renderPriceChart(p) {
  const trend = priceTrend(p);
  const trendBadge = $('#sheet-trend-badge');

  // Раньше здесь любая недешевеющая цена подписывалась как «минимальная за всё
  // время». Пока история была одинаковой и всегда падающей, это не проявлялось.
  const pct = Math.abs(trend.percent);
  if (trend.isDrop && pct > 0) {
    trendBadge.textContent = `${t('chart.trendDown')} ${pct}%` +
      (trend.isAllTimeLow ? ` · ${t('chart.bestTime')}` : '');
  } else if (!trend.isDrop && pct > 0) {
    trendBadge.textContent = `${t('chart.trendUp')} ${pct}%`;
  } else {
    trendBadge.textContent = trend.isAllTimeLow ? t('chart.allTimeLow') : '';
  }
  trendBadge.classList.toggle('is-up', !trend.isDrop && pct > 0);

  const history = priceHistory(p);
  const chartBox = $('#sheet-chart');
  if (history.length < 2) {
    trendBadge.textContent = '';
    chartBox.textContent = t('chart.noHistory');
    return;
  }

  watchChartWidth(chartBox);
  // Скрытая шторка ещё без ширины — рисуем по запасной, observer перерисует
  // до первого кадра
  chartDrawnWidth = Math.round(chartBox.clientWidth);
  const W = chartDrawnWidth || 320;
  const H = CHART_H;
  const PAD_X = 6;
  const TOP = 24;          // над уровнем максимума — его подпись
  const BOTTOM = H - 42;   // под уровнем минимума — его подпись, ниже ряд дат
  const GAP = 8;           // наименьший зазор между подписями
  const family = getComputedStyle(chartBox).fontFamily;
  const textW = (text, weight = 400) => chartTextWidth(text, weight, family);

  const n = history.length;
  const prices = history.map(h => h.price);
  const minP = Math.min(...prices);
  const maxP = Math.max(...prices);
  const flat = minP === maxP;
  const pts = history.map((h, i) => ({
    x: PAD_X + (i / (n - 1)) * (W - PAD_X * 2),
    y: flat ? (TOP + BOTTOM) / 2 : BOTTOM - ((h.price - minP) / (maxP - minP)) * (BOTTOM - TOP),
    price: h.price,
    date: h.date,
  }));
  const last = pts[n - 1];
  const f = v => v.toFixed(1);
  const label = (text, x, y, anchor, mod = '') =>
    `<text class="chart__label${mod}" x="${f(x)}" y="${f(y)}" text-anchor="${anchor}">${escapeHTML(text)}</text>`;

  // Текущая цена: над последней точкой, если линия пришла снизу, и под ней,
  // если сверху, — так подпись не ложится на последний отрезок
  const nowText = money(last.price);
  const nowY = pts[n - 2].price > last.price ? last.y + 17 : last.y - 9;
  const nowBox = { left: last.x - textW(nowText, 600), right: last.x, top: nowY - 12, bottom: nowY };

  // Максимум и минимум — у пунктира своего уровня слева. Совпадает с текущей
  // ценой — не повторяем; не помещается рядом с ней — уступает
  const levels = flat ? [] : [
    { key: 'chart.max', price: maxP, y: TOP - 9 },
    { key: 'chart.min', price: minP, y: BOTTOM + 17 },
  ];
  const levelLabels = levels
    .filter(l => l.price !== last.price)
    .map(l => ({ ...l, text: `${t(l.key)} ${money(l.price)}` }))
    .filter(l => {
      const right = PAD_X + textW(l.text);
      const overlaps = right + GAP > nowBox.left && l.y > nowBox.top - 3 && l.y - 12 < nowBox.bottom + 3;
      return !overlaps;
    })
    .map(l => label(l.text, PAD_X, l.y, 'start'))
    .join('');

  // Даты — каждая k-я с наименьшим k, при котором подписи не налезают друг
  // на друга; первая и последняя — всегда (последней уступает соседняя)
  const dates = pts.map((pt, i) => {
    const text = chartDate(pt.date);
    const w = textW(text);
    const anchor = i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle';
    const left = anchor === 'start' ? pt.x : anchor === 'end' ? pt.x - w : pt.x - w / 2;
    return { i, text, x: pt.x, anchor, left, right: left + w };
  });
  const apart = (a, b) => b.left >= a.right + GAP;
  const pickDates = k => {
    const picks = dates.filter(d => d.i % k === 0 && d.i !== n - 1);
    while (picks.length > 1 && !apart(picks[picks.length - 1], dates[n - 1])) picks.pop();
    return [...picks, dates[n - 1]];
  };
  let shown = [dates[0]];
  for (let k = 1; k < n; k++) {
    const picks = pickDates(k);
    if (picks.every((d, j) => !j || apart(picks[j - 1], d))) { shown = picks; break; }
  }

  const series = pts.map(pt => `${chartDate(pt.date, true)}: ${money(pt.price)}`);
  const line = pts.map((pt, i) => `${i ? 'L' : 'M'}${f(pt.x)},${f(pt.y)}`).join(' ');
  const area = `${line} L${f(last.x)},${BOTTOM} L${f(pts[0].x)},${BOTTOM} Z`;

  // Числа — в aria-label целиком: точки не в Tab, а подсказки <title> видны
  // только мыши. Зона наведения точки — невидимый круг r=12
  chartBox.innerHTML = `
    <svg class="chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img"
         aria-label="${escapeHTML(`${t('chart.title')}. ${series.join('; ')}`)}">
      ${flat ? '' : `<path class="chart__level" d="M${PAD_X},${TOP} H${W - PAD_X} M${PAD_X},${BOTTOM} H${W - PAD_X}"/>`}
      <path class="chart__area" d="${area}"/>
      <path class="chart__line" d="${line}"/>
      ${levelLabels}
      ${label(nowText, last.x, nowY, 'end', ' chart__label--now')}
      ${shown.map(d => label(d.text, d.x, H - 4, d.anchor)).join('')}
      ${pts.map((pt, i) => `
        <g class="chart__pt">
          <circle class="chart__hit" cx="${f(pt.x)}" cy="${f(pt.y)}" r="12"><title>${escapeHTML(series[i])}</title></circle>
          <circle class="chart__dot${i === n - 1 ? ' chart__dot--now' : ''}" cx="${f(pt.x)}" cy="${f(pt.y)}" r="3.5"/>
        </g>`).join('')}
    </svg>`;
}

function closeSheet(updateURL = true) {
  if (updateURL) {
    if (history.state?.sheet) {
      // Запись открыл openSheet — снимаем её, иначе «назад» после крестика
      // попадал на ту же страницу без шторки и как будто ничего не делал.
      // popstate придёт, когда шторка уже закрыта, и ничего не тронет
      history.back();
    } else {
      // Пришли по ссылке с ?product= — своей записи нет, просто чистим адрес
      const url = new URL(location.href);
      url.searchParams.delete("product");
      history.replaceState(null, "", url);
    }
  }
  const overlay = $('#overlay');
  dismissOverlay(overlay);
  document.body.style.overflow = '';
  openProductId = null;
  closeDialog();

  renderAssistantContext();
  renderAssistantPrompts();
}

/* --------------------------------------------------------------------------
   Шторка товара на телефоне: смахивание вниз

   Ручка — полоса с грэббером над содержимым (56px, touch-action: none), там
   жест не спорит с прокруткой. Шторка идёт за пальцем 1:1 от того места, где
   её взяли, и её можно поймать на лету. Решает скорость на отпускании, а не
   только путь: бросок закрывает, медленно на четверть высоты — тоже, иначе
   шторка возвращается. Вверх не едет — резиновое сопротивление.
   Закрытие идёт через closeSheet(): та же запись истории, что у крестика
   -------------------------------------------------------------------------- */

const SHEET_FLICK = 0.4;          // px/мс: быстрее — это бросок, закрываем
const SHEET_CLOSE_SHARE = 0.25;   // доля высоты, после которой закрывает и медленное движение
const DRAWER_SLOPE = 0.72 / 0.32; // начальный наклон --ease-drawer: во сколько раз кривая быстрее средней скорости в первый миг

// Чем дальше за границу, тем меньше шторка следует за пальцем
const rubberband = (over, size, k = 0.55) => (over * size * k) / (size + k * Math.abs(over));
const clampMs = (ms, min, max) => Math.round(Math.min(Math.max(ms, min), max));
const cssMs = name => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;

/* Жест оставляет на шторке свои transform и transition — до следующего
   открытия или до конца возврата. Дальше снова решает CSS */
function clearSheetDrag() {
  for (const el of [$('#sheet'), $('#sheet-backdrop')]) {
    if (!el) continue;
    el.style.transition = '';
    el.style.transform = '';
    el.style.opacity = '';
  }
}

function initSheetDrag() {
  const overlay = $('#overlay');
  const sheet = $('#sheet');
  const handle = $('#sheet-grabber');
  const backdrop = $('#sheet-backdrop');
  if (!handle || !backdrop) return;
  let drag = null;

  handle.addEventListener('pointerdown', e => {
    // Второй палец во время жеста не перехватывает шторку — иначе она прыгнет
    if (drag || !e.isPrimary || e.button !== 0 || !overlay.classList.contains('is-open')) return;
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    // Шторку могли поймать, пока она ещё ехала: продолжаем с того места,
    // где она на экране, а не с конечной точки перехода
    const from = new DOMMatrixReadOnly(getComputedStyle(sheet).transform).m42;
    const shade = getComputedStyle(backdrop).opacity;
    sheet.style.transition = 'none';
    backdrop.style.transition = 'none';
    sheet.style.transform = `translateY(${from}px)`;
    backdrop.style.opacity = shade;
    drag = { id: e.pointerId, grab: e.clientY - from, size: sheet.offsetHeight, offset: from, trail: [[e.timeStamp, from]] };
  });

  handle.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const raw = e.clientY - drag.grab;
    const offset = raw >= 0 ? raw : -rubberband(-raw, drag.size);
    drag.offset = offset;
    // Скорость — только по хвосту движения (~50 мс): по нему видно, куда палец
    // шёл в момент отпускания, даже если до этого он долго тянул в другую сторону
    drag.trail.push([e.timeStamp, offset]);
    while (drag.trail.length > 2 && e.timeStamp - drag.trail[0][0] > 50) drag.trail.shift();
    sheet.style.transform = `translateY(${offset}px)`;
    backdrop.style.opacity = String(1 - Math.min(Math.max(offset, 0) / drag.size, 1));
  });

  const release = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const { offset, size, trail } = drag;
    drag = null;

    const [t0, y0] = trail[0];
    const lastMove = trail[trail.length - 1][0];
    // Палец остановился и только потом поднялся — броска не было
    const velocity = e.timeStamp - lastMove > 80 || e.timeStamp <= t0 ? 0 : (offset - y0) / (e.timeStamp - t0);
    const open = overlay.classList.contains('is-open');
    // Направление на отпускании важнее пройденного пути: потянули вниз
    // и повели обратно вверх — человек передумал
    const close = !open || (e.type === 'pointerup' && velocity > -0.05
      && (velocity > SHEET_FLICK || offset > size * SHEET_CLOSE_SHARE));

    if (matchMedia(REDUCED_MOTION).matches || (!close && Math.abs(offset) < 0.5)) {
      // Без движения: закрытие гасит шторку там, где её отпустили (transform
      // остаётся, прозрачность ведёт CSS), возврат — мгновенный.
      // То же для касания без сдвига: возвращать нечего
      if (close) {
        sheet.style.transition = '';
        backdrop.style.transition = '';
        backdrop.style.opacity = '';
      } else {
        clearSheetDrag();
      }
    } else {
      // Скорость пальца переходит в шторку: длительность подобрана так, чтобы
      // кривая стартовала с той же скоростью, с какой шторку отпустили
      const distance = close ? size - offset : Math.abs(offset);
      const speed = close ? velocity : velocity * -Math.sign(offset);
      const ms = close
        ? clampMs(speed > 0 ? DRAWER_SLOPE * distance / speed : Infinity, 120, cssMs('--dur-drawer-exit'))
        : clampMs(speed > 0 ? DRAWER_SLOPE * distance / speed : Infinity, 160, cssMs('--dur-drawer'));
      sheet.style.transition = `transform ${ms}ms var(--ease-drawer)`;
      backdrop.style.transition = `opacity ${ms}ms var(--ease-out)`;
      sheet.style.transform = '';
      backdrop.style.opacity = '';
    }
    if (close && open) closeSheet();
  };
  handle.addEventListener('pointerup', release);
  handle.addEventListener('pointercancel', release);
  handle.addEventListener('lostpointercapture', release);

  // Вернулась на место — дальше переходами снова управляет CSS
  const settle = e => {
    if (e.target === sheet && e.propertyName === 'transform' && !drag && overlay.classList.contains('is-open')) clearSheetDrag();
  };
  sheet.addEventListener('transitionend', settle);
  sheet.addEventListener('transitioncancel', settle);
}

/* --------------------------------------------------------------------------
   Модалка входа и регистрации
   -------------------------------------------------------------------------- */

let authMode = 'register';

let authOpener = null;

/* Режим окна без переоткрытия: вкладки переключаются, введённая почта остаётся */
function setAuthMode(mode) {
  authMode = mode;
  const isReg = mode === 'register';

  $('#auth-title').textContent = t(isReg ? 'auth.registerTitle' : 'auth.loginTitle');
  $('#auth-subtitle').textContent = t(isReg ? 'auth.registerSub' : 'auth.loginSub');
  if ($('#auth-form').getAttribute('aria-busy') !== 'true') {
    $('#auth-submit-label').textContent = t(isReg ? 'auth.register' : 'auth.login');
  }

  [['#tab-auth-login', !isReg], ['#tab-auth-register', isReg]].forEach(([sel, on]) => {
    const tab = $(sel);
    tab.classList.toggle('is-active', on);
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
  });
  $('#auth-form').setAttribute('aria-labelledby', isReg ? 'tab-auth-register' : 'tab-auth-login');
  // Плашка активной вкладки (.auth-tabs::before) едет к выбранной
  $('.auth-tabs').dataset.mode = mode;

  $('#auth-switch').innerHTML = isReg
    ? `${t('auth.haveAccount')} <button type="button" class="link-btn" data-auth="login">${t('auth.login')}</button>`
    : `${t('auth.noAccount')} <button type="button" class="link-btn" data-auth="register">${t('auth.register')}</button>`;

  // Поле имени разворачивается, а не появляется рывком: карточка росла на
  // ~60px за кадр. Свёрнутое — visibility: hidden, до него не дойти Tab
  $('#auth-name-row').classList.toggle('is-collapsed', !isReg);
  $('#auth-error').hidden = true;
  // Менеджер паролей предлагает новый пароль только при регистрации
  $('#auth-password').autocomplete = isReg ? 'new-password' : 'current-password';
}

function setPasswordVisible(visible) {
  $('#auth-password').type = visible ? 'text' : 'password';
  const eye = $('#toggle-auth-pw');
  eye.setAttribute('aria-label', t(visible ? 'auth.hidePassword' : 'auth.showPassword'));
  $('use', eye).setAttribute('href', visible ? '#i-eye-off' : '#i-eye');
}

function openAuthModal(mode = 'register') {
  const modal = $('#auth-modal');
  authOpener = document.activeElement;

  $('#auth-form').reset();
  setAuthMode(mode);
  setPasswordVisible(false);

  revealOverlay(modal);
  document.body.style.overflow = 'hidden';
  openDialog(modal);
}

function closeAuthModal() {
  const modal = $('#auth-modal');
  dismissOverlay(modal);

  // Под входом может лежать открытая карточка товара: тогда фон остаётся
  // заблокированным, а активным диалогом снова становится она
  if (openProductId) {
    activeDialog = $('#overlay');
    document.body.style.overflow = 'hidden';
    restoreFocus(authOpener);
  } else {
    document.body.style.overflow = '';
    lastFocused = authOpener;
    closeDialog();
  }
}

/* Форма ждёт ответа: кнопка заблокирована и словами говорит, что происходит,
   повторная отправка (двойной клик, Enter) ничего не делает */
function setFormBusy(form, button, busy) {
  form.setAttribute('aria-busy', String(busy));
  button.disabled = busy;
  button.classList.toggle('is-busy', busy);
}

const isFormBusy = form => form.getAttribute('aria-busy') === 'true';

async function submitAuth(e) {
  e.preventDefault();
  const form = $('#auth-form');
  if (isFormBusy(form)) return;
  const btn = $('#auth-submit');
  const label = $('#auth-submit-label');
  const err = $('#auth-error');
  hideFormMessage(err);
  setFormBusy(form, btn, true);
  label.textContent = t(authMode === 'register' ? 'auth.busyRegister' : 'auth.busyLogin');

  const payload = {
    email: $('#auth-email').value.trim(),
    password: $('#auth-password').value,
    lang: LANG,
    region: state.region,
  };
  if (authMode === 'register') payload.name = $('#auth-name').value.trim();

  try {
    await doAuth(authMode, payload);
  } catch (ex) {
    err.textContent = ex.message;
    err.hidden = false;
  } finally {
    setFormBusy(form, btn, false);
    label.textContent = t(authMode === 'register' ? 'auth.register' : 'auth.login');
  }
}

/* --------------------------------------------------------------------------
   Модалка подписки на цену
   -------------------------------------------------------------------------- */

function openAlertModal(productId) {
  // Без аккаунта подписку принять некуда — сначала регистрация
  if (!currentUser) { openAuthModal('register'); return; }

  const p = byId(productId);
  const best = bestOffer(p);
  // Нет в наличии — подсказать цель не от чего, человек назовёт её сам
  $('#alert-target-price').value = best ? Math.round(best.price * 0.9) : '';
  $('#alert-error').hidden = true;
  const modal = $('#alert-modal');
  revealOverlay(modal);
  // подписка открывается поверх карточки товара — запоминаем, куда вернуть фокус
  alertOpener = document.activeElement;
  activeDialog = modal;
  requestAnimationFrame(() => {
    if (activeDialog === modal && !modal.dataset.closing) focusablesIn(modal)[0]?.focus();
  });
}

let alertOpener = null;

function closeAlertModal() {
  const modal = $('#alert-modal');
  dismissOverlay(modal);
  // возвращаемся в карточку товара, если она ещё открыта
  activeDialog = openProductId ? $('#overlay') : null;
  restoreFocus(alertOpener);
}

/* --------------------------------------------------------------------------
   Сравнение
   -------------------------------------------------------------------------- */

function openCompareDrawer() {
  renderCompareDrawer();
  lastFocused = document.activeElement;
  $('#drawer').classList.add('is-open');
  $('#drawer').setAttribute('aria-hidden', 'false');
  $('#scrim').classList.add('is-open');
  document.body.style.overflow = 'hidden';
  openDialog($('#drawer'));
}

function closeCompareDrawer(keepFocus) {
  $('#drawer').classList.remove('is-open');
  $('#drawer').setAttribute('aria-hidden', 'true');
  $('#scrim').classList.remove('is-open');
  document.body.style.overflow = '';
  // при переходе в таблицу сравнения фокус отдаём ей, а не возвращаем назад
  if (!keepFocus) closeDialog();
}

function openCompareModal() {
  const opener = document.activeElement;
  closeCompareDrawer(true);
  renderCompareTable();
  lastFocused = opener;
  const modal = $('#compare-modal');
  revealOverlay(modal);
  document.body.style.overflow = 'hidden';
  openDialog(modal);
}

function closeCompareModal() {
  const modal = $('#compare-modal');
  dismissOverlay(modal);
  document.body.style.overflow = '';
  closeDialog();
}

function renderCompareTable() {
  const container = $('#compare-table-container');
  const ids = [...state.compare].filter(id => byId(id));

  if (!ids.length) {
    container.innerHTML = `<p class="empty">${t('compare.empty')}</p>`;
    return;
  }

  const products = ids.map(byId).filter(Boolean);
  if (!products.length) {
    container.innerHTML = `<p class="empty">${t('compare.empty')}</p>`;
    return;
  }
  const bundle = totalBundleSavings(ids);

  container.innerHTML = `
    <div id="compare-ai-verdict-container"></div>
    <div style="overflow-x:auto;">
      <table class="matrix-table">
        <thead>
          <tr>
            <th>${t('compare.param.category')}</th>
            ${products.map(p => `
              <th class="matrix-col">
                <div class="matrix-product-card">
                  <button class="matrix-remove-btn" type="button" data-del-compare="${escapeHTML(p.id)}" aria-label="${t('compare.remove')}">
                    <svg><use href="#i-close"/></svg>
                  </button>
                  <img src="${escapeHTML(p.thumbs[0] || p.image)}" alt="" loading="lazy">
                  <div class="matrix-product-brand">${escapeHTML(p.brand)}</div>
                  <div class="matrix-product-title">${escapeHTML(tr(p.title))}</div>
                </div>
              </th>`).join('')}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>${t('compare.param.bestPrice')}</td>
            ${products.map(p => {
    if (!CATALOG_UNLOCKED) return `<td class="matrix-col"><span class="matrix-val-price">${t('gate.pricesHidden')}</span></td>`;
    // Площадку показываем только у настоящей цены: под «Нет в наличии» её быть не должно
    const best = bestOffer(p);
    return best
      ? `<td class="matrix-col"><span class="matrix-val-price">${money(best.price)}</span><br><small style="color:var(--color-muted-gray)">${escapeHTML(platformOf(best.platform).name)}</small></td>`
      : `<td class="matrix-col"><span class="matrix-val-price">${t('sheet.outOfStock')}</span></td>`;
  }).join('')}
          </tr>
          <tr>
            <td>${t('compare.param.range')}</td>
            ${products.map(p => {
    const range = priceRange(p);
    const text = !CATALOG_UNLOCKED ? t('gate.pricesHidden')
      : range.min === null ? '—' : `${money(range.min)} – ${money(range.max)}`;
    return `<td class="matrix-col"><span class="matrix-val-text">${text}</span></td>`;
  }).join('')}
          </tr>
          <tr>
            <td>${t('compare.param.savings')}</td>
            ${products.map(p => {
    const sav = savings(p);
    const text = !CATALOG_UNLOCKED ? t('gate.pricesHidden')
      : bestOffer(p) ? formatSavings(sav.amount, sav.percent) : '—';
    return `<td class="matrix-col"><span class="matrix-val-savings">${text}</span></td>`;
  }).join('')}
          </tr>
          <tr>
            <td>${t('compare.param.platforms')}</td>
            ${products.map(p => `<td class="matrix-col"><span class="matrix-val-text">${offersCount(p)} ${escapeHTML(plural('offers.count', offersCount(p)))}</span></td>`).join('')}
          </tr>
          <tr>
            <td>${t('compare.param.inStock')}</td>
            ${products.map(p => {
    const stock = inStockCount(p);
    return `<td class="matrix-col"><span class="matrix-val-text">${stock} / ${offersCount(p)}</span></td>`;
  }).join('')}
          </tr>
          <tr>
            <td>${t('compare.param.rating')}</td>
            ${products.map(p => `<td class="matrix-col">${starsHTML(p.rating)} <span class="matrix-val-text">${escapeHTML(p.rating)} (${num(p.reviews)})</span></td>`).join('')}
          </tr>
          <tr>
            <td>${t('compare.param.action')}</td>
            ${products.map(p => `
              <td class="matrix-col">
                <button class="btn btn--primary" type="button" style="height:36px;font-size:13px;padding:0 16px;" data-open="${escapeHTML(p.id)}">
                  ${t('compare.viewOffers')}
                </button>
              </td>`).join('')}
          </tr>
        </tbody>
      </table>
    </div>
    ${CATALOG_UNLOCKED && ids.length >= 2 ? `
      <div class="compare-total">
        <div>
          <strong>${t('compare.totalBundle')}:</strong>
          <span style="margin-left:8px;color:var(--color-muted-gray)">${t('compare.totalBest')} ${money(bundle.bestTotal)}</span>
        </div>
        <div class="compare-total__saved">
          ${t('compare.totalSaved')} ${money(bundle.savedAmount)} (${bundle.savedPercent}%)
        </div>
      </div>
    ` : ''}
  `;

  if (products.length >= 2) {
    loadAiCompareVerdict(ids);
  }
}

/* --------------------------------------------------------------------------
   Toast
   -------------------------------------------------------------------------- */

/* Время показа — по длине текста: не меньше 2,2 с и ~60 мс на знак, ошибка —
   5 с. Таймер стоит, пока вкладка скрыта и пока на тосте курсор или фокус:
   holds — причины паузы, left — сколько осталось показывать */
const toastClock = { timer: 0, left: 0, since: 0, holds: new Set() };

function toast(message, { error = false } = {}) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('is-open');
  toastClock.left = error ? 5000 : Math.max(2200, String(message).length * 60);
  // Вкладка могла открыться в фоне: visibilitychange тогда ещё не приходил
  if (document.hidden) toastClock.holds.add('hidden');
  tickToast();
}

function tickToast() {
  clearTimeout(toastClock.timer);
  toastClock.timer = 0;
  if (toastClock.holds.size || !$('#toast').classList.contains('is-open')) return;
  toastClock.since = Date.now();
  // После паузы — хотя бы 400 мс: тост не исчезает в миг, когда ушёл курсор
  toastClock.timer = setTimeout(() => {
    toastClock.timer = 0;
    $('#toast').classList.remove('is-open');
  }, Math.max(400, toastClock.left));
}

function holdToast(reason, on) {
  if (on === toastClock.holds.has(reason)) return;
  if (toastClock.timer) toastClock.left -= Date.now() - toastClock.since;
  if (on) toastClock.holds.add(reason);
  else toastClock.holds.delete(reason);
  tickToast();
}

/* --------------------------------------------------------------------------
   ArzonOL AI: katalogdagi faktlar asosida xarid maslahati
   -------------------------------------------------------------------------- */

const AI_COPY = {
  uz: {
    title: 'ArzonOL AI', status: 'Xarid maslahatchisi', typing: 'yozmoqda…', placeholder: 'Masalan: Samsung qayerda arzon?',
    hint: 'Sizga nima yordam kerak?',
    hello: 'Salom! Men ArzonOL maslahatchisiman. Qaysi tovarni tanlamoqchisiz — narxlarni solishtirib, eng arzonini topaman.',
    contextHint: 'Shu tovar bo‘yicha savol bering',
    prompts: [
      { label: 'Eng tejamkor', text: 'Katalogdagi eng tejamkor tovarni tavsiya qil' },
      { label: 'Ko‘p sharhli', text: 'Eng ko‘p sharh yig‘gan tovar qaysi?' },
      { label: 'Taqqoslash', text: 'Marketpleyslarni narx bo‘yicha solishtir' },
      { label: 'Yetkazish', text: 'Qaysi marketpleys tezroq yetkazadi?' },
    ],
    productPrompts: [
      { label: 'Olsam bo‘ladimi?', text: 'Shu tovarni olsam bo‘ladimi? Maslahat ber' },
      { label: 'Qayerda arzon?', text: 'Shu tovar qaysi marketpleysda arzonroq?' },
      { label: 'Sharhlar', text: 'Shu tovarning reytingi va sharhlari qanday?' },
    ],
    scope: 'Men faqat ArzonOL katalogi, narxlar, marketpleyslar va xarid tanlovi bo‘yicha yordam bera olaman.',
    signIn: 'Aniq narxlar va marketpleyslar taqqoslanishi uchun avval tizimga kiring.',
    askProduct: 'Mahsulot nomini yozing. Masalan: “Samsung qayerda arzon?”',
    compare: 'Tovar nomini yozing — eng arzon taklif, tejaladigan summa, mavjudlik va yetkazishni solishtiraman.',
    noBonus: 'Hozir katalogda bonuslar haqida ma’lumot yo‘q. Men narx, mavjudlik, yetkazish va sharhlar bo‘yicha maslahat bera olaman.',
    offline: 'AI serveri javob bermadi — katalog ma’lumotlari asosida javob berdim.',
    rateLimit: 'Juda ko‘p so‘rov yubordingiz. Bir necha daqiqadan so‘ng urinib ko‘ring.',
    reviews: 'Eng ko‘p sharh yig‘gan tovar', best: 'eng arzon taklif', save: 'tejam', delivery: 'yetkazish', allTime: 'Bu mahsulotdagi hozirgi eng past narx.',
  },
  ru: {
    title: 'ArzonOL AI', status: 'Помощник покупателя', typing: 'печатает…', placeholder: 'Например: Где дешевле Samsung?',
    hint: 'Чем помочь с выбором?',
    hello: 'Здравствуйте! Я помощник ArzonOL. Скажите, что ищете — сравню цены и найду самое выгодное предложение.',
    contextHint: 'Спросите об этом товаре',
    prompts: [
      { label: 'Максимальная выгода', text: 'Посоветуй товар с максимальной выгодой' },
      { label: 'Больше отзывов', text: 'У какого товара больше всего отзывов?' },
      { label: 'Сравнить', text: 'Сравни маркетплейсы по ценам' },
      { label: 'Доставка', text: 'Какой маркетплейс доставляет быстрее?' },
    ],
    productPrompts: [
      { label: 'Стоит брать?', text: 'Стоит ли брать этот товар? Посоветуй' },
      { label: 'Где дешевле?', text: 'На каком маркетплейсе этот товар дешевле?' },
      { label: 'Отзывы', text: 'Какой рейтинг и отзывы у этого товара?' },
    ],
    scope: 'Я отвечаю только о каталоге ArzonOL, ценах, маркетплейсах и выборе товара.',
    signIn: 'Войдите в аккаунт, чтобы увидеть точные цены и сравнение маркетплейсов.',
    askProduct: 'Напишите название товара. Например: «Где дешевле Samsung?»',
    compare: 'Напишите товар — сравню лучшую цену, экономию, наличие и доставку.',
    noBonus: 'В каталоге пока нет данных о бонусах. Я могу подсказать по цене, наличию, доставке и отзывам.',
    offline: 'AI-сервер не ответил — отвечаю по данным каталога.',
    rateLimit: 'Слишком много запросов. Попробуйте через несколько минут.',
    reviews: 'Больше всего отзывов у товара', best: 'лучшее предложение', save: 'экономия', delivery: 'доставка', allTime: 'Это минимальная текущая цена для товара.',
  },
  en: {
    title: 'ArzonOL AI', status: 'Shopping advisor', typing: 'typing…', placeholder: 'For example: Where is Samsung cheaper?',
    hint: 'Need help choosing?',
    hello: 'Hi! I am the ArzonOL advisor. Tell me what you are looking for and I will compare prices to find the best deal.',
    contextHint: 'Ask about this product',
    prompts: [
      { label: 'Best savings', text: 'Recommend the product with the biggest savings' },
      { label: 'Most reviewed', text: 'Which product has the most reviews?' },
      { label: 'Compare', text: 'Compare the marketplaces by price' },
      { label: 'Delivery', text: 'Which marketplace delivers faster?' },
    ],
    productPrompts: [
      { label: 'Worth buying?', text: 'Is this product worth buying? Advise me' },
      { label: 'Where cheaper?', text: 'Which marketplace sells this product cheaper?' },
      { label: 'Reviews', text: 'What are the rating and reviews of this product?' },
    ],
    scope: 'I can only answer about the ArzonOL catalog, prices, marketplaces, and choosing products.',
    signIn: 'Please sign in to see exact prices and marketplace comparisons.',
    askProduct: 'Type a product name, for example: “Where is Samsung cheaper?”',
    compare: 'Name a product and I will compare the best price, savings, stock, and delivery.',
    noBonus: 'The catalog does not include bonus data yet. I can advise on price, availability, delivery, and reviews.',
    offline: 'The AI server did not respond — answering from catalog data.',
    rateLimit: 'Too many requests. Please try again in a few minutes.',
    reviews: 'The product with the most reviews is', best: 'best offer', save: 'savings', delivery: 'delivery', allTime: 'This is the product’s current lowest price.',
  }
};

const aiText = key => AI_COPY[LANG]?.[key] ?? AI_COPY.uz[key];


function assistantProduct(query) {
  const normalized = query.toLocaleLowerCase();
  const match = PRODUCTS.map(product => {
    const terms = `${product.brand} ${Object.values(product.title || {}).join(' ')}`
      .toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter(term => term.length > 2);
    return { product, score: terms.reduce((total, term) => total + (normalized.includes(term) ? term.length : 0), 0) };
  }).sort((left, right) => right.score - left.score)[0];
  return match?.score ? match.product : null;
}

function assistantMessage(text, type = 'bot') {
  const box = $('#ai-assistant-messages');
  if (!box) return;
  box.insertAdjacentHTML('beforeend', `<div class="ai-message ai-message--${type}">${escapeHTML(text)}</div>`);
  box.scrollTop = box.scrollHeight;
}

/* «12 отзывов» / «1 review» — число и согласованное слово */
const reviewsText = n => `${num(n)} ${plural('sheet.reviews', n)}`;

function assistantProductAdvice(product) {
  if (!product) return aiText('askProduct');
  if (!product.offers?.length) {
    return `${product.brand} ${tr(product.title)}: ${product.rating.toFixed(1)} / 5, ${reviewsText(product.reviews)}. ${aiText('signIn')}`;
  }

  const best = bestOffer(product);
  if (!best) return `${product.brand} ${tr(product.title)}: ${t('sheet.outOfStock')}.`;
  const gain = savings(product);
  const platform = platformOf(best.platform);
  const trend = priceTrend(product);
  const parts = [
    `${product.brand} ${tr(product.title)}: ${aiText('best')} — ${platform.name}, ${money(best.price)}.`,
    gain.amount ? `${aiText('save')}: ${money(gain.amount)} (${gain.percent}%).` : '',
    `${aiText('delivery')}: ${formatDelivery(calcDeliveryDays(best, state.region))}; ${reviewsText(product.reviews)}.`,
    trend.isAllTimeLow ? aiText('allTime') : '',
  ];
  return parts.filter(Boolean).join(' ');
}

function assistantReply(question) {
  const query = question.trim();
  const normalized = query.toLocaleLowerCase();
  const product = assistantProduct(query);
  const inScope = /arzonol|narx|arzon|qimmat|tovar|mahsulot|market|marketpleys|uzum|olcha|texnomart|mediapark|asaxiy|idea|elmakon|zood|yetkaz|bonus|chegirma|sharh|komment|review|rating|taqqos|mebel|texnika|qurilish/i.test(query) || Boolean(product);

  if (!inScope) return aiText('scope');
  if (/bonus|cashback|keshbek/i.test(query)) return aiText('noBonus');
  if (/marketpleys|taqqos|solishtir|compare/i.test(query) && !product) return aiText('compare');

  if (/sharh|komment|review|rating/i.test(query) && !product) {
    const top = [...PRODUCTS].sort((left, right) => right.reviews - left.reviews)[0];
    return `${aiText('reviews')} ${top.brand} ${tr(top.title)} — ${reviewsText(top.reviews)}.`;
  }

  if (/tejam|savings|эконом|save/i.test(query) && !product) {
    const top = [...PRODUCTS].filter(item => item.offers?.length).sort((left, right) => savings(right).amount - savings(left).amount)[0];
    return top ? assistantProductAdvice(top) : aiText('signIn');
  }

  return assistantProductAdvice(product);
}

/* Диалог с моделью.

   Ключ OpenRouter лежит на сервере, поэтому запрос идёт через /api/ai/chat.
   Если сервер недоступен или ключ не настроен — отвечаем локальным движком
   выше: он считает по тем же данным каталога, только без свободной речи. */

const aiState = { history: [], busy: false };

function assistantTyping(on) {
  const box = $('#ai-assistant-messages');
  $('#ai-typing')?.remove();
  if (on) {
    box.insertAdjacentHTML('beforeend', '<div class="ai-typing" id="ai-typing"><span></span><span></span><span></span></div>');
    box.scrollTop = box.scrollHeight;
  }
  $('#ai-assistant-status').textContent = on ? aiText('typing') : aiText('status');
  $('.ai-assistant__send').toggleAttribute('disabled', on);
}

/* Карточка открытого товара: показывает, о чём именно идёт речь */
function renderAssistantContext() {
  const box = $('#ai-assistant-context');
  const product = openProductId ? byId(openProductId) : null;
  if (!product) {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }
  box.hidden = false;
  box.innerHTML = `
    <img src="${escapeHTML(safeURL(product.image))}" alt="">
    <div class="ai-context__text">
      <strong>${escapeHTML(`${product.brand} ${tr(product.title)}`)}</strong>
      <span>${escapeHTML(aiText('contextHint'))}</span>
    </div>`;
}

function renderAssistantPrompts() {
  const list = openProductId ? aiText('productPrompts') : aiText('prompts');
  $('#ai-assistant-prompts').innerHTML = list
    .map(item => `<button type="button" data-ai-prompt="${escapeHTML(item.text)}">${escapeHTML(item.label)}</button>`)
    .join('');
}

function openAssistant() {
  const panel = $('#ai-assistant');
  panel.classList.add('is-open');
  panel.setAttribute('aria-hidden', 'false');
  $('#ai-assistant-toggle').setAttribute('aria-expanded', 'true');
  $('#ai-assistant-toggle').classList.remove('is-hinting');

  renderAssistantContext();
  renderAssistantPrompts();

  if (!$('#ai-assistant-messages').children.length) {
    assistantMessage(aiText('hello'));
    // Карточка товара открыта — совет по нему нужен сразу, без вопроса
    if (openProductId) assistantMessage(assistantProductAdvice(byId(openProductId)));
  }
  // На телефоне фокус в поле сразу поднимал клавиатуру и закрывал готовые
  // вопросы-подсказки. Касанием — ждём, пока человек сам тронет поле;
  // с клавиатуры или мышью — фокус в поле, как раньше
  if (!(openedByPointer && matchMedia('(pointer: coarse)').matches)) $('#ai-assistant-input').focus();
}

/* Клавиатура телефона. Android с interactive-widget=resizes-content сам сжимает
   раскладку; iOS кладёт клавиатуру поверх, и поле ввода помощника уходило под неё.
   Отдаём панели высоту, которую клавиатура отняла у видимой области.
   Переменная ставится на саму панель — пересчёт стилей не задевает страницу */
function watchKeyboard() {
  const vv = window.visualViewport;
  const panel = $('#ai-assistant');
  if (!vv || !panel) return;

  const update = () => {
    const inset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    const open = inset > 80; // меньше — это панель браузера, а не клавиатура
    panel.classList.toggle('is-kb', open);
    panel.style.setProperty('--kb-inset', open ? `${inset}px` : '0px');
    panel.style.setProperty('--vv-top', `${Math.round(vv.offsetTop)}px`);
  };

  vv.addEventListener('resize', update);
  vv.addEventListener('scroll', update);
  update();
}

function closeAssistant() {
  $('#ai-assistant').classList.remove('is-open');
  $('#ai-assistant').setAttribute('aria-hidden', 'true');
  $('#ai-assistant-toggle').setAttribute('aria-expanded', 'false');
}

function resetAssistant() {
  aiState.history = [];
  $('#ai-assistant-messages').innerHTML = '';
  assistantMessage(aiText('hello'));
  renderAssistantPrompts();
}

async function submitAssistant(question) {
  const value = question.trim();
  if (!value || aiState.busy) return;

  assistantMessage(value, 'user');
  aiState.busy = true;
  assistantTyping(true);

  let reply;
  let note = '';
  try {
    const data = await api('/api/ai/chat', {
      method: 'POST',
      body: {
        message: value.slice(0, 500),
        lang: LANG,
        product_id: openProductId,
        history: aiState.history.slice(-8),
      },
    });
    reply = data.reply;
  } catch (err) {
    console.warn('AI backend недоступен, отвечаем локально:', err.message);
    reply = assistantReply(value);
    note = err.status === 429 ? aiText('rateLimit') : aiText('offline');
  }

  assistantTyping(false);
  aiState.busy = false;
  assistantMessage(reply);
  if (note) assistantMessage(note, 'error');

  aiState.history.push({ role: 'user', content: value }, { role: 'assistant', content: reply });
  aiState.history = aiState.history.slice(-10);
}

function renderAssistantUI() {
  $('#ai-assistant-title').textContent = aiText('title');
  $('#ai-assistant-status').textContent = aiText('status');
  $('#ai-assistant-input').placeholder = aiText('placeholder');
  $('#ai-fab-hint').textContent = aiText('hint');
  renderAssistantPrompts();
}

/* Подсказка у кнопки — один раз за браузер: иначе она превращается в баннер */
function primeAssistantHint() {
  if (store.read('arzonol:ai-hinted', false)) return;
  store.write('arzonol:ai-hinted', true);
  setTimeout(() => {
    const fab = $('#ai-assistant-toggle');
    fab.classList.add('is-hinting');
    setTimeout(() => fab.classList.remove('is-hinting'), 6000);
  }, 2500);
}

/* --------------------------------------------------------------------------
   Смена языка / региона
   -------------------------------------------------------------------------- */

function switchLang(lang) {
  if (lang === LANG) return;
  setLang(lang);

  applyStaticI18n();
  renderAuthUI();          // кнопки «Войти» / «Регистрация» тоже переводятся
  renderLangSwitch();
  renderRegionSelector();
  renderPlatformFilterChips();
  renderNav();
  renderHero();
  renderCategories();
  renderSections();
  renderPartners();
  renderCompareDrawer();
  renderAssistantUI();

  fitSearchPlaceholders();

  // Открытая модалка входа сохраняет режим и введённое, но меняет язык подписей
  if (!$('#auth-modal').hidden) {
    setAuthMode(authMode);
    setPasswordVisible($('#auth-password').type === 'text');
  }
  if ($('#compare-modal').classList.contains('is-open')) renderCompareTable();
  if (openProductId) fillSheet(byId(openProductId));
  if (!$('#results').hidden) {
    if (state.filter || state.query) applyView();
    else showFavorites();
  }
}

function setRegion(regionId) {
  state.region = regionId;
  persist();
  renderRegionSelector();
  $('#region-dropdown').hidden = true;
  if (openProductId) fillSheet(byId(openProductId));
  toast(`${t('region.prefix')} ${tr(regionOf(regionId).name)}`);
}

function showFavorites() {
  const items = PRODUCTS.filter(p => state.favorites.has(p.id));
  renderResults(t('results.favorites'), items, t('empty.favorites'));
  $('#results-clear').hidden = !items.length;
  setRailActive('[data-nav="favorites"]');
}

/* Очистка списка — в два нажатия: первое спрашивает, второе удаляет */
let clearArmTimer = null;

function disarmClear() {
  clearTimeout(clearArmTimer);
  const btn = $('#results-clear');
  if (!btn || !btn.classList.contains('is-armed')) return;
  btn.classList.remove('is-armed');
  $('span', btn).textContent = t('favorites.clear');
}

function clearFavorites() {
  const btn = $('#results-clear');
  if (!btn.classList.contains('is-armed')) {
    btn.classList.add('is-armed');
    $('span', btn).textContent = fill('favorites.clearConfirm', { n: state.favorites.size });
    clearArmTimer = setTimeout(disarmClear, 4000);
    return;
  }

  const ids = [...state.favorites];
  state.favorites.clear();
  persist();
  if (currentUser) {
    Promise.all(ids.map(id => api(`/api/tracked/${encodeURIComponent(id)}`, { method: 'DELETE' })))
      .catch(async err => {
        console.error('Не удалось очистить отслеживание:', err);
        // Часть удалений могла пройти — берём фактический список с сервера
        if (!currentUser) return;
        await pullUserData();
        syncBadges();
        if (!$('#results').hidden && !state.filter && !state.query) showFavorites();
        toast(t('toast.saveFailed'), { error: true });
      });
  }
  syncBadges();
  showFavorites();
  toast(t('toast.favCleared'));
}

/* --------------------------------------------------------------------------
   Личный кабинет: отслеживаемые товары с назначенными порогами цен
   -------------------------------------------------------------------------- */

/* Где цена относительно цели. Без наличия текущей цены нет — и цель
   не может считаться достигнутой (раньше «0 сум» её «достигал») */
function trackStatus(product, target) {
  const current = bestOffer(product)?.price ?? null;
  const gap = target != null && current !== null ? current - target : null;
  return { current, gap, reached: gap !== null && gap <= 0 };
}

async function showCabinet() {
  if (!currentUser) { openAuthModal('login'); return; }

  let tracked = [];
  try {
    ({ tracked } = await api('/api/tracked'));
  } catch (err) {
    toast(err.message, { error: true });
    return;
  }

  renderTracked(tracked);

  const avatar = $('#cabinet-avatar');
  if (avatar) avatar.innerHTML = avatarHTML(currentUser);
  $('#cabinet-name').textContent = currentUser.name || currentUser.email.split('@')[0];
  $('#cabinet-email').textContent = currentUser.email;

  // Админ-панель показывается только тому, у кого есть права
  $('#cabinet-admin').hidden = !currentUser.isAdmin;

  fillProfileForm();
  loadActivity();

  // Прячем все остальные блоки главной страницы
  const hero = $('.hero');
  if (hero) hero.hidden = true;
  const controls = $('#controls-bar');
  if (controls) controls.hidden = true;
  $('#results').hidden = true;
  $('#sections').hidden = true;
  $('#cats').hidden = true;
  const partners = $('.partners');
  if (partners) partners.hidden = true;

  $('#cabinet').hidden = false;
  setRailActive('[data-nav="account"]');
  setFooterCompact(true);
  window.scrollTo({ top: 0, behavior: 'instant' });
}

/* Список отслеживаемых и счётчики над ним. Отдельно от showCabinet: после
   удаления строки перерисовываем только список — без прокрутки наверх
   и без сброса формы профиля */
function renderTracked(tracked) {
  const rows = tracked.map(r => {
    const p = byId(r.product_id);
    if (!p) return null;
    const target = r.target_price;
    // gap — насколько цена ещё должна упасть, чтобы дойти до названной
    return { p, target, ...trackStatus(p, target) };
  }).filter(Boolean).sort((a, b) => {
    const x = a.gap ?? Infinity, y = b.gap ?? Infinity;
    return x === y ? 0 : x - y;
  });

  $('#cabinet-count').textContent = String(rows.length);
  $('#cabinet-reached').textContent = String(rows.filter(r => r.reached).length);

  $('#cabinet-list').innerHTML = rows.length ? rows.map(r => `
    <div class="cab-row${r.reached ? ' is-reached' : ''}">
      <button class="cab-row__open" type="button" data-open="${escapeHTML(r.p.id)}">
        <img src="${escapeHTML(r.p.thumbs[0] || r.p.image)}" alt="" loading="lazy">
        <span class="cab-row__main">
          <span class="cab-row__name">${escapeHTML(r.p.brand)} — ${escapeHTML(tr(r.p.title))}</span>
          <span class="cab-row__meta">${r.current === null ? t('sheet.outOfStock') : `${t('cabinet.now')} ${money(r.current)}`}</span>
        </span>
      </button>
      <span class="cab-row__target">
        ${r.target
      ? `<span class="cab-row__goal">${t('cabinet.goal')} ${money(r.target)}</span>
             ${r.gap === null ? '' : `<span class="cab-row__gap${r.reached ? ' is-ok' : ''}">${r.reached ? t('cabinet.reached') : `${t('cabinet.left')} ${money(r.gap)}`}</span>`}`
      : `<span class="cab-row__gap">${t('cabinet.noGoal')}</span>`}
      </span>
      <button class="cab-row__del" type="button" data-untrack="${escapeHTML(r.p.id)}" aria-label="${t('compare.remove')}">
        <svg><use href="#i-trash"/></svg>
      </button>
    </div>`).join('') : `<p class="empty">${t('cabinet.empty')}</p>`;
}

function switchCabTab(tab) {
  $$('.cab-tab').forEach(b => {
    const on = b.dataset.tab === tab;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
  });
  ['tracked', 'activity', 'settings'].forEach(name => {
    $(`#pane-${name}`).hidden = name !== tab;
  });
  // Итог сохранения — ответ на только что сделанное. Вернувшись на вкладку,
  // человек не должен видеть его снова, да ещё и проявляющимся заново
  if (tab !== 'settings') ['#profile-msg', '#password-msg'].forEach(sel => { $(sel).hidden = true; });
}

/* Вкладки по схеме APG: в Tab только активная, стрелки и Home/End переключают */
function wireTablist(list, activate) {
  list?.addEventListener('keydown', e => {
    const tabs = $$('[role="tab"]', list);
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const tab = tabs[(to + tabs.length) % tabs.length];
    activate(tab);
    tab.focus();
  });
}

function fillProfileForm() {
  $('#prof-name').value = currentUser.name || '';
  $('#prof-region').innerHTML = REGIONS.map(r =>
    `<option value="${escapeHTML(r.id)}"${r.id === currentUser.region ? ' selected' : ''}>${escapeHTML(tr(r.name))}</option>`).join('');
  $('#profile-msg').hidden = true;
  $('#password-msg').hidden = true;
}

/* Сервер отдаёт время в UTC без пояса («2026-09-26 06:25:12»). Показываем
   дату на языке интерфейса и в поясе устройства, год — только если не текущий */
function formatDate(value) {
  if (!value) return '';
  const raw = String(value);
  const date = new Date(/^\d{4}-\d{2}-\d{2} \d/.test(raw) ? `${raw.replace(' ', 'T')}Z` : raw);
  if (Number.isNaN(date.getTime())) return raw;
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat(LANG, { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) }).format(date);
}

async function loadActivity() {
  let data;
  try { data = await api('/api/profile/activity'); } catch { return; }

  $('#cabinet-viewed').innerHTML = data.viewed.length
    ? data.viewed.map(v => `
        <button class="cab-mini" type="button" data-open="${escapeHTML(v.id)}">
          <img src="${escapeHTML(v.image)}" alt="" loading="lazy">
          <span class="cab-mini__text">
            <span class="cab-mini__name">${escapeHTML(v.brand)} — ${escapeHTML(tr(v.title))}</span>
            <span class="cab-mini__date">${escapeHTML(formatDate(v.at))}</span>
          </span>
        </button>`).join('')
    : `<p class="cab-msg">${t('cabinet.noActivity')}</p>`;

  $('#cabinet-searches').innerHTML = data.searches.length
    ? data.searches.map(sq => `
        <button class="cab-query" type="button" data-requery="${escapeHTML(sq.query)}">
          <span class="cab-query__text">${escapeHTML(sq.query)}</span><span class="cab-mini__date">${escapeHTML(formatDate(sq.at))}</span>
        </button>`).join('')
    : `<p class="cab-msg">${t('cabinet.noActivity')}</p>`;
}

/* Сообщение формы прячем на время запроса: ответ появится заново (переход
   из @starting-style), даже если текст тот же — «Сохранено» дважды подряд.
   Скрытое состояние должно посчитаться до ответа, иначе быстрый ответ
   уложится в тот же кадр и появление не сработает */
function hideFormMessage(el) {
  el.hidden = true;
  void el.offsetWidth;
}

async function saveProfile(e) {
  e.preventDefault();
  const msg = $('#profile-msg');
  hideFormMessage(msg);
  try {
    const { user } = await api('/api/profile', {
      method: 'PUT',
      body: { name: $('#prof-name').value.trim(), region: $('#prof-region').value, lang: LANG },
    });
    currentUser = user;
    state.region = user.region;
    persist();
    renderAuthUI();
    renderRegionSelector();
    $('#cabinet-name').textContent = user.name || user.email;
    msg.textContent = t('cabinet.saved');
    msg.className = 'cab-msg is-ok';
  } catch (err) {
    msg.textContent = err.message;
    msg.className = 'cab-msg is-error';
  }
  msg.hidden = false;
}

async function changePassword(e) {
  e.preventDefault();
  const msg = $('#password-msg');
  hideFormMessage(msg);
  try {
    await api('/api/profile/password', {
      method: 'POST',
      body: { current_password: $('#pw-current').value, new_password: $('#pw-new').value },
    });
    $('#password-form').reset();
    msg.textContent = t('cabinet.passwordChanged');
    msg.className = 'cab-msg is-ok';
  } catch (err) {
    msg.textContent = err.message;
    msg.className = 'cab-msg is-error';
  }
  msg.hidden = false;
}

/* Удаление сразу видно: строка уходит, не дожидаясь ответа на DELETE.
   Запрос — тот же последовательный syncFav, что у ♡; при ошибке он откатывает
   отметку и пишет тост, а перечитанный с сервера список вернёт строку */
const untracking = new Set();

async function untrack(id, row) {
  if (row.classList.contains('is-leaving')) return;
  const list = row.parentElement;
  const hadFocus = row.contains(document.activeElement);
  const index = $$('.cab-row', list).indexOf(row);

  setFavState(id, false);
  untracking.add(id);
  await Promise.all([leaveRow(row).then(() => row.remove()), syncFav(id, true)]);
  untracking.delete(id);
  if (!state.favorites.has(id)) checkNotifications();

  // Список перечитываем, когда ушла последняя строка: иначе соседняя,
  // ещё уходящая, вернулась бы с сервера посреди своего ухода
  if (untracking.size || $('#cabinet').hidden) return;
  try {
    const { tracked } = await api('/api/tracked');
    if (untracking.size || $('#cabinet').hidden) return;
    renderTracked(tracked);
  } catch (err) {
    toast(err.message, { error: true });
    return;
  }
  if (hadFocus) refocusAfterRemoval(list, '[data-untrack]', index, $('#tab-tracked'));
}

function goHome() {
  state.filter = null;
  state.query = '';
  clearSearchInputs();
  syncCatState();

  const hero = $('.hero');
  if (hero) hero.hidden = false;
  const controls = $('#controls-bar');
  if (controls) controls.hidden = false;
  const partners = $('.partners');
  if (partners) partners.hidden = false;
  $('#cabinet').hidden = true;

  applyView();
  window.scrollTo({ top: 0, behavior: scrollBehavior() });
}

/* --------------------------------------------------------------------------
   Поиск
   -------------------------------------------------------------------------- */

const SEARCH_FIELDS = [
  { form: '#search-form', input: '#q', clear: '#search-clear', suggest: '#suggest' },
  { form: '#search-form-top', input: '#q-top', clear: '#search-clear-top', suggest: '#suggest-top' }
];

function clearSearchInputs() {
  SEARCH_FIELDS.forEach(f => {
    $(f.input).value = '';
    $(f.clear).hidden = true;
    setSuggestOpen($(f.suggest), false);
  });
}

/* Полный плейсхолдер обрезался на телефоне («Какой товар или бренд вы и…»).
   Не помещается в поле — показываем короткий. Меряем текстом, а не шириной
   экрана: у языков разная длина, у двух полей — разная ширина */
let placeholderCtx = null;

function fitSearchPlaceholders() {
  SEARCH_FIELDS.forEach(({ input }) => {
    const el = $(input);
    if (!el.clientWidth) return; // поле не отрисовано — мерить не по чему
    placeholderCtx ??= document.createElement('canvas').getContext('2d');
    const style = getComputedStyle(el);
    placeholderCtx.font = style.font || `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const full = t('search.placeholder');
    el.placeholder = placeholderCtx.measureText(full).width <= el.clientWidth - 2 ? full : t('search.placeholderShort');
  });
}

function syncSearchInputs(value) {
  SEARCH_FIELDS.forEach(f => {
    if ($(f.input).value !== value) $(f.input).value = value;
    $(f.clear).hidden = !value;
  });
}

const hideSuggests = () => SEARCH_FIELDS.forEach(f => setSuggestOpen($(f.suggest), false));
const activeSearchInput = () => $('#topnav-search').classList.contains('is-visible') ? $('#q-top') : $('#q');

function wireSearch({ form, input, clear, suggest }) {
  const el = $(input), box = $(suggest);
  const wrap = box.parentElement; // .search или .topnav__search: поле + подсказки

  // Esc в type="search" сам стирает текст и шлёт input — подсказки
  // в ответ на «закрыть» открываться не должны
  let clearedByEscape = false;

  el.addEventListener('input', () => {
    syncSearchInputs(el.value);
    if (clearedByEscape) { clearedByEscape = false; return; }
    renderSuggest(el.value, box);
  });

  el.addEventListener('focus', () => {
    if (!restoringFocus) renderSuggest(el.value, box);
  });

  // Клавиатура комбобокса. Набор иероглифов/IME тоже шлёт Enter — его не трогаем
  el.addEventListener('keydown', e => {
    clearedByEscape = false;
    if (e.isComposing) return;
    if (e.key === 'Escape' && box.hidden) {
      clearedByEscape = el.value !== ''; // второй Esc — браузер очистит поле
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (box.hidden) renderSuggest(el.value, box);
      moveActiveOption(box, e.key === 'ArrowDown' ? 1 : -1);
    } else if (e.key === 'Enter' && !box.hidden) {
      const active = $('[role="option"].is-active', box);
      if (active) { e.preventDefault(); active.click(); }
      // без активного варианта Enter ищет набранное — обычной отправкой формы
    } else if (e.key === 'Escape' && !box.hidden) {
      // Закрываем только подсказки: окно под ними (если есть) остаётся,
      // набранный текст — тоже (первый Esc не стирает поле)
      e.preventDefault();
      e.stopPropagation();
      setSuggestOpen(box, false);
    }
  });

  // Клик по варианту не должен уводить фокус из поля — иначе focusout ниже
  // закрыл бы список раньше, чем до варианта дойдёт click
  box.addEventListener('mousedown', e => e.preventDefault());

  // Tab увёл фокус из поиска — подсказки больше не нужны
  wrap.addEventListener('focusout', e => {
    if (!wrap.contains(e.relatedTarget)) setSuggestOpen(box, false);
  });

  $(clear).addEventListener('click', () => {
    state.query = '';
    clearSearchInputs();
    applyView();
    el.focus();
  });

  $(form).addEventListener('submit', e => {
    e.preventDefault();
    state.query = el.value.trim();
    setSuggestOpen(box, false);
    applyView();
    revealResults();

    // Аналитика спроса пишется и для гостей — регистрация для неё не нужна.
    // До загрузки каталога число результатов неизвестно — аналитику не пишем
    if (state.query) rememberSearch(state.query);
    if (state.query && PRODUCTS.length) {
      api('/api/analytics/search', {
        method: 'POST',
        body: { query: state.query, results: search(state.query).length, lang: LANG },
      }).catch(() => { /* аналитика не должна ломать поиск */ });
    }
  });
}

function watchHeroSearch() {
  const hero = $('.hero .search');
  const top = $('#topnav-search');
  const nav = $('.topnav');
  if (!hero || !top) return;

  let ticking = false;

  const update = () => {
    ticking = false;
    const navHeight = nav ? nav.offsetHeight : 60;
    const covered = hero.getBoundingClientRect().bottom < navHeight;
    top.classList.toggle('is-visible', covered);
    if (nav) nav.classList.toggle('has-search-visible', covered);
  };

  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  };

  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  update();
}

/* --------------------------------------------------------------------------
   ИИ-функции (AI Advisor, Reviews, Comparison Verdict, Bundle Builder)
   -------------------------------------------------------------------------- */

const aiCache = new Map();

async function loadAiPriceAdvisor(productId) {
  const requestedLang = LANG;
  const container = $('#sheet-ai-advisor');
  if (!container) return;

  if (!CATALOG_UNLOCKED) {
    container.hidden = true;
    return;
  }

  container.hidden = false;
  container.className = 'sheet__ai-advisor';
  container.innerHTML = `<div class="ai-skeleton ai-skeleton-box"></div>`;

  const cacheKey = `advisor:${productId}:${LANG}`;
  let data = aiCache.get(cacheKey);

  if (!data) {
    try {
      data = await api(`/api/ai/price-advisor/${productId}?lang=${LANG}`);
      aiCache.set(cacheKey, data);
    } catch {
      container.hidden = true;
      return;
    }
  }

  if (openProductId !== productId || LANG !== requestedLang) return;
  if (!data || data.error) {
    container.hidden = true;
    return;
  }

  const status = data.status || 'fair_price';
  let badgeColor = 'is-violet';
  let statusIcon = '#i-spark';
  let advisorClass = 'is-fair-price';

  if (status === 'great_deal') {
    badgeColor = 'is-green';
    statusIcon = '#i-check';
    advisorClass = 'is-great-deal';
  } else if (status === 'overpriced') {
    badgeColor = 'is-amber';
    statusIcon = '#i-chart';
    advisorClass = 'is-overpriced';
  }

  container.className = `sheet__ai-advisor ${advisorClass}`;
  container.innerHTML = `
    <div class="ai-advisor__head">
      <span class="ai-advisor__badge ${badgeColor}">
        <svg><use href="${statusIcon}"/></svg>
        ${escapeHTML(data.badge)}
      </span>
      <span class="ai-advisor__tag"><svg><use href="#i-spark"/></svg>ArzonOL AI</span>
    </div>
    <p class="ai-advisor__text">${escapeHTML(data.advice)}</p>
    ${data.target_price ? `
      <button class="ai-advisor__action" type="button" data-alert-target="${escapeHTML(data.target_price)}">
        <svg><use href="#i-bell"/></svg>
        ${t('ai.setTargetPrice')}: ${money(Number(data.target_price))}
      </button>` : ''}
  `;
}

async function loadAiReviewsSummary(productId) {
  const requestedLang = LANG;
  const container = $('#sheet-ai-reviews');
  if (!container) return;

  container.hidden = false;
  container.innerHTML = `<div class="ai-skeleton ai-skeleton-box" style="height:120px"></div>`;

  const cacheKey = `reviews:${productId}:${LANG}`;
  let data = aiCache.get(cacheKey);

  if (!data) {
    try {
      data = await api(`/api/ai/reviews-summary/${productId}?lang=${LANG}`);
      aiCache.set(cacheKey, data);
    } catch {
      container.hidden = true;
      return;
    }
  }

  if (openProductId !== productId || LANG !== requestedLang) return;
  if (!data || data.error || !data.pros) {
    container.hidden = true;
    return;
  }

  container.innerHTML = `
    <div class="ai-reviews__header">
      <h3 class="ai-reviews__title"><svg><use href="#i-spark"/></svg>${t('ai.reviewsSummary')}</h3>
      <span class="ai-reviews__satisfaction">${t('ai.satisfaction')} ${escapeHTML(data.rating ?? '—')} / 5.0</span>
    </div>
    <div class="ai-reviews__grid">
      <div class="ai-reviews__col ai-reviews__col--pros">
        <div class="ai-reviews__col-title">${t('ai.pros')}</div>
        <ul class="ai-reviews__list">
          ${data.pros.map(item => `
            <li class="ai-reviews__item ai-reviews__item--pro">
              <svg><use href="#i-check"/></svg>
              <span>${escapeHTML(item)}</span>
            </li>`).join('')}
        </ul>
      </div>
      <div class="ai-reviews__col ai-reviews__col--cons">
        <div class="ai-reviews__col-title">${t('ai.cons')}</div>
        <ul class="ai-reviews__list">
          ${data.cons.map(item => `
            <li class="ai-reviews__item ai-reviews__item--con">
              <svg><use href="#i-close"/></svg>
              <span>${escapeHTML(item)}</span>
            </li>`).join('')}
        </ul>
      </div>
    </div>
    <p class="ai-reviews__verdict"><strong>${t('ai.verdict')}:</strong> ${escapeHTML(data.verdict)}</p>
    <p class="ai-reviews__disclaimer">${t('ai.reviewsDisclaimer')}</p>
  `;
}

async function loadAiCompareVerdict(productIds) {
  const container = $('#compare-ai-verdict-container');
  if (!container || productIds.length < 2) return;

  container.innerHTML = `
    <div class="compare-modal__ai-verdict">
      <div class="ai-skeleton ai-skeleton-box" style="height:140px"></div>
    </div>
  `;

  const cacheKey = `compare:${productIds.slice().sort().join(',')}:${LANG}:${CATALOG_UNLOCKED}`;
  let data = aiCache.get(cacheKey);

  if (!data) {
    try {
      data = await api('/api/ai/compare-verdict', {
        method: 'POST',
        body: { product_ids: productIds.slice(0, 4), lang: LANG }
      });
      aiCache.set(cacheKey, data);
    } catch {
      container.innerHTML = '';
      return;
    }
  }

  if (!data || data.error || !data.key_differences) {
    container.innerHTML = '';
    return;
  }

  container.innerHTML = `
    <div class="compare-modal__ai-verdict">
      <div class="compare-ai__head">
        <h3 class="compare-ai__title"><svg><use href="#i-spark"/></svg>${t('ai.compareVerdict')}</h3>
        <span class="ai-advisor__tag"><svg><use href="#i-spark"/></svg>ArzonOL AI</span>
      </div>
      <div class="compare-ai__differences">
        <div class="compare-ai__section-label">${t('ai.keyDifferences')}</div>
        <div class="compare-ai__diff-list">
          ${data.key_differences.map(d => `
            <div class="compare-ai__diff-item">
              <svg><use href="#i-check"/></svg>
              <span>${escapeHTML(d)}</span>
            </div>`).join('')}
        </div>
      </div>
      <div class="compare-ai__recommendations">
        ${(data.recommendations || []).map(r => `
          <div class="compare-ai__rec-card">
            <div class="compare-ai__rec-title">${escapeHTML(r.title || r.product_id)}</div>
            <p class="compare-ai__rec-text">${escapeHTML(r.for_whom)}</p>
          </div>`).join('')}
      </div>
      <div class="compare-ai__best-value">
        <div class="compare-ai__best-icon"><svg><use href="#i-spark"/></svg></div>
        <div class="compare-ai__best-content">
          <div class="compare-ai__best-label">${t('ai.bestValue')}</div>
          <p class="compare-ai__best-text">${escapeHTML(data.best_value)}</p>
        </div>
      </div>
    </div>
  `;
}

function openBundleModal(defaultQuery = '', defaultBudget = null) {
  const modal = $('#bundle-modal');
  if (!modal) return;

  if (defaultQuery) $('#bundle-query-input').value = defaultQuery;
  if (defaultBudget) $('#bundle-budget-input').value = defaultBudget;

  revealOverlay(modal);
  document.body.style.overflow = 'hidden';
  openDialog(modal);
}

function closeBundleModal() {
  const modal = $('#bundle-modal');
  if (!modal) return;
  dismissOverlay(modal);
  document.body.style.overflow = '';
  closeDialog();
}

async function submitBundleBuilder(e) {
  if (e) e.preventDefault();
  const query = $('#bundle-query-input').value.trim();
  const budgetVal = $('#bundle-budget-input').value;
  const budget = budgetVal ? parseInt(budgetVal, 10) : null;
  if (!query) return;

  const btn = $('#bundle-submit-btn');
  const resultsBox = $('#bundle-results');

  btn.disabled = true;
  resultsBox.hidden = false;
  resultsBox.innerHTML = `<div class="ai-skeleton ai-skeleton-box" style="height:180px; margin-top:16px;"></div>`;

  try {
    const data = await api('/api/ai/bundle-builder', {
      method: 'POST',
      body: { query, budget, lang: LANG }
    });

    const itemIds = (data.items || []).map(it => it.id);

    resultsBox.innerHTML = `
      <div class="bundle-results__header">
        <h3 class="bundle-results__title">${escapeHTML(data.bundle_title)}</h3>
      </div>
      <div class="bundle-results__rationale">
        <svg style="width:14px;height:14px;display:inline-block;vertical-align:-2px;margin-right:4px;color:var(--color-shop-violet)"><use href="#i-spark"/></svg>
        ${escapeHTML(data.rationale)}
      </div>
      <div class="bundle-results__list">
        ${(data.items || []).map(it => `
          <div class="bundle-product-card">
            <img src="${escapeHTML(it.image)}" alt="${escapeHTML(it.title)}" loading="lazy">
            <div class="bundle-product-card__info">
              <div class="bundle-product-card__brand">${escapeHTML(it.brand)}</div>
              <div class="bundle-product-card__title">${escapeHTML(it.title)}</div>
              <div class="bundle-product-card__price">${it.price == null ? t('gate.pricesHidden') : money(it.price)}</div>
            </div>
          </div>`).join('')}
      </div>
      ${itemIds.length ? `
      <div class="bundle-summary-bar">
        <div class="bundle-summary-bar__totals">
          <span class="bundle-summary-bar__total-val">${data.total_price == null ? t('gate.pricesHidden') : money(data.total_price)}</span>
          ${data.total_savings > 0 ? `<span class="bundle-summary-bar__savings">${t('ai.bundleSavings')} ${money(data.total_savings)}</span>` : ''}
        </div>
        <button class="btn btn--primary" type="button" data-bundle-add-compare="${escapeHTML(itemIds.join(','))}">
          <svg><use href="#i-compare"/></svg>
          <span>${t('ai.bundleAddCompare')}</span>
        </button>
      </div>` : ''}
    `;
  } catch (err) {
    resultsBox.innerHTML = `<p class="empty">${escapeHTML(err.message || 'Error generating bundle')}</p>`;
  } finally {
    btn.disabled = false;
  }
}

/* Неквадратное фото в квадратной рамке показываем целиком, а каждую свободную
   полосу закрашиваем средним цветом того края снимка, к которому она примыкает */
const PHOTO_SELECTOR = '.card__media img, .orbit__media img, .orbit--bare img, .sheet__photo > img';
const edgeFills = new Map();

function edgeFill(img) {
  if (edgeFills.has(img.src)) return edgeFills.get(img.src);
  const wide = img.naturalWidth > img.naturalHeight;
  const w = 48, h = Math.max(1, Math.round(48 * img.naturalHeight / img.naturalWidth));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const average = d => {
    const sum = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) { sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; }
    return `rgb(${sum.map(v => Math.round(v / (d.length / 4))).join(' ')})`;
  };
  const [first, last] = wide
    ? [ctx.getImageData(0, 0, w, 1).data, ctx.getImageData(0, h - 1, w, 1).data]
    : [ctx.getImageData(0, 0, 1, h).data, ctx.getImageData(w - 1, 0, 1, h).data];
  const fill = `linear-gradient(${wide ? 'to bottom' : 'to right'}, ${average(first)} 50%, ${average(last)} 50%)`;
  edgeFills.set(img.src, fill);
  return fill;
}

function fitPhoto(img) {
  const { naturalWidth: w, naturalHeight: h } = img;
  const letterboxed = w > 0 && Math.abs(w - h) / Math.max(w, h) > 0.02;
  img.classList.toggle('is-letterboxed', letterboxed);
  img.parentElement.style.background = letterboxed ? edgeFill(img) : '';
}

/* Заглушка вместо битого фото: нейтральная рамка, видна и в светлой, и в тёмной теме */
const IMG_FALLBACK = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><g fill="none" stroke="#9aa0a6" stroke-width="3" '
  + 'stroke-linecap="round" stroke-linejoin="round" opacity=".7"><rect x="38" y="42" width="44" height="36" rx="4"/>'
  + '<circle cx="51" cy="54" r="4"/><path d="M40 74l13-13 9 9 6-6 12 12"/></g></svg>');

function wireEvents() {
  // Тост ждёт, пока его читают (курсор, фокус) и пока вкладка скрыта
  const toastEl = $('#toast');
  toastEl.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') holdToast('hover', true); });
  toastEl.addEventListener('pointerleave', () => holdToast('hover', false));
  toastEl.addEventListener('focusin', () => holdToast('focus', true));
  toastEl.addEventListener('focusout', () => holdToast('focus', false));
  document.addEventListener('visibilitychange', () => holdToast('hidden', document.hidden));

  // load не всплывает, поэтому ловим его на фазе перехвата
  document.addEventListener('load', e => {
    if (e.target instanceof HTMLImageElement && e.target.matches(PHOTO_SELECTOR)) fitPhoto(e.target);
  }, true);

  // Битое или пустое фото: вместо него браузер рисовал alt, и текст наезжал на ♡
  document.addEventListener('error', e => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || img.getAttribute('src') === IMG_FALLBACK) return;
    img.src = IMG_FALLBACK;
  }, true);

  document.addEventListener('pointerdown', () => { openedByPointer = true; }, true);
  document.addEventListener('keydown', () => { openedByPointer = false; }, true);

  document.addEventListener('click', e => {
    const assistantToggle = e.target.closest('#ai-assistant-toggle');
    if (assistantToggle) {
      $('#ai-assistant').classList.contains('is-open') ? closeAssistant() : openAssistant();
      return;
    }
    if (e.target.closest('#ai-assistant-close')) { closeAssistant(); return; }
    if (e.target.closest('#ai-assistant-reset')) { resetAssistant(); return; }

    const assistantPrompt = e.target.closest('[data-ai-prompt]');
    if (assistantPrompt) {
      openAssistant();
      submitAssistant(assistantPrompt.dataset.aiPrompt);
      return;
    }

    // Язык
    const lang = e.target.closest('[data-lang]');
    if (lang) { switchLang(lang.dataset.lang); return; }

    // Регион
    const regionBtn = e.target.closest('#region-btn');
    if (regionBtn) {
      const drop = $('#region-dropdown');
      drop.hidden = !drop.hidden;
      return;
    }
    const regOpt = e.target.closest('[data-region]');
    if (regOpt) { setRegion(regOpt.dataset.region); return; }
    if (!e.target.closest('#region-select-wrap')) $('#region-dropdown').hidden = true;

    // Тёмная тема
    if (e.target.closest('#theme-toggle')) { toggleTheme(); return; }

    // Открытие карточки
    const open = e.target.closest('[data-open]');
    if (open) {
      if ($('#compare-modal').classList.contains('is-open')) closeCompareModal();
      openSheet(open.dataset.open);
      return;
    }

    // Отслеживание
    const fav = e.target.closest('[data-fav]');
    if (fav) { toggleFav(fav.dataset.fav); return; }

    // Удаление из сравнения
    const delComp = e.target.closest('[data-del-compare]');
    if (delComp) {
      // В панели строка уходит с анимацией; в таблице сравнения — перерисовка
      const row = delComp.closest('.compare-item');
      if (row) removeCompareRow(row, delComp.dataset.delCompare);
      else toggleCompare(delComp.dataset.delCompare);
      return;
    }

    // Фильтр по категории
    const pill = e.target.closest('[data-cat]');
    if (pill) {
      const id = pill.dataset.cat;
      state.filter = state.filter === id ? null : id;
      syncCatState();
      applyView();
      closeCatalogModal();
      revealResults();
      return;
    }

    // Быстрый фильтр: Только в наличии
    const stockBtn = e.target.closest('#filter-stock');
    if (stockBtn) {
      state.inStockOnly = !state.inStockOnly;
      stockBtn.classList.toggle('is-active', state.inStockOnly);
      stockBtn.setAttribute('aria-pressed', String(state.inStockOnly));
      applyView();
      return;
    }

    // Быстрый фильтр: Маркетплейс
    const platChip = e.target.closest('[data-platform-filter]');
    if (platChip) {
      const pId = platChip.dataset.platformFilter;
      state.platformFilter = state.platformFilter === pId ? null : pId;
      renderPlatformFilterChips();
      applyView();
      return;
    }

    if (e.target.closest('[data-reset-filters]')) {
      resetQuickFilters();
      return;
    }

    if (e.target.closest('[data-reset]') || e.target.closest('[data-nav="home"]')) {
      goHome();
      return;
    }

    if (e.target.closest('[data-nav="favorites"]')) {
      showFavorites();
      revealResults();
      return;
    }

    if (e.target.closest('#results-clear')) {
      clearFavorites();
      return;
    }

    // showCabinet сам откроет окно входа, если пользователь не авторизован
    if (e.target.closest('[data-nav="account"]')) {
      showCabinet();
      return;
    }

    const recent = e.target.closest('[data-recent]');
    if (recent) {
      const input = recent.closest('.topnav__search') ? $('#q-top') : $('#q');
      syncSearchInputs(recent.dataset.recent);
      input.form.requestSubmit();
      return;
    }

    const suggest = e.target.closest('[data-suggest]');
    if (suggest) {
      setSuggestOpen(suggest.closest('.search__suggest'), false);
      openSheet(suggest.dataset.suggest);
      return;
    }

    const swap = e.target.closest('[data-swap]');
    if (swap) {
      $('#sheet-image').src = swap.dataset.swap;
      $$('[data-swap]', $('#sheet-thumbs')).forEach(b => b.setAttribute('aria-pressed', String(b === swap)));
      return;
    }

    // Модалка подписки на цену
    if (e.target.closest('#sheet-alert-btn')) {
      openAlertModal(openProductId);
      return;
    }
    if (e.target.closest('[data-close-notif]')) { dismissNotifications(); return; }

    if (e.target.closest('#user-menu-btn')) { showCabinet(); return; }

    const tab = e.target.closest('[data-tab]');
    if (tab) { switchCabTab(tab.dataset.tab); return; }

    const rq = e.target.closest('[data-requery]');
    if (rq) {
      syncSearchInputs(rq.dataset.requery);
      state.query = rq.dataset.requery;
      applyView();
      revealResults();
      return;
    }

    const un = e.target.closest('[data-untrack]');
    if (un) { untrack(un.dataset.untrack, un.closest('.cab-row')); return; }

    const authBtn = e.target.closest('[data-auth]');
    if (authBtn) {
      // Внутри открытого окна это вкладки и ссылка-переключатель: меняем режим,
      // не переоткрывая окно (иначе фокус улетал на крестик, а почта стиралась)
      if (isOverlayActive('#auth-modal')) {
        setAuthMode(authBtn.dataset.auth);
        if (!authBtn.isConnected) $(`#tab-auth-${authMode}`).focus(); // ссылка перерисовалась
      } else {
        openAuthModal(authBtn.dataset.auth);
      }
      return;
    }

    if (e.target.closest('#toggle-auth-pw')) {
      setPasswordVisible($('#auth-password').type === 'password');
      return;
    }

    if (e.target.closest('[data-close-auth]') || e.target.id === 'auth-modal') { closeAuthModal(); return; }
    if (e.target.closest('#logout-btn') || e.target.closest('#cab-logout-btn')) {
      logout();
      goHome();
      return;
    }

    if (e.target.closest('[data-close-alert]') || e.target.id === 'alert-modal') {
      closeAlertModal();
      return;
    }

    // Раскрытие ИИ-разбора в карточке товара
    if (e.target.closest('#sheet-ai-toggle')) {
      toggleSheetAi();
      return;
    }

    // Открытие модалки ИИ-сборщика комплектов из панели ассистента
    if (e.target.closest('#ai-bundle-trigger')) {
      closeAssistant();
      openBundleModal();
      return;
    }
    if (e.target.closest('[data-close-bundle-modal]') || e.target.id === 'bundle-modal') {
      closeBundleModal();
      return;
    }

    // Клик по пресету комплекта
    const bundleChip = e.target.closest('.bundle-chip');
    if (bundleChip) {
      $('#bundle-query-input').value = bundleChip.dataset.query;
      $('#bundle-budget-input').value = bundleChip.dataset.budget;
      submitBundleBuilder();
      return;
    }

    // Добавление всех товаров комплекта в сравнение
    const bundleAddBtn = e.target.closest('[data-bundle-add-compare]');
    if (bundleAddBtn) {
      // Тот же лимит, что и у кнопки в карточке: лишнее не добавляем, а говорим об этом
      const fresh = bundleAddBtn.dataset.bundleAddCompare.split(',')
        .filter(id => id && byId(id) && !state.compare.has(id));
      const room = Math.max(0, COMPARE_LIMIT - state.compare.size);
      fresh.slice(0, room).forEach(id => state.compare.add(id));
      saveCompare();
      syncBadges();
      renderCompareDrawer();
      if (openProductId) updateSheetCompareBtn(openProductId);
      closeBundleModal();
      toast(t(fresh.length > room ? 'toast.compareLimit' : 'ai.bundleAdded'));
      return;
    }

    // Клик по целевой цене из ИИ-советника
    const alertTargetBtn = e.target.closest('[data-alert-target]');
    if (alertTargetBtn) {
      const target = parseInt(alertTargetBtn.dataset.alertTarget, 10);
      if (openProductId) {
        openAlertModal(openProductId);
        if (target) $('#alert-target-price').value = target;
      }
      return;
    }

    if (e.target.closest('[data-open-catalog]')) { openCatalogModal(); return; }
    if (e.target.closest('[data-close-catalog]') || e.target.id === 'catalog-modal') { closeCatalogModal(); return; }
    if (e.target.closest('[data-open-compare]')) { openCompareDrawer(); return; }
    if (e.target.closest('[data-close-compare]') || e.target.id === 'scrim') { closeCompareDrawer(); return; }
    if (e.target.closest('[data-close-compare-modal]')) { closeCompareModal(); return; }
    if (e.target.closest('[data-close-sheet]') || e.target.id === 'overlay') { closeSheet(); return; }

    if (!e.target.closest('.search, .topnav__search')) hideSuggests();
  });

  // Сабмит формы ИИ-сборщика комплектов
  $('#bundle-form')?.addEventListener('submit', submitBundleBuilder);

  // Изменение сортировки
  $('#sort-select').addEventListener('change', e => {
    state.sort = e.target.value;
    persist();
    applyView();
  });

  // Сабмит формы подписки на цену
  // Подписка на снижение цены: пишем цель в БД, а не показываем тост в пустоту
  $('#alert-form').addEventListener('submit', async e => {
    e.preventDefault();
    const form = e.currentTarget;
    if (isFormBusy(form)) return;
    const btn = $('.alert-box__submit', form);
    const errorBox = $('#alert-error');
    const productId = $('#sheet-alert-btn').dataset.id;
    const target = parseInt($('#alert-target-price').value, 10);

    hideFormMessage(errorBox);
    setFormBusy(form, btn, true);
    btn.textContent = t('alert.busy');
    try {
      await api('/api/tracked', {
        method: 'POST',
        body: {
          product_id: productId,
          target_price: Number.isFinite(target) ? target : null,
          contact: $('#alert-contact').value.trim(),
        },
      });
      state.favorites.add(productId);
      persist();
      syncBadges();
      renderSections();
      closeAlertModal();
      toast(t('alert.success'));
      checkNotifications();
    } catch (err) {
      // Ошибка остаётся у формы, а не исчезает тостом через две секунды
      errorBox.textContent = err.message;
      errorBox.hidden = false;
    } finally {
      setFormBusy(form, btn, false);
      btn.textContent = t('alert.submit');
    }
  });

  $('#sheet-compare').addEventListener('click', e => {
    toggleCompare(e.currentTarget.dataset.id);
  });

  $('#sheet-fav').addEventListener('click', e => toggleFav(e.currentTarget.dataset.id));
  $('#auth-form').addEventListener('submit', submitAuth);
  $('#profile-form').addEventListener('submit', saveProfile);
  $('#password-form').addEventListener('submit', changePassword);
  $('#open-compare-modal').addEventListener('click', openCompareModal);
  $('#clear-compare').addEventListener('click', clearCompare);
  $('#ai-assistant-form').addEventListener('submit', e => {
    e.preventDefault();
    const input = $('#ai-assistant-input');
    submitAssistant(input.value);
    input.value = '';
  });

  SEARCH_FIELDS.forEach(wireSearch);
  watchHeroSearch();
  watchKeyboard();
  initSheetDrag();

  wireTablist($('.cabinet__tabs'), tab => switchCabTab(tab.dataset.tab));
  wireTablist($('.auth-tabs'), tab => setAuthMode(tab.dataset.auth));

  // Ширина полей поиска меняется с окном, шрифтом и составом шапки —
  // пересчитываем, влезает ли плейсхолдер
  if (typeof ResizeObserver === 'function') {
    let fitFrame = 0;
    const fitObserver = new ResizeObserver(() => {
      cancelAnimationFrame(fitFrame);
      fitFrame = requestAnimationFrame(fitSearchPlaceholders);
    });
    SEARCH_FIELDS.forEach(f => fitObserver.observe($(f.input)));
  }

  document.querySelectorAll('footer a[href="#"], #cookie a[href="#"]').forEach(link => {
    link.addEventListener('click', event => { event.preventDefault(); toast(t('demo.notice')); });
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      // Закрывающееся окно ещё видно до конца перехода, но уже не активно.
      if ($('#ai-assistant').classList.contains('is-open')) closeAssistant();
      else if (isOverlayActive('#catalog-modal')) closeCatalogModal();
      else if (isOverlayActive('#auth-modal')) closeAuthModal();
      else if (isOverlayActive('#alert-modal')) closeAlertModal();
      else if (isOverlayActive('#compare-modal')) closeCompareModal();
      else if (isOverlayActive('#bundle-modal')) closeBundleModal();
      else if (isOverlayActive('#overlay')) closeSheet();
      else if ($('#drawer').classList.contains('is-open')) closeCompareDrawer();
      else hideSuggests();
    }
    // Tab не должен выводить из открытого окна
    syncDialogState();
    if (activeDialog) { trapFocus(e, activeDialog); return; }

    if (e.key === '/' && !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) {
      e.preventDefault();
      activeSearchInput().focus();
    }
  });

  $$('[data-cookie]').forEach(btn => {
    btn.addEventListener('click', () => {
      store.write('arzonol:cookies', btn.dataset.cookie);
      const bar = $('#cookie');
      bar.classList.add('is-hiding');
      setTimeout(() => { bar.hidden = true; }, 180);
    });
  });
}

/* --------------------------------------------------------------------------
   Старт
   -------------------------------------------------------------------------- */

/* Полная перерисовка: используется при старте, смене языка и входе/выходе */
function renderAll() {
  if (!CATALOG_UNLOCKED && ['priceAsc', 'savingsDesc'].includes(state.sort)) state.sort = 'ratingDesc';
  applyStaticI18n();
  renderAuthUI();
  renderLangSwitch();
  renderRegionSelector();
  renderPlatformFilterChips();
  renderNav();
  renderHero();
  renderCategories();
  renderCatalogDrawer();
  renderSections();
  renderPartners();
  renderCompareDrawer();
  renderAssistantUI();
  syncBadges();
  fitSearchPlaceholders(); // после шапки: кнопки входа и меню меняют ширину поля
  if (!CATALOG_UNLOCKED && ['priceAsc', 'savingsDesc'].includes(state.sort)) state.sort = 'ratingDesc';
  for (const opt of $('#sort-select').options) opt.disabled = !CATALOG_UNLOCKED && ['priceAsc', 'savingsDesc'].includes(opt.value);
  $('#sort-select').value = state.sort;

  // Блок результатов скрыт, но не пуст: после выхода в нём остались бы цены,
  // отрисованные для авторизованного. Обновляем, если открыт, иначе чистим.
  const results = $('#results');
  if (!results.hidden) applyView();
  else $('#results-grid').innerHTML = '';
}

async function boot() {
  document.documentElement.lang = t('html.lang');
  applyStaticI18n();
  applyTheme();
  // Без явного выбора тема следует за системной и после загрузки
  matchMedia(DARK_QUERY).addEventListener?.('change', () => { if (!state.theme) applyTheme(); });

  // Обработчики — до запросов: раньше поиск, отправленный до ответа API,
  // делал обычную отправку формы и перезагружал страницу
  wireEvents();
  document.fonts?.ready.then(fitSearchPlaceholders); // Golos шире запасного шрифта

  try {
    // Сессия и каталог — параллельно: цены каталогу открывает cookie, а не
    // ответ /me. Данные пользователя ждут только сессию
    await Promise.all([loadCatalog(), restoreSession().then(pullUserData)]);
  } catch (err) {
    // Без каталога показывать нечего — говорим прямо, а не оставляем пустой экран
    $('#boot-error').hidden = false;
    // Здесь нужна техническая причина, а не переведённая фраза: её пришлют в поддержку
    $('#boot-error-detail').textContent = String(err.detail || err.message || err);
    $('#sections').innerHTML = ''; // скелет обещал загрузку, которой не будет
    console.error('Не удалось загрузить каталог:', err);
    return;
  }

  renderAll();
  $('#sections').removeAttribute('aria-busy');
  checkNotifications();
  primeAssistantHint();
  const restoreProductURL = () => {
    const id = new URL(location.href).searchParams.get('product');
    if (id && byId(id)) openSheet(id, false);
    else if (openProductId) closeSheet(false);
  };
  restoreProductURL();
  window.addEventListener('popstate', restoreProductURL);
  setInterval(() => { if (!document.hidden) checkNotifications(); }, 60000);

  if (!store.read('arzonol:cookies', null)) {
    setTimeout(() => { $('#cookie').hidden = false; }, 900);
  }
}

$('#boot-retry').addEventListener('click', () => location.reload());
boot();
