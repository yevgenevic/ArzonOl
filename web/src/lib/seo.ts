import { swapLang } from './i18n/detect.ts';
import { LANGS } from './i18n/index.ts';

/* Поисковикам витрина открывается, только когда это разрешено настройкой
   ALLOW_INDEXING=1 и каталог перестал быть демонстрационным (ARZONOL_DEMO=0).
   Иначе на всех страницах noindex, robots.txt закрывает сайт, карты сайта нет. */
export function indexingAllowed(allowed: boolean, demo: boolean): boolean {
	return allowed && !demo;
}

type Address = { pathname: string; search: string; hash: string };

/* Та же страница на каждом языке; параметры и якорь в такие ссылки не попадают */
export function alternates(origin: string, url: Address): { hreflang: string; href: string }[] {
	const clean = { pathname: url.pathname, search: '', hash: '' };
	const href = (lang: (typeof LANGS)[number]['id']) => origin + swapLang(clean, lang);
	return [...LANGS.map((l) => ({ hreflang: l.id as string, href: href(l.id) })), { hreflang: 'x-default', href: href('ru') }];
}

export function robotsTxt(indexable: boolean, origin: string): string {
	if (!indexable) return 'User-agent: *\nDisallow: /\n';
	// Результаты поиска в выдаче не нужны: это бесконечное число страниц
	return `User-agent: *\nAllow: /\nDisallow: /*/search\n\nSitemap: ${origin}/sitemap.xml\n`;
}

const escapeXml = (text: string) =>
	text.replace(/[&<>'"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&apos;', '"': '&quot;' })[c]!);

/* Главная и категории на трёх языках; товары добавит этап «Товар» */
export function sitemapXml(origin: string, categoryIds: string[]): string {
	const paths = ['', ...categoryIds.map((id) => `/category/${encodeURI(id)}`)];
	const urls = LANGS.flatMap((l) => paths.map((path) => `${origin}/${l.id}${path}`));
	const body = urls.map((loc) => `\t<url><loc>${escapeXml(loc)}</loc></url>`).join('\n');
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}
