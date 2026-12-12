import { expect, test, type Page } from './fixtures.ts';

const OLD = 'http://127.0.0.1:8100/';
/* Запасные шрифты с метриками (app.css) — намеренное отличие от старой витрины:
   из font-family их имя убирается, остальное сравнивается как есть */
const STYLE = ['font-family', 'font-size', 'font-weight', 'line-height', 'color', 'background-color', 'border-radius',
	'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'text-decoration-line'];
// Без ценника (.tag): у гостя он другой по замыслу. Высоту карточки он меняет, поэтому у карточки сверяем только ширину
const SAME_BOX = ['h1.wordmark', '.hero__tagline', '#search-form', '#categories .pill >> nth=0', '#controls-bar', '#sort-select', '#filter-stock',
	'[data-platform-filter] >> nth=0', '.card >> nth=0 >> .fav'];
// Карточка плоская по замыслу (без рамки, фото и текст во всю ширину): её фото, бренд и название не сверяем
// В старой разметке первым идёт скрытый блок результатов, поэтому заголовки лент ищем внутри #sections
const SAME_STYLE = ['#sections .section__title >> nth=0', '#sections .section__count >> nth=0', '.cat >> nth=0', '.cat__name >> nth=0', '.brand-chip >> nth=0', '.partners__title'];

// На телефоне шапка главной сжата по замыслу (товары на первом экране): её не сверяем
const MOBILE_CHANGED = new Set(['h1.wordmark', '.hero__tagline', '#categories .pill >> nth=0', '#controls-bar', '#sort-select', '#filter-stock',
	'[data-platform-filter] >> nth=0', '.cat >> nth=0', '.cat__name >> nth=0']);

async function look(page: Page, selector: string, box: boolean) {
	const el = page.locator(selector);
	if (!(await el.isVisible())) return 'hidden';
	const rect = (await el.boundingBox())!;
	const style = await el.evaluate((node, props) => props.map((p) => getComputedStyle(node).getPropertyValue(p).replace(/"(?:Golos|Sofia) Fallback", /g, '')), STYLE);
	return { size: box ? [Math.round(rect.width), Math.round(rect.height)] : null, style };
}
const cardIds = (page: Page, scope: string) =>
	page.locator(`${scope} .card`).evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.id));

// Только телефон: на широком экране каталог перерисован (редизайн 2026-12-12),
// и сверять его со старой витриной по пикселям больше нечего
for (const lang of ['ru', 'uz', 'en'])
	for (const width of [375])
		test(`catalogue matches the old storefront: ${lang} ${width}`, async ({ browser }) => {
			const context = await browser.newContext({ viewport: { width, height: 900 } });
			await context.addInitScript((l) => {
				localStorage.setItem('arzonol:lang', l);
				localStorage.setItem('arzonol:cookies', '"reject"');
				localStorage.setItem('arzonol:sort', '"ratingDesc"');
			}, lang);
			const oldPage = await context.newPage();
			await oldPage.goto(OLD);
			await oldPage.waitForSelector('#sections .card');
			const newPage = await context.newPage();
			await newPage.goto(`/${lang}`);
			await expect(newPage.locator('#sort-select')).toHaveValue('ratingDesc');
			for (const p of [oldPage, newPage]) await p.evaluate(() => document.fonts.ready);

			// главная: те же товары в том же порядке в каждой ленте
			for (let i = 0; i < 4; i++)
				expect(await cardIds(newPage, `#sections > .section >> nth=${i}`), `лента ${i}`).toEqual(await cardIds(oldPage, `#sections > .section >> nth=${i}`));
			for (const selector of [...SAME_BOX, ...SAME_STYLE].filter((s) => width > 768 || !MOBILE_CHANGED.has(s))) {
				const fresh = await look(newPage, selector, SAME_BOX.includes(selector));
				expect(fresh, selector).toEqual(await look(oldPage, selector, SAME_BOX.includes(selector)));
				expect(fresh, selector).not.toBe('hidden');
			}

			// категория
			await oldPage.locator('#cats-grid [data-cat="mebel"]').click();
			await newPage.goto(`/${lang}/category/mebel`);
			await expect(newPage.locator('#sort-select')).toHaveValue('ratingDesc');
			expect(await cardIds(newPage, '#results-grid')).toEqual(await cardIds(oldPage, '#results-grid'));
			expect(await newPage.locator('#results-title').textContent()).toBe(await oldPage.locator('#results-title').textContent());
			expect(await newPage.locator('#results-count').textContent()).toBe(await oldPage.locator('#results-count').textContent());
			for (const selector of ['#results-title', '#results-count', '#results .section__reset'])
				expect(await look(newPage, selector, false), selector).toEqual(await look(oldPage, selector, false));

			// поиск: старая витрина ищет внутри выбранной категории, поэтому сначала возвращаемся на главную
			await oldPage.locator('#results [data-reset]').click();
			for (const q of ['divan', 'самсунг', 'artel muzlatkich', '🔥']) {
				await oldPage.fill('#q', q);
				await oldPage.press('#q', 'Enter');
				await newPage.goto(`/${lang}/search?q=${encodeURIComponent(q)}`);
				await expect(newPage.locator('#sort-select')).toHaveValue('ratingDesc');
				expect(await cardIds(newPage, '#results-grid'), q).toEqual(await cardIds(oldPage, '#results-grid'));
				expect(await newPage.locator('#results-count').textContent(), q).toBe(await oldPage.locator('#results-count').textContent());
			}
			await context.close();
		});
