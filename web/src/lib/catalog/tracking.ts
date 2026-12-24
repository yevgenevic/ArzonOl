import type { Lang } from '../i18n/index.ts';
import type { Product } from '../types.ts';
import { bestOffer, inStockCount, priceHistory, priceTrend } from './prices.ts';

/* «Мои цены» и кабинет: как изменилась цена и что показать, пока список пуст.
   Тексты лежат здесь, а не в словаре: странице товара они не нужны */
export interface TrackingText {
	title: string;
	member: string;
	guest: string;
	catalog: string;
	drops: string;
	popular: string;
}

export const TRACKING: Record<Lang, TrackingText> = {
	ru: {
		title: 'Здесь будут товары, за ценой которых вы следите',
		member: 'Нажмите ♡ на товаре, и он появится здесь вместе с тем, как менялась его цена',
		guest: 'Войдите и нажмите ♡ на товаре: он появится здесь вместе с тем, как менялась его цена',
		catalog: 'Открыть каталог',
		drops: 'Подешевели за последние месяцы',
		popular: 'Популярные товары'
	},
	uz: {
		title: "Narxini kuzatayotgan tovarlaringiz shu yerda bo'ladi",
		member: "Tovardagi ♡ belgisini bosing: u narxi qanday o'zgargani bilan birga shu yerda paydo bo'ladi",
		guest: "Kiring va tovardagi ♡ belgisini bosing: u narxi qanday o'zgargani bilan birga shu yerda paydo bo'ladi",
		catalog: 'Katalogni ochish',
		drops: "So'nggi oylarda arzonlashgan",
		popular: 'Ommabop tovarlar'
	},
	en: {
		title: 'Products you track will appear here',
		member: 'Tap ♡ on a product and it will appear here, along with how its price has changed',
		guest: 'Sign in and tap ♡ on a product: it will appear here, along with how its price has changed',
		catalog: 'Open the catalogue',
		drops: 'Cheaper in recent months',
		popular: 'Popular products'
	}
};

export interface PriceChange {
	text: string;
	down: boolean;
}

function span(months: number, lang: Lang): string {
	if (lang === 'uz') return `${months} oyda`;
	if (lang === 'en') return `in ${months} ${months === 1 ? 'month' : 'months'}`;
	const form = new Intl.PluralRules('ru').select(months);
	return `за ${months} ${form === 'one' ? 'месяц' : form === 'few' ? 'месяца' : 'месяцев'}`;
}

/* «−12% за 5 месяцев». У гостя истории нет — и сказать нечего */
export function priceChange(product: Product, lang: Lang): PriceChange | null {
	const history = priceHistory(product);
	if (history.length < 2) return null;
	const { percent, isDrop } = priceTrend(product);
	if (!percent) return { text: { ru: 'почти без изменений', uz: "deyarli o'zgarmagan", en: 'almost unchanged' }[lang], down: false };
	const month = (date: string) => +date.slice(0, 4) * 12 + +date.slice(5, 7);
	const months = month(history[history.length - 1].date) - month(history[0].date);
	const change = `${isDrop ? '−' : '+'}${Math.abs(percent)}%`;
	if (months < 1) return { text: change, down: isDrop };
	return { text: lang === 'uz' ? `${span(months, lang)} ${change}` : `${change} ${span(months, lang)}`, down: isDrop };
}

/* Не больше двух из одного раздела: иначе в подборке оказалась бы одна техника */
function mixed(products: Product[], n: number): Product[] {
	const taken: Record<string, number> = {};
	return products.filter((p) => (taken[p.cat] = (taken[p.cat] ?? 0) + 1) <= 2).slice(0, n);
}

/* Заметно подешевевшие и в наличии, сначала самые заметные */
export function priceDrops(products: Product[], n = 4): Product[] {
	const drop = (p: Product) => (bestOffer(p) ? priceTrend(p).percent : 0);
	return mixed(products.filter((p) => drop(p) >= 5).sort((a, b) => drop(b) - drop(a)), n);
}

/* Для гостя: история цен ему закрыта, поэтому — по числу отзывов */
export function popular(products: Product[], n = 4): Product[] {
	return mixed(products.filter((p) => inStockCount(p) > 0).sort((a, b) => b.reviews - a.reviews), n);
}
