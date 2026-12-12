import type { Product } from '../types.ts';
import { offersCount } from './prices.ts';

/* Строки предложений в окне товара. Гостю цены магазинов не приходят —
   только число закрытых строк; вошедшему — сами предложения */
export type OffersView = { kind: 'empty' } | { kind: 'locked'; count: number } | { kind: 'open' };

export function offersView(product: Product, unlocked: boolean): OffersView {
	if (unlocked) return product.offers.length ? { kind: 'open' } : { kind: 'empty' };
	const count = offersCount(product);
	return count > 0 ? { kind: 'locked', count } : { kind: 'empty' };
}

/* Главное фото и миниатюры без повторов и пустых строк; без фото — одна рамка с заглушкой */
export function galleryImages(product: Pick<Product, 'image' | 'thumbs'>): string[] {
	const list = [product.image, ...(product.thumbs ?? [])].filter((src, i, all) => Boolean(src) && all.indexOf(src) === i);
	return list.length ? list : [''];
}
