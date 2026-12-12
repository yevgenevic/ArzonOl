import { getContext, setContext } from 'svelte';
import type { CatalogRefs, Product } from '../types.ts';

export interface Catalog {
	refs: CatalogRefs;
	products: Product[];
	/* Открыты ли цены: с сервера всегда false, после входа (этап 3) — true */
	unlocked: boolean;
}

const KEY = Symbol('catalog');

/* Макет отдаёт функцию: после входа каталог подменится открытым, а компоненты
   останутся теми же */
export function provideCatalog(get: () => Catalog): void {
	setContext(KEY, get);
}

export function useCatalog(): Catalog {
	const get = getContext<() => Catalog>(KEY);
	return {
		get refs() {
			return get().refs;
		},
		get products() {
			return get().products;
		},
		get unlocked() {
			return get().unlocked;
		}
	};
}
