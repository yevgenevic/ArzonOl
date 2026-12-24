import { expect, test, type Page } from './fixtures.ts';

/* Админка для показа: /admin в демо без сервера (порт 4175). Тот же код, что у настоящей */
const DEMO = 'http://localhost:4175';

function watch(page: Page): string[] {
	const failed: string[] = [];
	page.on('pageerror', (e) => failed.push(e.message));
	page.on('console', (m) => m.type() === 'error' && failed.push(m.text()));
	page.on('response', (r) => r.status() >= 400 && failed.push(`${r.status()} ${r.url()}`));
	return failed;
}

for (const [lang, title, notice, off] of [
	['ru', 'Панель управления', 'все данные в панели тестовые', 'Не подключён'],
	['uz', 'Boshqaruv paneli', 'barcha ma’lumotlar sinov uchun', 'Ulanmagan'],
	['en', 'Admin Dashboard', 'all data in the panel is test data', 'Not connected']
])
	test(`the demo panel opens in the visitor's language and says it is a demonstration: ${lang}`, async ({ page }) => {
		const failed = watch(page);
		await page.goto(`${DEMO}/admin?lang=${lang}#analytics`);
		await expect(page.locator('h1')).toHaveText(title);
		await expect(page.locator('.demo-notice')).toContainText(notice);
		await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
		await expect(page.locator('#analytics-body svg').first()).toBeVisible();
		await page.locator('[data-tab=integrations]').click();
		await expect(page.locator('tr.marketplace-card')).toHaveCount(8);
		await expect(page.locator('#kpi-active-platforms')).toHaveText('0');
		await expect(page.locator('tr.marketplace-card').first()).toContainText(off);
		await expect(page.locator('#logs-tbody tr')).toHaveCount(5);
		await page.locator('[data-tab=errors]').click();
		await expect(page.locator('#errors-tbody tr')).toHaveCount(3);
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
		expect(await page.locator('img').evaluateAll((all) => all.filter((i) => (i as HTMLImageElement).complete && !(i as HTMLImageElement).naturalWidth).length)).toBe(0);
		// Обновление оставляет на той же вкладке и на том же языке
		await page.reload();
		await expect(page.locator('[data-tab=errors]')).toHaveClass(/is-active/);
		await expect(page.locator('h1')).toHaveText(title);
		expect(failed).toEqual([]);
	});

test('everything can be opened in the demo panel and nothing is saved', async ({ page }) => {
	const sent: string[] = [];
	page.on('request', (r) => r.method() !== 'GET' && sent.push(r.postData() ?? ''));
	await page.goto(`${DEMO}/admin?lang=ru`);
	const said = page.locator('#admin-toast');
	await page.locator('[data-settings=uzum]').click();
	await expect(page.locator('#modal-platform-name')).toContainText('Uzum');
	// Ключ на открытой странице не введёшь
	await expect(page.locator('#form-api-key')).toBeDisabled();
	await page.fill('#form-feed-url', 'https://example.com/feed.xml');
	await page.locator('#settings-form [type=submit]').click();
	await expect(said).toHaveText('Это демонстрация: изменения не сохраняются');
	await page.locator('#settings-modal [data-close-modal]').click();
	await page.locator('[data-sync=uzum]').click();
	await expect(said).toContainText('Демо-запуск завершён');
	await page.locator('[data-tab=errors]').click();
	page.on('dialog', (d) => d.accept());
	await page.locator('#btn-clear-errors').click();
	await expect(said).toHaveText('Это демонстрация: изменения не сохраняются');
	await page.reload();
	await expect(page.locator('#errors-tbody tr')).toHaveCount(3);
	expect(sent.length).toBeGreaterThan(2);
});

test('the sign-in window, the cabinet and the footer lead to the demo panel', async ({ page }) => {
	const open = async () => {
		await expect(page).toHaveURL(/\/admin#analytics$/);
		await expect(page.locator('#analytics-body svg').first()).toBeVisible();
	};
	await page.goto(`${DEMO}/uz`);
	await page.locator('#price-gap [data-auth=register]').click();
	const button = page.locator('.auth-card__admin');
	await expect(button).toHaveText('Administrator sifatida ko‘rish');
	await button.click();
	await open();
	await expect(page.locator('h1')).toHaveText('Boshqaruv paneli');
	// Язык выбрали в панели — витрина открывается на нём же
	await page.locator('[data-admin-lang=en]').click();
	await page.locator('a.admin-btn-back').click();
	await expect(page).toHaveURL(/\/en$/);
	await page.locator('.footer a[href^="/admin"]').click();
	await open();

	await page.goto(`${DEMO}/ru`);
	await page.locator('#price-gap [data-auth=register]').click();
	await page.locator('#auth-submit').click();
	await expect(page.locator('#auth-modal.is-open')).toHaveCount(0);
	await page.goto(`${DEMO}/ru/cabinet`);
	await page.locator('#cabinet-admin').click();
	await open();
	await expect(page.locator('h1')).toHaveText('Панель управления');
});

test('the old address of the charts still works', async ({ page }) => {
	await page.goto(`${DEMO}/en/analytics`);
	await expect(page).toHaveURL(/\/admin#analytics$/);
	await expect(page.locator('h1')).toHaveText('Admin Dashboard');
});

test('the ordinary site does not offer the panel to buyers', async ({ page }) => {
	expect((await page.goto('/ru/analytics'))!.status()).toBe(404);
	await page.goto('/ru');
	await expect(page.locator('.footer a[href^="/admin"]')).toHaveCount(0);
	await page.locator('#price-gap [data-auth=register]').click();
	await expect(page.locator('#auth-form')).toBeVisible();
	await expect(page.locator('.auth-card__admin')).toHaveCount(0);
});
