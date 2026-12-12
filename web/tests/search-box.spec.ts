import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('arzonol:cookies', localStorage.getItem('arzonol:cookies') ?? '"reject"'));
});

test('empty field suggests popular products', async ({ page }) => {
	await page.goto('/ru');
	await page.focus('#q');
	await expect(page.locator('#suggest')).toBeVisible();
	await expect(page.locator('#q')).toHaveAttribute('aria-expanded', 'true');
	await expect(page.locator('#suggest .suggest__item')).toHaveCount(4);
	await expect(page.locator('#suggest .suggest__chip')).toHaveCount(0);
});

test('typing suggests matches; keyboard walks them', async ({ page }) => {
	await page.goto('/ru');
	await page.fill('#q', 'divan');
	const items = page.locator('#suggest .suggest__item');
	expect(await items.count()).toBeGreaterThan(0);
	expect(await items.count()).toBeLessThanOrEqual(6);
	await expect(items.first()).toContainText('иван');
	await expect(items.first().locator('.suggest__brand')).toContainText('сум');
	await page.keyboard.press('ArrowDown');
	await expect(items.first()).toHaveClass(/is-active/);
	await expect(page.locator('#q')).toHaveAttribute('aria-activedescendant', (await items.first().getAttribute('id'))!);
	await page.keyboard.press('ArrowUp');
	await expect(items.last()).toHaveClass(/is-active/);
	await page.keyboard.press('Escape');
	await expect(page.locator('#suggest')).toBeHidden();
	await expect(page.locator('#q')).toHaveValue('divan');
	await expect(page.locator('#q')).toBeFocused();
});

test('enter searches the typed text and reports it', async ({ page }) => {
	await page.goto('/ru');
	await page.fill('#q', 'divan');
	const report = page.waitForRequest((r) => r.url().endsWith('/api/analytics/search') && r.method() === 'POST');
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/\/ru\/search\?q=divan$/);
	const request = await report;
	const body = request.postDataJSON();
	expect(body.query).toBe('divan');
	expect(body.lang).toBe('ru');
	expect(body.results).toBeGreaterThan(0);
	expect((await request.response())!.status()).toBe(200);
	await expect(page.locator('#q')).toHaveValue('divan');
	await expect(page.locator('#q-top')).toHaveValue('divan');
});

test('search works when analytics is down', async ({ page }) => {
	await page.route('**/api/analytics/search', (route) => route.abort());
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await page.goto('/ru');
	await page.fill('#q', 'divan');
	await page.keyboard.press('Enter');
	await expect(page.locator('#results-grid .card').first()).toBeVisible();
	expect(errors).toEqual([]);
});

test('nothing found: says so and offers popular products', async ({ page }) => {
	await page.goto('/ru');
	await page.fill('#q', 'zzzqqq');
	await expect(page.locator('#suggest .suggest__empty')).toContainText('zzzqqq');
	await expect(page.locator('#suggest .suggest__item')).toHaveCount(4);
});

test('choosing a suggestion opens that product', async ({ page }) => {
	await page.goto('/ru');
	await page.fill('#q', 'divan');
	const id = await page.locator('#suggest [data-suggest]').first().getAttribute('data-suggest');
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(new RegExp(`/ru/product/[a-z0-9-]+-${id}$`));
	await expect(page.locator('#overlay')).toHaveClass(/is-open/);
	await expect(page.locator('#suggest')).toBeHidden();
});

test('enter during IME composition does not pick a suggestion', async ({ page }) => {
	await page.goto('/ru');
	await page.fill('#q', 'divan');
	await page.keyboard.press('ArrowDown');
	await page.locator('#q').dispatchEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true });
	await expect(page).toHaveURL(/\/ru$/);
	await expect(page.locator('#suggest')).toBeVisible();
});

test('tab away closes suggestions', async ({ page }) => {
	await page.goto('/ru');
	await page.fill('#q', 'divan');
	await expect(page.locator('#suggest')).toBeVisible();
	// Первый же Tab уводит фокус из поля (на кнопку очистки) — список больше не нужен
	await page.keyboard.press('Tab');
	await expect(page.locator('#q')).not.toBeFocused();
	await expect(page.locator('#suggest')).toBeHidden();
});

test('suggestions do not survive going back in history', async ({ page }) => {
	await page.goto('/ru');
	await page.locator('#cats-grid a.cat[data-cat="mebel"]').click();
	await expect(page).toHaveURL(/category\/mebel$/);
	await page.fill('#q', 'div');
	await expect(page.locator('#suggest')).toBeVisible();
	await page.goBack();
	await expect(page).toHaveURL(/\/ru$/);
	await expect(page.locator('#suggest')).toBeHidden();
});

test('recent searches are kept only with consent and shown as text', async ({ browser }) => {
	const accept = await browser.newContext();
	await accept.addInitScript(() => localStorage.setItem('arzonol:cookies', '"accept"'));
	let page = await accept.newPage();
	await page.goto('/ru');
	await page.fill('#q', 'divan');
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/search/);
	expect(await page.evaluate(() => localStorage.getItem('arzonol:recent-searches'))).toBe('["divan"]');
	await page.click('#search-clear');
	await expect(page).toHaveURL(/\/ru$/);
	await expect(page.locator('#q')).toBeFocused();
	await expect(page.locator('#suggest .suggest__chip')).toHaveText(['divan']);
	await accept.close();

	const reject = await browser.newContext();
	await reject.addInitScript(() => localStorage.setItem('arzonol:cookies', '"reject"'));
	page = await reject.newPage();
	await page.goto('/ru');
	await page.fill('#q', 'divan');
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/search/);
	expect(await page.evaluate(() => localStorage.getItem('arzonol:recent-searches'))).toBeNull();
	await reject.close();

	const hostile = await browser.newContext();
	await hostile.addInitScript(() => {
		localStorage.setItem('arzonol:cookies', '"accept"');
		localStorage.setItem('arzonol:recent-searches', '["<img src=x onerror=alert(1)>", 7]');
	});
	page = await hostile.newPage();
	let alerted = false;
	page.on('dialog', (d) => { alerted = true; void d.dismiss(); });
	await page.goto('/ru');
	await page.focus('#q');
	await expect(page.locator('#suggest .suggest__chip')).toHaveText(['<img src=x onerror=alert(1)>']);
	await expect(page.locator('#suggest img[src="x"]')).toHaveCount(0);
	expect(alerted).toBe(false);
	await hostile.close();
});

test('slash focuses the search unless the person is typing', async ({ page }) => {
	await page.goto('/ru');
	await page.locator('body').press('/');
	await expect(page.locator('#q')).toBeFocused();
	await expect(page.locator('#q')).toHaveValue('');
	await page.keyboard.type('a/b');
	await expect(page.locator('#q')).toHaveValue('a/b');
});

test('header search appears when the hero search scrolls away', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/ru');
	await expect(page.locator('#topnav-search')).not.toHaveClass(/is-visible/);
	await page.evaluate(() => scrollTo(0, 2000));
	await expect(page.locator('#topnav-search')).toHaveClass(/is-visible/);
	await expect(page.locator('#topnav')).toHaveClass(/has-search-visible/);
	await page.locator('body').press('/');
	await expect(page.locator('#q-top')).toBeFocused();
});

test('placeholder is shortened when it does not fit', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 700 });
	await page.goto('/uz');
	await expect(page.locator('#q')).toHaveAttribute('placeholder', 'Tovar yoki brend');
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/uz');
	await expect(page.locator('#q')).toHaveAttribute('placeholder', 'Bugun qanday tovar yoki brend qidiryapsiz?');
});
