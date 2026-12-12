import { getCatalogRefs, getProducts } from '#lib/server/api.ts';
import type { LayoutServerLoad } from './$types';

/* Справочники и товары нужны на любой странице каталога; от языка они не зависят.
   Запрос гостевой — в данных страницы нет цен, кроме самой низкой */
export const load: LayoutServerLoad = async () => {
	const [refs, products] = await Promise.all([getCatalogRefs(), getProducts()]);
	return { refs, products };
};
