import { expect, test, type Page } from './fixtures.ts';

const OLD = 'http://127.0.0.1:8100/';
/* Оформление витрины своё (theme.css, 2026-12-23), поэтому цвета, шрифты и
   размеры со старой не сверяются. Сверяется состав: что видно и что скрыто */
const BLOCKS = ['#topnav', '.topnav__logo', '#topnav-cats .topnav__link >> nth=0', '#topnav-cats .topnav__link >> nth=1',
	'#region-btn', '#theme-toggle', '#lang', '#rail', '#rail .rail__link >> nth=0', '#rail .rail__link >> nth=2',
	'footer.footer', '.footer__base'];

// Что на какой ширине скрыто по замыслу: на телефоне — категории и регион в шапке
// и три кнопки языка (вместо них одна), на широком экране — нижняя панель
const HIDDEN: Record<number, string[]> = { 375: ['#topnav-cats', '#region-btn'], 1280: ['#rail'] };

const shown = (page: Page, selector: string) => page.locator(selector).isVisible();

for (const lang of ['ru', 'uz', 'en'])
	for (const width of [375, 1280])
		for (const scheme of ['light', 'dark'] as const)
			test(`shell has the same blocks as the old storefront: ${lang} ${width} ${scheme}`, async ({ browser }) => {
				const context = await browser.newContext({ viewport: { width, height: 900 } });
				await context.addInitScript(([l, theme]) => {
					localStorage.setItem('arzonol:lang', l);
					localStorage.setItem('arzonol:theme-choice', JSON.stringify(theme));
					localStorage.setItem('arzonol:cookies', '"reject"');
				}, [lang, scheme]);
				const oldPage = await context.newPage();
				await oldPage.goto(OLD);
				// на телефоне категории в шапке скрыты, поэтому ждём появления в разметке, а не на экране
				await oldPage.waitForSelector('#topnav-cats .topnav__link', { state: 'attached' });
				const newPage = await context.newPage();
				await newPage.goto(`/${lang}`);
				for (const p of [oldPage, newPage]) await p.evaluate(() => document.fonts.ready);
				for (const selector of BLOCKS) {
					const fresh = await shown(newPage, selector);
					expect(fresh, selector).toBe(await shown(oldPage, selector));
					// сравнение двух «скрыто» ничего не доказывает: на этой ширине элемент обязан быть виден
					if (!HIDDEN[width].some((prefix) => selector.startsWith(prefix))) expect(fresh, selector).toBe(true);
				}
				await context.close();
			});
