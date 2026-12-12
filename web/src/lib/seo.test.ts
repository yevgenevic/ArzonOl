import { expect, test } from 'vitest';
import { alternates, indexingAllowed, robotsAnswer, robotsTxt, sitemapXml } from './seo.ts';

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
	const xml = sitemapXml('https://arzonol.uz', ['mebel', 'a&b']);
	expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
	expect(xml.match(/<url>/g)).toHaveLength(9);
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
