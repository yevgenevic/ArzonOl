import { expect, test } from './fixtures.ts';

/* Аналитика админки по демо-ссылке: /{язык}/analytics есть только в демо без сервера (порт 4175) */
const DEMO = 'http://localhost:4175';

for (const [lang, title, notice] of [
	['ru', 'Аналитика спроса', 'все цифры на этой странице тестовые'],
	['uz', 'Talab tahlili', 'barcha raqamlar sinov uchun'],
	['en', 'Demand analytics', 'every figure on this page is test data']
])
	test(`the demo shows the demand report and says it is test data: ${lang}`, async ({ page }) => {
		const failed: string[] = [];
		page.on('pageerror', (e) => failed.push(e.message));
		page.on('console', (m) => m.type() === 'error' && failed.push(m.text()));
		page.on('response', (r) => r.status() >= 400 && failed.push(`${r.status()} ${r.url()}`));
		await page.goto(`${DEMO}/${lang}/analytics`);
		await expect(page.locator('h1')).toHaveText(title);
		await expect(page.locator('.demand-note')).toContainText(notice);
		await expect(page.locator('#analytics-body svg').first()).toBeVisible();
		await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
		// Только просмотр: ни магазинов, ни журнала, ни ошибок из админки
		await expect(page.locator('.admin-tab, form, input')).toHaveCount(0);
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
		expect(failed).toEqual([]);
	});

test('the period changes the report and stays when the language changes', async ({ page }) => {
	await page.goto(`${DEMO}/ru/analytics`);
	const views = page.locator('.kpi__value').first();
	const month = await views.textContent();
	await page.locator('[data-days="364"]').click();
	await expect(page.locator('[data-days="364"]')).toHaveAttribute('aria-pressed', 'true');
	await expect(views).not.toHaveText(month!);
	const year = await views.textContent();
	await page.locator('.admin-lang-btn', { hasText: 'EN' }).click();
	await expect(page).toHaveURL(/\/en\/analytics\?days=364$/);
	await expect(page.locator('h1')).toHaveText('Demand analytics');
	await expect(views).toHaveText(year!);
});

test('the footer leads to the report and the report leads back to the site', async ({ page }) => {
	await page.goto(`${DEMO}/ru`);
	await page.locator('.footer a[href="/ru/analytics"]').click();
	await expect(page.locator('.demand-note')).toBeVisible();
	await page.locator('a.admin-btn-back').click();
	await expect(page.locator('#price-gap')).toBeAttached();
	// Стили админки на витрину не переехали
	expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ad-accent'))).toBe('');
});

test('the ordinary site has neither the page nor the link', async ({ page }) => {
	const answer = await page.goto('/ru/analytics');
	expect(answer!.status()).toBe(404);
	await expect(page.locator('#analytics-body')).toHaveCount(0);
	await page.goto('/ru');
	await expect(page.locator('.footer')).toBeAttached();
	await expect(page.locator('.footer a[href$="/analytics"]')).toHaveCount(0);
});
