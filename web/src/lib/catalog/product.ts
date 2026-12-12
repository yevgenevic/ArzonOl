import type { Product } from '../types.ts';
import { offersCount } from './prices.ts';

/* Строки предложений в окне товара. Гостю цены магазинов не приходят —
   только число закрытых строк; этап 3 добавит { kind: 'open'; rows: ... } */
export type OffersView = { kind: 'empty' } | { kind: 'locked'; count: number };

export function offersView(product: Product, unlocked: boolean): OffersView {
	void unlocked; // вошедшего пользователя обслуживает этап 3
	const count = offersCount(product);
	return count > 0 ? { kind: 'locked', count } : { kind: 'empty' };
}

/* Главное фото и миниатюры без повторов и пустых строк; без фото — одна рамка с заглушкой */
export function galleryImages(product: Pick<Product, 'image' | 'thumbs'>): string[] {
	const list = [product.image, ...(product.thumbs ?? [])].filter((src, i, all) => Boolean(src) && all.indexOf(src) === i);
	return list.length ? list : [''];
}
