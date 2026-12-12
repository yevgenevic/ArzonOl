import { expect, test } from 'vitest';
import { alternates, indexingAllowed, jsonLdScript, productJsonLd, robotsAnswer, robotsTxt, sitemapXml } from './seo.ts';
import type { Product } from './types.ts';

test('indexing needs both the setting and a real catalogue', () => {
	expect(indexingAllowed(true, false)).toBe(true);
	expect(indexingAllowed(true, true)).toBe(false);
	expect(indexingAllowed(false, false)).toBe(false);
	expect(indexingAllowed(false, true)).toBe(false);
});

test('alternates cover three languages and a default, without query or hash', () => {
	expect(alternates('https://arzonol.uz', { pathname: '/uz/category/mebel', search: '?x=1', hash: '#a' })).toEqual([
		{ hreflang: 'ru', href: 'https://arzonol.uz/ru/category/mebel' },
		{ hreflang: 'uz', href: 'https://arzonol.uz/uz/category/mebel' },
		{ hreflang: 'en', href: 'https://arzonol.uz/en/category/mebel' },
		{ hreflang: 'x-default', href: 'https://arzonol.uz/ru/category/mebel' }
	]);
});

test('robots.txt', () => {
	expect(robotsTxt(false, 'https://arzonol.uz')).toBe('User-agent: *\nDisallow: /\n');
	const open = robotsTxt(true, 'https://arzonol.uz');
	expect(open).toContain('Allow: /\n');
	expect(open).toContain('Disallow: /*/search\n');
	expect(open).toContain('Sitemap: https://arzonol.uz/sitemap.xml\n');
});

test('sitemap lists home and categories in three languages and escapes ids', () => {
	const xml = sitemapXml('https://arzonol.uz', ['/ru', '/uz/category/mebel', '/en/category/a&b']);
	expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
	expect(xml.match(/<url>/g)).toHaveLength(3);
	expect(xml).toContain('<loc>https://arzonol.uz/uz/category/mebel</loc>');
	expect(xml).toContain('a&amp;b');
	expect(xml).not.toContain('a&b<');
});

test('robots answer: closed without asking the API; an outage is a 503, never a ban', async () => {
	const never = async () => {
		throw new Error('must not be called');
	};
	expect(await robotsAnswer(false, never, 'https://arzonol.uz')).toEqual({ status: 200, body: 'User-agent: *\nDisallow: /\n', cache: 'max-age=300' });

	const down = async () => {
		throw new Error('api down');
	};
	expect(await robotsAnswer(true, down, 'https://arzonol.uz')).toEqual({ status: 503, body: '', cache: 'no-store' });

	const open = await robotsAnswer(true, async () => false, 'https://arzonol.uz');
	expect(open.status).toBe(200);
	expect(open.body).toContain('Allow: /\n');
	expect((await robotsAnswer(true, async () => true, 'https://arzonol.uz')).body).toBe('User-agent: *\nDisallow: /\n');
});

test('json-ld cannot close its script tag', () => {
	const evil = '</script><img src=x onerror=alert(1)>\u2028&';
	const html = jsonLdScript({ name: evil });
	expect(html).not.toContain('</script><img');
	const inner = html.slice(html.indexOf('>') + 1, html.lastIndexOf('</script>'));
	expect(JSON.parse(inner).name).toBe(evil);
});

test('product json-ld carries only the lowest price', () => {
	const base = { id: 'f01', brand: 'B', image: '/assets/a.jpg', thumbs: [], rating: 4.5, reviews: 0, minPrice: null, offersCount: 3 } as unknown as Product;
	const a = { lang: 'ru' as const, name: 'N', url: 'https://x/ru/product/n-f01', origin: 'https://x' };
	const bare = productJsonLd(base, a) as Record<string, unknown>;
	expect(bare.offers).toBeUndefined();
	expect(bare.aggregateRating).toBeUndefined();
	expect(bare.image).toEqual(['https://x/assets/a.jpg']);
	const full = productJsonLd({ ...base, minPrice: 1000, reviews: 7 }, a) as Record<string, Record<string, unknown>>;
	expect(Object.keys(full.offers).sort()).toEqual(['@type', 'availability', 'lowPrice', 'offerCount', 'priceCurrency']);
	expect(full.offers.lowPrice).toBe(1000);
	expect(full.aggregateRating.reviewCount).toBe(7);
});

test('product json-ld carries the description only when there is one', () => {
	const base = { id: 'f01', brand: 'B', image: '/a.jpg', thumbs: [], rating: 4, reviews: 0, minPrice: null, offersCount: 1 } as unknown as Product;
	const a = { lang: 'ru' as const, name: 'N', url: 'https://x/p', origin: 'https://x' };
	expect((productJsonLd(base, a) as Record<string, unknown>).description).toBeUndefined();
	expect((productJsonLd(base, { ...a, description: '' }) as Record<string, unknown>).description).toBeUndefined();
	expect((productJsonLd(base, { ...a, description: 'Диван' }) as Record<string, unknown>).description).toBe('Диван');
});
