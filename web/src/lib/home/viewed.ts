import { MAX_VIEWED, VIEWED_KEY } from '../analytics.ts';
import { lowestPrice } from '../catalog/prices.ts';
import type { Lang } from '../i18n/index.ts';
import { readStored, remembers } from '../storage.ts';
import type { Product } from '../types.ts';

/* «Недавно смотрели». price — самая низкая цена при последнем просмотре; null — неизвестна:
   товара не было в наличии или смотрели до того, как цену начали запоминать */
export interface Seen {
	id: string;
	price: number | null;
}

/* Что помнит этот браузер: пары [товар, цена]. Первые записи были без цены, одной строкой */
export function readViewed(storage?: Pick<Storage, 'getItem'>): Seen[] {
	const list = remembers(storage) ? readStored<unknown>([VIEWED_KEY], [], storage) : [];
	if (!Array.isArray(list)) return [];
	return list.flatMap((entry) => {
		const [id, price] = Array.isArray(entry) ? entry : [entry];
		return typeof id === 'string' ? [{ id, price: Number.isFinite(price) ? (price as number) : null }] : [];
	});
}

export interface ViewedItem {
	product: Product;
	price: number | null;
	drop: number;
}

/* Товары блока. Списки — от главного к запасному: одинаковые товары берём из первого.
   drop — на сколько подешевел; такие стоят впереди, остальные — в порядке просмотра */
export function viewedItems(products: Product[], ...lists: Seen[][]): ViewedItem[] {
	const seen = new Map<string, number | null>();
	for (const { id, price } of lists.flat()) if (!seen.has(id)) seen.set(id, price);
	return [...seen]
		.flatMap(([id, before]) => {
			const product = products.find((p) => p.id === id);
			if (!product) return []; // снят с продажи
			const price = lowestPrice(product);
			return [{ product, price, drop: before && price ? Math.max(0, before - price) : 0 }];
		})
		.sort((a, b) => Number(b.drop > 0) - Number(a.drop > 0))
		.slice(0, MAX_VIEWED);
}

/* short — рядом со стрелкой вниз, full — целиком: для подсказки и чтения вслух */
export const DROP: Record<Lang, { short: string; full: string }> = {
	ru: { short: 'на {sum}', full: 'Цена снизилась с прошлого просмотра на {sum}' },
	uz: { short: '{sum} ga', full: "Oxirgi marta ko'rganingizdan beri narx {sum} ga tushdi" },
	en: { short: 'by {sum}', full: 'The price has dropped by {sum} since you last viewed it' }
};
