import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from './fixtures.ts';
import { signUp } from './mail.ts';

/* Поиск по списку из файла. Демо без сервера, кроме теста с регистрацией */
const DEMO = 'http://localhost:4175';
const number = (text: string | null) => Number((text ?? '').replace(/\D/g, ''));
const sum = (page: Page) => page.locator('#totals-sum').textContent().then(number);
const text = (content: string, name = 'list.txt') => ({ name, mimeType: 'text/plain', buffer: Buffer.from(content) });
const pick = (page: Page, file: ReturnType<typeof text>, from = '.search__file') => page.locator(`${from} + input[type=file]`).setInputFiles(file);
const lowest = async (page: Page) => {
	const { products } = (await (await page.request.get('/api/products')).json()) as { products: { id: string; minPrice: number }[] };
	return (id: string) => products.find((p) => p.id === id)!.minPrice;
};

test.beforeEach(async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('arzonol:cookies', '"reject"'));
});

test.describe('demo', () => {
	test.use({ baseURL: DEMO });

	test('a file picked in the search field becomes a list with prices, found or not', async ({ page }) => {
		const sent: string[] = [];
		page.on('request', (r) => (r.postData() ?? '').includes('Дверь') && sent.push(r.url()));
		await page.goto('/ru');
		const chooser = page.waitForEvent('filechooser');
		await page.locator('.search__file').click();
		await (await chooser).setFiles(text('Список для дома\n1. Матрас 160×200 - 2 шт\n2. Цемент 500 кг\n3. Краска зеленая\n4. Дверь межкомнатная\n'));
		await expect(page).toHaveURL(/\/ru\/list$/);
		await expect(page.locator('#list-count')).toHaveText('Нашли 2 товара из 4');
		await expect(page.locator('.wish__lost li')).toHaveText(['Дверь межкомнатная']);

		const low = await lowest(page);
		await expect(page.locator('[data-product=f10] .together__count input')).toHaveValue('2');
		await expect(page.locator('[data-product=q02] .wish__note')).toContainText('500 кг');
		expect(await sum(page)).toBe(low('f10') * 2 + low('q02') * 10);

		// Похожее не попадает в сумму само: только когда человек согласился
		const paint = page.locator('.wish__rows li.is-off');
		await expect(paint.locator('.wish__miss')).toContainText('зеленая');
		const id = (await paint.getAttribute('data-product'))!;
		await paint.locator('.wish__take').click();
		expect(await sum(page)).toBe(low('f10') * 2 + low('q02') * 10 + low(id));
		await page.locator('[data-product=f10] .wish__remove').click();
		expect(await sum(page)).toBe(low('q02') * 10 + low(id));

		// Правки переживают обновление страницы и смену языка
		await page.locator('[data-product=q02] .together__count input').fill('3');
		await page.reload();
		expect(await sum(page)).toBe(low('q02') * 3 + low(id));
		await page.locator('.lang__btn[data-lang=uz]').click();
		await expect(page).toHaveURL(/\/uz\/list$/);
		await expect(page.locator('#list-count')).toHaveText('4 tovardan 2 tasi topildi');
		expect(await sum(page)).toBe(low('q02') * 3 + low(id));

		await page.locator('#list-clear').click();
		await expect(page.locator('.wish__start')).toBeVisible();
		await page.reload();
		await expect(page.locator('.wish__start')).toBeVisible();
		expect(sent, 'файл не уходит с компьютера').toEqual([]);
	});

	test('another product can be chosen when several fit the line', async ({ page }) => {
		await page.goto('/ru/list');
		await pick(page, text('Плитка\nСтол'), '.wish__start .btn--primary');
		const row = page.locator('[data-line="0"]');
		const before = await row.getAttribute('data-product');
		await row.locator('summary').click();
		await row.locator('.wish__more button').first().click();
		await expect(row).not.toHaveAttribute('data-product', before!);
		const low = await lowest(page);
		const ids = await page.locator('[data-line]:not(.is-off)').evaluateAll((all) => all.map((e) => (e as HTMLElement).dataset.product!));
		expect(await sum(page)).toBe(ids.reduce((all, id) => all + low(id), 0));
	});

	test('a real file dropped on the search field opens the list; beside it nothing happens', async ({ page }, info) => {
		const path = info.outputPath('spisok.txt');
		writeFileSync(path, 'Диван\nМатрас');
		const cdp = await page.context().newCDPSession(page);
		const drag = (type: 'dragEnter' | 'dragOver' | 'drop', x: number, y: number) => cdp.send('Input.dispatchDragEvent', { type, x, y, data: { items: [], files: [path], dragOperationsMask: 1 } });
		for (const width of [390, 1280]) {
			await page.setViewportSize({ width, height: 800 });
			await page.goto('/ru');
			const button = (await page.locator('.search__file').boundingBox())!;
			const field = (await page.locator('#q').boundingBox())!;
			await drag('dragEnter', 10, 300);
			await drag('dragOver', 10, 300);
			await expect(page.locator('.search__drop')).toHaveText('Перетащите список сюда');
			await drag('drop', 10, 300);
			await expect(page.locator('.search__drop')).toHaveCount(0);
			await expect(page).toHaveURL(/\/ru$/);

			// На телефоне — на кнопку, на компьютере — на само поле
			const [x, y] = width === 390 ? [button.x + 20, button.y + 20] : [field.x + 40, field.y + field.height / 2];
			await drag('dragEnter', x, y);
			await drag('dragOver', x, y);
			await drag('dragOver', x, y);
			await expect(page.locator('.search__drop')).toHaveText('Отпустите файл');
			await drag('drop', x, y);
			await expect(page).toHaveURL(/\/ru\/list$/);
			await expect(page.locator('#list-count')).toHaveText('Нашли 2 товара из 2');
		}
	});

	test('the sample from the page is found completely in every language', async ({ page }) => {
		for (const [lang, count] of [['ru', 'Нашли 6 товаров из 6'], ['uz', '6 tovardan 6 tasi topildi'], ['en', '6 of 6']]) {
			await page.goto(`/${lang}/list`);
			const download = page.waitForEvent('download');
			await page.locator('.wish__start a[download]').click();
			const file = await download;
			await pick(page, { name: file.suggestedFilename(), mimeType: '', buffer: readFileSync(await file.path()) }, '.wish__start .btn--primary');
			await expect(page.locator('#list-count')).toContainText(count);
			await expect(page.locator('.wish__lost')).toHaveCount(0);
			await page.locator('#list-clear').click();
		}
	});

	test('a file that cannot be read says why and keeps the previous list', async ({ page }) => {
		await page.goto('/ru');
		await pick(page, text('Диван'));
		await expect(page.locator('#list-count')).toHaveText('Нашли 1 товар из 1');
		const other = '.wish__file .btn';
		for (const [content, title] of [
			[Buffer.alloc(0), 'В файле нет товаров'],
			[Buffer.from('\n \n'), 'В файле нет товаров'],
			[Buffer.alloc(5 * 1024 * 1024 + 1, 'a'), 'Файл слишком большой'],
			[Buffer.from('%PDF-1.7'), 'Такой файл не подходит'],
			[Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1]), 'Старый формат или файл под паролем'],
			[Buffer.from('PK\u0003\u0004 оборванный архив'), 'Файл не открывается']
		] as const) {
			await pick(page, { name: 'spisok.xlsx', mimeType: '', buffer: Buffer.from(content) }, other);
			await expect(page.locator('#list-problem b')).toHaveText(title);
			await expect(page.locator('#list-count')).toHaveText('Нашли 1 товар из 1');
		}
		await pick(page, text('Матрас'), other);
		await expect(page.locator('#list-problem')).toHaveCount(0);
		await expect(page.locator('[data-product=f10]')).toBeVisible();
	});

	test('the button sits between the text and the arrow and does not disturb the field', async ({ page }) => {
		for (const width of [320, 390, 800, 1366]) {
			await page.setViewportSize({ width, height: 800 });
			await page.goto('/uz');
			const box = async (selector: string) => (await page.locator(selector).boundingBox())!;
			const at = async () => {
				const [field, input, file, arrow] = [await box('.hero .search__field'), await box('#q'), await box('.search__file'), await box('.hero .search__submit')];
				expect(file.x, `${width}: кнопка правее текста`).toBeGreaterThanOrEqual(input.x + input.width);
				expect(file.x + file.width, `${width}: и левее стрелки`).toBeLessThanOrEqual(arrow.x);
				expect(arrow.x + arrow.width, `${width}: стрелка внутри поля`).toBeLessThanOrEqual(field.x + field.width);
				expect(input.width, `${width}: набранное видно`).toBeGreaterThan(100);
				return file.x;
			};
			const before = await at();
			await page.locator('#q').fill('divan');
			const typed = await at();
			// На компьютере кнопка не отъезжает из-под мыши
			if (width >= 800) expect(typed).toBe(before);
			await expect(page.locator('#suggest .suggest__item').first()).toBeVisible();
			await page.keyboard.press('Enter');
			await expect(page).toHaveURL(/\/uz\/search\?q=divan$/);
		}
		// На остальных страницах большой строки в шапке кнопки нет
		await expect(page.locator('.topnav .search__file')).toHaveCount(0);
	});

	test('the list fits every screen in three languages', async ({ page }) => {
		const long = 'Матрас 160×200;20\nУгловой диван;999\nЦемент 500 кг;1\nКраска зеленая матовая для фасада;5\nСамый-длинный-товар-которого-точно-нет-в-каталоге-и-быть-не-может;1';
		for (const lang of ['ru', 'uz', 'en'])
			for (const width of [320, 390, 800, 1366]) {
				await page.setViewportSize({ width, height: 860 });
				for (const start of [true, false]) {
					await page.goto(`/${lang}/list`);
					if (start) await expect(page.locator('.wish__start')).toBeVisible();
					else {
						await pick(page, text(long, 'очень-длинное-название-файла-со-списком-материалов-для-ремонта.csv'), '.wish__start .btn--primary');
						await expect(page.locator('.wish__lost li')).toHaveCount(1);
					}
					const outside = await page.locator('#list').evaluate((root) => {
						// Нажимать на крестик можно чуть шире его картинки: поле нажатия выходит за карточку на 8px
						const edge = Math.min(root.getBoundingClientRect().right + 8, document.documentElement.clientWidth) + 1;
						return [...root.querySelectorAll('*')].filter((e) => {
							const range = document.createRange();
							range.selectNodeContents(e);
							return e.getClientRects().length && !e.closest('.visually-hidden, svg') && Math.max(e.getBoundingClientRect().right, range.getBoundingClientRect().right) > edge;
						}).map((e) => e.className || e.tagName);
					});
					expect(outside, `${lang} ${width} ${start ? 'начало' : 'список'}`).toEqual([]);
				}
				await page.locator('#list-clear').click();
			}
	});
});

test('a guest sees only the lowest prices; signing in adds the shops', async ({ page, playwright }) => {
	const member = await playwright.request.newContext({ baseURL: 'http://127.0.0.1:8100' });
	await signUp(member, 'list-price', { headers: { origin: 'http://127.0.0.1:8100' } });
	const { products } = (await (await member.get('/api/products')).json()) as { products: { title: { ru: string }; minPrice: number | null; offers: { price: number }[] }[] };
	await member.dispose();
	const open = new Set(products.map((p) => p.minPrice));
	const closed = [...new Set(products.flatMap((p) => p.offers.map((o) => o.price)))].filter((price) => !open.has(price));
	expect(closed.length).toBeGreaterThan(20);

	await page.goto('/ru');
	await pick(page, text(products.map((p) => p.title.ru).join('\n')));
	await expect(page.locator('#list-count')).toContainText(`из ${products.length}`);
	await expect(page.locator('[data-line]')).toHaveCount(products.length);
	const seen = async () => {
		const total = await page.locator('#totals-sum').textContent();
		return new Set((await page.content()).replace(total!, '').replace(/&nbsp;|[\s\u00a0\u202f]/g, '').match(/\d+/g));
	};
	const guest = await seen();
	for (const price of closed) expect(guest.has(String(price)), String(price)).toBe(false);
	await expect(page.locator('.totals__bar')).toHaveCount(0);
	await expect(page.locator('.totals [data-auth]')).toBeVisible();

	await signUp(page.request, 'list-in');
	await page.reload();
	await expect(page.locator('.totals__bar').first()).toBeVisible();
	await expect(page.locator('.totals [data-auth]')).toHaveCount(0);
	await expect(page.locator('.together__where').first()).toBeVisible();
});
