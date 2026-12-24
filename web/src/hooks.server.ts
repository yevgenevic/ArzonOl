import type { Handle } from '@sveltejs/kit/hooks';
import { API_ORIGIN } from '$app/env/private';
import { langFromPath } from '#lib/i18n/detect.ts';
import { DEFAULT_LANG, isLang } from '#lib/i18n/index.ts';

/* Те же заголовки, что ставит FastAPI (backend/main.py); политика CSP задана
   в vite.config.ts */
const SECURITY_HEADERS = {
	'X-Content-Type-Options': 'nosniff',
	'X-Frame-Options': 'DENY',
	'Referrer-Policy': 'strict-origin-when-cross-origin'
};

export const handle: Handle = async ({ event, resolve }) => {
	const lang = isLang(event.params.lang)
		? event.params.lang
		: (langFromPath(event.url.pathname) ?? DEFAULT_LANG);
	// Аналитика для показа по ссылке есть только в демо. На настоящем сайте это обычная 404
	const demand = API_ORIGIN === 'demo' && event.url.pathname === `/${lang}/analytics`;
	const response = demand
		? (await import('#lib/server/demo/demand-page.ts')).demandPage(lang, event.url.origin)
		: await resolve(event, {
				// <html lang> должен быть верным уже в HTML с сервера, до запуска скриптов
				transformPageChunk: ({ html }) => html.replace('%lang%', lang)
			});
	for (const [name, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(name, value);
	return response;
};
