import type { Handle } from '@sveltejs/kit/hooks';
import { DEFAULT_LANG, isLang } from '#lib/i18n/index.ts';

/* Те же заголовки, что ставит FastAPI (backend/main.py); политика CSP задана
   в vite.config.ts */
const SECURITY_HEADERS = {
	'X-Content-Type-Options': 'nosniff',
	'X-Frame-Options': 'DENY',
	'Referrer-Policy': 'strict-origin-when-cross-origin'
};

export const handle: Handle = async ({ event, resolve }) => {
	const lang = isLang(event.params.lang) ? event.params.lang : DEFAULT_LANG;
	const response = await resolve(event, {
		// <html lang> должен быть верным уже в HTML с сервера, до запуска скриптов
		transformPageChunk: ({ html }) => html.replace('%lang%', lang)
	});
	for (const [name, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(name, value);
	return response;
};
