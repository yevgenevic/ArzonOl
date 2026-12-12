import { ALLOW_INDEXING } from '$app/env/private';
import { robotsAnswer } from '#lib/seo.ts';
import { getCatalogRefs } from '#lib/server/api.ts';
import type { RequestHandler } from './$types';

/* Правила для поисковиков: закрыто, пока индексация не разрешена настройкой
   и каталог демонстрационный (подробности — robotsAnswer) */
export const GET: RequestHandler = async ({ url }) => {
	const answer = await robotsAnswer(ALLOW_INDEXING, async () => (await getCatalogRefs()).demo, url.origin);
	return new Response(answer.body, {
		status: answer.status,
		headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': answer.cache }
	});
};
