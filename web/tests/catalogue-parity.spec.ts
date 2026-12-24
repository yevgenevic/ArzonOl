import { expect, test, type Page } from './fixtures.ts';

const OLD = 'http://127.0.0.1:8100/';
/* Оформление витрины своё (theme.css, 2026-12-23), поэтому цвета, шрифты и
   размеры со старой не сверяются. Сверяется состав: что видно и что скрыто */
// В старой разметке первым идёт скрытый блок результатов, поэтому заголовки лент ищем внутри #sections
const BLOCKS = ['#search-form', '.card >> nth=0 >> .fav', '#sections .section__title >> nth=0', '#sections .section__count >> nth=0',
	'#partners-groups li >> nth=0', '.partners__title'];

const cardIds = (page: Page, scope: string) =>
	page.locator(`${scope} .card`).evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.id));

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
			for (const selector of BLOCKS)
				for (const p of [oldPage, newPage]) await expect(p.locator(selector), selector).toBeVisible();

			// категория
			await oldPage.locator('#cats-grid [data-cat="mebel"]').click();
			await newPage.goto(`/${lang}/category/mebel`);
			await expect(newPage.locator('#sort-select')).toHaveValue('ratingDesc');
			expect(await cardIds(newPage, '#results-grid')).toEqual(await cardIds(oldPage, '#results-grid'));
			expect(await newPage.locator('#results-title').textContent()).toBe(await oldPage.locator('#results-title').textContent());
			expect(await newPage.locator('#results-count').textContent()).toBe(await oldPage.locator('#results-count').textContent());
			for (const selector of ['#results-title', '#results-count'])
				for (const p of [oldPage, newPage]) await expect(p.locator(selector), selector).toBeVisible();
			await expect(oldPage.locator('#results .section__reset')).toBeVisible();
			// На телефоне из категории выходят повторным нажатием на неё: «Сбросить» спорило с заголовком
			await expect(newPage.locator('#results .section__reset')).toBeVisible({ visible: width > 768 });
			await expect(newPage.locator('#categories .pill.is-active')).toHaveAttribute('href', `/${lang}`);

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
