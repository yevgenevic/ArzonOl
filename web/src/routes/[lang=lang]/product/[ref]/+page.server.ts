import { findByRef } from '#lib/catalog/address.ts';
import { getProductDetails } from '#lib/server/api.ts';
import type { PageServerLoad } from './$types';

/* Описание и характеристики рендерятся на сервере: их читают поисковики.
   Неизвестный товар здесь не обрабатывается: 404 отдаёт +page.ts */
export const load: PageServerLoad = async ({ params, parent }) => {
	const { products } = await parent();
	const product = findByRef(params.ref, products);
	return { details: product ? await getProductDetails(product.id) : null };
};
