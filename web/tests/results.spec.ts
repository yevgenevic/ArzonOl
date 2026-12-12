import { expect, test } from '@playwright/test';

const API = 'http://127.0.0.1:8100';
type P = { id: string; cat: string; availability: { platform: string; inStock: boolean }[] };

test('category page comes from the server with its products', async ({ page, request }) => {
	const { products } = await (await request.get(`${API}/api/products`)).json();
	const count = products.filter((p: P) => p.cat === 'mebel').length;
	const html = await (await request.get('/ru/category/mebel')).text();
	expect(html).toContain('Угловой диван «Милан»');
	await page.goto('/ru/category/mebel');
	await expect(page.locator('#results-title')).toHaveText('Мебель');
	await expect(page.locator('#results-grid .card')).toHaveCount(count);
	await expect(page.locator('#results-count')).toContainText(String(count));
	await expect(page.locator('#sections, #cats')).toHaveCount(0);
	await expect(page.locator('h1.wordmark')).toBeVisible();
	await expect(page.locator('footer.footer')).toHaveClass(/is-compact/);
	await expect(page.locator('#categories a.pill[data-cat="mebel"]')).toHaveAttribute('aria-current', 'page');
	await expect(page.locator('#categories a.pill[data-cat="mebel"]')).toHaveAttribute('href', '/ru');
	await expect(page.locator('#topnav-cats .topnav__link.is-active')).toHaveText('Мебель');
});

test('phone bottom bar marks the catalogue tab', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await page.goto('/ru/category/mebel');
	await expect(page.locator('#rail [data-open-catalog]')).toHaveClass(/is-active/);
	await expect(page.locator('#rail [data-open-catalog]')).toHaveAttribute('aria-current', 'page');
	await expect(page.locator('#rail [data-nav="home"]')).not.toHaveAttribute('aria-current', 'page');
});

test('unknown categories are 404', async ({ request }) => {
	for (const path of ['/ru/category/nope', '/ru/category/mebel/extra', '/ru/category/%00', '/ru/category/' + 'x'.repeat(500)])
		expect((await request.get(path)).status(), path).toBe(404);
});

test('search page comes from the server with results; transliteration works', async ({ page, request }) => {
	const html = await (await request.get('/ru/search?q=divan')).text();
	expect(html).toContain('Угловой диван «Милан»');
	await page.goto('/ru/search?q=divan');
	await expect(page.locator('#results-title')).toHaveText('«divan»');
	await expect(page.locator('#results-grid .card[data-id="f01"]')).toBeVisible();
	await page.click('#results [data-reset]');
	await expect(page).toHaveURL(/\/ru$/);
});

test('empty query goes home', async ({ page }) => {
	for (const path of ['/ru/search', '/ru/search?q=', '/ru/search?q=%20%20']) {
		await page.goto(path);
		await expect(page, path).toHaveURL(/\/ru$/);
	}
});

test('odd queries neither break the page nor run as html', async ({ page, request }) => {
	for (const q of ['🔥🔥🔥', '!!!', 'x'.repeat(2000), '%', "f01'--"]) {
		const response = await request.get('/ru/search?q=' + encodeURIComponent(q));
		expect(response.status(), q.slice(0, 20)).toBe(200);
	}
	expect((await request.get('/ru/search?q=a&q=b')).status()).toBe(200);

	await page.goto('/ru/search?q=' + encodeURIComponent('🔥🔥🔥'));
	await expect(page.locator('#results-grid .empty')).toHaveText('Ничего не нашлось. Попробуйте другой бренд или категорию.');
	await expect(page.locator('#results-count')).toContainText('0');

	let alerted = false;
	page.on('dialog', (dialog) => { alerted = true; void dialog.dismiss(); });
	await page.goto('/ru/search?q=' + encodeURIComponent('<img src=x onerror=alert(1)>'));
	await expect(page.locator('#results-title')).toContainText('<img src=x');
	await expect(page.locator('#results img[src="x"]')).toHaveCount(0);
	expect(alerted).toBe(false);
});

test('a long query is cut in the middle and does not widen the page', async ({ page }) => {
	const q = 'https://example.com/' + 'a'.repeat(150) + '/end';
	await page.setViewportSize({ width: 375, height: 812 });
	await page.goto('/ru/search?q=' + encodeURIComponent(q));
	const title = (await page.locator('#results-title').textContent())!;
	expect([...title]).toHaveLength(42); // 40 знаков запроса и кавычки
	expect(title).toContain('…');
	await expect(page.locator('#results-title')).toHaveAttribute('title', `«${q}»`);
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('filters that hide everything say so and can be reset', async ({ page, request }) => {
	const { products } = await (await request.get(`${API}/api/products`)).json();
	const { platforms } = await (await request.get(`${API}/api/catalog`)).json();
	// Товар, которого нет в наличии хотя бы на одной площадке, и запрос, находящий только его
	let chosen: { title: string; platform: string } | null = null;
	for (const p of products as (P & { title: { ru: string } })[]) {
		const absent = platforms.find((pl: { id: string }) => !p.availability.some((a) => a.platform === pl.id && a.inStock));
		if (!absent) continue;
		await page.goto('/ru/search?q=' + encodeURIComponent(p.title.ru));
		if ((await page.locator('#results-grid .card').count()) === 1) {
			chosen = { title: p.title.ru, platform: absent.id };
			break;
		}
	}
	expect(chosen, 'в тестовом каталоге нет подходящего товара').not.toBeNull();
	await page.click(`[data-platform-filter="${chosen!.platform}"]`);
	await expect(page.locator('#results-grid .empty--action .empty__text')).toHaveText('С выбранными фильтрами ничего не нашлось.');
	await expect(page.locator('#results-count')).toContainText('0');
	await page.click('[data-reset-filters]');
	await expect(page.locator('#results-grid .card')).toHaveCount(1);
	await expect(page.locator('#results-title')).toBeFocused();
	await expect(page.locator(`[data-platform-filter="${chosen!.platform}"]`)).not.toHaveClass(/is-active/);
});

test('in-app navigation scrolls to the list; a direct visit starts at the top', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/ru/category/mebel');
	expect(await page.evaluate(() => scrollY)).toBe(0);
	await page.goto('/ru');
	await page.locator('#cats-grid a.cat[data-cat="texnika"]').click();
	await expect(page).toHaveURL(/\/ru\/category\/texnika$/);
	await expect.poll(async () => (await page.locator('#results').boundingBox())!.y).toBeLessThan(400);
	expect((await page.locator('#results').boundingBox())!.y).toBeGreaterThanOrEqual(0);
});

test('switching language keeps the page', async ({ page }) => {
	await page.goto('/ru/category/mebel');
	await page.click('.lang__btn[data-lang="uz"]');
	await expect(page).toHaveURL(/\/uz\/category\/mebel$/);
	await expect(page.locator('#results-title')).toHaveText('Mebel');
	await page.goto('/ru/search?q=divan');
	await page.click('.lang__btn[data-lang="en"]');
	await expect(page).toHaveURL(/\/en\/search\?q=divan$/);
});
