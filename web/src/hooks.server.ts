import type { Handle } from '@sveltejs/kit/hooks';
import { API_ORIGIN } from '$app/env/private';
import { langFromPath } from '#lib/i18n/detect.ts';
import { DEFAULT_LANG, isLang, type Lang } from '#lib/i18n/index.ts';

/* Те же заголовки, что ставит FastAPI (backend/main.py); политика CSP задана
   в vite.config.ts */
const SECURITY_HEADERS = {
	'X-Content-Type-Options': 'nosniff',
	'X-Frame-Options': 'DENY',
	'Referrer-Policy': 'strict-origin-when-cross-origin'
};

/* Админка для показа по ссылке — только в демо. На настоящем сайте /admin отдаёт FastAPI */
async function demoPanel({ pathname, origin, searchParams }: URL, lang: Lang): Promise<Response | null> {
	// Прежний адрес страницы с графиками: ссылку уже могли разослать
	if (pathname === `/${lang}/analytics`) return new Response(null, { status: 302, headers: { location: `/admin?lang=${lang}#analytics` } });
	if (pathname !== '/admin') return null;
	const asked = searchParams.get('lang');
	return (await import('#lib/server/demo/panel-page.ts')).panelPage(isLang(asked) ? asked : DEFAULT_LANG, origin);
}

export const handle: Handle = async ({ event, resolve }) => {
	const lang = isLang(event.params.lang)
		? event.params.lang
		: (langFromPath(event.url.pathname) ?? DEFAULT_LANG);
	const response = (API_ORIGIN === 'demo' && (await demoPanel(event.url, lang))) || (await resolve(event, {
		// <html lang> должен быть верным уже в HTML с сервера, до запуска скриптов
		transformPageChunk: ({ html }) => html.replace('%lang%', lang)
	}));
	for (const [name, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(name, value);
	return response;
};
