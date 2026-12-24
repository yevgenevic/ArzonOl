import { expect, test } from './fixtures.ts';

const API = 'http://127.0.0.1:8100';
const F01 = { ru: '/ru/product/uglovoy-divan-milan-f01', uz: '/uz/product/burchak-divan-milan-f01' };
type P = { id: string; image: string; minPrice: number | null; offersCount: number };

async function f01(request: import('@playwright/test').APIRequestContext): Promise<P> {
	const list: P[] = (await (await request.get(`${API}/api/products`)).json()).products;
	return list.find((p) => p.id === 'f01')!;
}

test('direct address renders the product page on the server', async ({ request }) => {
	const p = await f01(request);
	const response = await request.get(F01.ru);
	expect(response.status()).toBe(200);
	const html = await response.text();
	expect(html).toContain('<h1');
	expect(html).toContain('Угловой диван «Милан»');
	expect(html).toContain(`src="${p.image}"`);
	expect(html.replace(/[\s  ]/g, '')).toContain(String(p.minPrice));
	expect(html).toMatch(/rel="canonical" href="http[^"]*\/ru\/product\/uglovoy-divan-milan-f01"/);
});

test('page shows guest blocks', async ({ page, request }) => {
	const p = await f01(request);
	await page.goto(F01.ru);
	await expect(page.locator('.offer-row--skeleton')).toHaveCount(p.offersCount);
	await expect(page.locator('.offers-gate')).toBeVisible();
	await expect(page.locator('.offers-gate__title')).toHaveText('Все цены по магазинам — после входа');
	await expect(page.locator('#sheet-chart-box')).toBeHidden();
	await expect(page.locator('.sheet__close')).toHaveCount(0);
	await expect(page.locator('h1#sheet-title')).toHaveText('Угловой диван «Милан»');
	await expect(page.locator('.product-page__crumbs a[href="/ru/category/mebel"]')).toBeVisible();
	await expect(page.locator('.sheet__price')).not.toHaveClass(/is-hidden-price/);
});

/* 390×664 — айфон с адресной строкой браузера: самый тесный из частых экранов */
for (const [width, height] of [[360, 640], [390, 664], [412, 780]])
	test(`on a phone the price is seen without scrolling: ${width}x${height}`, async ({ page }) => {
		await page.setViewportSize({ width, height });
		for (const path of [F01.ru, '/uz/product/t01']) {
			await page.goto(path);
			await page.evaluate(() => document.fonts.ready);
			const [price, bar, photo, thumbs] = await Promise.all(['.sheet__price', '.sheet__actions', '.sheet__strip', '.sheet__thumbs']
				.map(async (s) => (await page.locator(`.product-page ${s}`).boundingBox())!));
			expect(price.y + price.height, path).toBeLessThanOrEqual(bar.y);
			// вместо миниатюр точки поверх фото: своего места они не занимают
			expect(thumbs.y, path).toBeGreaterThan(photo.y);
			expect(thumbs.y + thumbs.height, path).toBeLessThanOrEqual(photo.y + photo.height);
		}
	});

test('on a phone the link to the category is not covered by the search row', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto(F01.ru);
	const link = page.locator('.product-page__crumbs a');
	const search = page.locator('.search__field--top');
	await expect(search).toBeVisible();
	// toBeVisible перекрытия не замечает, поэтому сравниваем места на экране
	const [under, over] = [(await link.boundingBox())!, (await search.boundingBox())!];
	expect(under.y).toBeGreaterThanOrEqual(over.y + over.height);
	expect(under.height).toBeGreaterThanOrEqual(44);
	await link.click();
	await expect(page).toHaveURL(/\/ru\/category\/mebel$/);
});

test('description, specifications and similar products are on the page from the server', async ({ request, page }) => {
	const html = await (await request.get(F01.ru)).text();
	expect(html).toContain('Угловой диван с независимым пружинным блоком');
	expect(html).toContain('Характеристики');
	expect(html).toContain('280×180×90 см');

	await page.goto(F01.uz);
	await expect(page.locator('.product-about h2').first()).toHaveText('Tavsif');
	await expect(page.locator('.specs__row').first()).toContainText("O'lchamlari");
	await expect(page.locator('.specs__row').first()).toContainText('280×180×90 sm');
	// Похожие — из той же категории, без самого товара
	const similar = page.locator('.product-similar .card');
	await expect(similar).toHaveCount(8);
	const ids = await similar.evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.id));
	expect(ids.every((id) => id?.startsWith('f') && id !== 'f01')).toBe(true);
});

test('wrong slug redirects permanently', async ({ request }) => {
	for (const path of ['/uz/product/xxx-f01', '/uz/product/f01']) {
		const response = await request.get(path + '?a=1', { maxRedirects: 0 });
		expect(response.status(), path).toBe(301);
		expect(response.headers().location).toMatch(/\/uz\/product\/burchak-divan-milan-f01\?a=1$/);
	}
});

test('unknown product is a 404 in the page language', async ({ request }) => {
	const cases: [string, string][] = [
		['/en/product/nope-zz99', 'Page not found'],
		['/ru/product/', 'Страница не найдена'],
		['/ru/product/-', 'Страница не найдена'],
		['/ru/product/f011', 'Страница не найдена'],
		['/ru/product/%00', 'Страница не найдена'],
		['/ru/product/' + 'a'.repeat(500), 'Страница не найдена']
	];
	for (const [path, text] of cases) {
		const response = await request.get(path, { maxRedirects: 0 });
		expect(response.status(), path).toBe(404);
		expect(await response.text(), path).toContain(text);
	}
});

test('thumbnails swap the photo', async ({ page }) => {
	await page.goto(F01.ru);
	await page.waitForLoadState('networkidle'); // страница дорисована на сервере: ждём, пока она оживёт
	const img = page.locator('.sheet__photo > img');
	const thumbs = page.locator('.sheet__thumb');
	await expect(thumbs.nth(0)).toHaveAttribute('aria-pressed', 'true');
	const first = await img.getAttribute('src');
	await thumbs.nth(1).click();
	await expect(img).not.toHaveAttribute('src', first!);
	await expect(thumbs.nth(1)).toHaveAttribute('aria-pressed', 'true');
	await expect(thumbs.nth(0)).toHaveAttribute('aria-pressed', 'false');
});

test('phone: the menu with the assistant does not cover the buttons of the product bar', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/ru/product/uglovoy-divan-milan-f01');
	await expect(page.locator('#ai-assistant-toggle')).toBeHidden();
	const assistant = (await page.locator('#rail-assistant > svg').boundingBox())!;
	const heart = (await page.locator('#sheet-fav').boundingBox())!;
	expect(heart.y + heart.height).toBeLessThanOrEqual(assistant.y);
});
