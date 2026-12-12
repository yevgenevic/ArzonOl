import type { Offer, Product } from '../types.ts';

/* Вычисления над предложениями — перенос из frontend/assets/js/data.js.
   Гостю offers приходят пустыми: у него из цен есть только minPrice. */
type Priced = Pick<Product, 'offers'> & Partial<Pick<Product, 'minPrice' | 'availability' | 'offersCount'>>;

/* Нет предложений в наличии — нет и цены: вызывающий обязан обработать null */
function offerPool(product: Priced | null | undefined): Offer[] | null {
	if (!product?.offers?.length) return null;
	const inStock = product.offers.filter((o) => o && o.inStock);
	return inStock.length ? inStock : null;
}

export function bestOffer(product: Priced | null | undefined): Offer | null {
	const pool = offerPool(product);
	if (!pool) return null;
	return pool.reduce((min, cur) => (cur.price < min.price ? cur : min), pool[0]);
}

function worstOffer(product: Priced | null | undefined): Offer | null {
	const pool = offerPool(product);
	if (!pool) return null;
	return pool.reduce((max, cur) => (cur.price > max.price ? cur : max), pool[0]);
}

export function priceRange(product: Priced): { min: number | null; max: number | null } {
	return { min: bestOffer(product)?.price ?? null, max: worstOffer(product)?.price ?? null };
}

export function savings(product: Priced): { amount: number; percent: number } {
	const { min, max } = priceRange(product);
	if (min === null || max === null) return { amount: 0, percent: 0 };
	const diff = Math.max(0, max - min);
	return { amount: diff, percent: max > 0 ? Math.round((diff / max) * 100) : 0 };
}

/* Самая низкая цена товара: у вошедшего — из предложений, у гостя — minPrice */
export function lowestPrice(product: Priced): number | null {
	return bestOffer(product)?.price ?? product.minPrice ?? null;
}

export function inStockCount(product: Priced): number {
	const list = product.availability?.length ? product.availability : (product.offers ?? []);
	return list.filter((o) => o && o.inStock).length;
}

export function offersCount(product: Priced): number {
	return product.offersCount ?? (product.offers ?? []).length;
}
