import { expect, test, type Page } from './fixtures.ts';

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
	// лента едет, поэтому прокручиваем к блоку, а не к самой вывеске
	await page.locator('#partners-title').scrollIntoViewIfNeeded();
	const signs = page.locator('#partners-groups ul:not([aria-hidden]) img');
	await expect(signs).toHaveCount(14);
	const icons = page.locator('.card').first().locator('.tag__shop.has-logo img');
	for (const images of [signs, icons])
		await expect.poll(() => images.evaluateAll((els) => els.every((el) => (el as HTMLImageElement).naturalWidth > 0))).toBe(true);
	await expect(page.getByRole('img', { name: 'Uzum Market' })).toHaveCount(1);
	await expect(page.locator('#partners-groups')).toContainText('Milan Mebel');
});

const shift = (page: Page, row: number) =>
	page.locator('.partners__track').nth(row).evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);

test('company signs run in opposite directions and stop under the cursor', async ({ page }) => {
	await page.goto('/ru');
	await page.locator('#partners-groups').scrollIntoViewIfNeeded();
	const [top, bottom] = [await shift(page, 0), await shift(page, 1)];
	await expect.poll(() => shift(page, 0)).toBeLessThan(top);
	await expect.poll(() => shift(page, 1)).toBeGreaterThan(bottom);

	const box = (await page.locator('.partners__strip').first().boundingBox())!;
	// вывеска под курсором: лента встаёт, вместо логотипа число товаров
	const strip = page.locator('.partners__strip').first();
	const chip = strip.locator('.brand-chip:hover');
	const [middle, y] = [box.x + box.width / 2, box.y + box.height / 2];
	await page.mouse.move(middle, y);
	// в середине мог оказаться промежуток: лента уже стоит, переходим на ближайшую вывеску
	await expect(strip.locator('.partners__track')).toHaveCSS('animation-play-state', 'paused');
	const centers = await strip.locator('.brand-chip').evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).map((r) => r.left + r.width / 2));
	await page.mouse.move(centers.reduce((a, b) => (Math.abs(b - middle) < Math.abs(a - middle) ? b : a)), y);
	await expect.poll(() => chip.count()).toBe(1);
	const paused = await shift(page, 0);
	await expect(chip.locator('.brand-chip__count')).toHaveCSS('opacity', '1');
	await expect(chip.locator('.brand-chip__sign')).toHaveCSS('opacity', '0');
	await expect(chip.locator('.brand-chip__count')).toHaveText(/^\d+ товар/);
	expect(await shift(page, 0)).toBe(paused);
});

test('with reduced motion all company signs are shown at once', async ({ browser }) => {
	const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
	const page = await context.newPage();
	await page.goto('/ru');
	await expect(page.locator('.partners__track').first()).toHaveCSS('animation-name', 'none');
	await expect(page.locator('.partners__chips[aria-hidden]').first()).toBeHidden();
	const inside = await page.locator('#partners-groups ul:not([aria-hidden]) .brand-chip').evaluateAll((els) =>
		els.filter((el) => el.getBoundingClientRect().left >= 0 && el.getBoundingClientRect().right <= innerWidth).length);
	expect(inside).toBe(15);
	await context.close();
});
