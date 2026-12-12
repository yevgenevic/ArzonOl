import { productPath } from './catalog/address.ts';
import type { Lang } from './i18n/index.ts';
import type { Product } from './types.ts';

/* Куда вести с корня. Старые ссылки старой витрины `/?product=id` — постоянно
   на адрес товара; остальное — на язык человека. Прочие параметры сохраняются */
export function rootTarget(url: URL, lang: Lang, products: Product[] | null): { location: string; status: 301 | 302 } {
	const params = new URLSearchParams(url.search);
	const id = params.get('product');
	params.delete('product');
	const rest = params.size ? `?${params}` : '';
	const product = id ? products?.find((p) => p.id === id) : undefined;
	if (product) return { location: productPath(product, lang) + rest, status: 301 };
	return { location: `/${lang}${rest}`, status: 302 };
}
