import { pickLang } from '#lib/i18n/detect.ts';
import type { RequestHandler } from './$types';

/* Адрес без языка: отправляем на язык человека. Ответ зависит от cookie и
   заголовка, поэтому кешировать его нельзя */
export const GET: RequestHandler = ({ cookies, request }) => {
	const lang = pickLang(cookies.get('lang'), request.headers.get('accept-language'));
	return new Response(null, {
		status: 302,
		headers: { location: `/${lang}`, 'cache-control': 'no-store', vary: 'accept-language, cookie' }
	});
};
