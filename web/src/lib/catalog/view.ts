import type { Product } from '../types.ts';
import { inStockCount, lowestPrice, savings } from './prices.ts';

/* Сортировка и быстрые фильтры — перенос sortAndFilterItems из
   frontend/assets/js/search.js. Настройки приходят параметром: на сервере
   нет общего состояния страницы. */
export type SortKey = 'priceAsc' | 'savingsDesc' | 'ratingDesc' | 'popularDesc';
export const SORT_KEYS: readonly SortKey[] = ['priceAsc', 'savingsDesc', 'ratingDesc', 'popularDesc'];

export interface ViewFilters {
	sort: SortKey;
	inStockOnly: boolean;
	platform: string | null;
}

export const DEFAULT_FILTERS: ViewFilters = { sort: 'priceAsc', inStockOnly: false, platform: null };

/* Сохранённая сортировка может быть чем угодно. «Макс. скидка» считается по
   разбросу цен, а гость видит только самую низкую — ему она недоступна */
export function effectiveSort(saved: unknown, unlocked: boolean): SortKey {
	const sort = SORT_KEYS.find((key) => key === saved) ?? 'priceAsc';
	return sort === 'savingsDesc' && !unlocked ? 'priceAsc' : sort;
}

export function sortAndFilter<T extends Product>(items: T[], filters: ViewFilters): T[] {
	let list = [...items];

	if (filters.inStockOnly) list = list.filter((p) => inStockCount(p) > 0);

	if (filters.platform) {
		const platform = filters.platform;
		list = list.filter((p) =>
			(p.availability?.length ? p.availability : p.offers).some((o) => o.platform === platform && o.inStock)
		);
	}

	switch (filters.sort) {
		case 'priceAsc': {
			// Без наличия цены нет — такие товары в конец, а не «дешевле всех»
			const priceOf = (p: T) => lowestPrice(p) ?? Infinity;
			list.sort((a, b) => {
				const x = priceOf(a);
				const y = priceOf(b);
				return x === y ? 0 : x - y;
			});
			break;
		}
		case 'savingsDesc':
			list.sort((a, b) => savings(b).amount - savings(a).amount);
			break;
		case 'ratingDesc':
			list.sort((a, b) => b.rating - a.rating);
			break;
		case 'popularDesc':
			list.sort((a, b) => b.sold - a.sold);
			break;
	}

	return list;
}

/* Обрезка посередине: у ссылок и длинных запросов различается и начало, и конец */
export function truncateMiddle(text: string, max: number): string {
	const chars = [...String(text ?? '')];
	if (chars.length <= max) return chars.join('');
	const head = Math.ceil((max - 1) / 2);
	const tail = Math.floor((max - 1) / 2);
	return `${chars.slice(0, head).join('')}…${chars.slice(chars.length - tail).join('')}`;
}
