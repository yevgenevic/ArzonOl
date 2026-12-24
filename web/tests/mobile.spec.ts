import { expect, test, type Page } from './fixtures.ts';

/* Телефон и планшет: то, что ломалось на узком и невысоком экране. Демо без сервера */
test.use({ baseURL: 'http://localhost:4175', hasTouch: true, isMobile: true });

async function signIn(page: Page) {
	await page.goto('/ru');
	await page.locator('#price-gap [data-auth=register]').click();
	await page.locator('#auth-submit').click();
	await expect(page.locator('#auth-modal')).not.toHaveClass(/is-open/);
}

/* До 768px помощник стоит в середине нижнего меню, шире — плавающей кнопкой */
const assistantButton = (page: Page) => page.locator('#rail-assistant, #ai-assistant-toggle').filter({ visible: true });

/* 360×440 — тот же телефон с открытой клавиатурой: Android уменьшает саму страницу */
for (const [width, height] of [[360, 640], [360, 440], [667, 375], [844, 390]]) {
	test(`the assistant's question field is on screen at ${width}x${height}`, async ({ page }) => {
		await page.setViewportSize({ width, height });
		await page.goto('/ru/category/mebel');
		await assistantButton(page).click();
		await expect(page.locator('#ai-assistant')).toHaveClass(/is-open/);
		// Поле обрезала сама панель, поэтому проверяем не размеры, а что под пальцем именно оно
		const reachable = (selector: string) =>
			page.locator(selector).evaluate((el) => {
				const box = el.getBoundingClientRect();
				const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
				return !!hit && el.contains(hit);
			});
		for (const selector of ['#ai-assistant-input', '.ai-assistant__send', '#ai-assistant-close']) await expect.poll(() => reachable(selector)).toBe(true);
	});
}

test('the cabinet name keeps its line on a tablet and on a phone turned sideways', async ({ page }) => {
	await signIn(page);
	for (const [width, height] of [[769, 1024], [820, 1180], [844, 390], [1024, 768]]) {
		await page.setViewportSize({ width, height });
		await page.goto('/ru/cabinet');
		const name = page.locator('#cabinet-name');
		await expect(name).toBeVisible();
		const line = await name.evaluate((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).fontSize));
		expect(line, `${width}px`).toBeLessThan(1.5);
	}
});

test('prices on the cards stay readable on the narrowest phones', async ({ page }) => {
	for (const width of [320, 360]) {
		for (const path of ['/ru', '/ru/category/texnika', '/uz']) {
			await page.setViewportSize({ width, height: 640 });
			await page.goto(path);
			await expect(page.locator('.tag__price').first()).toBeAttached();
			const prices = await page.locator('.tag__price').evaluateAll((tags) =>
				tags.map((tag) => {
					const num = tag.querySelector('.tag__num')!;
					const text = document.createRange();
					text.selectNodeContents(num);
					return { size: parseFloat(getComputedStyle(num).fontSize), spare: tag.getBoundingClientRect().right - text.getBoundingClientRect().right };
				})
			);
			expect(Math.min(...prices.map((p) => p.size)), `${path} ${width}px`).toBeGreaterThanOrEqual(12);
			expect(Math.min(...prices.map((p) => p.spare)), `${path} ${width}px`).toBeGreaterThanOrEqual(0);
		}
	}
});

test('the Uzbek overpayment line fits a 320px phone', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 640 });
	await page.goto('/uz');
	const spare = await page.locator('.gap__sum b').evaluate((el) => {
		const text = document.createRange();
		text.selectNodeContents(el);
		return el.closest('.gap__main')!.getBoundingClientRect().right - text.getBoundingClientRect().right;
	});
	expect(spare).toBeGreaterThan(0);
});

/* Дальше — iPhone. Настоящий Safari здесь не запустить, поэтому подставляем то, что он
   сообщает странице; сами поломки найдены и проверены в симуляторе iPhone 18 Pro */
test('sideways with the keyboard open the assistant leaves only the question field', async ({ page }) => {
	await page.addInitScript(() => {
		const vv = Object.assign(new EventTarget(), { width: 874, height: 338, offsetTop: 0, offsetLeft: 0, scale: 1 });
		Object.defineProperty(window, 'visualViewport', { value: vv });
		Object.assign(window, {
			setKeyboard: (height: number) => {
				vv.height = height;
				vv.dispatchEvent(new Event('resize'));
			}
		});
	});
	const visibleHeight = (height: number) => page.evaluate((h) => (window as unknown as { setKeyboard(h: number): void }).setKeyboard(h), height);
	await page.setViewportSize({ width: 874, height: 338 });
	await page.goto('/ru/category/mebel');
	await page.locator('#ai-assistant-toggle').click();
	const panel = page.locator('#ai-assistant');
	const input = page.locator('#ai-assistant-input');
	await expect(panel).toHaveClass(/is-open/);

	// Над клавиатурой остаётся 50px: в них должны поместиться поле и кнопка, остальное уходит
	await input.focus();
	await visibleHeight(50);
	await expect(panel).toHaveClass(/is-tight/);
	for (const selector of ['#ai-assistant-input', '.ai-assistant__send']) {
		await expect.poll(() => page.locator(selector).evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(50);
		expect(await page.locator(selector).evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);
	}
	await expect(page.locator('#ai-assistant-close')).toBeHidden();

	// После вопроса клавиатура закрывается: ответ некуда было бы вывести
	await input.fill('диван');
	await page.locator('.ai-assistant__send').click();
	await expect(input).not.toBeFocused();
	// Safari после поворота продолжает сообщать урезанную высоту — окно всё равно целое
	await visibleHeight(50);
	await expect(panel).not.toHaveClass(/is-tight|is-kb/);
	await expect(page.locator('#ai-assistant-close')).toBeVisible();
	await expect(page.locator('.ai-assistant__form')).toBeInViewport({ ratio: 1 });
});

test('on an iPhone the keyboard setting is off only while the phone is being turned', async ({ page }) => {
	const setting = () => page.locator('meta[name=viewport]').getAttribute('content');
	const turn = () => page.evaluate(() => void window.dispatchEvent(new Event('orientationchange')));
	await page.goto('/ru/product/uglovoy-divan-milan-f01');
	await expect(page.locator('html[data-hydrated]')).toBeAttached();
	await turn();
	expect(await setting(), 'Android').toContain('interactive-widget=resizes-content');

	await page.addInitScript(() => {
		const real = CSS.supports.bind(CSS) as (...args: string[]) => boolean;
		CSS.supports = (...args: string[]) => args[0] === '-webkit-touch-callout' || real(...args);
	});
	await page.reload();
	await expect(page.locator('html[data-hydrated]')).toBeAttached();
	expect(await setting()).toContain('interactive-widget=resizes-content');
	await turn();
	expect(await setting()).not.toContain('interactive-widget');
	await page.locator('.topnav__search input').focus();
	await expect(page.locator('.topnav__search input')).toBeFocused();
	expect(await setting()).toContain('interactive-widget=resizes-content');
	await turn(); // клавиатура открыта: страницу под ней не трогаем
	expect(await setting()).toContain('interactive-widget=resizes-content');
});

test('on a phone turned sideways the search hint, the price and the compare button take one line', async ({ page }) => {
	const cdp = await page.context().newCDPSession(page);
	await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 62, right: 62, bottom: 20 } });
	await page.setViewportSize({ width: 874, height: 338 });
	for (const lang of ['ru', 'uz', 'en']) {
		await page.goto(`/${lang}/product/uglovoy-divan-milan-f01`);
		const spare = await page.locator('.topnav__search input').evaluate(async (el: HTMLInputElement) => {
			await document.fonts.ready;
			const css = getComputedStyle(el);
			const canvas = document.createElement('canvas').getContext('2d')!;
			canvas.font = css.font;
			return el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight) - canvas.measureText(el.placeholder).width;
		});
		expect(spare, lang).toBeGreaterThanOrEqual(0);
		const lines = await page.locator('#sheet-compare > span').evaluate((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
		expect(lines, lang).toBeLessThan(1.5);
		// Плашка цены по высоте текста: растянутая на остаток рядом с фото она была в 204px
		expect((await page.locator('.sheet__price-panel').boundingBox())!.height, lang).toBeLessThan(70);
	}
});

test('the buy bar does not cover the description heading', async ({ page }) => {
	await page.setViewportSize({ width: 402, height: 714 });
	await page.goto('/ru/product/uglovoy-divan-milan-f01');
	const title = page.locator('#product-about-title');
	await title.evaluate((el) => el.scrollIntoView({ block: 'center' }));
	const shown = await title.screenshot();
	// Фон панели — тень, под пальцем её не найти: сравниваем картинку с панелью и без неё
	await page.locator('.sheet__actions').evaluate((el) => (el.style.visibility = 'hidden'));
	expect(shown.equals(await title.screenshot())).toBe(true);
});

test('phone cards show the whole product name and equal price tags', async ({ page }) => {
	for (const width of [320, 360, 402]) {
		await page.setViewportSize({ width, height: 760 });
		for (const path of ['/ru', '/uz', '/ru/category/qurilish']) {
			await page.goto(path);
			const cards = await page.locator(':is(.grid, .scroller__track) > .card').evaluateAll(async (all) => {
				await document.fonts.ready;
				return all.map((card) => {
					const title = card.querySelector('.card__title')!;
					const right = (selector: string) => card.querySelector(selector)!.getBoundingClientRect().right;
					return {
						name: title.textContent,
						width: card.getBoundingClientRect().width,
						cut: title.scrollHeight > title.clientHeight + 2,
						uneven: Math.abs(right('.tag__price') - right('.card__media')) > 1,
						outside: right('.card__media') > card.getBoundingClientRect().right
					};
				});
			});
			expect(cards.length).toBeGreaterThan(5);
			expect(cards.filter((card) => card.uneven || card.outside), `${path} ${width}`).toEqual([]);
			// В карточке каталога на 320px три строки вмещают не всё: там две колонки по 129px
			if (width >= 360) expect(cards.filter((card) => card.cut), `${path} ${width}`).toEqual([]);
			// На полке карточка была 126px: терялись размер и объём товара
			if (!path.includes('category')) expect(cards[0].width, `${path} ${width}`).toBeGreaterThan(width * 0.45);
		}
	}
});

/* Низ карточки собран парами: у каждой подписи была своя строка, а справа — пусто */
test('phone cards pair the brand with the rating and the shops with the stock', async ({ page }) => {
	const rows = () =>
		page.locator(':is(.grid, .scroller__track) > .card').evaluateAll(async (all) => {
			await document.fonts.ready;
			return all.map((card) => {
				const box = (selector: string) => card.querySelector(selector)!.getBoundingClientRect();
				const beside = (left: DOMRect, right: DOMRect) => right.left >= left.right && right.top < left.bottom && right.bottom > left.top;
				const last = [...card.querySelectorAll('.tag__shop')].at(-1)!.getBoundingClientRect();
				const price = [...card.querySelector('.tag__price')!.children].map((el) => el.getBoundingClientRect());
				return {
					name: card.querySelector('.card__title')!.textContent,
					rating: beside(box('.card__brand'), box('.card__score')),
					stock: beside(last, box('.tag__legend > :last-child')),
					oneLine: price.every((part) => part.top < price[0].bottom && part.right < box('.tag__price').right)
				};
			});
		});
	const broken = async () => (await rows()).filter((card) => !card.rating || !card.stock || !card.oneLine);
	for (const [width, path] of [[360, '/ru'], [402, '/ru'], [402, '/uz'], [402, '/en'], [390, '/ru/category/qurilish']] as const) {
		await page.setViewportSize({ width, height: 760 });
		await page.goto(path);
		expect((await rows()).length).toBeGreaterThan(5);
		expect(await broken(), `${path} ${width}`).toEqual([]);
	}
	await signIn(page);
	await expect(page.locator('.tag--member').first()).toBeAttached();
	expect(await broken(), 'signed in').toEqual([]);
});

/* Расположение на телефоне: цены видны без прокрутки, ничего не висит поверх товаров */
test('phone home shows three categories and the shop prices on the first screen', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	for (const lang of ['ru', 'uz', 'en']) {
		await page.goto(`/${lang}`);
		await page.evaluate(() => document.fonts.ready);
		const menu = (await page.locator('#rail').boundingBox())!;
		for (const pill of await page.locator('#categories .pill').all()) await expect(pill, lang).toBeInViewport({ ratio: 1 });
		const button = (await page.locator('.gap__foot .btn').boundingBox())!;
		expect(button.y + button.height, lang).toBeLessThanOrEqual(menu.y);
	}
});

test('phone catalogue keeps sorting and filters in one row, shops are one list', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/ru/category/mebel');
	await expect(page.locator('html[data-hydrated]')).toBeAttached();
	const tops = await page.locator('.controls-bar__sort, #filter-stock, .controls-bar__shops').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
	expect(tops).toHaveLength(3);
	expect(new Set(tops).size).toBe(1);
	expect((await page.locator('.card').first().boundingBox())!.y).toBeLessThan(844 * 0.36);

	const all = await page.locator('#results-grid .card').count();
	await page.locator('#shop-select').selectOption({ label: 'Idea' });
	await expect(page.locator('.controls-bar__shops .select-now')).toHaveText('Idea');
	await expect(page.locator('.controls-bar__shops')).toBeInViewport({ ratio: 1 });
	const some = await page.locator('#results-grid .card').count();
	expect(some).toBeGreaterThan(0);
	expect(some).toBeLessThan(all);
	await page.locator('#shop-select').selectOption('');
	await expect(page.locator('#results-grid .card')).toHaveCount(all);
});

test('phone product window: shops with prices come before the chart, photos are swiped', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await signIn(page);
	await page.goto('/ru/category/mebel');
	await page.locator('.card[data-id=f01] .card__open').click();
	await expect(page.locator('#overlay')).toHaveClass(/is-open/);
	const sheet = page.locator('#sheet');
	await expect(sheet.locator('.chart__line')).toBeAttached();
	const place = await sheet.evaluate((el) => {
		const box = (s: string) => el.querySelector(s)!.getBoundingClientRect();
		const rows = [...el.querySelectorAll('.offer-row')].map((row) => row.getBoundingClientRect());
		return { shops: rows.filter((row) => row.bottom <= box('.sheet__actions').top).length, last: rows.at(-1)!.bottom, chart: box('.sheet__chart-box').top };
	});
	expect(place.shops).toBeGreaterThanOrEqual(3);
	expect(place.chart).toBeGreaterThanOrEqual(place.last);

	// Точки под фото — те же кнопки, что миниатюры на компьютере
	const photo = sheet.locator('.sheet__strip');
	const dots = sheet.locator('.sheet__thumb');
	await photo.evaluate((el) => el.scrollTo({ left: el.clientWidth * 2, behavior: 'instant' }));
	await expect(dots.nth(2)).toHaveAttribute('aria-pressed', 'true');
	await dots.nth(1).click();
	await expect.poll(() => photo.evaluate((el) => Math.round(el.scrollLeft / el.clientWidth))).toBe(1);
	await expect(dots.nth(1)).toHaveAttribute('aria-pressed', 'true');
});

test('phone menu holds the assistant, the header holds the comparison counter', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await signIn(page);
	await expect(page.locator('#ai-assistant-toggle')).toBeHidden();
	await page.locator('#rail-assistant').click();
	await expect(page.locator('#ai-assistant')).toHaveClass(/is-open/);
	await expect(page.locator('#rail-assistant')).toHaveAttribute('aria-expanded', 'true');
	await page.locator('#rail-assistant').click();
	await expect(page.locator('#ai-assistant')).not.toHaveClass(/is-open/);

	await page.goto('/ru/product/uglovoy-divan-milan-f01');
	await page.locator('#sheet-compare').click();
	await expect(page.locator('#badge-compare')).toHaveText('1');
	await page.locator('.topnav [data-open-compare]').click();
	await expect(page.locator('#drawer')).toHaveClass(/is-open/);
});
