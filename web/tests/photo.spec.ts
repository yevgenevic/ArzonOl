import { expect, test } from '@playwright/test';

const PHOTO = '**/assets/img/products/**/f01.jpg';

test('broken card photo is replaced by the placeholder', async ({ page }) => {
	await page.route(PHOTO, (route) => route.fulfill({ status: 404, body: '' }));
	await page.goto('/ru');
	const img = page.locator('.card[data-id=f01] img').first();
	await img.scrollIntoViewIfNeeded(); // loading=lazy: снимок грузится, когда карточка на виду
	await expect(img).toHaveAttribute('src', /^data:image\/svg\+xml/);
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
	await page.route(PHOTO, (route) => route.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from(base64, 'base64') }));
	await page.goto('/ru');
	const img = page.locator('.card[data-id=f01] img').first();
	await img.scrollIntoViewIfNeeded(); // loading=lazy: снимок грузится, когда карточка на виду
	await expect(img).toHaveClass(/is-letterboxed/);
	const bg = await img.evaluate((el) => (el.parentElement as HTMLElement).style.backgroundImage);
	expect(bg).toContain('linear-gradient');
});
