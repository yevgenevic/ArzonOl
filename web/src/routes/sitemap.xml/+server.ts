import { error } from '@sveltejs/kit';
import { ALLOW_INDEXING } from '$app/env/private';
import { indexingAllowed, sitemapXml } from '#lib/seo.ts';
import { productPath } from '#lib/catalog/address.ts';
import { LANGS } from '#lib/i18n/index.ts';
import { shopId, shopPath } from '#lib/seller/shop.ts';
import { getCatalogRefs, getProducts } from '#lib/server/api.ts';
import type { RequestHandler } from './$types';

/* Главная, калькулятор, категории, товары и магазины продавцов на трёх языках. Пока индексация выключена, карты сайта нет */
export const GET: RequestHandler = async ({ url }) => {
	const refs = await getCatalogRefs();
	if (!indexingAllowed(ALLOW_INDEXING, refs.demo)) error(404, 'not-found');
	const products = await getProducts();
	// Магазин без единой цены — пустая страница: поиску она не нужна
	const shops = refs.platforms.filter((s) => s.kind === 'seller' && products.some((p) => p.availability.some((a) => a.platform === s.id)));
	const paths = LANGS.flatMap(({ id: lang }) => [
		`/${lang}`,
		`/${lang}/constructor`,
		`/${lang}/calculator`,
		...refs.categories.map((c) => `/${lang}/category/${c.id}`),
		...products.map((p) => productPath(p, lang)),
		...shops.map((s) => shopPath({ id: shopId(s.id), name: s.name }, lang))
	]);
	return new Response(sitemapXml(url.origin, paths), {
		headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'max-age=300' }
	});
};
