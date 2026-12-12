import { ALLOW_INDEXING } from '$app/env/private';
import { indexingAllowed, robotsTxt } from '#lib/seo.ts';
import { getCatalogRefs } from '#lib/server/api.ts';
import type { RequestHandler } from './$types';

/* Правила для поисковиков зависят от того, демонстрационный ли каталог.
   Если API не отвечает, сайт закрыт: ошибка здесь не должна его открыть */
export const GET: RequestHandler = async ({ url }) => {
	let indexable = false;
	try {
		indexable = indexingAllowed(ALLOW_INDEXING, (await getCatalogRefs()).demo);
	} catch {
		/* остаётся закрытым */
	}
	return new Response(robotsTxt(indexable, url.origin), {
		headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'max-age=300' }
	});
};
