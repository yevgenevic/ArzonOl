import type { Lang } from '../i18n/index.ts';
import type { Product } from '../types.ts';
import { CYR_TO_LAT } from './search.ts';

const MAX_SLUG = 60;

/* Название латиницей для адреса: «Угловой диван «Милан»» → uglovoy-divan-milan */
export function productSlug(title: string): string {
	const latin = String(title ?? '')
		.toLowerCase()
		.split('')
		.map((c) => CYR_TO_LAT[c] ?? c)
		.join('')
		.replace(/['‘’ʼʻ`]/g, '')
		.normalize('NFKD')
		.replace(/\p{M}/gu, '');
	const trim = (s: string) => s.replace(/^-+|-+$/g, '');
	let slug = trim(latin.replace(/[^a-z0-9]+/g, '-'));
	if (slug.length > MAX_SLUG) {
		slug = slug.slice(0, MAX_SLUG);
		const cut = slug.lastIndexOf('-');
		if (cut > 0) slug = slug.slice(0, cut);
		slug = trim(slug);
	}
	return slug;
}

type Addressable = Pick<Product, 'id' | 'title'>;

export function productRef(product: Addressable, lang: Lang): string {
	const slug = productSlug(product.title[lang]);
	return slug ? `${slug}-${product.id}` : product.id;
}

export function productPath(product: Addressable, lang: Lang): string {
	return `/${lang}/product/${productRef(product, lang)}`;
}

/* Товар находится по id на конце; из подходящих выбирается самый длинный id */
export function findByRef(ref: string, products: Product[]): Product | undefined {
	if (!ref) return undefined;
	let best: Product | undefined;
	for (const p of products) {
		if (!p.id) continue;
		if ((ref === p.id || ref.endsWith('-' + p.id)) && (!best || p.id.length > best.id.length)) best = p;
	}
	return best;
}
