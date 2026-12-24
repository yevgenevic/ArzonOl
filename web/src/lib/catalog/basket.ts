import type { Product } from '../types.ts';
import { lowestPrice } from './prices.ts';

/* Несколько товаров вместе: сколько стоят там, где каждый дешевле, и сколько выйдет
   в одном магазине. Считают калькулятор ремонта и «Мои цены» */
export interface Line {
	product: Product;
	/* На что умножается цена: штуки, упаковки или м² */
	amount: number;
	/* Самая низкая сумма за нужное количество; null — нигде нет в наличии */
	sum: number | null;
}

const cost = (price: number, amount: number): number => Math.round(price * amount);

export function toLine(product: Product, amount: number): Line {
	const price = lowestPrice(product);
	return { product, amount, sum: price === null ? null : cost(price, amount) };
}

export const total = (lines: Line[]): number => lines.reduce((sum, l) => sum + (l.sum ?? 0), 0);

export interface ShopRow {
	platform: string;
	/* Сумма за то, что есть в магазине. У гостя цен магазинов нет — null */
	sum: number | null;
	missing: Product[];
}

/* Весь список в одном магазине. Сначала те, где есть всё, от дешёвого к дорогому; за ними
   те, где не хватает не больше трети. Из двух товаров один — уже половина, такие не нужны */
export function shopRows(lines: Line[]): ShopRow[] {
	const wanted = lines.filter((l) => l.sum !== null);
	const priced = wanted.length > 0 && wanted.every((l) => l.product.offers.length > 0);
	const stock = wanted.map(({ product, amount }) =>
		priced
			? new Map(product.offers.filter((o) => o.inStock).map((o) => [o.platform, cost(o.price, amount)]))
			: new Map(product.availability.filter((a) => a.inStock).map((a) => [a.platform, 0]))
	);
	return [...new Set(stock.flatMap((s) => [...s.keys()]))]
		.map((platform) => ({
			platform,
			sum: priced ? stock.reduce((sum, s) => sum + (s.get(platform) ?? 0), 0) : null,
			missing: wanted.filter((_, i) => !stock[i].has(platform)).map((l) => l.product)
		}))
		.filter((r) => r.missing.length <= Math.floor(wanted.length / 3))
		.sort((a, b) => a.missing.length - b.missing.length || (a.sum ?? 0) - (b.sum ?? 0));
}
