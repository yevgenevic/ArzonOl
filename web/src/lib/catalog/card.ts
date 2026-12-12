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

/* Буква на фирменном цвете: берём тот цвет текста, что контрастнее */
export function inkOn(hex: string): '#000000' | '#ffffff' {
	const [r, g, b] = [1, 3, 5]
		.map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
		.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
	const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
	return (lum + 0.05) / 0.05 > 1.05 / (lum + 0.05) ? '#000000' : '#ffffff';
}

export interface ShopDot {
	id: string;
	name: string;
	color: string;
	letter: string;
	out: boolean;
}

/* Что показывает ценник карточки: самая низкая цена, магазины и наличие.
   Порядок магазинов — как пришёл из API: гостю он отдан по названию, и по
   нему нельзя понять, у кого дешевле */
export interface TagView {
	price: number | null;
	shops: ShopDot[];
	inStock: number;
	total: number;
}

export function tagView(product: Product, platforms: Platform[]): TagView {
	const availability = product.availability ?? [];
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
