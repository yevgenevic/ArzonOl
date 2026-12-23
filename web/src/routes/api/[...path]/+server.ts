import { json } from '@sveltejs/kit';
import { API_ORIGIN } from '$app/env/private';
import { demoGet } from '#lib/server/demo/index.ts';
import type { RequestHandler } from './$types';

/* Только для демо без бэкенда (API_ORIGIN=demo). В обычной работе /api отдаёт FastAPI
   через прокси, и этот маршрут сюда не доходит */
const handler: RequestHandler = ({ params, request, url }) => {
	if (API_ORIGIN !== 'demo') return json({ detail: 'not-found' }, { status: 404 });
	const path = `/api/${params.path}`;
	if (request.method === 'GET') {
		const hit = demoGet(path);
		if (hit.status === 200) return json(hit.data);
	}
	if (path.startsWith('/api/auth/me')) return json({ detail: 'Требуется вход' }, { status: 401 });
	if (path.startsWith('/api/analytics') || path === '/api/errors') return new Response(null, { status: 204 });
	if (path.startsWith('/api/go/')) return new Response(null, { status: 303, headers: { location: url.origin } });
	return json({ detail: 'Демо-версия без сервера: эта функция недоступна' }, { status: 503 });
};
export const GET = handler, POST = handler, PUT = handler, DELETE = handler;
