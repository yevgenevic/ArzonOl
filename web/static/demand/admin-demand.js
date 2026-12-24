/* Отчёт о спросе: показатели, графики, рейтинги. Один и тот же код рисует его в админке
   (admin.js) и на странице /{язык}/analytics демо-версии сайта. Там лежат копии этого файла,
   admin-charts.js и admin.css — web/static/demand/; совпадение проверяет demand-page.test.ts */
import { Charts } from './admin-charts.js';

export const DEMAND_I18N = {
  uz: {
    'an.tracked': 'Yangi kuzatuvlar',
    'an.searches': 'Qidiruv so‘rovlari',
    'an.views': 'Tovar ko‘rishlari',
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
  },
  ru: {
    'an.tracked': 'Новые отслеживания',
    'an.searches': 'Поисковые запросы',
    'an.views': 'Просмотры товаров',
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
  },
  en: {
    'an.tracked': 'New price trackers',
    'an.searches': 'Searches',
    'an.views': 'Product views',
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
  },
};

let lang = 'uz';
const t = key => DEMAND_I18N[lang]?.[key] ?? key;
const fmt = n => Number(n || 0).toLocaleString('ru-RU');
const esc = value => String(value ?? '').replace(/[&<>'"]/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[c]);
/* Названия товаров и регионов приходят словарём { ru, uz, en } */
const trField = field => (field && typeof field === 'object' ? field[lang] ?? field.ru : field);

const BUCKETS = { 30: 1, 90: 3, 364: 7 }; // сколько дней в одной точке графика

// Узбекских месяцев в Chrome нет: вместо «2-iyl» он пишет «M07 2»
const UZ_MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const UZ_SHORT = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];

function chartDate(iso, long = false) {
  const date = new Date(iso);
  if (lang === 'uz') {
    const day = `${date.getUTCDate()}-${(long ? UZ_MONTHS : UZ_SHORT)[date.getUTCMonth()]}`;
    return long ? `${t('an.weekdaysFull')[(date.getUTCDay() + 6) % 7]}, ${day}` : day;
  }
  const options = long ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short' };
  return new Intl.DateTimeFormat(lang, { ...options, timeZone: 'UTC' }).format(date);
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

/* body — куда рисовать, d — ответ /api/stats/full, shopIcon(id, name) — значок магазина */
export function renderDemand(body, d, options) {
  lang = options.lang;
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
    { id: 'shops', title: t('an.clicksByShop'), rows: d.clicksByPlatform.map(s => ({ label: s.platform, count: s.count, icon: options.shopIcon(s.id, s.platform) })), total: totals.clicks },
    { id: 'regions', title: t('an.byRegion'), sub: t('an.byRegionSub'), value: t('an.regionPeople'), rows: d.byRegion.map(x => ({ label: trField(x.region), count: x.count })), total: d.users },
    { id: 'missing', title: t('an.notFound'), rows: d.notFound.map(q => ({ label: q.query, count: q.count })), total: totals.searches },
  ].filter(list => list.rows.length).sort((a, b) => b.rows.length - a.rows.length);
  const spans = SPANS[lists.length] || [];

  const days = t('an.weekdays');
  const fullDays = t('an.weekdaysFull');
  const visits = totals.views + totals.searches;
  const peak = d.hours.flat().indexOf(Math.max(...d.hours.flat()));
  const peakDay = fullDays[Math.floor(peak / 24)];
  // По-английски дни недели пишут с заглавной
  const peakText = `${t('an.heatPeak')}: ${lang === 'en' ? peakDay : peakDay.toLowerCase()}, ${peak % 24}:00–${(peak % 24) + 1}:00`;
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
