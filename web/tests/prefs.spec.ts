import { expect, test } from '@playwright/test';

test('theme follows the system, toggles, and survives a reload', async ({ browser }) => {
	const context = await browser.newContext({ colorScheme: 'dark' });
	const page = await context.newPage();
	await page.goto('/ru');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	await page.click('#theme-toggle');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
	expect(await page.evaluate(() => localStorage.getItem('arzonol:theme-choice'))).toBe('"light"');
	expect(await page.locator('meta[name="theme-color"]').evaluateAll((metas) => metas.map((m) => m.getAttribute('content'))))
		.toEqual(['#edefee', '#edefee']);
	await page.reload();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
	await context.close();
});

test('saved dark theme is applied before the page is drawn', async ({ browser }) => {
	const context = await browser.newContext({ colorScheme: 'light' });
	await context.addInitScript(() => localStorage.setItem('arzonol:theme-choice', '"dark"'));
	const page = await context.newPage();
	await page.goto('/ru', { waitUntil: 'domcontentloaded' });
	expect(await page.locator('html').getAttribute('data-theme')).toBe('dark');
	await context.close();
});

test('region is chosen, announced and remembered', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('arzonol:cookies', '"reject"'));
	await page.goto('/ru');
	await expect(page.locator('#region-current-label')).toHaveText('Ташкент');
	await expect(page.locator('#region-dropdown')).toBeHidden();
	await page.click('#region-btn');
	await expect(page.locator('#region-dropdown .region-opt')).toHaveCount(6);
	await page.click('.region-opt[data-region="samarkand"]');
	await expect(page.locator('#region-current-label')).toHaveText('Самарканд');
	await expect(page.locator('#region-dropdown')).toBeHidden();
	await expect(page.locator('#toast.is-open')).toHaveText('Доставка в Самарканд');
	expect(await page.evaluate(() => localStorage.getItem('arzonol:region'))).toBe('"samarkand"');
	await page.reload();
	await expect(page.locator('#region-current-label')).toHaveText('Самарканд');
	await page.click('#region-btn');
	await expect(page.locator('#region-dropdown')).toBeVisible();
	await page.locator('main.content').click({ position: { x: 5, y: 5 } });
	await expect(page.locator('#region-dropdown')).toBeHidden();
});

test('cookie banner appears once and remembers the answer', async ({ page }) => {
	// Не ждём картинок каталога: баннер появляется через секунду после запуска скриптов
	await page.goto('/ru', { waitUntil: 'domcontentloaded' });
	await expect(page.locator('#cookie')).toBeHidden();
	await expect(page.locator('#cookie')).toBeVisible({ timeout: 3000 });
	await page.click('[data-cookie="reject"]');
	await expect(page.locator('#cookie')).toBeHidden();
	expect(await page.evaluate(() => localStorage.getItem('arzonol:cookies'))).toBe('"reject"');
	await page.reload();
	await page.waitForTimeout(1500);
	await expect(page.locator('#cookie')).toBeHidden();
});

test('placeholder footer links show the demo notice instead of navigating', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('arzonol:cookies', '"reject"'));
	await page.goto('/en');
	await page.locator('footer.footer a[href="#"]').first().click();
	await expect(page.locator('#toast.is-open')).not.toBeEmpty();
	await expect(page).toHaveURL(/\/en$/);
});

test('broken or blocked storage does not break the shell', async ({ browser }) => {
	const errors: string[] = [];
	const corrupt = await browser.newContext();
	await corrupt.addInitScript(() => {
		localStorage.setItem('arzonol:region', '{bad');
		localStorage.setItem('arzonol:theme-choice', '42');
		localStorage.setItem('arzonol:cookies', '{');
	});
	let page = await corrupt.newPage();
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/ru');
	await expect(page.locator('#region-current-label')).toHaveText('Ташкент');
	await corrupt.close();

	const unknown = await browser.newContext();
	await unknown.addInitScript(() => localStorage.setItem('arzonol:region', '"mars"'));
	page = await unknown.newPage();
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/ru');
	await expect(page.locator('#region-current-label')).toHaveText('Ташкент');
	await unknown.close();

	const blocked = await browser.newContext();
	await blocked.addInitScript(() => {
		const deny = () => { throw new DOMException('denied', 'SecurityError'); };
		Storage.prototype.getItem = deny;
		Storage.prototype.setItem = deny;
	});
	page = await blocked.newPage();
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/ru');
	await page.click('#theme-toggle');
	await expect(page.locator('#topnav')).toBeVisible();
	await blocked.close();
	expect(errors).toEqual([]);
});

test('without a saved choice the theme follows the system after load', async ({ browser }) => {
	const context = await browser.newContext({ colorScheme: 'light' });
	const page = await context.newPage();
	await page.goto('/ru');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
	await page.waitForLoadState('networkidle');
	await page.emulateMedia({ colorScheme: 'dark' });
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	// явный выбор сильнее системной темы
	await page.click('#theme-toggle');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
	await page.emulateMedia({ colorScheme: 'light' });
	await page.emulateMedia({ colorScheme: 'dark' });
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
	await context.close();
});
