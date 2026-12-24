import { expect, test } from './fixtures.ts';

// Исходный снимок и его лёгкие копии (srcset)
const ORIGINAL = '**/assets/img/products/**/f01.jpg';
const COPIES = '**/photos/furniture/f01-{240,560,900}.webp';

test('broken card photo is replaced by the placeholder', async ({ page }) => {
	for (const url of [ORIGINAL, COPIES]) await page.route(url, (route) => route.fulfill({ status: 404, body: '' }));
	await page.goto('/ru');
	const img = page.locator('.card[data-id=f01] img').first();
	await img.scrollIntoViewIfNeeded(); // loading=lazy: снимок грузится, когда карточка на виду
	await expect(img).toHaveAttribute('src', /^data:image\/svg\+xml/);
});

test('cards load the light copy, and the original stands in when the copy is missing', async ({ page }) => {
	const img = page.locator('.card[data-id=f01] img').first();
	const shown = () => img.evaluate((el: HTMLImageElement) => (el.naturalWidth ? new URL(el.currentSrc).pathname : ''));
	await page.goto('/ru');
	await img.scrollIntoViewIfNeeded();
	await expect.poll(shown).toMatch(/^\/photos\/furniture\/f01-\d+\.webp$/);
	await page.route(COPIES, (route) => route.fulfill({ status: 404, body: '' }));
	await page.reload();
	await img.scrollIntoViewIfNeeded();
	await expect.poll(shown).toBe('/assets/img/products/furniture/f01.jpg');
});

test('letterboxed photo gets the edge fill', async ({ page }) => {
	// 200x100 PNG, нарисованный в самой странице
	await page.goto('/ru');
	const base64 = await page.evaluate(() => {
		const c = document.createElement('canvas');
		c.width = 200;
		c.height = 100;
		const ctx = c.getContext('2d')!;
		ctx.fillStyle = 'rgb(200,0,0)';
		ctx.fillRect(0, 0, 200, 100);
		return c.toDataURL('image/png').split(',')[1];
	});
	await page.route(COPIES, (route) => route.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from(base64, 'base64') }));
	await page.goto('/ru');
	const img = page.locator('.card[data-id=f01] img').first();
	await img.scrollIntoViewIfNeeded(); // loading=lazy: снимок грузится, когда карточка на виду
	await expect(img).toHaveClass(/is-letterboxed/);
	const bg = await img.evaluate((el) => (el.parentElement as HTMLElement).style.backgroundImage);
	expect(bg).toContain('linear-gradient');
});
