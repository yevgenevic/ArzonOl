import { error, redirect } from '@sveltejs/kit';
import type { Lang } from '#lib/i18n/index.ts';
import { shopId, shopPath, shopRef } from '#lib/seller/shop.ts';
import { getShop } from '#lib/server/api.ts';
import type { PageServerLoad } from './$types';

/* Магазин находится по числу на конце адреса. Не то название — перенаправление на
   правильный адрес; нет такого магазина или он скрыт — 404 */
export const load: PageServerLoad = async ({ params, url }) => {
	const id = shopId(params.ref);
	if (!id) error(404, 'not-found');
	const shop = await getShop(id);
	if (params.ref !== shopRef(shop)) redirect(301, shopPath(shop, params.lang as Lang) + url.search);
	return { shop };
};
