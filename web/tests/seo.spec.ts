import { expect, test } from './fixtures.ts';

test('home: title, description, canonical, alternates; closed to search engines while demo', async ({ page }) => {
	await page.goto('/uz');
	await expect(page).toHaveTitle('ArzonOL — O‘zbekistonda mebel, texnika va qurilish materiallari narxlari agregatori');
	await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /marketpleys/);
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'http://localhost:4173/uz');
	expect(await page.locator('link[rel="alternate"][hreflang]').evaluateAll((els) => els.map((el) => `${el.getAttribute('hreflang')} ${el.getAttribute('href')}`)))
		.toEqual(['ru http://localhost:4173/ru', 'uz http://localhost:4173/uz', 'en http://localhost:4173/en', 'x-default http://localhost:4173/ru']);
});

test('titles are in the server html and follow navigation', async ({ page, request }) => {
	expect(await (await request.get('/ru/category/mebel')).text()).toContain('<title>Мебель — цены в Узбекистане | ArzonOL</title>');
	await page.goto('/ru');
	await expect(page).toHaveTitle('ArzonOL — агрегатор цен на мебель, технику и стройматериалы в Узбекистане');
	await page.locator('#cats-grid a[data-cat="mebel"]').click();
	await expect(page).toHaveTitle('Мебель — цены в Узбекистане | ArzonOL');
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'http://localhost:4173/ru/category/mebel');
});

test('search pages are never indexed and have no canonical', async ({ page }) => {
	await page.goto('/en/search?q=sofa');
	await expect(page).toHaveTitle('Search: sofa | ArzonOL');
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
	await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
	await page.goto('/ru/search?q=' + encodeURIComponent('</title><script>alert(1)</script>'));
	await expect(page).toHaveTitle('Поиск: </title><script>alert(1)</script> | ArzonOL');
});

test('robots.txt forbids crawling and there is no sitemap while demo', async ({ request }) => {
	const robots = await request.get('/robots.txt');
	expect(robots.status()).toBe(200);
	expect(robots.headers()['content-type']).toContain('text/plain');
	expect(robots.headers()['x-content-type-options']).toBe('nosniff');
	expect(await robots.text()).toBe('User-agent: *\nDisallow: /\n');
	expect((await request.get('/sitemap.xml')).status()).toBe(404);
});

test('product page: noindex while closed, no structured data, alternates use each language slug', async ({ page }) => {
	await page.goto('/ru/product/uglovoy-divan-milan-f01');
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
	await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
	const hrefs = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((els) => els.map((el) => new URL(el.getAttribute('href')!).pathname));
	expect(hrefs).toEqual(['/ru/product/uglovoy-divan-milan-f01', '/uz/product/burchak-divan-milan-f01', '/en/product/corner-sofa-milan-f01', '/ru/product/uglovoy-divan-milan-f01']);
});

test('a shared link has a card: own picture for a product, common one elsewhere', async ({ request }) => {
	const tag = (html: string, name: string) => html.match(new RegExp(`<meta property="og:${name}" content="([^"]*)"`))?.[1] ?? '';
	const image = async (html: string) => {
		const src = tag(html, 'image');
		expect(src).toMatch(/^http/);
		const answer = await request.get(src);
		expect(answer.status(), src).toBe(200);
		expect(answer.headers()['content-type']).toContain('image/jpeg');
		return new URL(src).pathname;
	};
	const home = await (await request.get('/uz')).text();
	expect(await image(home)).toBe('/og/uz.jpg');
	expect(tag(home, 'title')).toContain('ArzonOL');
	expect(tag(home, 'url')).toBe('http://localhost:4173/uz');
	const product = await (await request.get('/ru/product/uglovoy-divan-milan-f01')).text();
	expect(await image(product)).toBe('/assets/img/products/furniture/f01.jpg');
	expect(tag(product, 'title')).toContain('Милан');
	expect(tag(product, 'description').replace(/\s/g, '')).toContain('8900000');
});
