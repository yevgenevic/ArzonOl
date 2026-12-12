import { pickLang } from '#lib/i18n/detect.ts';
import { rootTarget } from '#lib/root.ts';
import { getProducts } from '#lib/server/api.ts';
import type { RequestHandler } from './$types';

/* Адрес без языка: отправляем на язык человека, старые ссылки на товар — на
   страницу товара. Ответ зависит от cookie и заголовка: кешировать нельзя */
export const GET: RequestHandler = async ({ cookies, request, url, fetch }) => {
	const lang = pickLang(cookies.get('lang'), request.headers.get('accept-language'));
	const products = url.searchParams.has('product') ? await getProducts(fetch).catch(() => null) : null;
	const { location, status } = rootTarget(url, lang, products);
	return new Response(null, {
		status,
		headers: { location, 'cache-control': 'no-store', vary: 'accept-language, cookie' }
	});
};
