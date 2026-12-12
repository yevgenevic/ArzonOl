import { expect, test } from '@playwright/test';

test('old product link redirects permanently in the saved language', async ({ request }) => {
	const response = await request.get('/?product=t01&utm=x', { maxRedirects: 0, headers: { cookie: 'lang=uz' } });
	expect(response.status()).toBe(301);
	expect(response.headers().location).toMatch(/^\/uz\/product\/[a-z0-9-]+-t01\?utm=x$/);
});

test('root keeps other parameters', async ({ request }) => {
	const response = await request.get('/?utm=x', { maxRedirects: 0, headers: { cookie: 'lang=ru' } });
	expect(response.status()).toBe(302);
	expect(response.headers().location).toBe('/ru?utm=x');
});

test('old product link opens the product page in the browser', async ({ page }) => {
	await page.goto('/?product=f01');
	await expect(page.locator('h1#sheet-title')).toBeVisible();
	await expect(page).toHaveURL(/\/product\/[a-z0-9-]+-f01$/);
});
