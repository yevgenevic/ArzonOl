import { expect, test } from './fixtures.ts';

const OLD = 'http://127.0.0.1:8100/';
/* Оформление витрины своё (theme.css, 2026-12-23), поэтому цвета, шрифты и
   размеры со старой не сверяются. Сверяется состав: что видно и что скрыто */
const SAME = ['#sheet', '#sheet .sheet__photo >> nth=0', '#sheet .sheet__thumbs', '#sheet .sheet__brand',
	'#sheet .sheet__offers-heading', '#sheet .offer-row--skeleton >> nth=0', '#sheet .sheet__actions', '#sheet .sheet__close',
	'#sheet .sheet__ai-section', '#sheet .sheet__ai-toggle', '#sheet .sheet__footer', '#ai-assistant-toggle'];
for (const lang of ['ru', 'uz', 'en'])
	for (const width of [375, 1280])
		test(`product window has the same blocks as the old storefront: ${lang} ${width}`, async ({ browser }) => {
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

			await oldPage.locator('#sections .card[data-id=f01] .card__open').first().click();
			await newPage.locator('.card[data-id=f01] .card__open').first().click();
			for (const p of [oldPage, newPage]) {
				await expect(p.locator('#overlay')).toHaveClass(/is-open/);
				await p.waitForTimeout(400);
			}
			expect(await newPage.locator('#sheet .offer-row--skeleton').count()).toBe(await oldPage.locator('#sheet .offer-row--skeleton').count());
			// На телефоне помощник переехал из плавающей кнопки в середину нижнего меню
			if (width <= 768) await expect(newPage.locator('#ai-assistant-toggle')).toBeHidden();
			for (const selector of SAME) {
				if (width <= 768 && selector === '#ai-assistant-toggle') continue;
				const fresh = await newPage.locator(selector).isVisible();
				expect(fresh, selector).toBe(await oldPage.locator(selector).isVisible());
				// Нижняя полоса окна с «Закрыть» на телефоне скрыта, остальное обязано быть видно
				if (width > 768 || selector !== '#sheet .sheet__footer') expect(fresh, selector).toBe(true);
			}
			await context.close();
		});
