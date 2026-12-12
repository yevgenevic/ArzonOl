import { error } from '@sveltejs/kit';
import { ALLOW_INDEXING } from '$app/env/private';
import { indexingAllowed, sitemapXml } from '#lib/seo.ts';
import { productPath } from '#lib/catalog/address.ts';
import { LANGS } from '#lib/i18n/index.ts';
import { getCatalogRefs, getProducts } from '#lib/server/api.ts';
import type { RequestHandler } from './$types';

/* Главная, категории и товары на трёх языках. Пока индексация выключена, карты сайта нет */
export const GET: RequestHandler = async ({ url }) => {
	const refs = await getCatalogRefs();
	if (!indexingAllowed(ALLOW_INDEXING, refs.demo)) error(404, 'not-found');
	const products = await getProducts();
	const paths = LANGS.flatMap(({ id: lang }) => [
		`/${lang}`,
		...refs.categories.map((c) => `/${lang}/category/${c.id}`),
		...products.map((p) => productPath(p, lang))
	]);
	return new Response(sitemapXml(url.origin, paths), {
		headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'max-age=300' }
	});
};
