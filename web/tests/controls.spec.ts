import { expect, test, type Page } from '@playwright/test';

const API = 'http://127.0.0.1:8100';
type P = { id: string; cat: string; rating: number; minPrice: number | null; availability: { platform: string; inStock: boolean }[] };
const sectionIds = (page: Page, index: number) =>
	page.locator('#sections > .section').nth(index).locator('.card').evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.id));
const catalogue = async (request: import('@playwright/test').APIRequestContext): Promise<P[]> =>
	(await (await request.get(`${API}/api/products`)).json()).products;

test('default order is cheapest first; savings sort is closed to guests', async ({ page, request }) => {
	const mebel = (await catalogue(request)).filter((p) => p.cat === 'mebel');
	const expected = [...mebel].sort((a, b) => (a.minPrice ?? Infinity) - (b.minPrice ?? Infinity)).map((p) => p.minPrice);
	await page.goto('/ru');
	await expect(page.locator('#sort-select')).toHaveValue('priceAsc');
	await expect(page.locator('#sort-select option[value="savingsDesc"]')).toBeDisabled();
	await expect(page.locator('#sort-select option[value="priceAsc"]')).toBeEnabled();
	const ids = await sectionIds(page, 0);
	expect(ids.map((id) => mebel.find((p) => p.id === id)!.minPrice)).toEqual(expected);
});

test('sort choice reorders the rails and is remembered', async ({ page, request }) => {
	const mebel = (await catalogue(request)).filter((p) => p.cat === 'mebel');
	await page.goto('/ru');
	await page.selectOption('#sort-select', 'ratingDesc');
	expect(await page.evaluate(() => localStorage.getItem('arzonol:sort'))).toBe('"ratingDesc"');
	const ratings = (await sectionIds(page, 0)).map((id) => mebel.find((p) => p.id === id)!.rating);
	expect(ratings).toEqual([...ratings].sort((a, b) => b - a));
	await page.reload();
	await expect(page.locator('#sort-select')).toHaveValue('ratingDesc');
});

test('stock and shop filters narrow the rails and survive navigation', async ({ page, request }) => {
	const mebel = (await catalogue(request)).filter((p) => p.cat === 'mebel');
	await page.goto('/ru');
	await page.click('#filter-stock');
	await expect(page.locator('#filter-stock')).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('#filter-stock')).toHaveClass(/is-active/);
	expect(await sectionIds(page, 0)).toHaveLength(mebel.filter((p) => p.availability.some((a) => a.inStock)).length);
	await page.click('[data-platform-filter="uzum"]');
	await expect(page.locator('[data-platform-filter="uzum"]')).toHaveClass(/is-active/);
	const withUzum = mebel.filter((p) => p.availability.some((a) => a.platform === 'uzum' && a.inStock));
	expect((await sectionIds(page, 0)).sort()).toEqual(withUzum.map((p) => p.id).sort());
	await page.click('#topnav .topnav__logo');
	await expect(page.locator('#filter-stock')).toHaveAttribute('aria-pressed', 'true');
	await page.click('[data-platform-filter="uzum"]');
	await expect(page.locator('[data-platform-filter="uzum"]')).not.toHaveClass(/is-active/);
	expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /stock|platform/i.test(k)))).toEqual([]);
});

test('junk or closed sort in storage falls back without being overwritten', async ({ browser }) => {
	for (const stored of ['"hack"', '42', '{bad', '"savingsDesc"']) {
		const context = await browser.newContext();
		await context.addInitScript((value) => localStorage.setItem('arzonol:sort', value), stored);
		const page = await context.newPage();
		const errors: string[] = [];
		page.on('pageerror', (e) => errors.push(e.message));
		await page.goto('/ru');
		await expect(page.locator('#sort-select')).toHaveValue('priceAsc');
		expect(await page.evaluate(() => localStorage.getItem('arzonol:sort'))).toBe(stored);
		expect(errors, stored).toEqual([]);
		await context.close();
	}
});

test('the old key bozor:sort is still read', async ({ browser }) => {
	const context = await browser.newContext();
	await context.addInitScript(() => localStorage.setItem('bozor:sort', '"popularDesc"'));
	const page = await context.newPage();
	await page.goto('/ru');
	await expect(page.locator('#sort-select')).toHaveValue('popularDesc');
	await context.close();
});
