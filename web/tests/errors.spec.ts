import { expect, test } from './fixtures.ts';

/* Сбой скрипта у покупателя доходит до нашего API, один раз, без cookie */
test('a script error on the page is reported to /api/errors once', async ({ page }) => {
	await page.goto('/ru/search?q=divan');
	await page.evaluate(() => document.fonts.ready);
	const sent: string[] = [];
	page.on('request', (r) => r.url().endsWith('/api/errors') && sent.push(r.postData() ?? ''));
	const response = page.waitForResponse('**/api/errors');
	await page.evaluate(() => {
		for (let i = 0; i < 3; i++) setTimeout(() => { throw new TypeError('e2e boom'); });
	});
	expect((await response).status()).toBe(204);
	const body = JSON.parse(sent[0]);
	expect(body.message).toBe('TypeError: e2e boom');
	expect(body.page).toContain('/ru/search?q=divan'); // параметры срезает сервер
	await page.waitForTimeout(300);
	expect(sent).toHaveLength(1);
});

test('rejected promises are reported, foreign noise is not', async ({ page }) => {
	await page.goto('/ru');
	const sent: string[] = [];
	page.on('request', (r) => r.url().endsWith('/api/errors') && sent.push(r.postData() ?? ''));
	await page.evaluate(() => {
		void Promise.reject(new Error('lost promise'));
		window.dispatchEvent(new ErrorEvent('error', { message: 'ResizeObserver loop completed with undelivered notifications.' }));
	});
	await expect.poll(() => sent.length).toBe(1);
	expect(JSON.parse(sent[0]).message).toBe('Error: lost promise');
});
