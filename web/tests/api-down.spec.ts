import { expect, test } from '@playwright/test';

// Вторая копия витрины (порт 4174) смотрит на закрытый порт вместо API
const DOWN = 'http://127.0.0.1:4174';

test('API down: error page with status 503, the right language and a retry button', async ({ page }) => {
	const response = await page.goto(`${DOWN}/uz`);
	expect(response!.status()).toBe(503);
	await expect(page.locator('html')).toHaveAttribute('lang', 'uz');
	await expect(page.locator('#boot-error')).toContainText("Katalogni yuklab bo'lmadi");
	await expect(page.locator('#boot-retry')).toBeVisible();
	await expect(page.locator('#topnav')).toHaveCount(0);
});
