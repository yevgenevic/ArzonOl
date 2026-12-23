
/* --------------------------------------------------------------------------
   ArzonOL Admin - Multilingual i18n Engine (UZ / RU / EN)
   -------------------------------------------------------------------------- */

const ADMIN_I18N = {
  uz: {
    "demo.notice": "Demo panel: do‘konlar ulanmagan. Ishga tushirish narxlarni yangilamaydi. Haqiqiy API kalitlarni kiritmang.",
    'title': 'Boshqaruv paneli',
    'nav.back': 'Saytga qaytish',
    'tab.integrations': 'Marketpleyslar integratsiyasi & API',
    'tab.analytics': 'Talab va Tahlillar',

    // KPI
    'kpi.platforms': 'Marketpleyslar',
    'kpi.active': 'Faol kanallar',
    'kpi.offers': 'Narx va takliflar',
    'kpi.lastSync': 'Oxirgi Sync',
    'time.never': 'Hech qachon',
    'time.justNow': 'Hozirgina',
    'time.minAgo': 'daq oldin',
    'time.hourAgo': 'soat oldin',
    'time.dayAgo': 'kun oldin',

    // Toolbar
    'section.sources': 'Ulangan narx manbalari',
    'btn.syncAll': 'Barchasini demo ishga tushirish',
    'btn.addPlatform': 'Marketpleys qo‘shish',
    'section.logs': 'Sinxronizatsiya jurnali (Live Logs)',
    'btn.refreshLogs': 'Yangilash',

    // Card
    'card.noSite': 'sayt ko‘rsatilmagan',
    'card.prices': 'Katalogdagi narxlar',
    'card.inStock': 'Mavjud',
    'card.channelType': 'Kanal turi:',
    'card.interval': 'Oraliq:',
    'card.lastSync': 'Oxirgi Sync:',
    'card.every': 'har',
    'card.everyOne': 'har',
    'card.min': 'daq',
    'card.hours': 'soat',
    'card.day': '1 kunda 1 marta',
    'card.active': 'Faol',
    'card.paused': 'To‘xtatilgan',
    'btn.sync': 'Demo',
    'btn.test': 'Test',

    // Table logs
    'th.time': 'Vaqt',
    'th.platform': 'Marketpleys',
    'th.status': 'Holat',
    'th.updated': 'Yangilandi',
    'th.message': 'Xabar',
    'logs.loading': 'Yuklanmoqda…',
    'logs.empty': 'Loglar mavjud emas',
    'logs.success': 'Muvaffaqiyatli',
    'logs.error': 'Xatolik',
    'logs.pricesUnit': 'ta narx',

    // Analytics
    'an.users': 'Foydalanuvchilar',
    'an.tracked': 'Kuzatilayotgan tovarlar',
    'an.withTarget': 'Kutilgan narx bilan',
    'an.searches': 'Qidiruv so‘rovlari',
    'an.views': 'Tovar ko‘rishlari',
    "tab.errors": "Xatolar",
    "err.title": "Xaridorlardagi xatolar",
    "err.last": "Oxirgi marta",
    "err.message": "Xato",
    "err.page": "Sahifa",
    "err.browser": "Brauzer",
    "err.count": "Necha marta",
    "err.resolve": "Tuzatildi",
    "err.resolveAll": "Hammasini tuzatildi deb belgilash",
    "err.confirmAll": "Barcha xatolarni ro‘yxatdan o‘chirasizmi? Takrorlansa, ular yana paydo bo‘ladi.",
    "err.empty": "Xatolar yo‘q. Xaridorlarda hammasi ishlayapti.",
    "err.resolved": "Ro‘yxatdan o‘chirildi",
    "err.notice": "Bir xil xatolar bitta qatorga birlashtiriladi. Manzillar so‘rov parametrlarisiz saqlanadi; foydalanuvchi ma’lumotlari yozilmaydi.",
    "err.first": "birinchi marta",
    'an.clicks30': 'Do‘konga o‘tishlar, 30 kun',
    'an.clicksByShop': 'Do‘konlar bo‘yicha o‘tishlar (30 kun)',
    'an.topClicked': 'Eng ko‘p o‘tilgan tovarlar (30 kun)',
    'an.offers': 'Bazadagi takliflar',
    'an.topQueries': 'Eng ko‘p qidirilgan so‘rovlar',
    'an.topViewed': 'Eng ko‘p ko‘rilgan tovarlar',
    'an.byRegion': 'Foydalanuvchilar hududi',
    'an.wantedTitle': 'Xaridorlar kutayotgan narxlar',
    'an.empty': 'Hozircha bo‘sh',
    'an.now': 'hozir',
    'an.outOfStock': 'mavjud emas',
    'an.waiting': 'kutilmoqda',
    'an.currency': 'so‘m',
    'an.notice': 'Qidiruv so‘rovlari va ko‘rishlar barcha foydalanuvchilar (mehmonlar ham) uchun yoziladi: talab tahlili akkaunt talab qilmaydi.',

    // Modals
    'modal.settingsTitle': 'Marketpleysni sozlash',
    'modal.integrationType': 'Integratsiya turi',
    'modal.apiKey': 'API Kaliti / Bearer Token',
    'modal.apiKeyHint': 'Marketpleys APIsi uchun maxfiy avtorizatsiya kaliti',
    'modal.feedUrl': 'Endpoint URL / Feed URL',
    'modal.feedUrlHint': 'XML/YML/JSON tovarlar katalogi yoki API endpoint havolasi',
    'modal.affiliate': 'Hamkorlik havolasi parametrlari',
    'modal.affiliateHint': 'Do‘konga o‘tish havolasiga qo‘shiladi. {click_id}: o‘tish raqami. Bo‘sh bo‘lsa, utm belgilari qo‘yiladi',
    'modal.interval': 'Avtomatik yangilanish oralig‘i',
    'modal.status': 'Kanal holati',
    'modal.activeOpt': 'Faol (Avto-sinxronizatsiyaga ulangan)',
    'modal.pausedOpt': 'To‘xtatilgan (Pauza)',
    'modal.btnTest': 'Aloqani tekshirish',
    'modal.btnSave': 'Saqlash',

    // Add Modal
    'modal.addTitle': 'Yangi marketpleys / do‘kon qo‘shish',
    'modal.nameLabel': 'Do‘kon / Maydon nomi',
    'modal.namePlaceholder': 'Masalan: Sello Market',
    'modal.idLabel': 'Noyob ID (lotincha)',
    'modal.idPlaceholder': 'sello',
    'modal.idHint': 'Kichik lotin harflari va raqamlar, probellarsiz',
    'modal.colorLabel': 'Brend rangi (HEX)',
    'modal.siteLabel': 'Do‘kon veb-sayti',
    'modal.feedLabel': 'Feed URL / API Endpoint',
    'modal.btnAddSubmit': 'Maydonni ulash',

    // Notifications & Errors
    'toast.syncAllStart': 'Barcha faol manbalarni sinxronlash boshlandi…',
    'toast.syncSuccess': 'muvaffaqiyatli sinxronlandi!',
    'toast.saved': 'Sozlamalar muvaffaqiyatli saqlandi!',
    'toast.added': 'Yangi marketpleys qo‘shildi!',
    'test.testing': 'Aloqa tekshirilmoqda…',
    'test.success': 'Demo tekshiruv yakunlandi.',
    'test.error': 'Ulanishda xatolik:',
    'theme.toDark': 'Tungi mavzu',
    'theme.toLight': 'Kunduzgi mavzu',
    'btn.settings': 'Sozlamalar',
    // Демо-сообщения бэкенда приходят по-русски: показываем их на языке панели
    'logs.demoMessage': 'Demo-ishga tushirish: narxlar yangilanmadi, do‘konga so‘rov yuborilmadi',
    'toast.demoSync': 'Demo-ishga tushirish tugadi. Narxlar va tekshiruv sanalari o‘zgarmadi.',
    'toast.demoSyncAll': 'Demo-ishga tushirish tugadi. Do‘konlar ulanmagan.',
    'test.demo': 'Demo: sozlamalar formati tekshirildi. Do‘konga so‘rov yuborilmadi.',
    'auth.noAccess': 'Kirish cheklangan',
    'auth.noAccessDesc': 'Iltimos, administrator akkauntida (masalan, demo@arzonol.uz) kiring va qaytib keling.'
  },
  ru: {
    "demo.notice": "Демо-панель: магазины не подключены. Запуски не обновляют цены. Не вводите настоящие API-ключи.",
    'title': 'Панель управления',
    'nav.back': 'На витрину',
    'tab.integrations': 'Интеграции и API маркетплейсов',
    'tab.analytics': 'Спрос и Аналитика',

    'kpi.platforms': 'Маркетплейсов',
    'kpi.active': 'Активных каналов',
    'kpi.offers': 'Цен и предложений',
    'kpi.lastSync': 'Последний Sync',
    'time.never': 'Никогда',
    'time.justNow': 'Только что',
    'time.minAgo': 'мин назад',
    'time.hourAgo': 'ч назад',
    'time.dayAgo': 'дн назад',

    'section.sources': 'Подключенные источники цен',
    'btn.syncAll': 'Демо-запуск всех',
    'btn.addPlatform': 'Добавить маркетплейс',
    'section.logs': 'Журнал синхронизаций (Live Logs)',
    'btn.refreshLogs': 'Обновить журнал',

    'card.noSite': 'нет сайта',
    'card.prices': 'Цен в каталоге',
    'card.inStock': 'В наличии',
    'card.channelType': 'Тип канала:',
    'card.interval': 'Интервал:',
    'card.lastSync': 'Последний Sync:',
    'card.every': 'каждые',
    'card.everyOne': 'каждый',
    'card.min': 'мин',
    'card.hours': { one: 'час', few: 'часа', many: 'часов', other: 'часа' },
    'card.day': 'Раз в сутки',
    'card.active': 'Активен',
    'card.paused': 'Пауза',
    'btn.sync': 'Демо',
    'btn.test': 'Тест',

    'th.time': 'Время',
    'th.platform': 'Маркетплейс',
    'th.status': 'Статус',
    'th.updated': 'Обновлено',
    'th.message': 'Сообщение',
    'logs.loading': 'Загрузка…',
    'logs.empty': 'Журнал пока пуст',
    'logs.success': 'Успешно',
    'logs.error': 'Ошибка',
    'logs.pricesUnit': 'цен',

    'an.users': 'Пользователей',
    'an.tracked': 'Отслеживаний цены',
    'an.withTarget': 'С названной ценой',
    'an.searches': 'Поисковых запросов',
    'an.views': 'Просмотров товаров',
    "tab.errors": "Ошибки",
    "err.title": "Ошибки у покупателей",
    "err.last": "Последний раз",
    "err.message": "Ошибка",
    "err.page": "Страница",
    "err.browser": "Браузер",
    "err.count": "Сколько раз",
    "err.resolve": "Исправлено",
    "err.resolveAll": "Отметить все исправленными",
    "err.confirmAll": "Убрать все ошибки из списка? Если они повторятся, появятся снова.",
    "err.empty": "Ошибок нет. У покупателей всё работает.",
    "err.resolved": "Убрано из списка",
    "err.notice": "Одинаковые ошибки склеиваются в одну строку. Адреса хранятся без параметров запроса, данные пользователей не записываются.",
    "err.first": "впервые",
    'an.clicks30': 'Переходов в магазины за 30 дней',
    'an.clicksByShop': 'Переходы по магазинам (30 дней)',
    'an.topClicked': 'Товары с наибольшим числом переходов (30 дней)',
    'an.offers': 'Предложений в базе',
    'an.topQueries': 'Что ищут чаще всего',
    'an.topViewed': 'Самые просматриваемые товары',
    'an.byRegion': 'Пользователи по регионам',
    'an.wantedTitle': 'За какую цену готовы купить',
    'an.empty': 'Пока пусто',
    'an.now': 'сейчас',
    'an.outOfStock': 'нет в наличии',
    'an.waiting': 'ждут',
    'an.currency': 'сум',
    'an.notice': 'Поисковые запросы и просмотры пишутся и для незарегистрированных пользователей: аналитика спроса не требует аккаунта.',

    'modal.settingsTitle': 'Настройка маркетплейса',
    'modal.integrationType': 'Тип интеграции',
    'modal.apiKey': 'API Ключ / Bearer Token',
    'modal.apiKeyHint': 'Секретный ключ авторизации для API маркетплейса',
    'modal.feedUrl': 'Endpoint URL / Feed URL',
    'modal.feedUrlHint': 'Ссылка на XML/YML/JSON фид каталога или API endpoint',
    'modal.affiliate': 'Параметры партнёрской ссылки',
    'modal.affiliateHint': 'Добавляются к ссылке перехода в магазин. {click_id}: номер перехода. Если пусто, ставятся метки utm',
    'modal.interval': 'Интервал обновления (демо-настройка)',
    'modal.status': 'Статус канала',
    'modal.activeOpt': 'Активен в демо-режиме',
    'modal.pausedOpt': 'Приостановлен (Пауза)',
    'modal.btnTest': 'Проверить связь',
    'modal.btnSave': 'Сохранить',

    'modal.addTitle': 'Добавить новый маркетплейс / магазин',
    'modal.nameLabel': 'Название площадки',
    'modal.namePlaceholder': 'Например: Sello Market',
    'modal.idLabel': 'Уникальный ID (латиницей)',
    'modal.idPlaceholder': 'sello',
    'modal.idHint': 'Только строчные латинские буквы и цифры без пробелов',
    'modal.colorLabel': 'Фирменный цвет (HEX)',
    'modal.siteLabel': 'Веб-сайт магазина',
    'modal.feedLabel': 'URL фида / API Endpoint',
    'modal.btnAddSubmit': 'Подключить площадку',

    'toast.syncAllStart': 'Запуск синхронизации всех активных площадок…',
    'toast.syncSuccess': 'успешно синхронизирован!',
    'toast.saved': 'Настройки успешно сохранены!',
    'toast.added': 'Маркетплейс успешно добавлен!',
    'test.testing': 'Проверка соединения…',
    'test.success': 'Демо-проверка завершена.',
    'test.error': 'Ошибка подключения:',
    'theme.toDark': 'Тёмная тема',
    'theme.toLight': 'Светлая тема',
    'btn.settings': 'Настройки',
    // Демо-сообщения бэкенда приходят по-русски: показываем их на языке панели
    'logs.demoMessage': 'Демо-запуск: цены не обновлялись, запрос в магазин не отправлялся',
    'toast.demoSync': 'Демо-запуск завершён. Цены и даты проверки не изменены.',
    'toast.demoSyncAll': 'Демо-запуск завершён. Магазины не подключены.',
    'test.demo': 'Демо: формат настроек проверен. Запрос в магазин не отправлялся.',
    'auth.noAccess': 'Нет доступа',
    'auth.noAccessDesc': 'Войдите на сайте под учётной записью администратора (например, demo@arzonol.uz), затем вернитесь сюда.'
  },
  en: {
    "demo.notice": "Demo panel: no stores are connected. Runs do not update prices. Do not enter real API keys.",
    'title': 'Admin Dashboard',
    'nav.back': 'Back to the store',
    'tab.integrations': 'Marketplace Integrations & API',
    'tab.analytics': 'Demand & Analytics',

    'kpi.platforms': 'Marketplaces',
    'kpi.active': 'Active Channels',
    'kpi.offers': 'Prices & Offers',
    'kpi.lastSync': 'Last Sync',
    'time.never': 'Never',
    'time.justNow': 'Just now',
    'time.minAgo': 'min ago',
    'time.hourAgo': 'hr ago',
    'time.dayAgo': { one: 'day ago', other: 'days ago' },

    'section.sources': 'Connected Price Sources',
    'btn.syncAll': 'Demo run: all',
    'btn.addPlatform': 'Add Marketplace',
    'section.logs': 'Live Sync Logs',
    'btn.refreshLogs': 'Refresh Logs',

    'card.noSite': 'no website',
    'card.prices': 'Catalog Prices',
    'card.inStock': 'In Stock',
    'card.channelType': 'Channel Type:',
    'card.interval': 'Interval:',
    'card.lastSync': 'Last Sync:',
    'card.every': 'every',
    'card.everyOne': 'every',
    'card.min': 'min',
    'card.hours': { one: 'hour', other: 'hours' },
    'card.day': 'Once a day',
    'card.active': 'Active',
    'card.paused': 'Paused',
    'btn.sync': 'Demo',
    'btn.test': 'Test',

    'th.time': 'Time',
    'th.platform': 'Marketplace',
    'th.status': 'Status',
    'th.updated': 'Updated',
    'th.message': 'Message',
    'logs.loading': 'Loading…',
    'logs.empty': 'No sync logs yet',
    'logs.success': 'Success',
    'logs.error': 'Error',
    'logs.pricesUnit': 'offers',

    'an.users': 'Users',
    'an.tracked': 'Price Trackers',
    'an.withTarget': 'With Target Price',
    'an.searches': 'Search Queries',
    'an.views': 'Product Views',
    "tab.errors": "Errors",
    "err.title": "Errors in shoppers' browsers",
    "err.last": "Last seen",
    "err.message": "Error",
    "err.page": "Page",
    "err.browser": "Browser",
    "err.count": "Times",
    "err.resolve": "Fixed",
    "err.resolveAll": "Mark all as fixed",
    "err.confirmAll": "Remove all errors from the list? They will come back if they happen again.",
    "err.empty": "No errors. Everything works for shoppers.",
    "err.resolved": "Removed from the list",
    "err.notice": "Identical errors are grouped into one row. Addresses are stored without query parameters; no user data is recorded.",
    "err.first": "first seen",
    'an.clicks30': 'Shop clicks, 30 days',
    'an.clicksByShop': 'Clicks by shop (30 days)',
    'an.topClicked': 'Most clicked products (30 days)',
    'an.offers': 'Database Offers',
    'an.topQueries': 'Top Search Queries',
    'an.topViewed': 'Most Viewed Products',
    'an.byRegion': 'Users by Region',
    'an.wantedTitle': 'Target Prices Demanded',
    'an.empty': 'Nothing yet',
    'an.now': 'now',
    'an.outOfStock': 'out of stock',
    'an.waiting': 'target',
    'an.currency': 'UZS',
    'an.notice': 'Search queries and views are recorded for guest visitors as well: demand analytics does not require an account.',

    'modal.settingsTitle': 'Configure Marketplace',
    'modal.integrationType': 'Integration Type',
    'modal.apiKey': 'API Key / Bearer Token',
    'modal.apiKeyHint': 'Secret authorization token for marketplace API',
    'modal.feedUrl': 'Endpoint URL / Feed URL',
    'modal.feedUrlHint': 'XML/YML/JSON product feed or API endpoint URL',
    'modal.affiliate': 'Affiliate link parameters',
    'modal.affiliateHint': 'Added to the link to the shop. {click_id} is the click number. Empty means utm tags',
    'modal.interval': 'Sync interval (demo setting)',
    'modal.status': 'Channel Status',
    'modal.activeOpt': 'Active in demo mode',
    'modal.pausedOpt': 'Paused',
    'modal.btnTest': 'Test Connection',
    'modal.btnSave': 'Save',

    'modal.addTitle': 'Add New Marketplace / Store',
    'modal.nameLabel': 'Marketplace / Store Name',
    'modal.namePlaceholder': 'e.g. Sello Market',
    'modal.idLabel': 'Unique ID (latin lowercase)',
    'modal.idPlaceholder': 'sello',
    'modal.idHint': 'Lowercase latin letters and digits only, no spaces',
    'modal.colorLabel': 'Brand Color (HEX)',
    'modal.siteLabel': 'Store Website URL',
    'modal.feedLabel': 'Feed URL / API Endpoint',
    'modal.btnAddSubmit': 'Connect Marketplace',

    'toast.syncAllStart': 'Starting sync for all active channels…',
    'toast.syncSuccess': 'synced successfully!',
    'toast.saved': 'Settings saved successfully!',
    'toast.added': 'Marketplace added successfully!',
    'test.testing': 'Testing connection…',
    'test.success': 'Demo validation complete.',
    'test.error': 'Connection failed:',
    'theme.toDark': 'Dark theme',
    'theme.toLight': 'Light theme',
    'btn.settings': 'Settings',
    // Демо-сообщения бэкенда приходят по-русски: показываем их на языке панели
    'logs.demoMessage': 'Demo run: prices were not updated, no request was sent to the shop',
    'toast.demoSync': 'Demo run finished. Prices and check dates are unchanged.',
    'toast.demoSyncAll': 'Demo run finished. No shops are connected.',
    'test.demo': 'Demo: the settings format was checked. No request was sent to the shop.',
    'auth.noAccess': 'Access Restricted',
    'auth.noAccessDesc': 'Please log in on the website with an administrator account (e.g., demo@arzonol.uz), then return here.'
  }
};

let ADMIN_LANG = localStorage.getItem('arzonol:lang') || 'uz';
if (!ADMIN_I18N[ADMIN_LANG]) ADMIN_LANG = 'uz';

const t = (k) => ADMIN_I18N[ADMIN_LANG]?.[k] || ADMIN_I18N['uz']?.[k] || k;
const fmt = n => Number(n || 0).toLocaleString('ru-RU');
const esc = value => String(value ?? '').replace(/[&<>'"]/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[c]);

/* Форма слова для числа: «каждые 2 часа», «5 часов», «1 day ago».
   Значение — строка (одна форма) или объект с категориями Intl.PluralRules */
const adminPluralRules = {};
const pl = (key, n) => {
  const forms = t(key);
  if (typeof forms === 'string') return forms;
  adminPluralRules[ADMIN_LANG] ??= new Intl.PluralRules(ADMIN_LANG);
  return forms[adminPluralRules[ADMIN_LANG].select(n)] ?? forms.other;
};

/* Названия товаров и регионов приходят словарём { ru, uz, en } */
const trField = field => (field && typeof field === 'object' ? field[ADMIN_LANG] ?? field.ru : field);

/* Текст ошибки API. На 422 FastAPI отдаёт detail массивом — раньше в тосте было «[object Object]» */
const errorText = (data, status) => (typeof data?.detail === 'string' ? data.detail
  : Array.isArray(data?.detail) ? data.detail.map(e => e.msg).join('; ') : `HTTP ${status}`);

let currentIntegrations = [];

function applyLanguage(lang) {
  ADMIN_LANG = lang;
  localStorage.setItem('arzonol:lang', lang);
  document.documentElement.lang = lang;
  document.title = `${t('title')} | ArzonOL`;
  renderThemeToggle();

  // Update switcher buttons
  document.querySelectorAll('.admin-lang-btn').forEach(btn => {
    btn.classList.toggle('is-active', btn.dataset.adminLang === lang);
  });

  // Update static texts
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    el.textContent = t(key);
  });

  // Интервалы в окне настроек — тем же текстом, что в реестре
  document.querySelectorAll('#form-interval option').forEach(option => {
    option.textContent = formatInterval(option.value);
  });

  // Вкладку перезагружаем целиком: счётчики, реестр и журнал тоже пишутся на языке панели
  const current = document.querySelector('.admin-tab.is-active')?.dataset.tab || 'integrations';
  TAB_LOADERS[current]();
}

// Language switcher clicks
document.querySelectorAll('.admin-lang-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    applyLanguage(btn.dataset.adminLang);
  });
});

// Новый тост продлевает показ: раньше таймер первого прятал второй раньше срока
let toastTimer = 0;

function toast(msg) {
  const el = document.getElementById('admin-toast');
  el.textContent = msg;
  el.classList.add('is-open');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-open'), 3200);
}

function authHeaders() { return { 'Content-Type': 'application/json' }; }

function timeAgo(dateStr) {
  if (!dateStr) return t('time.never');
  const diff = Math.floor((Date.now() - new Date(dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T') + 'Z').getTime()) / 1000);
  if (diff < 60) return t('time.justNow');
  if (diff < 3600) return `${Math.floor(diff / 60)} ${t('time.minAgo')}`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} ${t('time.hourAgo')}`;
  const days = Math.floor(diff / 86400);
  return `${days} ${pl('time.dayAgo', days)}`;
}

function formatInterval(mins) {
  const m = Number(mins) || 60;
  if (m === 1440) return t('card.day');
  if (m >= 60) {
    const hrs = Math.round(m / 60);
    // «каждый час», а не «каждые 1 час»; дальше «каждые 2 часа», «каждые 6 часов»
    return hrs === 1
      ? `${t('card.everyOne')} ${pl('card.hours', 1)}`
      : `${t('card.every')} ${hrs} ${pl('card.hours', hrs)}`;
  }
  return `${t('card.every')} ${m} ${t('card.min')}`;
}

/* Tabs: каждая вкладка — свой <main id="tab-…-content"> и своя загрузка */
const TAB_LOADERS = { integrations: () => loadIntegrations(), analytics: () => loadAnalytics(), errors: () => loadErrors() };
document.querySelectorAll('.admin-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('is-active'));
    tab.classList.add('is-active');
    for (const name of Object.keys(TAB_LOADERS)) {
      document.getElementById(`tab-${name}-content`).hidden = name !== tab.dataset.tab;
    }
    TAB_LOADERS[tab.dataset.tab]();
  });
});

// Подпись колонки без двоеточия: на телефоне строка реестра читается как «подпись значение»
const cellLabel = key => t(key).replace(/:$/, '');

// Значок магазина тот же, что на витрине. Площадку без значка рисуем буквой на её цвете
const SHOP_ICONS = new Set(['uzum', 'olcha', 'texnomart', 'mediapark', 'asaxiy', 'idea', 'elmakon', 'zoodmall']);
const shopMark = (id, name, color, size = '') => SHOP_ICONS.has(id)
  ? `<img class="marketplace-card__avatar ${size}" src="/assets/img/logos/${id}.webp" alt="" width="32" height="32">`
  : `<span class="marketplace-card__avatar ${size}" style="--shop: ${esc(color || '')}" aria-hidden="true">${esc(firstGrapheme(name || id))}</span>`;

function renderIntegrationCards(platforms) {
  // Реестр магазинов: одна строка на магазин. Кнопки — те же data-sync / data-test / data-settings
  const grid = document.getElementById('marketplaces-grid');
  if (!platforms.length) {
    grid.innerHTML = `<p class="cell-empty">${t('logs.empty')}</p>`;
    return;
  }
  const rows = platforms.map(p => {
    const typeLabel = p.integration_type === 'api' ? 'REST API' : (p.integration_type === 'feed' ? 'XML Feed' : 'Scraper');
    const isPaused = p.status === 'paused';
    const statusLabel = isPaused ? t('card.paused') : t('card.active');
    const statusClass = isPaused ? 'badge-status--paused' : 'badge-status--active';
    const site = p.site_url
      ? `<a class="shop__site" href="${esc(safeURL(p.site_url))}" target="_blank" rel="noopener">${esc(p.site_url.replace(/^https?:\/\//, ''))}</a>`
      : `<span class="shop__site">${t('card.noSite')}</span>`;
    return `
      <tr class="marketplace-card">
        <th scope="row">
          <span class="shop">
            ${shopMark(p.id, p.name, p.color)}
            <span class="shop__text">
              <span class="marketplace-card__title">${esc(p.name)}</span>
              ${site}
            </span>
          </span>
        </th>
        <td><span class="badge-status ${statusClass}">${statusLabel}</span></td>
        <td data-label="${esc(cellLabel('card.prices'))}" class="num">${fmt(p.offers_count)}</td>
        <td data-label="${esc(cellLabel('card.inStock'))}" class="num">${fmt(p.in_stock_count)}</td>
        <td data-label="${esc(cellLabel('card.channelType'))}">${typeLabel}</td>
        <td data-label="${esc(cellLabel('card.interval'))}">${formatInterval(p.sync_interval)}</td>
        <td data-label="${esc(cellLabel('card.lastSync'))}">${timeAgo(p.last_sync_at)}</td>
        <td class="ledger__actions">
          <button class="btn-admin btn-admin--secondary btn-admin--sm" type="button" data-sync="${esc(p.id)}">${t('btn.sync')}</button>
          <button class="btn-admin btn-admin--secondary btn-admin--sm" type="button" data-test="${esc(p.id)}">${t('btn.test')}</button>
          <button class="btn-admin btn-admin--secondary btn-admin--sm" type="button" data-settings="${esc(p.id)}">${t('btn.settings')}</button>
        </td>
      </tr>`;
  }).join('');
  grid.innerHTML = `
    <table class="logs-table ledger">
      <thead>
        <tr>
          <th scope="col">${t('th.platform')}</th>
          <th scope="col">${t('th.status')}</th>
          <th scope="col" class="num">${t('card.prices')}</th>
          <th scope="col" class="num">${t('card.inStock')}</th>
          <th scope="col">${cellLabel('card.channelType')}</th>
          <th scope="col">${cellLabel('card.interval')}</th>
          <th scope="col">${cellLabel('card.lastSync')}</th>
          <th scope="col"><span class="visually-hidden">${t('btn.settings')}</span></th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}

/* Load Integrations */
async function loadIntegrations() {
  try {
    const res = await fetch('/api/admin/integrations', { headers: authHeaders() });
    if (res.status === 401 || res.status === 403) {
      showNoAccess();
      return;
    }
    const data = await res.json();
    if (!res.ok) throw new Error(errorText(data, res.status));
    currentIntegrations = data.platforms || [];

    // Summary
    document.getElementById('kpi-total-platforms').textContent = data.summary.total_platforms;
    document.getElementById('kpi-active-platforms').textContent = data.summary.active_platforms;
    document.getElementById('kpi-total-offers').textContent = fmt(data.summary.total_offers);
    document.getElementById('kpi-last-sync').textContent = timeAgo(data.summary.last_sync);

    // Cards
    renderIntegrationCards(currentIntegrations);

    // Logs
    renderLogs(data.logs);
  } catch (err) {
    console.error('Integratsiyalarni yuklashda xatolik:', err);
  }
}

function renderLogs(logs) {
  const tbody = document.getElementById('logs-tbody');
  if (!logs || !logs.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="cell-empty">${t('logs.empty')}</td></tr>`;
    return;
  }
  tbody.innerHTML = logs.map(l => `
    <tr>
      <td class="cell-muted cell-nowrap">${esc(l.created_at)}</td>
      <td>
        <span class="shop shop--inline">
          ${shopMark(l.platform_id, l.platform_name, l.platform_color, 'marketplace-card__avatar--xs')}
          <span class="marketplace-card__title">${esc(l.platform_name || l.platform_id)}</span>
        </span>
      </td>
      <td>
        <span class="badge-status ${l.status === 'error' ? 'badge-status--error' : 'badge-status--active'}">
          ${l.status === 'demo' ? t('btn.sync') : l.status === 'success' ? t('logs.success') : t('logs.error')}
        </span>
      </td>
      <td><strong>${fmt(l.items_updated)}</strong> ${t('logs.pricesUnit')}</td>
      <td class="cell-muted cell-clip" title="${esc(l.status === 'demo' ? t('logs.demoMessage') : l.message)}">
        ${esc(l.status === 'demo' ? t('logs.demoMessage') : l.message)}
      </td>
    </tr>
  `).join('');
}

/* Actions */
async function syncOne(platformId, btn) {
  const original = btn.innerHTML;
  btn.innerHTML = '<span class="spinner is-spinning" aria-hidden="true"></span>';
  btn.disabled = true;

  try {
    const res = await fetch(`/api/admin/integrations/sync/${platformId}`, {
      method: 'POST',
      headers: authHeaders(),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(errorText(data, res.status));
    toast(`${data.demo ? t('toast.demoSync') : data.message || t('toast.syncSuccess')}`);
    await loadIntegrations();
  } catch (err) {
    toast(`${err.message}`);
  } finally {
    btn.innerHTML = original;
    btn.disabled = false;
  }
}

document.getElementById('btn-sync-all').addEventListener('click', async function() {
  const icon = document.getElementById('sync-all-icon');
  icon.classList.add('is-spinning');
  this.disabled = true;
  toast(t('toast.syncAllStart'));

  try {
    const res = await fetch('/api/admin/integrations/sync-all', {
      method: 'POST',
      headers: authHeaders(),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(errorText(data, res.status));
    toast(`${data.demo ? t('toast.demoSyncAll') : data.message || t('toast.syncSuccess')}`);
    await loadIntegrations();
  } catch (err) {
    toast(`${err.message}`);
  } finally {
    icon.classList.remove('is-spinning');
    this.disabled = false;
  }
});

document.getElementById('btn-refresh-logs').addEventListener('click', loadIntegrations);

/* Settings Modal */
function openSettings(platformId) {
  const p = currentIntegrations.find(x => x.id === platformId);
  if (!p) return;

  document.getElementById('form-platform-id').value = p.id;
  document.getElementById('modal-platform-name').textContent = `${t('modal.settingsTitle')}: «${p.name}»`;
  document.getElementById('modal-brand-avatar').innerHTML = shopMark(p.id, p.name, p.color);

  document.getElementById('form-api-key').value = '';
  document.getElementById('form-api-key').placeholder = p.has_api_key ? '•••••••• (leave blank to keep)' : '';
  document.getElementById('form-feed-url').value = p.feed_url || '';
  document.getElementById('form-affiliate').value = p.affiliate_params || '';
  document.getElementById('form-interval').value = String(p.sync_interval || 60);
  document.getElementById('form-status').value = p.status || 'active';

  // Radio selection
  const type = p.integration_type || 'api';
  document.querySelectorAll('input[name="integration_type"]').forEach(r => {
    r.checked = r.value === type;
    r.closest('.type-radio').classList.toggle('is-selected', r.value === type);
  });

  document.getElementById('modal-test-result').className = 'test-result-box';
  document.getElementById('modal-test-result').style.display = 'none';

  document.getElementById('settings-modal').hidden = false;
}

document.querySelectorAll('input[name="integration_type"]').forEach(radio => {
  radio.addEventListener('change', () => {
    document.querySelectorAll('.type-radio').forEach(r => r.classList.remove('is-selected'));
    radio.closest('.type-radio').classList.add('is-selected');
  });
});

document.getElementById('btn-test-connection').addEventListener('click', async () => {
  const platformId = document.getElementById('form-platform-id').value;
  const apiKey = document.getElementById('form-api-key').value;
  const feedUrl = document.getElementById('form-feed-url').value;
  const type = document.querySelector('input[name="integration_type"]:checked')?.value || 'api';
  const resBox = document.getElementById('modal-test-result');

  resBox.style.display = 'block';
  resBox.className = 'test-result-box';
  resBox.textContent = t('test.testing');

  try {
    const res = await fetch('/api/admin/integrations/test', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ platform_id: platformId, api_key: apiKey, feed_url: feedUrl, integration_type: type })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(errorText(data, res.status));
    if (data.success) {
      resBox.className = 'test-result-box is-success';
      resBox.textContent = `${t('test.success')} ${data.demo ? t('test.demo') : data.message || ''}`;
    } else {
      resBox.className = 'test-result-box is-error';
      resBox.textContent = `${t('test.error')} ${data.message || ''}`;
    }
  } catch (err) {
    resBox.className = 'test-result-box is-error';
    resBox.textContent = `${t('test.error')} ${err.message}`;
  }
});

async function testOne(platformId) {
  const p = currentIntegrations.find(x => x.id === platformId);
  if (!p) return;
  toast(t('test.testing'));
  try {
    const res = await fetch('/api/admin/integrations/test', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        platform_id: p.id,
        api_key: '',
        feed_url: p.feed_url,
        integration_type: p.integration_type
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(errorText(data, res.status));
    toast(data.success ? `${data.demo ? t('test.demo') : data.message}` : `${t('test.error')} ${data.message}`);
  } catch (err) {
    toast(`${t('test.error')} ${err.message}`);
  }
}

document.getElementById('settings-form').addEventListener('submit', async e => {
  e.preventDefault();
  const platformId = document.getElementById('form-platform-id').value;
  const apiKey = document.getElementById('form-api-key').value;
  const feedUrl = document.getElementById('form-feed-url').value;
  const type = document.querySelector('input[name="integration_type"]:checked')?.value || 'api';
  const interval = parseInt(document.getElementById('form-interval').value, 10);
  const status = document.getElementById('form-status').value;

  try {
    const res = await fetch('/api/admin/integrations/save', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        platform_id: platformId,
        api_key: apiKey,
        feed_url: feedUrl,
        integration_type: type,
        sync_interval: interval,
        status: status,
        affiliate_params: document.getElementById('form-affiliate').value.trim()
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(errorText(data, res.status));
    toast('' + t('toast.saved'));
    document.getElementById('settings-modal').hidden = true;
    await loadIntegrations();
  } catch (err) {
    toast('' + err.message);
  }
});

/* Add Platform */
document.getElementById('btn-add-platform').addEventListener('click', () => {
  document.getElementById('add-platform-modal').hidden = false;
});

document.getElementById('new-platform-color-picker').addEventListener('input', e => {
  document.getElementById('new-platform-color').value = e.target.value;
});

document.getElementById('add-platform-form').addEventListener('submit', async e => {
  e.preventDefault();
  const name = document.getElementById('new-platform-name').value;
  const id = document.getElementById('new-platform-id').value;
  const color = document.getElementById('new-platform-color').value;
  const siteUrl = document.getElementById('new-platform-site').value;
  const type = document.getElementById('new-platform-type').value;
  const feedUrl = document.getElementById('new-platform-feed').value;

  try {
    const res = await fetch('/api/admin/platforms/create', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        id: id,
        name: name,
        color: color,
        site_url: siteUrl,
        integration_type: type,
        feed_url: feedUrl,
        api_key: ''
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(errorText(data, res.status));
    toast('' + t('toast.added'));
    document.getElementById('add-platform-modal').hidden = true;
    document.getElementById('add-platform-form').reset();
    await loadIntegrations();
  } catch (err) {
    toast('' + err.message);
  }
});

document.querySelectorAll('[data-close-modal]').forEach(b => {
  b.addEventListener('click', () => {
    document.getElementById('settings-modal').hidden = true;
    document.getElementById('add-platform-modal').hidden = true;
  });
});

/* Load Analytics */
async function loadAnalytics() {
  try {
    const res = await fetch('/api/stats/full', { headers: authHeaders() });
    if (res.status === 401 || res.status === 403) {
      showNoAccess();
      return;
    }
    const d = await res.json();

    document.getElementById('analytics-tiles').innerHTML =
        tile(d.clicks30, t('an.clicks30'))
      + tile(d.users, t('an.users'))
      + tile(d.tracked, t('an.tracked'))
      + tile(d.withTarget, t('an.withTarget'))
      + tile(d.searches, t('an.searches'))
      + tile(d.views, t('an.views'))
      + tile(d.offers, t('an.offers'));

    const byShop = d.clicksByPlatform.map(r => ({ label: r.platform, count: r.count }));
    const topC = d.topClicked.map(p => ({ label: trField(p.title), count: p.clicks }));
    const topQ = d.topQueries.map(q => ({ label: q.query, count: q.count }));
    const topV = d.topViewed.map(p => ({ label: trField(p.title), count: p.views }));
    const reg  = d.byRegion.map(r => ({ label: trField(r.region), count: r.count }));

    const wanted = d.mostWanted.length
      ? d.mostWanted.map(p => `
          <div class="list-row">
            <img src="${esc(p.image)}" alt="" loading="lazy">
            <div class="list-row__main">
              <div class="list-row__name list-row__name--wrap">${esc(trField(p.title))}</div>
              <div class="list-row__meta">${esc(p.brand)}</div>
              <div class="list-row__prices">
                <span class="list-row__meta">${p.current == null ? t('an.outOfStock') : `${t('an.now')}: ${fmt(p.current)} ${t('an.currency')}`}</span>
                <span class="list-row__value">${t('an.waiting')}: ${fmt(p.avgTarget)} ${t('an.currency')}</span>
              </div>
            </div>
          </div>`).join('')
      : `<p class="list-row__meta">${t('an.empty')}</p>`;

    // Заполненные панели первыми: пустые не оставляют дыру в начале вкладки
    const panels = [
      [byShop.length, barPanel(t('an.clicksByShop'), byShop, Math.max(1, ...byShop.map(x => x.count)))],
      [topC.length, barPanel(t('an.topClicked'), topC, Math.max(1, ...topC.map(x => x.count)))],
      [topQ.length, barPanel(t('an.topQueries'), topQ, Math.max(1, ...topQ.map(x => x.count)))],
      [topV.length, barPanel(t('an.topViewed'), topV, Math.max(1, ...topV.map(x => x.count)))],
      [reg.length, barPanel(t('an.byRegion'), reg, Math.max(1, ...reg.map(x => x.count)))],
      [d.mostWanted.length, `<div class="panel${d.mostWanted.length ? '' : ' panel--empty'}"><h2 class="panel__title">${t('an.wantedTitle')}</h2>${wanted}</div>`],
    ];
    document.getElementById('analytics-panels').innerHTML =
      panels.filter(([n]) => n).concat(panels.filter(([n]) => !n)).map(([, html]) => html).join('');
  } catch (err) {
    console.error('Analytics yuklashda xatolik:', err);
  }
}

const tile = (value, label) =>
  `<div class="tile-stat"><div class="tile-stat__value">${fmt(value)}</div><div class="tile-stat__label">${esc(label)}</div></div>`;

function barPanel(title, rows, max) {
  const body = rows.length ? rows.map(r => `
    <div class="bar-row">
      <span class="bar-row__label">${esc(r.label)}</span>
      <span class="bar-row__count">${fmt(r.count)}</span>
      <span class="bar"><span style="width:${Math.round((r.count / max) * 100)}%"></span></span>
    </div>`).join('') : `<p class="list-row__meta">${t('an.empty')}</p>`;
  return `<div class="panel${rows.length ? '' : ' panel--empty'}"><h2 class="panel__title">${esc(title)}</h2>${body}</div>`;
}

/* Errors: сбои скриптов у покупателей */
async function loadErrors() {
  try {
    const res = await fetch('/api/admin/errors', { headers: authHeaders() });
    if (res.status === 401 || res.status === 403) {
      showNoAccess();
      return;
    }
    renderErrors((await res.json()).errors);
  } catch (err) {
    console.error('Errors load failed:', err);
  }
}

function renderErrors(errors) {
  const tbody = document.getElementById('errors-tbody');
  document.getElementById('btn-clear-errors').disabled = !errors.length;
  if (!errors.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="cell-empty">${esc(t('err.empty'))}</td></tr>`;
    return;
  }
  tbody.innerHTML = errors.map(e => `
    <tr>
      <td class="cell-muted cell-nowrap">
        ${esc(timeAgo(e.last_seen))}<br><span title="${esc(e.first_seen)}">${esc(t('err.first'))}: ${esc(timeAgo(e.first_seen))}</span>
      </td>
      <td class="err">
        <details>
          <summary class="err__message">${esc(e.message)}</summary>
          <div class="err__source">${esc(e.source)}</div>
          <pre class="err__stack">${esc(e.stack)}</pre>
        </details>
      </td>
      <td class="cell-wrap">${esc(e.page)}</td>
      <td class="cell-nowrap">${esc(String(e.browser || '').replace(' · ', ', '))}</td>
      <td class="num"><strong>${fmt(e.count)}</strong></td>
      <td><button class="btn-admin btn-admin--secondary btn-admin--sm" type="button" data-resolve-error="${Number(e.id)}">${esc(t('err.resolve'))}</button></td>
    </tr>
  `).join('');
}

async function resolveErrors(id) {
  const res = await fetch(id ? `/api/admin/errors/${id}` : '/api/admin/errors', { method: 'DELETE', headers: authHeaders() });
  if (!res.ok) {
    toast(errorText(await res.json().catch(() => null), res.status));
    return;
  }
  toast(t('err.resolved'));
  loadErrors();
}

document.getElementById('btn-refresh-errors').addEventListener('click', () => loadErrors());
document.getElementById('btn-clear-errors').addEventListener('click', () => {
  if (confirm(t('err.confirmAll'))) resolveErrors(null);
});

function showNoAccess() {
  document.querySelector('.admin-layout').innerHTML =
    `<div class="admin-head"><h1 class="admin-title">${t('auth.noAccess')}</h1>`
    + `<a class="admin-btn-back" href="/">${t('nav.back')}</a></div>`
    + `<p class="admin-note">${t('auth.noAccessDesc')}</p>`;
}

/* Тема: тот же ключ, что у витрины, так что выбор общий. theme-init.js уже
   поставил data-theme до отрисовки; кнопка подписана тем, куда переключит */
function currentTheme() {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}
function renderThemeToggle() {
  const btn = document.getElementById('admin-theme-toggle');
  if (btn) btn.textContent = t(currentTheme() === 'dark' ? 'theme.toLight' : 'theme.toDark');
}
document.getElementById('admin-theme-toggle').addEventListener('click', () => {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem('arzonol:theme-choice', JSON.stringify(next)); } catch (e) { /* без хранилища тема живёт до перезагрузки */ }
  renderThemeToggle();
});

// Initial Boot with selected language
applyLanguage(ADMIN_LANG); // она же загружает первую вкладку

// Delegated controls are compatible with a strict script CSP.
document.addEventListener('click', event => {
  const resolve = event.target.closest('[data-resolve-error]');
  if (resolve) {
    resolveErrors(Number(resolve.dataset.resolveError));
    return;
  }
  const button = event.target.closest('[data-sync], [data-test], [data-settings]');
  if (!button) return;
  if (button.dataset.sync) syncOne(button.dataset.sync, button);
  else if (button.dataset.test) testOne(button.dataset.test);
  else openSettings(button.dataset.settings);
});
