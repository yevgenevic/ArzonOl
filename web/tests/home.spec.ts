import { expect, test } from './fixtures.ts';

const API = 'http://127.0.0.1:8100';
const digits = (text: string | null) => (text ?? '').replace(/\D/g, '');

test('server html carries products and the lowest price', async ({ request }) => {
	const { products } = await (await request.get(`${API}/api/products`)).json();
	const f01 = products.find((p: { id: string }) => p.id === 'f01');
	const html = await (await request.get('/ru')).text();
	expect(html).toContain('Угловой диван «Милан»');
	expect(html).toContain('data-id="f01"');
	expect(html.replace(/[\s  ]/g, '')).toContain(`>${f01.minPrice}<`);
	expect(html).not.toContain('Цены после входа');
});

test('home has the old blocks', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));
	await page.goto('/ru');
	await expect(page.locator('h1.wordmark')).toBeVisible();
	await expect(page.locator('#constellation .orbit')).toHaveCount(24);
	await expect(page.locator('#constellation .orbit[aria-hidden="true"]')).toHaveCount(12);
	await expect(page.locator('#categories a.pill')).toHaveCount(3);
	await expect(page.locator('#cats-grid a.cat')).toHaveCount(3);
	await expect(page.locator('#cats-grid a.cat').first()).toHaveAttribute('href', '/ru/category/mebel');
	await expect(page.locator('#sections > .section')).toHaveCount(4);
	await expect(page.locator('#sections > .section').last().locator('.card')).toHaveCount(8);
	await expect(page.locator('#sections > .section').last().locator('.card__rank')).toHaveText(['1', '2', '3', '4', '5', '6', '7', '8']);
	await expect(page.locator('#partners-groups .partners__group').first().locator('.brand-chip')).toHaveCount(8);
	await expect(page.locator('#partners-groups .partners__group').last().locator('.brand-chip')).toHaveCount(7);
	await expect(page.locator('footer.footer')).not.toHaveClass(/is-compact/);
	expect(errors).toEqual([]); // в том числе нет нарушений CSP от style="--shop:…"
});

test('guest card: price, shops by name, stock legend', async ({ page, request }) => {
	const { products } = await (await request.get(`${API}/api/products`)).json();
	const { platforms } = await (await request.get(`${API}/api/catalog`)).json();
	const f01 = products.find((p: { id: string }) => p.id === 'f01');
	const name = (id: string) => platforms.find((p: { id: string }) => p.id === id).name;
	await page.goto('/ru');
	const card = page.locator('.card[data-id="f01"]').first();
	expect(digits(await card.locator('.tag__num').textContent())).toBe(String(f01.minPrice));
	await expect(card.locator('.tag__price')).toHaveText(/^\s*от.*сум\s*$/);
	expect(await card.locator('.tag__shop').evaluateAll((els) => els.map((el) => el.getAttribute('title'))))
		.toEqual(f01.availability.map((a: { platform: string }) => name(a.platform)));
	const inStock = f01.availability.filter((a: { inStock: boolean }) => a.inStock).length;
	await expect(card.locator('.tag__legend')).toContainText(`${inStock}`);
	await expect(card.locator('.tag__lock')).toHaveCount(0);
});

test('uzbek puts the word after the price', async ({ page }) => {
	await page.goto('/uz');
	await expect(page.locator('.card[data-id="f01"] .tag__price').first()).toHaveText(/so'm\s*dan\s*$/);
});

test('scroller arrows move the rail', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/ru');
	const scroller = page.locator('#sections .scroller').first();
	await expect(scroller.locator('[data-scroll="-1"]')).toHaveAccessibleName('Прокрутить назад');
	await expect(scroller.locator('[data-scroll="1"]')).toHaveAccessibleName('Прокрутить вперёд');
	await expect(scroller.locator('[data-scroll="-1"]')).toBeDisabled();
	await scroller.locator('[data-scroll="1"]').click();
	await expect.poll(() => scroller.locator('.scroller__track').evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
	await expect(scroller.locator('[data-scroll="-1"]')).toBeEnabled();
});
