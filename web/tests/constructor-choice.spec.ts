import { expect, test, type Page } from './fixtures.ts';

/* Выбор товара для вещи в 3D-конструкторе. В настоящем каталоге (порт 4173) на каждое место пока
   почти везде один товар, поэтому замену и смесь проверяем ещё и с пробными (порт 4176) */
const TRIAL = 'http://localhost:4176';
const digits = (text: string | null) => Number((text ?? '').replace(/\D/g, ''));
const sum = async (page: Page) => digits(await page.locator('#build-total').textContent());
const row = (page: Page, id: string) => page.locator(`[data-buy=${id}]`);

function watch(page: Page): string[] {
	const errors: string[] = [];
	// Отключённый WebGL three.js называет ошибкой сам
	page.on('console', (m) => m.type() === 'error' && !m.text().includes('WebGL') && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));
	return errors;
}

/* Без видеокарты 3D рисует процессор. Для списка и суммы хватит плана, а выбор в самой комнате
   проверяет constructor.spec.ts: там тесты с 3D идут по одному */
const flat = (page: Page) =>
	page.addInitScript(() => {
		const real = HTMLCanvasElement.prototype.getContext;
		HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
			return type.startsWith('webgl') ? null : (real as (...a: unknown[]) => unknown).call(this, type, ...rest);
		} as typeof real;
	});

/* Два красных стула и два белых вместо комплекта: так же, как это сделал бы человек */
async function mix(page: Page) {
	await row(page, 'f11').getByRole('button', { name: 'Выбрать другой' }).click();
	await row(page, 'f11').locator('[data-option=p1] .pick__swap').click();
	await expect(row(page, 'p1').locator('output')).toHaveText('4');
	await row(page, 'p1').getByRole('button', { name: /убавить/ }).click();
	await row(page, 'p1').getByRole('button', { name: /убавить/ }).click();
	await page.locator('[data-place=f11] [data-option=p2] .pick__add').click();
	await row(page, 'p2').getByRole('button', { name: /добавить/ }).click();
	await expect(row(page, 'p1').locator('output')).toHaveText('2');
	await expect(row(page, 'p2').locator('output')).toHaveText('2');
}

test('the real catalogue: a choice only where there is one', async ({ page }) => {
	const errors = watch(page);
	await flat(page);
	await page.goto('/ru/constructor?object=kitchen');
	// Второго стула в каталоге нет: пустой выбор не показываем
	await expect(row(page, 'f11')).toBeVisible();
	await expect(page.locator('.buy__choose')).toHaveCount(0);

	await page.goto('/ru/constructor?object=office&n=6');
	const before = await sum(page);
	await row(page, 'f05').getByRole('button', { name: 'Выбрать другой' }).click();
	const option = page.locator('[data-place=f05] [data-option]');
	await expect(option).toHaveCount(1);
	await expect(option).toContainText('Стулья мягкие');
	await expect(option).toContainText(/за\s4\sшт/);
	await option.getByRole('button', { name: /^Заменить/ }).click();
	await expect(row(page, 'f05')).toHaveCount(0);
	// Комплекты по четыре: на шесть мест нужно два
	await expect(row(page, 'f11').locator('output')).toHaveText('2');
	expect(await sum(page)).toBeLessThan(before);

	// Материал только меняется, сколько его нужно, считает комната
	await page.goto('/ru/constructor?object=flat&n=1');
	const wall = page.locator('[data-place=wallTile]');
	await wall.getByRole('button', { name: 'Выбрать другой' }).click();
	await expect(wall.locator('.pick__add')).toHaveCount(0);
	await wall.getByRole('button', { name: /^Заменить/ }).click();
	await expect(wall).toHaveAttribute('data-buy', 'q01');
	await expect(page.locator('[data-place=floorTile]')).toHaveAttribute('data-buy', 'q01');
	await expect(page).toHaveURL(/pick=wallTile-q01/);
	expect(errors).toEqual([]);
});

test('two chairs of one kind and two of another: the sum, the link and the budget', async ({ page, browser }) => {
	const errors = watch(page);
	await flat(page);
	await page.goto(`${TRIAL}/ru/constructor?object=kitchen`);
	const before = await sum(page);
	await row(page, 'f11').getByRole('button', { name: 'Выбрать другой' }).click();
	// Барные к обеденному столу не подходят
	await expect(row(page, 'f11').locator('[data-option]')).toHaveCount(2);
	await row(page, 'f11').getByRole('button', { name: 'Выбрать другой' }).click();
	await mix(page);
	const mine = await sum(page);
	expect(mine).toBe(before - 1_850_000 + 2 * 450_000 + 2 * 520_000);
	await expect(page).toHaveURL(/items=f11-2&pick=f11-p1\.f11-p2-2/);

	await page.locator('#build-budget').fill(String(mine + 100_000));
	await expect(page.locator('.build__budget p')).toHaveText(/Останется 100\s000/);

	await page.reload();
	expect(await sum(page)).toBe(mine);
	const other = await (await browser.newContext()).newPage();
	await flat(other);
	await other.goto(page.url());
	await expect(row(other, 'p1').locator('output')).toHaveText('2');
	await expect(row(other, 'p2').locator('output')).toHaveText('2');
	expect(await sum(other)).toBe(mine);
	await other.context().close();

	// Белых не осталось — остались красные
	await row(page, 'p1').getByRole('button', { name: /убавить/ }).click();
	await row(page, 'p1').getByRole('button', { name: /убавить/ }).click();
	await expect(row(page, 'p1')).toHaveCount(0);
	await expect(row(page, 'p2').locator('output')).toHaveText('2');
	await page.getByRole('button', { name: 'Начать заново' }).click();
	expect(await sum(page)).toBe(before);
	expect(errors).toEqual([]);
});

test('other furniture, appliances and materials are chosen the same way', async ({ page }) => {
	await flat(page);
	await page.goto(`${TRIAL}/ru/constructor?object=living`);
	for (const [place, was, now] of [['f01', 'f01', 'p7'], ['laminate', 'q04', 'p6']]) {
		const line = page.locator(`[data-place=${place}]`);
		await expect(line).toHaveAttribute('data-buy', was);
		await line.getByRole('button', { name: 'Выбрать другой' }).click();
		await line.locator(`[data-option=${now}] .pick__swap`).click();
		await expect(line).toHaveAttribute('data-buy', now);
	}
	await page.goto(`${TRIAL}/ru/constructor?object=kitchen`);
	for (const [place, now] of [['t01', 'p5'], ['f04', 'p4']]) {
		await page.locator(`[data-place=${place}]`).getByRole('button', { name: 'Выбрать другой' }).click();
		await page.locator(`[data-option=${now}] .pick__swap`).click();
		await expect(row(page, now).locator('output')).toHaveText('1');
	}
});

test('without a server the choice works too', async ({ page }) => {
	const errors = watch(page);
	await flat(page);
	await page.goto('http://localhost:4175/uz/constructor?object=office&n=6');
	await page.locator('[data-place=f05] .buy__choose').click();
	await page.locator('[data-place=f05] [data-option=f11] .pick__add').click();
	await expect(row(page, 'f05')).toBeVisible();
	await expect(row(page, 'f11').locator('output')).toHaveText('1');
	expect(errors).toEqual([]);
});

for (const lang of ['ru', 'uz', 'en'])
	test(`the choice fits the screen: ${lang}`, async ({ page }) => {
		await flat(page);
		await page.goto(`${TRIAL}/${lang}/constructor?object=kitchen&items=f11-2&pick=f11-p1.f11-p2-2`);
		await page.locator('[data-place=f11] .buy__choose').click();
		for (const width of [1440, 1000, 800, 640, 390, 360, 320]) {
			await page.setViewportSize({ width, height: 800 });
			const wide = await page.evaluate(() => {
				const out = [...document.querySelectorAll<HTMLElement>('.buy :is(button, output, small, a, p, b)')].filter((el) => el.offsetParent && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline');
				return [document.documentElement.scrollWidth - innerWidth, ...out.map((el) => el.textContent)];
			});
			expect(wide, `${lang} ${width}`).toEqual([0]);
		}
	});
