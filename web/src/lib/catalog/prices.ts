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

function worstPrice(product: Priced): number | null {
	return priceRange(product).max;
}

/* История цен — только настоящие точки */
export function priceHistory(product: Partial<Pick<Product, 'history'>> | null | undefined): { date: string; price: number }[] {
	return (product?.history ?? []).filter((h) => Number.isFinite(h.price) && h.price > 0);
}

export function priceTrend(product: Partial<Pick<Product, 'history'>> | null | undefined): {
	diff: number;
	percent: number;
	isDrop: boolean;
	isAllTimeLow: boolean;
} {
	const history = priceHistory(product);
	if (history.length < 2) return { diff: 0, percent: 0, isDrop: false, isAllTimeLow: false };
	const start = history[0].price;
	const current = history[history.length - 1].price;
	const diff = start - current;
	const minPrice = Math.min(...history.map((h) => h.price));
	return { diff, percent: start > 0 ? Math.round((diff / start) * 100) : 0, isDrop: diff > 0, isAllTimeLow: current <= minPrice };
}

/* Итоги комплекта. Товар без наличия в сумму не входит: его цены сейчас нет */
export function totalBundleSavings(products: Priced[]): { bestTotal: number; worstTotal: number; savedAmount: number; savedPercent: number } {
	const priced = products.filter((p) => bestOffer(p));
	if (!priced.length) return { bestTotal: 0, worstTotal: 0, savedAmount: 0, savedPercent: 0 };
	const bestTotal = priced.reduce((s, p) => s + bestOffer(p)!.price, 0);
	const worstTotal = priced.reduce((s, p) => s + (worstPrice(p) ?? 0), 0);
	const savedAmount = Math.max(0, worstTotal - bestTotal);
	return { bestTotal, worstTotal, savedAmount, savedPercent: worstTotal > 0 ? Math.round((savedAmount / worstTotal) * 100) : 0 };
}

/* Срок доставки с поправкой на регион */
export function deliveryDays(offer: Pick<Offer, 'delivery'> | null, regionOffset: number): number {
	return (offer ? offer.delivery : 1) + regionOffset;
}

/* Где цена относительно цели. Без наличия текущей цены нет — и цель не достигнута */
export function trackStatus(product: Priced, target: number | null): { current: number | null; gap: number | null; reached: boolean } {
	const current = bestOffer(product)?.price ?? null;
	const gap = target != null && current !== null ? current - target : null;
	return { current, gap, reached: gap !== null && gap <= 0 };
}
