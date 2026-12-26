import { expect, test, type Page } from './fixtures.ts';
import { signUp } from './mail.ts';

/* 3D-конструктор (/constructor) */
const API = 'http://127.0.0.1:8100';
const digits = (text: string | null) => (text ?? '').replace(/\D/g, '');
const sum = async (page: Page) => Number(digits(await page.locator('#build-total').textContent()));
const count = (page: Page, id: string) => page.locator(`[data-buy=${id}] output`);
const live = (page: Page) => expect(page.locator('.stage__box')).toHaveAttribute('data-look', 'live', { timeout: 20_000 });
type P = { id: string; minPrice: number; offers: { price: number }[] };

function watch(page: Page): string[] {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));
	return errors;
}

test('the list is ready on the server, with the lowest prices and no closed ones', async ({ playwright, request }) => {
	const member = await playwright.request.newContext({ baseURL: API });
	await signUp(member, 'build', { headers: { origin: API } });
	const products: P[] = (await (await member.get('/api/products')).json()).products;
	await member.dispose();
	const price = (id: string) => products.find((p) => p.id === id)!.minPrice;
	const open = new Set(products.map((p) => p.minPrice));
	for (const [lang, query] of [['ru', ''], ['uz', '?object=office&n=9'], ['en', '?object=hotel&n=5'], ['ru', '?object=office&n=6&items=f05-3&pick=f05-f11-1.laminate-q04']]) {
		const html = await (await request.get(`/${lang}/constructor${query}`)).text();
		const numbers = new Set(html.replace(/[\s\u00a0\u202f]/g, '').match(/\d+/g));
		const sums = new Set(products.flatMap((p) => Array.from({ length: 40 }, (_, i) => p.minPrice * (i + 1))));
		const closed = products.flatMap((p) => p.offers.map((o) => o.price)).filter((v) => !open.has(v) && !sums.has(v));
		expect(closed.length).toBeGreaterThan(20);
		for (const p of closed) expect(numbers.has(String(p)), `${lang}: ${p}`).toBe(false);
		if (query.endsWith('n=9')) for (const id of ['f04', 'f05']) expect(numbers.has(String(price(id) * 9)), id).toBe(true);
		// План комнаты нарисован сразу, до загрузки 3D
		expect(html).toMatch(/<svg class="plan"/);
	}
});

test('a bathroom: tiles and appliances are in the total, the plumbing is grey', async ({ page }) => {
	test.slow();
	const errors = watch(page);
	await page.goto('/ru/constructor');
	await page.locator('[data-object=bath]').click();
	for (const id of ['t02', 't10', 'q11', 'q01', 'q12']) await expect(page.locator(`[data-buy=${id}]`)).toBeVisible();
	await expect(page.locator('.buy__row')).toHaveCount(5);
	await expect(page.locator('.build__notes')).toContainText('Унитаза и раковины в каталоге пока нет');
	// Ламината, краски и обоев для санузла нет
	expect(await page.locator('.build__choice input').evaluateAll((all) => all.map((i) => `${(i as HTMLInputElement).name}=${(i as HTMLInputElement).value}`))).toEqual(['build-floor=tile', 'build-floor=none', 'build-walls=tile', 'build-walls=none']);
	const all = await sum(page);
	await page.locator('input[name=build-walls][value=none]').check();
	await expect(page.locator('[data-buy=q11]')).toHaveCount(0);
	expect(await sum(page)).toBeLessThan(all);
	await expect(page).toHaveURL(/object=bath&floor=tile&walls=none/);
	await page.reload();
	await expect(page.locator('[data-object=bath]')).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('[data-buy=q11]')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('object, number, size and finishes change the list at once', async ({ page }) => {
	test.slow(); // в тестах 3D рисует процессор, без видеокарты: это долго
	const errors = watch(page);
	await page.goto('/ru/constructor');
	await expect(page.locator('[data-object=flat]')).toHaveAttribute('aria-pressed', 'true');
	await page.locator('[data-object=office]').click();
	await expect(count(page, 'f04')).toHaveText('12');
	const before = await sum(page);
	await page.locator('#build-number').fill('20');
	await expect(count(page, 'f04')).toHaveText('20');
	await expect(count(page, 'f05')).toHaveText('20');
	expect(await sum(page)).toBeGreaterThan(before);

	// Тесная комната: сколько не поместилось, написано
	await page.locator('#build-length').fill('5');
	await page.locator('#build-width').fill('5');
	await expect(page.locator('.build__cramped')).toContainText(/Не поместилось: .*стол/);
	expect(Number(await count(page, 'f04').textContent())).toBeLessThan(20);
	await expect(page.locator('.stage__dims')).toContainText('5 × 5 м');
	await page.getByRole('button', { name: 'Начать заново' }).click();
	await expect(page.locator('.build__cramped')).toHaveCount(0);
	await expect(count(page, 'f04')).toHaveText('12');

	await expect(page.locator('[data-buy=q04]')).toContainText('упаковок');
	await page.locator('input[name=build-floor][value=tile]').check();
	await expect(page.locator('[data-buy=q04]')).toHaveCount(0);
	await expect(page.locator('[data-buy=q01]')).toBeVisible();
	await page.locator('input[name=build-walls][value=wallpaper]').check();
	await expect(page.locator('[data-buy=q10]')).toContainText('рулон');

	// Адрес повторяет комнату: после обновления страницы она та же
	const mine = await sum(page);
	await expect(page).toHaveURL(/object=office&n=12&floor=tile&walls=wallpaper/);
	await page.reload();
	expect(await sum(page)).toBe(mine);
	expect(errors).toEqual([]);
});

test('in the 3D room a thing is picked and its quantity changes the list', async ({ page }) => {
	test.slow();
	const errors = watch(page);
	await page.goto('/ru/constructor?object=living');
	await live(page);
	const tag = page.locator('[data-tag=f01]');
	await expect(tag).toHaveClass(/is-shown/, { timeout: 20_000 });
	await expect(tag).toContainText('8,9 млн');

	// Нажатие по самому дивану, а не по подписи: он сразу под её уголком
	await page.waitForTimeout(1200); // комната встала на место
	const box = (await tag.boundingBox())!;
	await page.mouse.click(box.x + box.width / 2, box.y + box.height + 22);
	const card = page.locator('[data-picked=f01]');
	await expect(card).toContainText('Угловой диван');
	await expect(tag).toHaveAttribute('aria-pressed', 'true');

	// Второй диван в эту гостиную не помещается, и конструктор так и говорит
	await card.getByRole('button', { name: 'Диван: добавить' }).click();
	await expect(page.locator('#toast')).toContainText('Больше не помещается');
	await expect(count(page, 'f01')).toHaveText('1');
	await card.getByRole('button', { name: 'Диван: убавить' }).click();
	await expect(card).toHaveCount(0);
	await expect(page.locator('[data-buy=f01]')).toHaveCount(0);
	await expect(tag).toHaveCount(0);
	await page.locator('[data-add=f01]').click();
	await expect(count(page, 'f01')).toHaveText('1');
	await expect(card).toBeVisible();
	await card.getByRole('button', { name: 'Закрыть' }).click();
	await expect(card).toHaveCount(0);

	await page.getByRole('button', { name: 'Вид сверху' }).click();
	await expect(page.getByRole('button', { name: 'Вид в 3D' })).toBeVisible();
	await page.getByRole('button', { name: 'Повернуть вправо' }).click();
	await page.locator('[data-buy=f01] .buy__name a').click();
	await expect(page.locator('#overlay')).toContainText('Угловой диван');
	expect(errors).toEqual([]);
});

/* Второй диван есть только в каталоге с пробными товарами, порт 4176 */
for (const [device, size] of Object.entries({ phone: { width: 390, height: 844 }, computer: { width: 1280, height: 800 } }))
	test(`in the 3D room the choice opens under it: ${device}`, async ({ page }) => {
		test.slow(); // 3D здесь рисует процессор
		await page.setViewportSize(size);
		const errors = watch(page);
		await page.goto('http://localhost:4176/ru/constructor?object=living');
		await live(page);
		const tag = page.locator('[data-tag=f01]');
		await expect(tag).toHaveClass(/is-shown/, { timeout: 20_000 });
		await tag.click();
		const card = page.locator('[data-picked=f01]');
		await expect(card).toContainText('Угловой диван');
		await expect(card).toContainText('Другие варианты');
		// Карточка не закрывает комнату: в ней видно, что меняется
		const gap = await page.evaluate(() => document.querySelector('.stage__card')!.getBoundingClientRect().top - document.querySelector('.stage__box')!.getBoundingClientRect().bottom);
		expect(gap).toBeGreaterThanOrEqual(0);
		await card.locator('[data-option=p7] .pick__swap').click();
		await expect(card.locator('[data-chosen=p7]')).toBeVisible();
		await expect(card.locator('[data-option=f01]')).toBeVisible();
		await expect(tag).toContainText('4,3 млн');
		await expect(page.locator('[data-buy=p7]')).toBeVisible();
		await card.getByRole('button', { name: 'Закрыть' }).click();
		await expect(card).toHaveCount(0);
		expect(errors).toEqual([]);
	});

test('a coffee machine needs a place to stand on', async ({ page }) => {
	await page.goto('/ru/constructor?object=office');
	await page.locator('[data-buy=f06]').getByRole('button', { name: 'Комод: убавить' }).click();
	await expect(page.locator('[data-buy=t11]')).toHaveCount(0);
	await page.locator('[data-add=t11]').click();
	await expect(page.locator('#toast')).toHaveText(/Сначала добавьте, на что поставить: .*комод/);
});

test('budget: what is left, what is short, and the fit', async ({ page }) => {
	await page.goto('/ru/constructor?object=office');
	const full = await sum(page);
	await page.locator('#build-budget').fill(String(full + 1_000_000));
	await expect(page.locator('.build__budget p')).toHaveText(/Останется 1\s000\s000/);
	await page.locator('#build-budget').fill(String(full - 8_000_000));
	await expect(page.locator('.build__budget p')).toHaveText(/Не хватает 8\s000\s000/);
	await page.getByRole('button', { name: 'Уложить в бюджет' }).click();
	await expect(page.locator('#toast')).toContainText('Убрали:');
	expect(await sum(page)).toBeLessThanOrEqual(full - 8_000_000);
	await expect(count(page, 'f04')).toHaveText('12');
	await page.locator('#build-budget').fill('1000');
	await page.getByRole('button', { name: 'Уложить в бюджет' }).click();
	await expect(page.locator('#toast')).toContainText('Дешевле не получится');
});

test('a shared room opens the same for another person, with its own link card', async ({ page, context, request, browser }) => {
	test.slow();
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await page.goto('/ru/constructor?object=cafe&n=20');
	await page.locator('[data-buy=t11]').getByRole('button', { name: 'Кофемашина: убавить' }).click();
	const mine = await sum(page);
	await page.locator('.build__share').click();
	await expect(page.locator('#toast')).toHaveText('Ссылка скопирована');
	const link = await page.evaluate(() => navigator.clipboard.readText());
	expect(link).toMatch(/\/ru\/constructor\?object=cafe&n=20&floor=tile&walls=paint&items=t11-0$/);

	const other = await (await browser.newContext()).newPage();
	await other.goto(link);
	await expect(other.locator('[data-object=cafe]')).toHaveAttribute('aria-pressed', 'true');
	await expect(other.locator('[data-buy=t11]')).toHaveCount(0);
	expect(await sum(other)).toBe(mine);
	await other.context().close();

	const html = await (await request.get(link)).text();
	expect(html).toMatch(/og:title" content="Кафе: [\d\s]+сум/);
	expect(html).toMatch(/og:description" content="[^"]*Стол, 5 шт/);
	expect(html).toMatch(/rel="canonical" href="[^"?]+\/ru\/constructor"/);

	await page.goto('/ru/constructor?object=palace&n=900');
	await expect(page.locator('[data-object=flat]')).toHaveAttribute('aria-pressed', 'true');
	await expect(page).toHaveTitle(/^3D-конструктор/);
});

test('a browser without 3D keeps the plan and the whole list', async ({ page }) => {
	await page.addInitScript(() => {
		const real = HTMLCanvasElement.prototype.getContext;
		HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
			return type.startsWith('webgl') ? null : (real as (...a: unknown[]) => unknown).call(this, type, ...rest);
		} as typeof real;
	});
	await page.goto('/ru/constructor?object=office&n=4');
	await expect(page.locator('.stage__box')).toHaveAttribute('data-look', 'none', { timeout: 20_000 });
	await expect(page.locator('.plan')).toBeVisible();
	await expect(page.locator('.stage__hint')).toContainText('план сверху');
	await expect(page.locator('.stage__tools')).toHaveCount(0);
	await page.getByRole('button', { name: 'Рабочих мест: добавить' }).click();
	await expect(count(page, 'f04')).toHaveText('5');
});

for (const lang of ['ru', 'uz', 'en'])
	test(`the constructor fits the screen: ${lang}`, async ({ page }) => {
		test.slow(); // семь раз открывает гостиницу на 24 номера, и каждый раз рисуется 3D
		for (const width of [1440, 1000, 800, 640, 390, 360, 320]) {
			await page.setViewportSize({ width, height: 800 });
			await page.goto(`/${lang}/constructor?object=hotel&n=24`);
			const wide = await page.evaluate(() => {
				const out = [...document.querySelectorAll<HTMLElement>('.build :is(button, legend, label, output, span, b, strong, h1, h2, h3, small)')].filter((el) => el.offsetParent && !el.matches('.stage__tag, .stage__tag *') && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline');
				return [document.documentElement.scrollWidth - innerWidth, ...out.map((el) => el.textContent)];
			});
			expect(wide, `${lang} ${width}`).toEqual([0]);
			// Сумма и кнопка рядом не наезжают друг на друга
			const [text, button] = await page.evaluate(() => {
				const range = document.createRange();
				range.selectNodeContents(document.querySelector('#build-total')!);
				return [range.getBoundingClientRect().right, document.querySelector('.build__share')!.getBoundingClientRect().left];
			});
			expect(text, `${lang} ${width}`).toBeLessThanOrEqual(button);
		}
	});
