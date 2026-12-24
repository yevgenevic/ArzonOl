import { expect, test, type Page } from './fixtures.ts';

/* Калькулятор ремонта (/calculator) */
const API = 'http://127.0.0.1:8100';
const digits = (text: string | null) => (text ?? '').replace(/\D/g, '');
const sum = async (page: Page) => Number(digits(await page.locator('#totals-sum').textContent()));
type P = { id: string; minPrice: number; offers: { price: number; inStock: boolean }[] };

test('the list is ready on the server, with the lowest prices and no closed ones', async ({ playwright, request }) => {
	const member = await playwright.request.newContext({ baseURL: API });
	await member.post('/api/auth/register', { headers: { origin: API }, data: { email: `calc-${Date.now()}@example.com`, password: 'TestPassword123', name: 'Calc test' } });
	const products: P[] = (await (await member.get('/api/products')).json()).products;
	await member.dispose();
	const open = new Set(products.map((p) => p.minPrice));
	const price = (id: string) => products.find((p) => p.id === id)!.minPrice;
	// Спальня 4×3,2 м: 7 пачек ламината по 2,13 м², 5 рулонов обоев, ведро краски
	const sums = [Math.round(price('q04') * 14.91), price('q10') * 5, price('q03')];
	// Сумма строки может случайно совпасть с закрытой ценой другого товара: это не утечка
	const closed = products.flatMap((p) => p.offers.map((o) => o.price)).filter((v) => !open.has(v) && !sums.includes(v));
	expect(closed.length).toBeGreaterThan(20);

	for (const lang of ['ru', 'uz', 'en']) {
		const html = await (await request.get(`/${lang}/calculator`)).text();
		const numbers = new Set(html.replace(/[\s\u00a0\u202f]/g, '').match(/\d+/g));
		for (const p of closed) expect(numbers.has(String(p)), `${lang}: ${p}`).toBe(false);
		for (const n of [...sums, sums[0] + sums[1] + sums[2]]) expect(numbers.has(String(n)), `${lang}: ${n}`).toBe(true);
	}
});

test('the list follows the size and the choice', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));
	await page.goto('/ru/calculator');
	const amount = (key: string) => page.locator(`[data-material=${key}] .calc__amount`);
	await expect(amount('laminate')).toHaveText('7 упаковок, 14,91 м²');
	await expect(amount('wallpaper')).toHaveText('5 рулонов');
	await expect(page.locator('[data-room=bedroom]')).toHaveAttribute('aria-pressed', 'true');
	const before = await sum(page);

	await page.locator('#calc-length').fill('6.5');
	await expect(amount('laminate')).toHaveText(/^11\s+упаковок/);
	await expect(page.locator('[data-room=bedroom]')).toHaveAttribute('aria-pressed', 'false');
	await expect(page.locator('.calc__drawing svg')).toHaveAttribute('aria-label', /6,5 на 3,2 м/);
	expect(await sum(page)).toBeGreaterThan(before);

	// Неверный размер: подсказка у поля, а список и сумма ждут исправления
	await page.locator('#calc-length').fill('65');
	await expect(page.locator('#calc-length')).toHaveAttribute('aria-invalid', 'true');
	await expect(page.locator('#calc-length-hint')).toHaveText('От 0,5 до 30 м');
	await expect(page.locator('.calc__empty')).toContainText('Проверьте размеры');
	await expect(page.locator('#totals-sum')).toHaveCount(0);

	await page.locator('[data-room=bath]').click();
	await expect(page.locator('#calc-length')).toHaveValue('2,4');
	await expect(page.locator('.calc__item')).toHaveCount(5);
	await expect(amount('grout')).toHaveText('2 упаковки');
	await expect(page.getByRole('button', { name: 'Окна: убавить' })).toBeDisabled();

	for (const place of ['floor', 'walls', 'ceiling']) await page.locator(`input[name=calc-${place}][value=none]`).check();
	await expect(page.locator('.calc__empty')).toContainText('Выберите, что меняем');
	expect(errors).toEqual([]);
});

test('a guest sees who has everything; after sign-in, what each shop costs', async ({ page }) => {
	await page.goto('/ru/calculator');
	await expect(page.locator('.totals__signs li')).toHaveCount(3);
	await expect(page.locator('.totals__bar, .calc__where')).toHaveCount(0);
	const lowest = await sum(page);
	await page.locator('.calc [data-auth=register]').click();
	await expect(page.locator('#auth-modal')).toHaveClass(/is-open/);

	await page.request.post('/api/auth/register', { headers: { origin: 'http://localhost:4173' }, data: { email: `calc-m-${Date.now()}@example.com`, password: 'TestPassword123', name: 'Calc member' } });
	await page.goto('/ru/calculator');
	await expect(page.locator('.totals__bar')).toHaveCount(3);
	await expect(page.locator('.calc__where')).toHaveCount(3);
	const shops = (await page.locator('.totals__base').allTextContents()).map((s) => Number(digits(s)));
	expect(shops).toEqual([...shops].sort((a, b) => a - b));
	expect(shops[0]).toBeGreaterThanOrEqual(lowest);
	expect(await sum(page)).toBe(lowest);
});

test('a material opens the product window over the calculator', async ({ page }) => {
	await page.goto('/ru/calculator');
	await page.locator('#calc-width').fill('5');
	await page.locator('[data-material=laminate]').click();
	await expect(page.locator('#overlay')).toHaveClass(/is-open/);
	await page.keyboard.press('Escape');
	await expect(page.locator('#overlay')).not.toHaveClass(/is-open/);
	await expect(page.locator('#calc-width')).toHaveValue('5');
});

test('home, building materials and the footer lead to the calculator', async ({ page }) => {
	for (const path of ['/ru', '/ru/category/qurilish']) {
		await page.goto(path);
		await page.locator('.repair a').click();
		await expect(page).toHaveURL(/\/ru\/calculator$/);
		await expect(page.locator('#calc-title')).toBeVisible();
	}
	await page.goto('/ru/category/mebel');
	await expect(page.locator('.repair')).toHaveCount(0);
	await page.goto('/uz');
	await page.locator('footer.footer a[href="/uz/calculator"]').click();
	await expect(page.locator('#calc-title')).toHaveText('Ta’mirlash kalkulyatori');
});

test('everything fits the screen in three languages', async ({ page }) => {
	for (const lang of ['ru', 'uz', 'en'])
		for (const width of [1280, 1100, 800, 769, 390, 360, 320]) {
			await page.setViewportSize({ width, height: 800 });
			await page.goto(`/${lang}/calculator`);
			await page.locator('[data-room=bath]').click();
			const wide = await page.evaluate(() => {
				const out = [...document.querySelectorAll<HTMLElement>('.calc :is(button, legend, span, b, strong, h1, h2, small)')].filter((el) => el.offsetParent && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline');
				return [document.documentElement.scrollWidth - innerWidth, ...out.map((el) => el.textContent)];
			});
			expect(wide, `${lang} ${width}`).toEqual([0]);
		}
});

test('a shared room opens the same for another person, with its own link card', async ({ page, context, request, browser }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await page.goto('/ru/calculator');
	await page.locator('#calc-length').fill('5,5');
	await page.locator('[aria-label="Окна: добавить"]').click();
	await page.locator('input[name=calc-floor][value=tile]').check();
	const mine = await sum(page);
	await page.locator('.calc__share').click();
	await expect(page.locator('#toast')).toHaveText('Ссылка скопирована');
	const link = await page.evaluate(() => navigator.clipboard.readText());
	expect(link).toMatch(/\/ru\/calculator\?room=5\.5x3\.2x2\.7&doors=1&windows=2&floor=tile&walls=wallpaper&ceiling=paint$/);

	const other = await (await browser.newContext()).newPage();
	await other.goto(link);
	await expect(other.locator('#calc-length')).toHaveValue('5,5');
	await expect(other.locator('#calc-windows')).toHaveText('2');
	await expect(other.locator('input[name=calc-floor][value=tile]')).toBeChecked();
	await expect(other.locator('[data-room][aria-pressed=true]')).toHaveCount(0);
	expect(await sum(other)).toBe(mine);
	await expect(other.locator('.totals__bar')).toHaveCount(0);
	await other.context().close();

	const html = await (await request.get(link)).text();
	expect(html).toMatch(/og:title" content="Ремонт комнаты 5,5 на 3,2 м/);
	expect(html).toMatch(/og:description" content="Пол: керамогранит, стены: обои, потолок: краска\. Самая низкая сумма/);
	expect(html).toMatch(/rel="canonical" href="[^"?]+\/ru\/calculator"/);

	// Испорченная ссылка — обычный калькулятор, а не ошибка
	await page.goto('/ru/calculator?room=5.5x3.2&floor=gold');
	await expect(page.locator('#calc-length')).toHaveValue('4');
	await expect(page).toHaveTitle(/^Калькулятор ремонта/);
});

test('a product is shared from its page and from the window; a phone opens its own share menu', async ({ page, context, browser }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	const copied = async () => new URL(await page.evaluate(() => navigator.clipboard.readText())).pathname;
	await page.goto('/ru/product/uglovoy-divan-milan-f01');
	await page.locator('.sheet__share').click();
	await expect(page.locator('#toast')).toHaveText('Ссылка скопирована');
	expect(await copied()).toBe('/ru/product/uglovoy-divan-milan-f01');
	await page.goto('/uz/category/mebel');
	await page.locator('.card[data-id=f01] .card__open').first().click();
	await page.locator('#overlay .sheet__share').click();
	await expect(page.locator('#toast')).toHaveText('Havola nusxalandi');
	expect(await copied()).toMatch(/^\/uz\/product\/.+-f01$/);

	const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
	await phone.addInitScript(() => {
		navigator.share = async (data) => void ((window as unknown as { sent: unknown }).sent = data);
	});
	const small = await phone.newPage();
	await small.goto('/ru/product/uglovoy-divan-milan-f01');
	await small.locator('.sheet__share').tap();
	expect(await small.evaluate(() => (window as unknown as { sent: unknown }).sent)).toEqual({ title: 'Угловой диван «Милан»', url: expect.stringMatching(/\/ru\/product\/uglovoy-divan-milan-f01$/) });
	await phone.close();
});
