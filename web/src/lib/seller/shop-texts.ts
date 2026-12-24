import type { Lang } from '../i18n/index.ts';
import { fill, type Forms } from './words.ts';
import { parseUtc } from './when.ts';

/* Тексты страницы магазина (/shop/…). Не в общем словаре: он грузится на каждой странице */
const ru = {
	toProduct: 'Назад к товару',
	checked: 'Проверен',
	call: 'Позвонить',
	share: 'Поделиться магазином',
	copied: 'Ссылка на магазин скопирована',
	open: 'Показать цены и контакты',
	retry: 'Загрузить цены ещё раз',
	sells: 'Чем торгует',
	delivery: 'Доставка',
	deliveries: { all: 'Есть', some: 'На часть товаров', none: 'Только самовывоз' },
	pay: 'Оплата',
	payTo: 'Напрямую продавцу',
	since: 'На ArzonOL',
	sinceWhen: 'С {month} {year}',
	months: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
	goods: 'Товары магазина',
	count: { one: '{n} товар', few: '{n} товара', other: '{n} товаров' } as Forms,
	lowCount: '{n} по самой низкой цене на сайте',
	guest: 'Здесь самые низкие цены на сайте. Цены этого магазина откроются после входа.',
	all: 'Все',
	lowOnly: 'Самые низкие цены',
	deliveryOnly: 'С доставкой',
	lowest: 'Самая низкая на сайте',
	lowestShort: 'Самая низкая',
	only: 'Есть только здесь',
	equal: 'Как у других',
	cheaper: 'У других от {price}',
	delivers: 'Есть доставка',
	pickup: 'Самовывоз',
	empty: 'Сейчас цен нет',
	emptyText: 'Продавец ещё не подтвердил цены. Загляните позже или спросите у него.',
	more: 'Показать ещё',
	title: '{name}, {city}: товары и цены',
	description: 'Магазин {name} на ArzonOL: {goods}. Сравните его цены с другими магазинами.'
};

const uz: typeof ru = {
	toProduct: 'Tovarga qaytish',
	checked: 'Tekshirilgan',
	call: 'Qo‘ng‘iroq',
	share: 'Do‘kon havolasini ulashish',
	copied: 'Do‘kon havolasi nusxalandi',
	open: 'Narx va aloqani ko‘rish',
	retry: 'Narxlarni qayta yuklash',
	sells: 'Nima sotadi',
	delivery: 'Yetkazib berish',
	deliveries: { all: 'Bor', some: 'Ayrim tovarlarga', none: 'Faqat olib ketish' },
	pay: 'To‘lov',
	payTo: 'Bevosita sotuvchiga',
	since: 'ArzonOL’da',
	sinceWhen: '{year}-yil {month}dan beri',
	months: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'],
	goods: 'Do‘kon tovarlari',
	count: { other: '{n} ta tovar' },
	lowCount: '{n} tasi saytdagi eng past narxda',
	guest: 'Bu yerda saytdagi eng past narxlar. Shu do‘kon narxlari kirgandan keyin ochiladi.',
	all: 'Hammasi',
	lowOnly: 'Eng past narxlar',
	deliveryOnly: 'Yetkazib beradi',
	lowest: 'Saytdagi eng past narx',
	lowestShort: 'Eng past narx',
	only: 'Faqat shu yerda bor',
	equal: 'Boshqalardagidek',
	cheaper: 'Boshqalarda {price}',
	delivers: 'Yetkazib beradi',
	pickup: 'Olib ketish',
	empty: 'Hozircha narx yo‘q',
	emptyText: 'Sotuvchi narxlarni hali tasdiqlamagan. Keyinroq kiring yoki undan so‘rang.',
	more: 'Yana ko‘rsatish',
	title: '{name}, {city}: tovarlar va narxlar',
	description: 'ArzonOL’dagi {name} do‘koni: {goods}. Narxlarini boshqa do‘konlar bilan solishtiring.'
};

const en: typeof ru = {
	toProduct: 'Back to the product',
	checked: 'Verified',
	call: 'Call',
	share: 'Share this shop',
	copied: 'Shop link copied',
	open: 'Show prices and contacts',
	retry: 'Load the prices again',
	sells: 'Sells',
	delivery: 'Delivery',
	deliveries: { all: 'Available', some: 'For some products', none: 'Pickup only' },
	pay: 'Payment',
	payTo: 'Directly to the seller',
	since: 'On ArzonOL',
	sinceWhen: 'Since {month} {year}',
	months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
	goods: 'Products in this shop',
	count: { one: '{n} product', other: '{n} products' },
	lowCount: '{n} at the lowest price on the site',
	guest: 'These are the lowest prices on the site. Sign in to see the prices of this shop.',
	all: 'All',
	lowOnly: 'Lowest prices',
	deliveryOnly: 'With delivery',
	lowest: 'Lowest on the site',
	lowestShort: 'Lowest price',
	only: 'Only in this shop',
	equal: 'Same as others',
	cheaper: 'Others from {price}',
	delivers: 'Delivers',
	pickup: 'Pickup',
	empty: 'No prices right now',
	emptyText: 'The seller has not confirmed the prices yet. Come back later or ask the seller.',
	more: 'Show more',
	title: '{name}, {city}: products and prices',
	description: '{name} on ArzonOL: {goods}. Compare its prices with other shops.'
};

export const shopTexts = { ru, uz, en } satisfies Record<Lang, typeof ru>;
export type ShopTexts = typeof ru;

/* «С ноября 2026». Месяцы — свои: в браузерах с урезанными данными узбекских нет */
export function sinceText(x: ShopTexts, created: string): string {
	const day = new Date(parseUtc(created) + 5 * 3600000); // Ташкент
	return fill(x.sinceWhen, { month: x.months[day.getUTCMonth()], year: day.getUTCFullYear() });
}
