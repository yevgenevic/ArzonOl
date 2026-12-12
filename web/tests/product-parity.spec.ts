import { expect, test, type Page } from './fixtures.ts';

const OLD = 'http://127.0.0.1:8100/';
/* Запасные шрифты с метриками (app.css) — намеренное отличие от старой витрины:
   из font-family их имя убирается, остальное сравнивается как есть */
const STYLE = ['font-family', 'font-size', 'font-weight', 'line-height', 'color', 'background-color', 'border-radius',
	'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'text-decoration-line'];
// Цена и гейт изменены по замыслу (гость), название — шрифтом витрины, как на странице товара, рейтинг — без средней точки: их не сверяем
const SAME = ['#sheet', '#sheet .sheet__photo', '#sheet .sheet__thumbs', '#sheet .sheet__brand',
	'#sheet .sheet__offers-heading', '#sheet .offer-row--skeleton >> nth=0', '#sheet .sheet__actions', '#sheet .sheet__close',
	'#sheet .sheet__ai-section', '#sheet .sheet__ai-toggle', '#sheet .sheet__footer', '#ai-assistant-toggle'];
// Тело окна у гостя на несколько пикселей выше (другой гейт), поэтому окно сверяется только по ширине

async function look(page: Page, selector: string, height = true) {
	const el = page.locator(selector);
	if (!(await el.isVisible())) return 'hidden';
	const rect = (await el.boundingBox())!;
	const style = await el.evaluate((node, props) => props.map((p) => getComputedStyle(node).getPropertyValue(p).replace(/"(?:Golos|Sofia) Fallback", /g, '')), STYLE);
	return { size: height ? [Math.round(rect.width), Math.round(rect.height)] : [Math.round(rect.width)], style };
}

for (const lang of ['ru', 'uz', 'en'])
	for (const width of [375, 1280])
		test(`product window matches the old storefront: ${lang} ${width}`, async ({ browser }) => {
			const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
			await context.addInitScript((l) => {
				localStorage.setItem('arzonol:lang', l);
				localStorage.setItem('arzonol:cookies', '"reject"');
			}, lang);
			const oldPage = await context.newPage();
			await oldPage.goto(OLD);
			await oldPage.waitForSelector('#sections .card');
			const newPage = await context.newPage();
			await newPage.goto(`/${lang}`);
			for (const p of [oldPage, newPage]) await p.evaluate(() => document.fonts.ready);

			// карточка: ссылка вместо кнопки, вид тот же. Высоту меняет ценник гостя (он другой по замыслу)
			const cardOpen = '#sections .card >> nth=0 >> .card__open';
			expect(await look(newPage, cardOpen, false), 'card__open').toEqual(await look(oldPage, cardOpen, false));

			await oldPage.locator('#sections .card[data-id=f01] .card__open').first().click();
			await newPage.locator('.card[data-id=f01] .card__open').first().click();
			for (const p of [oldPage, newPage]) {
				await expect(p.locator('#overlay')).toHaveClass(/is-open/);
				await p.waitForTimeout(400);
			}
			expect(await newPage.locator('#sheet .offer-row--skeleton').count()).toBe(await oldPage.locator('#sheet .offer-row--skeleton').count());
			for (const selector of SAME) {
				const height = selector !== '#sheet';
				expect(await look(newPage, selector, height), selector).toEqual(await look(oldPage, selector, height));
			}
			await context.close();
		});
