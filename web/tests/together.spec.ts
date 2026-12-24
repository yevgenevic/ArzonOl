import { expect, test, type Page } from './fixtures.ts';

/* «Мои цены»: общий итог отмеченных товаров. Демо без сервера, кроме последнего теста */
const DEMO = 'http://localhost:4175';
const number = (text: string | null) => Number((text ?? '').replace(/\D/g, ''));
const sum = (page: Page) => page.locator('#totals-sum').textContent().then(number);

async function track(page: Page, ids: string[]) {
	for (const id of ids) expect((await page.request.post('/api/tracked', { data: { product_id: id } })).status()).toBe(200);
}

test.describe('demo', () => {
	test.use({ baseURL: DEMO });

	test.beforeEach(async ({ page }) => {
		await page.goto('/ru');
		await page.locator('#price-gap [data-auth=register]').click();
		await page.locator('#auth-submit').click();
		await expect(page.locator('#auth-modal')).not.toHaveClass(/is-open/);
	});

	test('two tracked products get one total, and the amount changes every sum', async ({ page }) => {
		await track(page, ['f01']);
		await page.goto('/ru/favorites');
		await expect(page.locator('#results-grid .card')).toHaveCount(1);
		await expect(page.locator('#together')).toHaveCount(0);
		await expect(page.locator('.together-link')).toHaveCount(0);

		await track(page, ['f05']);
		await page.reload();
		type Offer = { platform: string; price: number; inStock: boolean };
		const { products } = (await (await page.request.get('/api/products')).json()) as { products: { id: string; offers: Offer[] }[] };
		const offers = (id: string) => products.find((p) => p.id === id)!.offers.filter((o) => o.inStock);
		const low = (id: string) => Math.min(...offers(id).map((o) => o.price));
		const at = (id: string, shop: string) => offers(id).find((o) => o.platform === shop)!.price;
		await expect.poll(() => sum(page)).toBe(low('f01') + low('f05'));
		expect(number(await page.locator('.together-link b').textContent())).toBe(low('f01') + low('f05'));

		const chair = page.locator('#together [data-product=f05]');
		for (let i = 0; i < 5; i++) await chair.getByRole('button', { name: /добавить/ }).click();
		await expect(chair.locator('input')).toHaveValue('6');
		expect(number(await chair.locator('.together__sum').textContent())).toBe(low('f05') * 6);
		expect(await sum(page)).toBe(low('f01') + low('f05') * 6);
		const bar = page.locator('.totals__bar[data-shop=olcha] .totals__base');
		expect(number(await bar.textContent())).toBe(at('f01', 'olcha') + at('f05', 'olcha') * 6);

		// Не количество: итог прежний, а поле после ухода показывает прежнее число
		for (const wrong of ['', '0', 'abc']) {
			await chair.locator('input').fill(wrong);
			expect(await sum(page)).toBe(low('f01') + low('f05') * 6);
			await chair.locator('input').blur();
			await expect(chair.locator('input')).toHaveValue('6');
		}
		await chair.locator('input').fill('12');
		await page.reload();
		await expect(chair.locator('input')).toHaveValue('12');
		expect(await sum(page)).toBe(low('f01') + low('f05') * 12);

		// Сняли сердечко — остался один товар, и общий итог уходит
		await page.locator('#results-grid .card[data-id=f01] .fav').click();
		await expect(page.locator('#together')).toHaveCount(0);
	});

	test('until the sign-in is confirmed there is no wrong sum and no offer to sign in', async ({ page }) => {
		await track(page, ['f01', 'f05']);
		await page.goto('/ru/favorites');
		await page.locator('#together [data-product=f05] input').fill('6');
		const right = await page.locator('#totals-sum').textContent();
		// Медленная связь: ответ «кто вошёл» держим, пока не посмотрим на страницу
		let answer = () => {};
		const held = new Promise<void>((resolve) => (answer = resolve));
		await page.route('**/api/auth/me', async (route) => {
			await held;
			await route.continue();
		});
		await page.reload();
		await expect(page.locator('#results-grid .card')).toHaveCount(2);
		await expect(page.locator('.together-link b')).toHaveText('…');
		await expect(page.locator('#together')).toHaveCount(0);
		answer();
		await expect(page.locator('#totals-sum')).toHaveText(right!);
		await expect(page.locator('.together-link b')).toHaveText(right!);
		await expect(page.locator('.totals [data-auth]')).toHaveCount(0);
	});

	test('the line under the title leads to the total, which stays in view on a computer', async ({ page }) => {
		await track(page, ['f01', 'f02', 'f04', 'f08', 't01', 't02', 't04', 't07', 't10']);
		await page.setViewportSize({ width: 1366, height: 700 });
		await page.goto('/ru/favorites');
		await page.locator('.together-link').click();
		const header = () => page.locator('.topnav').evaluate((e) => e.getBoundingClientRect().bottom);
		await expect(page.locator('#together-title')).toBeInViewport();
		expect((await page.locator('#together-title').boundingBox())!.y).toBeGreaterThanOrEqual(await header());
		await page.locator('.together__list li').last().scrollIntoViewIfNeeded();
		await expect(page.locator('#totals-sum')).toBeInViewport();
		// Магазину не хватает трёх товаров из девяти — счёт, а не длинный перечень
		await expect(page.locator('.totals__bar[data-shop=asaxiy] .totals__lacks')).toHaveText('Нет в наличии: 3 из 9');
		// Название открывает то же окно товара, что и карточка
		await page.locator('#together [data-product=f01] a').click();
		await expect(page.locator('#overlay')).toHaveClass(/is-open/);
	});

	test('the total fits every screen in three languages', async ({ page }) => {
		await track(page, ['f01', 'f05', 't01', 't06']);
		await page.evaluate(() => localStorage.setItem('arzonol:cookies', '"reject"'));
		for (const lang of ['ru', 'uz', 'en'])
			for (const width of [320, 390, 800, 1366]) {
				await page.setViewportSize({ width, height: 860 });
				await page.goto(`/${lang}/favorites`);
				await expect(page.locator('.together__list li')).toHaveCount(4);
				// Самое длинное: девять цифр в сумме
				await page.locator('#together [data-product=t01] input').fill('60');
				const outside = await page.evaluate(() =>
					['.together-link', '#together'].flatMap((root) => {
						const box = document.querySelector(root)!;
						const edge = box.getBoundingClientRect().right + 1;
						return [...box.querySelectorAll('*')].filter((e) => {
							const text = document.createRange();
							text.selectNodeContents(e);
							return Math.max(e.getBoundingClientRect().right, text.getBoundingClientRect().right) > edge;
						}).map((e) => `${root} ${e.className || e.tagName}`);
					})
				);
				expect(outside, `${lang} ${width}`).toEqual([]);
				const row = page.locator('#together [data-product=t01]');
				const count = (await row.locator('.together__count').boundingBox())!;
				const price = (await row.locator('.together__sum').boundingBox())!;
				expect(price.x >= count.x + count.width || price.y >= count.y + count.height, `${lang} ${width}: сумма не налезает на кнопки`).toBe(true);
			}
	});
});

test('amounts belong to one person: another account on the same computer starts from one', async ({ page }) => {
	const signUp = async (tag: string) =>
		expect(
			(
				await page.request.post('/api/auth/register', {
					headers: { 'x-forwarded-for': `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 254) + 1).join('.')}` },
					data: { email: `${tag}-${Date.now()}@example.com`, password: 'test12345', name: 'Тест', lang: 'ru', region: 'tashkent' }
				})
			).status()
		).toBe(200);
	await signUp('amount-a');
	await track(page, ['f01', 'f05']);
	await page.goto('/ru/favorites');
	const input = page.locator('#together [data-product=f05] input');
	await input.fill('6');
	await page.reload();
	await expect(input).toHaveValue('6');
	await signUp('amount-b');
	await track(page, ['f01', 'f05']);
	await page.reload();
	await expect(input).toHaveValue('1');
});
