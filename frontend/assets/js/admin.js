
/* --------------------------------------------------------------------------
   ArzonOL Admin - Multilingual i18n Engine (UZ / RU / EN)
   -------------------------------------------------------------------------- */

const ADMIN_I18N = {
  uz: {
    "demo.notice": "Demo panel: do‘konlar ulanmagan. Ishga tushirish narxlarni yangilamaydi. Haqiqiy API kalitlarni kiritmang.",
    'title': 'Boshqaruv paneli',
    'nav.back': 'Saytga qaytish',
    'tab.integrations': 'Do‘konlar',
    'tab.analytics': 'Talab va tahlil',

    // KPI
    'kpi.platforms': 'Ro‘yxatdagi do‘konlar',
    'kpi.active': 'Ulangan do‘konlar',
    'kpi.offers': 'Katalogdagi narxlar',
    'kpi.lastSync': 'Narxlar oxirgi yangilangan',
    'time.never': 'Hali yo‘q',
    'time.justNow': 'Hozirgina',
    'time.minAgo': 'daq oldin',
    'time.hourAgo': 'soat oldin',
    'time.dayAgo': 'kun oldin',

    // Toolbar
    'section.sources': 'Narx manbalari',
    'btn.syncAll': 'Barchasini demo ishga tushirish',
    'btn.addPlatform': 'Do‘kon qo‘shish',
    'section.logs': 'Yangilanishlar jurnali',
    'btn.refreshLogs': 'Yangilash',

    // Card
    'card.prices': 'Katalogdagi narxlar',
    'card.inStock': 'Mavjud',
    'card.channelType': 'Narxlar manbai:',
    'card.interval': 'Qanchalik tez-tez:',
    'card.lastSync': 'Yangilangan:',
    'card.every': 'har',
    'card.everyOne': 'har',
    'card.min': 'daq',
    'card.hours': 'soat',
    'card.day': '1 kunda 1 marta',
    'card.paused': 'To‘xtatilgan',
    'btn.sync': 'Demo',
    'btn.test': 'Tekshirish',

    // Table logs
    'th.time': 'Vaqt',
    'th.platform': 'Do‘kon',
    'th.status': 'Holat',
    'th.updated': 'Yangilandi',
    'th.message': 'Xabar',
    'logs.loading': 'Yuklanmoqda…',
    'logs.empty': 'Jurnal hozircha bo‘sh',
    'logs.success': 'Muvaffaqiyatli',
    'logs.error': 'Xatolik',
    'logs.pricesUnit': 'ta narx',

    // Analytics
    'an.tracked': 'Yangi kuzatuvlar',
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
    'an.clicksByShop': 'Qaysi do‘konlarga o‘tishadi',
    'an.topClicked': 'Qaysi tovarlar uchun o‘tishadi',
    'an.topQueries': 'Nima qidirishadi',
    'an.topViewed': 'Nimani ko‘rishadi',
    'an.byRegion': 'Xaridorlar qayerdan',
    'an.wantedTitle': 'Qaysi narxda sotib olishga tayyor',
    'an.empty': 'Hozircha bo‘sh',
    'an.now': 'hozir',
    'an.outOfStock': 'mavjud emas',
    'an.waiting': 'kutishadi',
    'an.currency': 'so‘m',
    'an.notice': 'Ko‘rish va qidiruvlar hamma uchun, mehmonlar uchun ham hisoblanadi.',

    // Modals
    'card.connected': 'Ulangan',
    'card.notConnected': 'Ulanmagan',
    'type.api': 'Do‘kon API',
    'type.feed': 'Narxlar fayli',
    'type.scraper': 'Saytdan yig‘ish',
    'modal.apiKeyKeep': '•••••••• o‘zgartirmaslik uchun bo‘sh qoldiring',
    'an.title': 'Talab',
    'an.period': 'Davr',
    'an.p30': '30 kun',
    'an.p90': '90 kun',
    'an.p364': 'Yil',
    'an.vs30': 'oldingi 30 kunga nisbatan',
    'an.vs90': 'oldingi 90 kunga nisbatan',
    'an.vs364': 'o‘tgan yilga nisbatan',
    'an.clicks': 'Do‘konlarga o‘tishlar',
    'an.activity': 'Ko‘rishlar va qidiruvlar',
    'an.asTable': 'Jadval ko‘rinishida',
    'an.date': 'Sana',
    'an.funnel': 'Xaridor yo‘li',
    'an.funnelSub': 'Kirgan xaridorlar, har bir qadam oldingisining qismi',
    'an.fViewed': 'Tovarlarni ko‘rgan',
    'an.fTracking': 'Narxni kuzatadi',
    'an.fPriced': 'O‘z narxini aytgan',
    'an.fWent': 'Do‘konga o‘tgan',
    'an.people': 'Kishi',
    'an.ofFirst': 'Boshidan',
    'an.ofPrevious': 'Oldingi qadamdan',
    'an.quality': 'Talab sifati',
    'an.qFound': 'Qidiruv tovar topdi',
    'an.qPriced': 'Narxi aytilgan kuzatuvlar',
    'an.qMembers': 'Kirganlar ko‘rishlari',
    'an.of': '/',
    'an.notFound': 'Qidirishdi, topishmadi',
    'an.byRegionSub': 'butun davr',
    'an.regionPeople': 'Xaridorlar',
    'an.share': 'Ulushi',
    'an.times': 'Marta',
    'an.wantedSub': 'xaridorlar aytgan o‘rtacha narx',
    'an.heat': 'Qachon kirishadi',
    'an.heatSub': 'ko‘rish va qidiruvlar soatlar bo‘yicha, Toshkent vaqti',
    'an.heatPeak': 'Eng ko‘p',
    'an.actions': 'Ko‘rish va qidiruvlar',
    'an.less': 'kamroq',
    'an.more': 'ko‘proq',
    'an.noData': 'Bu davr uchun hali ma’lumot yo‘q',
    'an.weekdays': ['Du', 'Se', 'Cho', 'Pa', 'Ju', 'Sha', 'Yak'],
    'an.weekdaysFull': ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'],
    'modal.settingsTitle': 'Do‘kon sozlamalari',
    'modal.integrationType': 'Narxlar qayerdan olinadi',
    'modal.apiKey': 'Kirish kaliti (API)',
    'modal.apiKeyHint': 'Do‘kon beradigan maxfiy kalit',
    'modal.feedUrl': 'Narxlar havolasi',
    'modal.feedUrlHint': 'Tovarlar yozilgan XML, YML yoki JSON fayl yoki API manzili',
    'modal.affiliate': 'Hamkorlik havolasi parametrlari',
    'modal.affiliateHint': 'Do‘konga o‘tish havolasiga qo‘shiladi. {click_id}: o‘tish raqami. Bo‘sh bo‘lsa, utm belgilari qo‘yiladi',
    'modal.interval': 'Qanchalik tez-tez yangilansin (hozircha faqat sozlama)',
    'modal.status': 'Holati',
    'modal.activeOpt': 'Yoqilgan',
    'modal.pausedOpt': 'To‘xtatilgan',
    'modal.btnTest': 'Aloqani tekshirish',
    'modal.btnSave': 'Saqlash',

    // Add Modal
    'modal.addTitle': 'Yangi do‘kon',
    'modal.nameLabel': 'Do‘kon nomi',
    'modal.namePlaceholder': 'Masalan: Sello Market',
    'modal.idLabel': 'Lotincha qisqa nom',
    'modal.idHint': 'Kichik lotin harflari va raqamlar, probellarsiz',
    'modal.colorLabel': 'Brend rangi',
    'modal.siteLabel': 'Do‘kon sayti',
    'modal.feedLabel': 'Narxlar havolasi',
    'modal.btnAddSubmit': 'Do‘kon qo‘shish',

    // Notifications & Errors
    'toast.syncAllStart': 'Barcha do‘konlar ishga tushirilmoqda…',
    'toast.syncSuccess': 'muvaffaqiyatli sinxronlandi!',
    'toast.saved': 'Sozlamalar saqlandi',
    'toast.added': 'Do‘kon qo‘shildi',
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
    'tab.integrations': 'Магазины',
    'tab.analytics': 'Спрос и аналитика',

    'kpi.platforms': 'Магазинов в списке',
    'kpi.active': 'Подключено магазинов',
    'kpi.offers': 'Цен в каталоге',
    'kpi.lastSync': 'Последнее обновление цен',
    'time.never': 'Ещё не было',
    'time.justNow': 'Только что',
    'time.minAgo': 'мин назад',
    'time.hourAgo': 'ч назад',
    'time.dayAgo': 'дн назад',

    'section.sources': 'Источники цен',
    'btn.syncAll': 'Демо-запуск всех',
    'btn.addPlatform': 'Добавить магазин',
    'section.logs': 'Журнал обновлений',
    'btn.refreshLogs': 'Обновить журнал',

    'card.prices': 'Цен в каталоге',
    'card.inStock': 'В наличии',
    'card.channelType': 'Откуда цены:',
    'card.interval': 'Как часто:',
    'card.lastSync': 'Обновлялись:',
    'card.every': 'каждые',
    'card.everyOne': 'каждый',
    'card.min': 'мин',
    'card.hours': { one: 'час', few: 'часа', many: 'часов', other: 'часа' },
    'card.day': 'Раз в сутки',
    'card.paused': 'На паузе',
    'btn.sync': 'Демо',
    'btn.test': 'Проверить',

    'th.time': 'Время',
    'th.platform': 'Магазин',
    'th.status': 'Статус',
    'th.updated': 'Обновлено',
    'th.message': 'Сообщение',
    'logs.loading': 'Загрузка…',
    'logs.empty': 'Журнал пока пуст',
    'logs.success': 'Успешно',
    'logs.error': 'Ошибка',
    'logs.pricesUnit': 'цен',

    'an.tracked': 'Новые отслеживания',
    'an.searches': 'Поисковые запросы',
    'an.views': 'Просмотры товаров',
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
    'an.clicksByShop': 'В какие магазины уходят',
    'an.topClicked': 'За какими товарами уходят',
    'an.topQueries': 'Что ищут',
    'an.topViewed': 'Что смотрят',
    'an.byRegion': 'Откуда покупатели',
    'an.wantedTitle': 'За какую цену готовы купить',
    'an.empty': 'Пока пусто',
    'an.now': 'сейчас',
    'an.outOfStock': 'нет в наличии',
    'an.waiting': 'ждут',
    'an.currency': 'сум',
    'an.notice': 'Просмотры и поиски считаются у всех, и у гостей тоже.',

    'card.connected': 'Подключён',
    'card.notConnected': 'Не подключён',
    'type.api': 'API магазина',
    'type.feed': 'Файл с ценами',
    'type.scraper': 'Сбор с сайта',
    'modal.apiKeyKeep': '•••••••• оставьте пустым, чтобы не менять',
    'an.title': 'Спрос',
    'an.period': 'Период',
    'an.p30': '30 дней',
    'an.p90': '90 дней',
    'an.p364': 'Год',
    'an.vs30': 'к прошлым 30 дням',
    'an.vs90': 'к прошлым 90 дням',
    'an.vs364': 'к прошлому году',
    'an.clicks': 'Переходы в магазины',
    'an.activity': 'Просмотры и поиски',
    'an.asTable': 'Показать таблицей',
    'an.date': 'Дата',
    'an.funnel': 'Путь покупателя',
    'an.funnelSub': 'Вошедшие покупатели, каждый шаг — часть предыдущего',
    'an.fViewed': 'Смотрели товары',
    'an.fTracking': 'Следят за ценой',
    'an.fPriced': 'Назвали свою цену',
    'an.fWent': 'Перешли в магазин',
    'an.people': 'Человек',
    'an.ofFirst': 'От начала',
    'an.ofPrevious': 'От прошлого шага',
    'an.quality': 'Качество спроса',
    'an.qFound': 'Поиск нашёл товары',
    'an.qPriced': 'Отслеживания с названной ценой',
    'an.qMembers': 'Просмотры вошедших',
    'an.of': 'из',
    'an.notFound': 'Искали, но не нашли',
    'an.byRegionSub': 'за всё время',
    'an.regionPeople': 'Покупателей',
    'an.share': 'Доля',
    'an.times': 'Раз',
    'an.wantedSub': 'средняя цена, которую назвали покупатели',
    'an.heat': 'Когда заходят',
    'an.heatSub': 'просмотры и поиски по часам, время Ташкента',
    'an.heatPeak': 'Чаще всего',
    'an.actions': 'Просмотров и поисков',
    'an.less': 'меньше',
    'an.more': 'больше',
    'an.noData': 'За этот период пока нет данных',
    'an.weekdays': ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
    'an.weekdaysFull': ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'],
    'modal.settingsTitle': 'Настройки магазина',
    'modal.integrationType': 'Откуда брать цены',
    'modal.apiKey': 'Ключ доступа (API)',
    'modal.apiKeyHint': 'Секретный ключ, который выдаёт магазин',
    'modal.feedUrl': 'Ссылка на цены',
    'modal.feedUrlHint': 'Файл XML, YML или JSON с товарами либо адрес API',
    'modal.affiliate': 'Параметры партнёрской ссылки',
    'modal.affiliateHint': 'Добавляются к ссылке перехода в магазин. {click_id}: номер перехода. Если пусто, ставятся метки utm',
    'modal.interval': 'Как часто обновлять (пока только настройка)',
    'modal.status': 'Состояние',
    'modal.activeOpt': 'Включён',
    'modal.pausedOpt': 'На паузе',
    'modal.btnTest': 'Проверить связь',
    'modal.btnSave': 'Сохранить',

    'modal.addTitle': 'Новый магазин',
    'modal.nameLabel': 'Название магазина',
    'modal.namePlaceholder': 'Например: Sello Market',
    'modal.idLabel': 'Короткое имя латиницей',
    'modal.idHint': 'Только строчные латинские буквы и цифры без пробелов',
    'modal.colorLabel': 'Фирменный цвет',
    'modal.siteLabel': 'Сайт магазина',
    'modal.feedLabel': 'Ссылка на цены',
    'modal.btnAddSubmit': 'Добавить магазин',

    'toast.syncAllStart': 'Запускаем все магазины…',
    'toast.syncSuccess': 'успешно синхронизирован!',
    'toast.saved': 'Настройки сохранены',
    'toast.added': 'Магазин добавлен',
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
    'tab.integrations': 'Shops',
    'tab.analytics': 'Demand and analytics',

    'kpi.platforms': 'Shops on the list',
    'kpi.active': 'Shops connected',
    'kpi.offers': 'Prices in the catalog',
    'kpi.lastSync': 'Last price update',
    'time.never': 'Not yet',
    'time.justNow': 'Just now',
    'time.minAgo': 'min ago',
    'time.hourAgo': 'hr ago',
    'time.dayAgo': { one: 'day ago', other: 'days ago' },

    'section.sources': 'Price sources',
    'btn.syncAll': 'Demo run: all',
    'btn.addPlatform': 'Add a shop',
    'section.logs': 'Update log',
    'btn.refreshLogs': 'Refresh Logs',

    'card.prices': 'Prices',
    'card.inStock': 'In Stock',
    'card.channelType': 'Price source:',
    'card.interval': 'How often:',
    'card.lastSync': 'Updated:',
    'card.every': 'every',
    'card.everyOne': 'every',
    'card.min': 'min',
    'card.hours': { one: 'hour', other: 'hours' },
    'card.day': 'Once a day',
    'card.paused': 'Paused',
    'btn.sync': 'Demo',
    'btn.test': 'Check',

    'th.time': 'Time',
    'th.platform': 'Shop',
    'th.status': 'Status',
    'th.updated': 'Updated',
    'th.message': 'Message',
    'logs.loading': 'Loading…',
    'logs.empty': 'No sync logs yet',
    'logs.success': 'Success',
    'logs.error': 'Error',
    'logs.pricesUnit': 'offers',

    'an.tracked': 'New price trackers',
    'an.searches': 'Searches',
    'an.views': 'Product views',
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
    'an.clicksByShop': 'Which shops they go to',
    'an.topClicked': 'Which products they go for',
    'an.topQueries': 'What people search for',
    'an.topViewed': 'What people view',
    'an.byRegion': 'Where buyers are from',
    'an.wantedTitle': 'Prices buyers are ready to pay',
    'an.empty': 'Nothing yet',
    'an.now': 'now',
    'an.outOfStock': 'out of stock',
    'an.waiting': 'want',
    'an.currency': 'UZS',
    'an.notice': 'Views and searches are counted for everyone, guests included.',

    'card.connected': 'Connected',
    'card.notConnected': 'Not connected',
    'type.api': 'Shop API',
    'type.feed': 'Price file',
    'type.scraper': 'From the website',
    'modal.apiKeyKeep': '•••••••• leave empty to keep',
    'an.title': 'Demand',
    'an.period': 'Period',
    'an.p30': '30 days',
    'an.p90': '90 days',
    'an.p364': 'Year',
    'an.vs30': 'vs the previous 30 days',
    'an.vs90': 'vs the previous 90 days',
    'an.vs364': 'vs the previous year',
    'an.clicks': 'Clicks to shops',
    'an.activity': 'Views and searches',
    'an.asTable': 'Show as a table',
    'an.date': 'Date',
    'an.funnel': 'Buyer journey',
    'an.funnelSub': 'Signed-in buyers, each step is part of the previous one',
    'an.fViewed': 'Viewed products',
    'an.fTracking': 'Track a price',
    'an.fPriced': 'Named their price',
    'an.fWent': 'Went to a shop',
    'an.people': 'People',
    'an.ofFirst': 'Of the start',
    'an.ofPrevious': 'Of the previous step',
    'an.quality': 'Demand quality',
    'an.qFound': 'Searches that found products',
    'an.qPriced': 'Trackers with a named price',
    'an.qMembers': 'Views by signed-in buyers',
    'an.of': 'of',
    'an.notFound': 'Searched but not found',
    'an.byRegionSub': 'all time',
    'an.regionPeople': 'Buyers',
    'an.share': 'Share',
    'an.times': 'Times',
    'an.wantedSub': 'the average price buyers named',
    'an.heat': 'When people visit',
    'an.heatSub': 'views and searches by hour, Tashkent time',
    'an.heatPeak': 'Busiest',
    'an.actions': 'Views and searches',
    'an.less': 'less',
    'an.more': 'more',
    'an.noData': 'No data for this period yet',
    'an.weekdays': ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    'an.weekdaysFull': ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    'modal.settingsTitle': 'Shop settings',
    'modal.integrationType': 'Where prices come from',
    'modal.apiKey': 'Access key (API)',
    'modal.apiKeyHint': 'The secret key issued by the shop',
    'modal.feedUrl': 'Link to the prices',
    'modal.feedUrlHint': 'An XML, YML or JSON product file, or the API address',
    'modal.affiliate': 'Affiliate link parameters',
    'modal.affiliateHint': 'Added to the link to the shop. {click_id} is the click number. Empty means utm tags',
    'modal.interval': 'How often to update (a setting only for now)',
    'modal.status': 'State',
    'modal.activeOpt': 'On',
    'modal.pausedOpt': 'Paused',
    'modal.btnTest': 'Test Connection',
    'modal.btnSave': 'Save',

    'modal.addTitle': 'New shop',
    'modal.nameLabel': 'Shop name',
    'modal.namePlaceholder': 'e.g. Sello Market',
    'modal.idLabel': 'Short name in Latin letters',
    'modal.idHint': 'Lowercase latin letters and digits only, no spaces',
    'modal.colorLabel': 'Brand color',
    'modal.siteLabel': 'Shop website',
    'modal.feedLabel': 'Link to the prices',
    'modal.btnAddSubmit': 'Add the shop',

    'toast.syncAllStart': 'Running all shops…',
    'toast.syncSuccess': 'synced successfully!',
    'toast.saved': 'Settings saved',
    'toast.added': 'Shop added',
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
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  document.querySelectorAll('[data-i18n-label]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nLabel)); });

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
    document.querySelectorAll('.admin-tab').forEach(other => {
      other.classList.toggle('is-active', other === tab);
      other.setAttribute('aria-selected', String(other === tab));
    });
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
    const typeLabel = t(`type.${p.integration_type}`);
    // «Включён» в настройках ещё не значит, что цены приходят
    const status = p.status === 'paused' ? 'paused' : p.connected ? 'connected' : 'notConnected';
    const site = p.site_url
      ? `<a class="shop__site" href="${esc(safeURL(p.site_url))}" target="_blank" rel="noopener">${esc(p.site_url.replace(/^https?:\/\//, ''))}</a>`
      : '';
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
        <td><span class="badge-status badge-status--${status === 'connected' ? 'active' : 'paused'}">${t(`card.${status}`)}</span></td>
        <td data-label="${esc(cellLabel('card.prices'))}" class="num">${fmt(p.offers_count)}</td>
        <td data-label="${esc(cellLabel('card.inStock'))}" class="num">${fmt(p.in_stock_count)}</td>
        <td data-label="${esc(cellLabel('card.channelType'))}">${typeLabel}</td>
        <td data-label="${esc(cellLabel('card.interval'))}">${formatInterval(p.sync_interval)}</td>
        <td data-label="${esc(cellLabel('card.lastSync'))}">${timeAgo(p.connected ? p.last_sync_at : null)}</td>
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
    document.getElementById('kpi-active-platforms').textContent = currentIntegrations.filter(p => p.connected).length;
    document.getElementById('kpi-total-offers').textContent = fmt(data.summary.total_offers);
    document.getElementById('kpi-last-sync').textContent = timeAgo(currentIntegrations.filter(p => p.connected).map(p => p.last_sync_at).sort().at(-1));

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
      <td class="cell-muted cell-nowrap" data-label="${esc(t('th.time'))}">${esc(timeAgo(l.created_at))}</td>
      <td data-label="${esc(t('th.platform'))}">
        <span class="shop shop--inline">
          ${shopMark(l.platform_id, l.platform_name, l.platform_color, 'marketplace-card__avatar--xs')}
          <span class="marketplace-card__title">${esc(l.platform_name || l.platform_id)}</span>
        </span>
      </td>
      <td data-label="${esc(t('th.status'))}">
        <span class="badge-status ${l.status === 'error' ? 'badge-status--error' : 'badge-status--active'}">
          ${l.status === 'demo' ? t('btn.sync') : l.status === 'success' ? t('logs.success') : t('logs.error')}
        </span>
      </td>
      <td data-label="${esc(t('th.updated'))}"><strong>${fmt(l.items_updated)}</strong> ${t('logs.pricesUnit')}</td>
      <td class="cell-muted cell-clip" data-label="${esc(t('th.message'))}" title="${esc(l.status === 'demo' ? t('logs.demoMessage') : l.message)}">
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
  document.getElementById('form-api-key').placeholder = p.has_api_key ? t('modal.apiKeyKeep') : '';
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

/* ---------- Спрос и аналитика: графики — admin-charts.js ---------- */
const BUCKETS = { 30: 1, 90: 3, 364: 7 }; // сколько дней в одной точке графика
let analyticsDays = 30;
let analyticsAsk = 0;

document.querySelectorAll('[data-days]').forEach(btn => btn.addEventListener('click', () => {
  analyticsDays = Number(btn.dataset.days);
  loadAnalytics();
}));

async function loadAnalytics() {
  const ask = ++analyticsAsk;
  const body = document.getElementById('analytics-body');
  document.querySelectorAll('[data-days]').forEach(btn => btn.setAttribute('aria-pressed', String(Number(btn.dataset.days) === analyticsDays)));
  // Прошлый вид остаётся на месте, пока грузится новый: страница не прыгает
  body.setAttribute('aria-busy', 'true');
  try {
    const res = await fetch(`/api/stats/full?days=${analyticsDays}`, { headers: authHeaders() });
    if (res.status === 401 || res.status === 403) {
      showNoAccess();
      return;
    }
    const data = await res.json();
    if (!res.ok) throw new Error(errorText(data, res.status));
    if (ask === analyticsAsk) renderAnalytics(body, data);
  } catch (err) {
    console.error('Analytics load failed:', err);
    toast(err.message);
  } finally {
    if (ask === analyticsAsk) body.removeAttribute('aria-busy');
  }
}

// Узбекских месяцев в Chrome нет: вместо «2-iyl» он пишет «M07 2»
const UZ_MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const UZ_SHORT = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];

function chartDate(iso, long = false) {
  const date = new Date(iso);
  if (ADMIN_LANG === 'uz') {
    const day = `${date.getUTCDate()}-${(long ? UZ_MONTHS : UZ_SHORT)[date.getUTCMonth()]}`;
    return long ? `${t('an.weekdaysFull')[(date.getUTCDay() + 6) % 7]}, ${day}` : day;
  }
  const options = long ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short' };
  return new Intl.DateTimeFormat(ADMIN_LANG, { ...options, timeZone: 'UTC' }).format(date);
}

/* Дни складываются в точки графика: 30 дней — по дню, 90 — по три, год — по неделям */
function buckets(daily, size) {
  const list = [];
  for (let i = 0; i < daily.length; i += size) {
    const part = daily.slice(i, i + size);
    const last = part.at(-1).date;
    const values = {};
    for (const key of ['views', 'searches', 'tracked', 'clicks']) values[key] = part.reduce((sum, d) => sum + d[key], 0);
    list.push({
      label: chartDate(last),
      title: size === 1 ? chartDate(last, true) : `${chartDate(part[0].date)} – ${chartDate(last)}`,
      values,
    });
  }
  return list;
}

const panel = (id, title, sub, html, span, list = false) => `
  <section class="panel${list ? ' panel--list' : ''}" style="--span:${span}" aria-labelledby="an-${id}">
    <header class="panel__head"><h3 class="panel__title" id="an-${id}">${esc(title)}</h3>${sub ? `<p class="panel__sub">${esc(sub)}</p>` : ''}</header>
    ${html}
  </section>`;

function kpiCard(key, d, points) {
  const now = d.totals[key];
  const before = d.previous[key];
  const change = before ? Math.round(((now - before) / before) * 100) : null;
  return `
    <div class="kpi">
      <div class="kpi__label">${esc(t(`an.${key}`))}</div>
      <div class="kpi__line"><span class="kpi__value">${fmt(now)}</span>${change === null ? ''
        : `<span class="kpi__change${change < 0 ? ' is-down' : ''}">${change > 0 ? '+' : change < 0 ? '−' : ''}${fmt(Math.abs(change))}%</span>`}</div>
      <div class="kpi__note">${change === null ? esc(t(`an.p${d.days}`)) : esc(t(`an.vs${d.days}`))}</div>
      ${Charts.spark(points.map(p => p.values[key]))}
    </div>`;
}

function wantedCard(p) {
  const round = n => Math.round(n / 1000) * 1000;
  const part = p.current ? Math.min(100, (p.avgTarget / p.current) * 100) : 0;
  const off = p.current ? Math.round((1 - p.avgTarget / p.current) * 100) : 0;
  return `
    <li class="wanted">
      <img src="${esc(p.image)}" alt="" loading="lazy" width="48" height="48">
      <div class="wanted__main">
        <div class="wanted__name">${esc(trField(p.title))}</div>
        <div class="wanted__prices">
          <b>${esc(t('an.waiting'))} ${fmt(round(p.avgTarget))} ${esc(t('an.currency'))}</b>
          <span>${p.current == null ? esc(t('an.outOfStock')) : `${esc(t('an.now'))} ${fmt(p.current)}`}</span>
        </div>
        ${p.current ? `<div class="wanted__bar"><span class="ch-bar__track"><span style="width:${part.toFixed(1)}%"></span></span><b>${off > 0 ? `−${off}%` : '0%'}</b></div>` : ''}
      </div>
    </li>`;
}

// Рейтинги в ряд по шесть долей: в последнем ряду не остаётся дыры
const SPANS = { 1: [6], 2: [3, 3], 3: [2, 2, 2], 4: [3, 3, 3, 3], 5: [2, 2, 2, 3, 3], 6: [2, 2, 2, 2, 2, 2] };

function renderAnalytics(body, d) {
  Charts.hideTip();
  const points = buckets(d.daily, BUCKETS[d.days]);
  const pct = (part, whole) => Math.round((part / whole) * 100);
  const ofText = (part, whole) => `${fmt(part)} ${t('an.of')} ${fmt(whole)}`;
  const { totals, funnel } = d;
  const series = [
    { key: 'views', label: t('an.views'), color: 'var(--ch-1)' },
    { key: 'searches', label: t('an.searches'), color: 'var(--ch-2)' },
  ];

  // Цвет закреплён за показателем: если одного нет, остальные не перекрашиваются
  const rings = [
    totals.searches && { label: t('an.qFound'), note: ofText(d.searchesFound, totals.searches), percent: pct(d.searchesFound, totals.searches), color: 'var(--ch-1)' },
    d.tracked && { label: t('an.qPriced'), note: ofText(d.withTarget, d.tracked), percent: pct(d.withTarget, d.tracked), color: 'var(--ch-2)' },
    totals.views && { label: t('an.qMembers'), note: ofText(d.memberViews, totals.views), percent: pct(d.memberViews, totals.views), color: 'var(--ch-3)' },
  ].filter(Boolean);

  // Длинные рейтинги рядом с длинными: соседи по ряду одной высоты
  const lists = [
    { id: 'queries', title: t('an.topQueries'), rows: d.topQueries.map(q => ({ label: q.query, count: q.count })), total: totals.searches },
    { id: 'viewed', title: t('an.topViewed'), rows: d.topViewed.map(p => ({ label: trField(p.title), count: p.views })), total: totals.views },
    { id: 'clicked', title: t('an.topClicked'), rows: d.topClicked.map(p => ({ label: trField(p.title), count: p.clicks })), total: totals.clicks },
    { id: 'shops', title: t('an.clicksByShop'), rows: d.clicksByPlatform.map(s => ({ label: s.platform, count: s.count, icon: shopMark(s.id, s.platform, '', 'marketplace-card__avatar--xs') })), total: totals.clicks },
    { id: 'regions', title: t('an.byRegion'), sub: t('an.byRegionSub'), value: t('an.regionPeople'), rows: d.byRegion.map(x => ({ label: trField(x.region), count: x.count })), total: d.users },
    { id: 'missing', title: t('an.notFound'), rows: d.notFound.map(q => ({ label: q.query, count: q.count })), total: totals.searches },
  ].filter(list => list.rows.length).sort((a, b) => b.rows.length - a.rows.length);
  const spans = SPANS[lists.length] || [];

  const days = t('an.weekdays');
  const fullDays = t('an.weekdaysFull');
  const visits = totals.views + totals.searches;
  const peak = d.hours.flat().indexOf(Math.max(...d.hours.flat()));
  const peakText = `${t('an.heatPeak')}: ${fullDays[Math.floor(peak / 24)].toLowerCase()}, ${peak % 24}:00–${(peak % 24) + 1}:00`;
  const legend = `<div class="ch-legend">${series.map(s => `<span><i style="background:${s.color}"></i>${esc(s.label)}</span>`).join('')}</div>`;

  body.innerHTML = `
    <div class="kpis">${['views', 'searches', 'tracked', 'clicks'].map(key => kpiCard(key, d, points)).join('')}</div>
    <div class="panels">
      ${panel('activity', t('an.activity'), '', visits ? `${legend}<div id="ch-activity"></div>
        <details class="ch-table"><summary>${esc(t('an.asTable'))}</summary><div class="ch-table__wrap"><table class="logs-table">
          <thead><tr><th scope="col">${esc(t('an.date'))}</th>${series.map(s => `<th scope="col" class="num">${esc(s.label)}</th>`).join('')}</tr></thead>
          <tbody>${points.slice().reverse().map(p => `<tr><th scope="row">${esc(p.title)}</th>${series.map(s => `<td class="num">${fmt(p.values[s.key])}</td>`).join('')}</tr>`).join('')}</tbody>
        </table></div></details>` : `<p class="panel__sub">${esc(t('an.noData'))}</p>`, 6)}
      ${funnel.viewed ? panel('funnel', t('an.funnel'), t('an.funnelSub'), '<div id="ch-funnel" class="ch-funnel-box"></div>', rings.length ? 4 : 6) : ''}
      ${rings.length ? panel('quality', t('an.quality'), '', `<div id="ch-rings" class="ch-rings${funnel.viewed ? '' : ' ch-rings--wide'}"></div>`, funnel.viewed ? 2 : 6) : ''}
      ${lists.map((list, i) => panel(list.id, list.title, list.sub, `<ol class="ch-bars${list.rows.length > 3 ? ' ch-bars--fill' : ''}" id="ch-${list.id}"></ol>`, spans[i], true)).join('')}
      ${d.mostWanted.length ? panel('wanted', t('an.wantedTitle'), t('an.wantedSub'), `<ul class="wanted-list">${d.mostWanted.map(wantedCard).join('')}</ul>`, 6) : ''}
      ${visits ? panel('heat', t('an.heat'), `${peakText} · ${t('an.heatSub')}`, '<div id="ch-heat" class="ch-heat"></div>', 6) : ''}
    </div>`;

  const at = id => document.getElementById(`ch-${id}`);
  if (visits) {
    Charts.area(at('activity'), { points, series, summary: series.map(s => `${s.label}: ${fmt(totals[s.key])}`).join(', ') });
    Charts.heat(at('heat'), { grid: d.hours, days, fullDays, valueLabel: t('an.actions'), less: t('an.less'), more: t('an.more'), summary: peakText });
  }
  if (funnel.viewed) {
    const stages = [['an.fViewed', funnel.viewed], ['an.fTracking', funnel.tracking], ['an.fPriced', funnel.priced], ['an.fWent', funnel.went]]
      .map(([key, value]) => ({ label: t(key), value }));
    Charts.funnel(at('funnel'), {
      stages,
      summary: stages.map(s => `${s.label}: ${s.value}`).join(', '),
      share: { people: t('an.people'), ofFirst: t('an.ofFirst'), ofPrevious: t('an.ofPrevious') },
    });
  }
  if (rings.length) Charts.rings(at('rings'), rings, rings.map(r => `${r.label}: ${r.percent}%`).join(', '));
  for (const list of lists) {
    Charts.bars(at(list.id), list.rows, { valueLabel: list.value || t('an.times'), shareLabel: t('an.share'), total: list.total });
  }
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
      <td class="cell-muted cell-nowrap" data-label="${esc(t('err.last'))}">
        ${esc(timeAgo(e.last_seen))}<br><span title="${esc(e.first_seen)}">${esc(t('err.first'))}: ${esc(timeAgo(e.first_seen))}</span>
      </td>
      <td class="err" data-label="${esc(t('err.message'))}">
        <details>
          <summary class="err__message">${esc(e.message)}</summary>
          <div class="err__source">${esc(e.source)}</div>
          <pre class="err__stack">${esc(e.stack)}</pre>
        </details>
      </td>
      <td class="cell-wrap" data-label="${esc(t('err.page'))}">${esc(e.page)}</td>
      <td class="cell-nowrap" data-label="${esc(t('err.browser'))}">${esc(String(e.browser || '').replace(' · ', ', '))}</td>
      <td class="num" data-label="${esc(t('err.count'))}"><strong>${fmt(e.count)}</strong></td>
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
