import { isWinter } from '../src/lib/season.ts';
import { expect, test, type Page } from './fixtures.ts';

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
	await expect(page.locator('#cats-grid a[data-cat]')).toHaveCount(3);
	await expect(page.locator('#cats-grid a[data-cat]').first()).toHaveAttribute('href', '/ru/category/mebel');
	await expect(page.locator('#sections > .section')).toHaveCount(3);
	await expect(page.locator('#sections .card__rank')).toHaveCount(0);
	await expect(page.locator('#partners-groups .partners__group').first().locator('ul:not([aria-hidden]) .brand-chip')).toHaveCount(8);
	await expect(page.locator('#partners-groups .partners__group').last().locator('ul:not([aria-hidden]) .brand-chip')).toHaveCount(7);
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

/* Новые блоки главной (2026-12-23): разброс цен, плитки категорий, комплект, как это работает */
type P = { id: string; cat: string; minPrice: number; offers: { platform: string; price: number; inStock: boolean }[] };
const showcase = async (page: Page) => (await page.request.get(`${API}/api/showcase`)).json();

async function signUp(page: Page) {
	const response = await page.request.post('/api/auth/register', {
		data: { email: `home-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`, password: 'test12345', name: 'Тест', lang: 'ru', region: 'tashkent' }
	});
	expect(response.status()).toBe(200);
}

test('home blocks stand in order, the filters are next to the rails', async ({ page }) => {
	await page.goto('/ru');
	const order = await page.locator('#price-gap, #cats, #controls-bar, #sections > *, #how, #partners').evaluateAll((els) => els.map((el) => el.id || 'section'));
	expect(order).toEqual(['price-gap', 'cats', 'controls-bar', 'section', 'kit', 'section', 'repair', 'section', 'how', 'partners']);
	await page.goto('/ru/category/mebel');
	await expect(page.locator('#controls-bar')).toHaveCount(1);
	await expect(page.locator('#price-gap, #kit, #how')).toHaveCount(0);
});

test('price gap: a guest sees one price and percents, a member sees every price', async ({ page }) => {
	const { featured, more } = await showcase(page);
	const { products } = await (await page.request.get(`${API}/api/products`)).json();
	const min = products.find((p: P) => p.id === featured.id).minPrice;
	await page.goto('/ru');
	const bars = page.locator('.gap__bar');
	await expect(bars).toHaveCount(featured.offers.length);
	expect(digits(await bars.first().locator('.gap__base').textContent())).toBe(String(min));
	for (const [i, offer] of featured.offers.entries()) {
		if (i === 0) continue;
		await expect(bars.nth(i).locator('.gap__base')).toHaveText('');
		await expect(bars.nth(i).locator('.gap__pct')).toContainText(`+${offer.over}%`);
	}
	await expect(page.locator('.gap__row')).toHaveCount(more.length);
	// Красная часть полоски — ровно переплата относительно светлой
	const last = bars.last();
	const [base, over] = await Promise.all(['.gap__base', '.gap__over'].map(async (s) => (await last.locator(s).boundingBox())!.width));
	expect(over / base).toBeCloseTo(featured.offers.at(-1).over / 100, 1);
	await page.locator('#price-gap [data-auth=register]').click();
	await expect(page.locator('#auth-modal')).toHaveClass(/is-open/);

	await signUp(page);
	await page.goto('/ru');
	const open = (await (await page.request.get('/api/products')).json()).products.find((p: P) => p.id === featured.id);
	await expect(page.locator('#price-gap [data-auth]')).toHaveCount(0);
	for (const [i, offer] of featured.offers.entries()) {
		const price = open.offers.find((o: { platform: string }) => o.platform === offer.platform).price;
		await expect.poll(async () => digits(await bars.nth(i).locator('.gap__base').textContent())).toBe(String(price));
	}
	await page.locator('.gap__foot .btn').click();
	await expect(page.locator('#overlay')).toHaveClass(/is-open/);
});

test('category tile: the whole tile opens the category, a line opens the search', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/ru');
	const tile = page.locator('.tile').nth(2);
	await expect(tile.locator('.tile__links a')).toHaveCount(4);
	await tile.getByRole('link', { name: 'Телевизоры' }).click();
	await expect(page).toHaveURL(/\/ru\/search\?q=/);
	await expect(page.locator('.card[data-id="t04"]').first()).toBeVisible();
	await page.goBack();
	await tile.locator('.tile__photo').scrollIntoViewIfNeeded();
	const box = (await tile.boundingBox())!;
	await page.mouse.click(box.x + box.width - 40, box.y + box.height - 40);
	await expect(page).toHaveURL(/\/ru\/category\/texnika$/);
});

test('kit: ready examples open at once, own request goes to the server', async ({ page }) => {
	const { kits } = await showcase(page);
	const { products } = await (await page.request.get(`${API}/api/products`)).json();
	const sum = (ids: string[]) => String(ids.reduce((s, id) => s + products.find((p: P) => p.id === id).minPrice, 0));
	const shown = () => page.locator('[data-kit-item]').evaluateAll((els) => els.map((el) => el.getAttribute('data-kit-item')));
	let asked = 0;
	page.on('request', (r) => r.url().includes('/bundle-builder') && asked++);
	await page.goto('/ru');
	await expect(page.locator('#kit-query')).toHaveValue('Техника для кухни');
	expect(await shown()).toEqual(kits[0].ids);
	expect(digits(await page.locator('#kit-total').textContent())).toBe(sum(kits[0].ids));
	await page.locator('[data-kit=bedroom]').click();
	await expect(page.locator('#kit-query')).toHaveValue('Мебель для спальни');
	expect(await shown()).toEqual(kits[1].ids);
	expect(asked).toBe(0);

	await page.fill('#kit-query', 'диван');
	await page.fill('#kit-budget', '12000000');
	await page.locator('.kit__submit').click();
	await expect.poll(shown).toContain('f01');
	expect(asked).toBe(1);
	expect(Number(digits(await page.locator('#kit-total').textContent()))).toBeLessThanOrEqual(12000000);
	await expect(page.locator('#kit-budget')).toHaveValue(/^12\s000\s000$/);
	await expect(page.locator('[data-kit][aria-pressed=true]')).toHaveCount(0);

	// Холодильника за эти деньги нет: честный ответ вместо чужих товаров
	await page.fill('#kit-query', 'холодильник');
	await page.fill('#kit-budget', '5000000');
	await page.locator('.kit__submit').click();
	await expect(page.locator('.kit__empty')).toContainText('не нашлось');
	await expect(page.locator('[data-kit-item]')).toHaveCount(0);
});

for (const width of [1280, 1241, 1130, 1000, 800, 390, 360])
	for (const lang of ['ru', 'uz', 'en'])
		test(`new home blocks fit the screen: ${lang} ${width}`, async ({ page }) => {
			await page.setViewportSize({ width, height: 900 });
			await page.goto(`/${lang}`);
			expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
			const cut = await page.locator('.gap__bar *, .gap__info *, .tile__name, .tile__links li, .kit__item *, .kit__sum *, .how *').evaluateAll((els) =>
				els.filter((el) => !el.matches('.visually-hidden, .gap__shop') && getComputedStyle(el).display !== 'inline' && el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent));
			expect(cut).toEqual([]);
			// Обе половины комплекта кончаются на одной линии, рядом стоящие плитки — одной высоты
			const heights = await page.locator('.tile').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height)));
			expect(new Set(heights).size).toBe(1);
			if (width > 768) {
				const [form, result] = await Promise.all(['.kit__form', '.kit__result'].map(async (s) => (await page.locator(s).boundingBox())!.height));
				expect(Math.abs(form - result)).toBeLessThanOrEqual(1);
			}
		});

for (const theme of ['light', 'dark'] as const)
	test(`tile photo never covers the lines next to it: ${theme}`, async ({ page }) => {
		await page.addInitScript((theme) => localStorage.setItem('arzonol:theme-choice', JSON.stringify(theme)), theme);
		for (const lang of ['ru', 'uz', 'en']) {
			await page.goto(`/${lang}`);
			await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
			for (const width of [1440, 1280, 1241, 1240, 1121, 1040, 961, 960, 860, 769, 768, 390, 360]) {
				await page.setViewportSize({ width, height: 900 });
				const covered = await page.locator('.tile').evaluateAll((tiles) => tiles.flatMap((tile) => {
					const photo = tile.querySelector('.tile__photo')!.getBoundingClientRect();
					return [...tile.querySelectorAll('.tile__links li')].filter((line) => {
						const range = document.createRange();
						range.selectNodeContents(line);
						const text = range.getBoundingClientRect();
						// У снимка прозрачные края, поэтому небольшой заход рамки не считается
						return text.right > photo.left + 14 && text.bottom > photo.top + 12;
					}).map((line) => line.textContent);
				}));
				expect(covered, `${lang} ${width}`).toEqual([]);
			}
		}
	});

test('questions: one answer open at a time, the assistant opens from here', async ({ page }) => {
	await page.goto('/ru');
	const items = page.locator('#faq .faq__item');
	await expect(items).toHaveCount(6);
	// Две колонки, в каждой открыт первый ответ, низ у колонок общий
	await expect(page.locator('#faq .faq__item[open]')).toHaveCount(2);
	const bottoms = await page.locator('#faq .faq__list').evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().bottom)));
	expect(Math.abs(bottoms[0] - bottoms[1])).toBeLessThanOrEqual(1);
	await items.nth(5).locator('summary').click();
	await expect(items.nth(5).locator('.faq__a')).toBeVisible();
	await expect(items.nth(5).locator('.faq__a')).toContainText('демо-режиме');
	await expect(items.nth(3).locator('.faq__a')).toBeHidden();
	await page.locator('#faq-ask').click();
	await expect(page.locator('#ai-assistant')).toBeVisible();
});

// Летом тот же тест следит, что снег убрался сам
test('snow lies on the home page only, and only in winter', async ({ page }) => {
	const snow = isWinter(new Date()) ? 1 : 0;
	const html = await (await page.request.get('/ru')).text();
	expect(html.includes('hero--snow')).toBe(snow === 1);
	await page.goto('/ru');
	await expect(page.locator('.snow')).toHaveCount(snow);
	// Ёлки и снегопад лежат под страницей и не заходят на колонку с текстом
	await expect(page.locator('.forest__side')).toHaveCount(snow * 2);
	if (snow) {
		const side = (await page.locator('.forest__side').first().boundingBox())!;
		const column = (await page.locator('#cats').boundingBox())!;
		expect(side.x + side.width).toBeLessThanOrEqual(column.x);
		expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
	}
	// Снег лежит поверх кнопок, но нажатию не мешает; подсказки поиска — поверх снега
	await page.locator('.hero #q').fill('диван');
	const first = page.locator('.hero .suggest__item').first();
	await expect(first).toBeVisible();
	expect(await first.evaluate((el) => {
		const { x, y, width, height } = el.getBoundingClientRect();
		return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
	})).toBe(true);
	await page.keyboard.press('Escape');
	const pill = page.locator('.hero .pill').first();
	const box = (await pill.boundingBox())!;
	await page.mouse.click(box.x + box.width / 2, box.y + 4);
	await expect(page).toHaveURL(/\/ru\/category\/mebel$/);
	await expect(page.locator('.hero--compact')).toBeVisible();
	await expect(page.locator('.snow, .hero--snow, .frost, .forest')).toHaveCount(0);
});
