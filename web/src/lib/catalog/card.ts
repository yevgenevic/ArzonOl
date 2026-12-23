import type { Platform, Product } from '../types.ts';
import { inStockCount, lowestPrice, offersCount } from './prices.ts';

/* Первая графема строки. name[0] режет эмодзи пополам («🦊 Fox» → пустой
   квадрат), поэтому идём по графемам, а без Segmenter — по кодовым точкам */
export function firstGrapheme(value: unknown): string {
	const str = String(value ?? '').trim();
	if (!str) return '';
	if (typeof Intl !== 'undefined' && Intl.Segmenter) {
		for (const { segment } of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(str)) return segment;
	}
	return [...str][0];
}

export interface ShopDot {
	id: string;
	name: string;
	color: string;
	letter: string;
	out: boolean;
}

/* Что показывает ценник карточки: самая низкая цена, магазины и наличие.
   Гостю магазины идут как пришли из API, по названию: по порядку нельзя понять,
   у кого дешевле. Вошедшему — от дешёвого к дорогому, без наличия в конце */
export interface TagView {
	price: number | null;
	shops: ShopDot[];
	inStock: number;
	total: number;
}

export function tagView(product: Product, platforms: Platform[]): TagView {
	const availability = [...(product.availability ?? [])];
	const offers = product.offers ?? [];
	if (offers.length) {
		const rank = (id: string) => offers.find((o) => o.platform === id)?.price ?? Infinity;
		availability.sort((a, b) => Number(b.inStock) - Number(a.inStock) || rank(a.platform) - rank(b.platform) || 0);
	}
	const shops = availability.map((a) => {
		const platform = platforms.find((p) => p.id === a.platform);
		const name = platform?.name ?? a.platform;
		return { id: a.platform, name, color: platform?.color ?? '#787574', letter: firstGrapheme(name), out: !a.inStock };
	});
	return {
		price: lowestPrice(product),
		shops,
		inStock: inStockCount(product),
		total: availability.length || offersCount(product)
	};
}
