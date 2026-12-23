import { json } from '@sveltejs/kit';
import { API_ORIGIN } from '$app/env/private';
import { demoAnswer } from '#lib/server/demo/answer.ts';
import type { RequestHandler } from './$types';

/* Только для демо без бэкенда (API_ORIGIN=demo). В обычной работе /api отдаёт FastAPI
   через прокси, и этот маршрут сюда не доходит */
const handler: RequestHandler = async ({ params, request, url, cookies }) => {
	if (API_ORIGIN !== 'demo') return json({ detail: 'not-found' }, { status: 404 });
	const body = request.method === 'GET' ? null : await request.json().catch(() => null);
	const answer = demoAnswer({ method: request.method, path: `/api/${params.path}`, query: url.searchParams, body }, cookies);
	// Ответ зависит от cookie: общий кеш отдал бы открытые цены гостю
	const headers = { 'cache-control': 'private, no-store' };
	if (answer.location) return new Response(null, { status: answer.status, headers: { ...headers, location: answer.location, 'x-robots-tag': 'noindex, nofollow' } });
	if (answer.status === 204) return new Response(null, { status: 204, headers });
	return json(answer.data ?? { detail: 'not-found' }, { status: answer.status, headers });
};
export const GET = handler, POST = handler, PUT = handler, DELETE = handler;
