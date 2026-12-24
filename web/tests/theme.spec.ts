import { expect, test } from './fixtures.ts';

/* Оформление «Бирюза»: бирюзовые кнопки и ценники, а верх страницы остаётся
   цвета страницы, без заливки */
for (const [scheme, page_, button, price] of [
	['light', 'rgb(255, 255, 255)', 'rgb(0, 113, 122)', 'rgb(11, 42, 46)'],
	['dark', 'rgb(18, 19, 23)', 'rgb(0, 125, 134)', 'rgb(6, 40, 43)']
] as const)
	test(`top of the page is not filled with colour: ${scheme}`, async ({ browser }) => {
		const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
		await context.addInitScript((theme) => localStorage.setItem('arzonol:theme-choice', JSON.stringify(theme)), scheme);
		const page = await context.newPage();
		await page.goto('/ru');
		await expect(page.locator('body')).toHaveCSS('background-color', page_);
		await expect(page.locator('.hero')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
		await expect(page.locator('.hero .search__submit')).toHaveCSS('background-color', button);
		await expect(page.locator('.tag__num').first()).toHaveCSS('color', price);
		await context.close();
	});

/* Логотипы: у каждой картинки есть файл. Без него вместо вывески пустая табличка */
test('company signs and shop icons load', async ({ page }) => {
	await page.goto('/ru');
	await page.locator('#partners-groups').scrollIntoViewIfNeeded();
	const signs = page.locator('#partners-groups img');
	await expect(signs).toHaveCount(13);
	const icons = page.locator('.card').first().locator('.tag__shop.has-logo img');
	for (const images of [signs, icons])
		await expect.poll(() => images.evaluateAll((els) => els.every((el) => (el as HTMLImageElement).naturalWidth > 0))).toBe(true);
	await expect(page.getByRole('img', { name: 'Uzum Market' })).toHaveCount(1);
	await expect(page.locator('#partners-groups')).toContainText('Milan Mebel');
});

test('a shop tile opens exactly as many products as it promises', async ({ page }) => {
	// блок стоит и под лентами главной, и под разделом: оттуда плитка ведёт на главную
	for (const [from, shop] of [['/ru', 'elmakon'], ['/ru/category/mebel', 'idea']]) {
		await page.goto(from);
		const tile = page.locator(`#partners-groups [data-shop=${shop}]`);
		const promised = parseInt(await tile.locator('b').innerText());
		await tile.click();
		await expect(page.locator(`[data-platform-filter=${shop}]`)).toHaveClass(/is-active/);
		await expect(page.locator('#sections .card')).toHaveCount(promised);
		await expect(page.locator('#controls-bar')).toBeInViewport();
	}
});

test('every brand tile leads to its products', async ({ page }) => {
	await page.goto('/ru');
	const links = await page.locator('.where__panel--brands a').evaluateAll((els) => els.map((el) => (el as HTMLAnchorElement).href));
	for (const link of links) {
		await page.goto(link);
		await expect(page.locator('#results-grid .card').first()).toBeVisible();
	}
});

for (const width of [320, 1280])
	test(`all companies are in place at ${width}px and nothing moves`, async ({ page }) => {
		await page.setViewportSize({ width, height: 900 });
		await page.goto('/ru');
		const state = await page.locator('#partners-groups').evaluate((block) => ({
			moving: block.getAnimations({ subtree: true }).length,
			// содержимое плитки не шире самой плитки
			cut: [...block.querySelectorAll('.where-tile')].filter((tile) => {
				const [box, sign] = [tile, tile.querySelector('.where-sign')!].map((el) => el.getBoundingClientRect());
				return tile.scrollWidth > tile.clientWidth || sign.left < box.left + 4 || box.left < 0 || box.right > innerWidth;
			}).length
		}));
		expect(state).toEqual({ moving: 0, cut: 0 });
	});
