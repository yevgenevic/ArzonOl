import { error } from '@sveltejs/kit';
import { ALLOW_INDEXING } from '$app/env/private';
import { indexingAllowed, sitemapXml } from '#lib/seo.ts';
import { getCatalogRefs } from '#lib/server/api.ts';
import type { RequestHandler } from './$types';

/* Пока индексация выключена, карты сайта нет */
export const GET: RequestHandler = async ({ url }) => {
	const refs = await getCatalogRefs();
	if (!indexingAllowed(ALLOW_INDEXING, refs.demo)) error(404, 'not-found');
	return new Response(sitemapXml(url.origin, refs.categories.map((c) => c.id)), {
		headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'max-age=300' }
	});
};
