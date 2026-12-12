import { expect, test } from '@playwright/test';

test('root redirects by browser language', async ({ browser }) => {
	const context = await browser.newContext({ locale: 'uz-UZ' });
	const page = await context.newPage();
	await page.goto('/');
	await expect(page).toHaveURL(/\/uz$/);
	await expect(page.locator('html')).toHaveAttribute('lang', 'uz');
	await context.close();
});

test('root redirect prefers the lang cookie and is not cached', async ({ browser, request }) => {
	const context = await browser.newContext({ locale: 'ru-RU' });
	await context.addCookies([{ name: 'lang', value: 'en', url: 'http://localhost:4173' }]);
	const page = await context.newPage();
	await page.goto('/');
	await expect(page).toHaveURL(/\/en$/);
	await context.close();
	const raw = await request.get('/', { maxRedirects: 0 });
	expect(raw.status()).toBe(302);
	expect(raw.headers()['cache-control']).toBe('no-store');
});

test('server html carries the language and security headers', async ({ request }) => {
	const response = await request.get('/uz');
	expect(await response.text()).toContain('<html lang="uz"');
	expect(response.headers()['x-content-type-options']).toBe('nosniff');
	expect(response.headers()['x-frame-options']).toBe('DENY');
	expect(response.headers()['referrer-policy']).toBe('strict-origin-when-cross-origin');
});

test('unknown languages and paths are 404, not 500', async ({ request }) => {
	for (const path of ['/de', '/UZ', '/ru/no-such-page', '/ru-RU']) expect((await request.get(path)).status(), path).toBe(404);
	const slash = await request.get('/uz/');
	expect(slash.status()).toBe(200);
	expect(slash.url()).toMatch(/\/uz$/);
});

test('switching language changes the address and is remembered', async ({ page, context }) => {
	await page.goto('/ru');
	await page.click('.lang__btn[data-lang="uz"]');
	await expect(page).toHaveURL(/\/uz$/);
	await expect(page.locator('html')).toHaveAttribute('lang', 'uz');
	await expect(page.locator('.lang__btn.is-active')).toHaveText('UZ');
	expect(await page.evaluate(() => localStorage.getItem('arzonol:lang'))).toBe('uz');
	expect((await context.cookies()).find((c) => c.name === 'lang')?.value).toBe('uz');
});

test('language saved by the old storefront survives the move', async ({ browser }) => {
	const context = await browser.newContext({ locale: 'ru-RU' });
	await context.addInitScript(() => localStorage.setItem('arzonol:lang', 'uz'));
	const page = await context.newPage();
	await page.goto('/');
	await expect(page).toHaveURL(/\/uz$/);
	expect((await context.cookies()).find((c) => c.name === 'lang')?.value).toBe('uz');
	await context.close();
});
