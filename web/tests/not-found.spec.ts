import { expect, test } from './fixtures.ts';

test('404 keeps the language of the address and offers the way home', async ({ page }) => {
	const response = await page.goto('/uz/no-such-page');
	expect(response!.status()).toBe(404);
	await expect(page.locator('html')).toHaveAttribute('lang', 'uz');
	await expect(page.locator('#not-found h1')).toHaveText('Sahifa topilmadi');
	await expect(page.locator('#boot-retry')).toHaveCount(0);
	// Шапка с поиском на месте: отсюда можно искать дальше, а не только вернуться
	await expect(page.locator('#topnav .topnav__logo')).toBeVisible();
	await expect(page.locator('footer.footer')).toBeVisible();
	// Подвал у нижнего края: ни пустоты под ним, ни лишней прокрутки
	const gap = await page.evaluate(() => innerHeight - document.querySelector('footer.footer')!.getBoundingClientRect().bottom);
	expect(Math.abs(gap)).toBeLessThanOrEqual(2);
	// Кнопка помощника в углу не закрывает последнюю надпись подвала
	const label = (await page.locator('.footer__base > :last-child').boundingBox())!;
	const fab = (await page.locator('#ai-assistant-toggle').boundingBox())!;
	expect(label.x + label.width).toBeLessThanOrEqual(fab.x);
	await page.click('#not-found a');
	await expect(page).toHaveURL(/\/uz$/);
});

test('404 without a language is Russian', async ({ request }) => {
	const response = await request.get('/de');
	expect(response.status()).toBe(404);
	const html = await response.text();
	expect(html).toContain('<html lang="ru"');
	expect(html).toContain('Страница не найдена');
	expect(html).toContain('class="error-logo"');
});

test('a missing product and a missing page answer 404 inside the site', async ({ request }) => {
	for (const path of ['/ru/product/net-takogo-zz9', '/en/a/b/c']) {
		const response = await request.get(path);
		expect(response.status(), path).toBe(404);
		expect(await response.text(), path).toContain('id="topnav"');
	}
});
