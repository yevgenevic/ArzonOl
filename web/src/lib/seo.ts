import { swapLang } from './i18n/detect.ts';
import { galleryImages } from './catalog/product.ts';
import { LANGS, type Lang } from './i18n/index.ts';
import type { Product } from './types.ts';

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

/* Ответ на /robots.txt. Закрытому сайту API не нужен. Если сайт открыт, а API
   не отвечает, это ошибка сервера (503), а не запрет: запрет поисковик выполнил
   бы и перестал обходить весь сайт из-за минутного сбоя */
export async function robotsAnswer(
	allowed: boolean,
	isDemo: () => Promise<boolean>,
	origin: string
): Promise<{ status: number; body: string; cache: string }> {
	if (!allowed) return { status: 200, body: robotsTxt(false, origin), cache: 'max-age=300' };
	try {
		const demo = await isDemo();
		return { status: 200, body: robotsTxt(indexingAllowed(allowed, demo), origin), cache: 'max-age=300' };
	} catch {
		return { status: 503, body: '', cache: 'no-store' };
	}
}

const escapeXml = (text: string) =>
	text.replace(/[&<>'"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&apos;', '"': '&quot;' })[c]!);

/* Карта сайта из готовых путей (/ru, /ru/category/…, /ru/product/…) */
export function sitemapXml(origin: string, paths: string[]): string {
	const body = paths.map((path) => `\t<url><loc>${escapeXml(origin + encodeURI(path))}</loc></url>`).join('\n');
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

/* Разметка товара для поисковиков. Из цен — только самая низкая (как видит гость) */
export function productJsonLd(product: Product, a: { lang: Lang; name: string; url: string; origin: string; description?: string }): object {
	const data: Record<string, unknown> = {
		'@context': 'https://schema.org',
		'@type': 'Product',
		name: a.name,
		brand: { '@type': 'Brand', name: product.brand },
		sku: product.id,
		image: galleryImages(product)
			.filter(Boolean)
			.map((src) => new URL(src, a.origin).href),
		url: a.url
	};
	if (a.description) data.description = a.description;
	if (product.minPrice != null) {
		data.offers = {
			'@type': 'AggregateOffer',
			lowPrice: product.minPrice,
			priceCurrency: 'UZS',
			offerCount: product.offersCount,
			availability: 'https://schema.org/InStock'
		};
	}
	if (product.reviews > 0) data.aggregateRating = { '@type': 'AggregateRating', ratingValue: product.rating, reviewCount: product.reviews };
	return data;
}

/* JSON внутри <script>: ни одна строка данных не закроет тег */
export function jsonLdScript(data: object): string {
	const json = JSON.stringify(data).replace(/[<>&\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
	return `<script type="application/ld+json">${json}</script>`;
}
