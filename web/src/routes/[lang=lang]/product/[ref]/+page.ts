import { error, redirect } from '@sveltejs/kit';
import { findByRef, productPath, productRef } from '#lib/catalog/address.ts';
import type { PageLoad } from './$types';

/* Товар находится по id на конце адреса. Не тот slug — постоянное перенаправление
   на правильный адрес (параметры остаются); нет такого товара — 404 */
export const load: PageLoad = async ({ params, parent, url, data }) => {
	const { products, lang } = await parent();
	const product = findByRef(params.ref, products);
	if (!product) error(404, 'not-found');
	if (params.ref !== productRef(product, lang)) redirect(301, productPath(product, lang) + url.search);
	return { product, details: data.details };
};
