import { expect, test } from '@playwright/test';

test('404 keeps the language of the address and offers the way home', async ({ page }) => {
	const response = await page.goto('/uz/no-such-page');
	expect(response!.status()).toBe(404);
	await expect(page.locator('html')).toHaveAttribute('lang', 'uz');
	await expect(page.locator('#not-found h1')).toHaveText('Sahifa topilmadi');
	await expect(page.locator('#boot-retry')).toHaveCount(0);
	await page.click('#not-found a');
	await expect(page).toHaveURL(/\/uz$/);
});

test('404 without a language is Russian', async ({ request }) => {
	const response = await request.get('/de');
	expect(response.status()).toBe(404);
	const html = await response.text();
	expect(html).toContain('<html lang="ru"');
	expect(html).toContain('Страница не найдена');
});
