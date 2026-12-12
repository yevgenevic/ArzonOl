import { expect, test, type Page } from './fixtures.ts';

const OLD = 'http://127.0.0.1:8100/';
/* Запасные шрифты с метриками (app.css) — намеренное отличие от старой витрины:
   из font-family их имя убирается, остальное сравнивается как есть */
const STYLE = ['font-family', 'font-size', 'font-weight', 'line-height', 'color', 'background-color',
	'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'text-decoration-line', 'border-radius'];
// у шапки и нижней панели сверяем положение, у подвала — только размеры: над ним у старой витрины есть содержимое
const PLACED = ['#topnav', '.topnav__logo', '#topnav-cats .topnav__link >> nth=0', '#topnav-cats .topnav__link >> nth=1',
	'#region-btn', '#theme-toggle', '#lang', '#rail', '#rail .rail__link >> nth=0', '#rail .rail__link >> nth=2'];
const SIZED = ['footer.footer', '.footer__col h3 >> nth=0', '.footer__col a >> nth=0', '.footer__base'];
// Нижняя строка подвала короче по замыслу («Демо-версия» вместо трёх названий через точку),
// на телефоне она больше не переносится: подвал и его строка сверяются только по ширине
const WIDTH_ONLY = ['footer.footer', '.footer__base'];

// Что на какой ширине скрыто по замыслу: на телефоне — категории и регион в шапке
// и три кнопки языка (вместо них одна), на широком экране — нижняя панель
const HIDDEN: Record<number, string[]> = { 375: ['#topnav-cats', '#region-btn'], 1280: ['#rail'] };

async function measure(page: Page, selector: string, withPosition: boolean, height = true) {
	const el = page.locator(selector);
	if (!(await el.isVisible())) return 'hidden';
	const box = (await el.boundingBox())!;
	const style = await el.evaluate((node, props) => props.map((p) => getComputedStyle(node).getPropertyValue(p).replace(/"(?:Golos|Sofia) Fallback", /g, '')), STYLE);
	const round = (n: number) => Math.round(n);
	return { size: height ? [round(box.width), round(box.height)] : [round(box.width)], at: withPosition ? [round(box.x), round(box.y)] : null, style };
}

for (const lang of ['ru', 'uz', 'en'])
	for (const width of [375, 1280])
		for (const scheme of ['light', 'dark'] as const)
			test(`shell matches the old storefront: ${lang} ${width} ${scheme}`, async ({ browser }) => {
				const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme });
				await context.addInitScript((l) => {
					localStorage.setItem('arzonol:lang', l);
					localStorage.setItem('arzonol:cookies', '"reject"');
				}, lang);
				const oldPage = await context.newPage();
				await oldPage.goto(OLD);
				// на телефоне категории в шапке скрыты, поэтому ждём появления в разметке, а не на экране
				await oldPage.waitForSelector('#topnav-cats .topnav__link', { state: 'attached' });
				const newPage = await context.newPage();
				await newPage.goto(`/${lang}`);
				for (const p of [oldPage, newPage]) await p.evaluate(() => document.fonts.ready);
				for (const selector of [...PLACED, ...SIZED]) {
					const placed = PLACED.includes(selector);
					const height = !WIDTH_ONLY.includes(selector);
					const fresh = await measure(newPage, selector, placed, height);
					expect(fresh, selector).toEqual(await measure(oldPage, selector, placed, height));
					// сравнение двух «скрыто» ничего не доказывает: на этой ширине элемент обязан быть виден
					if (!HIDDEN[width].some((prefix) => selector.startsWith(prefix))) expect(fresh, selector).not.toBe('hidden');
				}
				await context.close();
			});
