import { expect, test, type Page } from './fixtures.ts';
import { signUp } from './mail.ts';

/* «Недавно смотрели» на главной. Гостю — из браузера и только с разрешения,
   вошедшему — с сервера, на любом его устройстве */
const allow = (page: Page, answer: 'accept' | 'reject') =>
	page.addInitScript((a) => localStorage.setItem('arzonol:cookies', JSON.stringify(a)), answer);
const stored = (page: Page) => page.evaluate(() => localStorage.getItem('arzonol:viewed'));
const shown = (page: Page) => page.locator('#viewed [data-viewed]').evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.viewed));

const SOFA = '/ru/product/uglovoy-divan-milan-f01';

test('a guest who allowed it finds opened products first on the home page', async ({ page }) => {
	await allow(page, 'accept');
	await page.goto('/ru');
	await expect(page.locator('#viewed')).toBeHidden();
	await page.goto(SOFA);
	await page.goto('/ru');
	await expect(page.locator('#viewed')).toBeVisible();
	expect(await shown(page)).toEqual(['f01']);
	// выше остальных блоков, и нажатие открывает окно товара
	const [viewed, gap] = await Promise.all(['#viewed', '#price-gap'].map(async (s) => (await page.locator(s).boundingBox())!.y));
	expect(viewed).toBeLessThan(gap);
	await page.locator('[data-viewed=f01]').click();
	await expect(page.locator('#overlay')).toHaveClass(/is-open/);
	await expect(page).toHaveURL(new RegExp(SOFA));
});

test('without permission nothing is remembered and nothing is shown', async ({ page }) => {
	await allow(page, 'reject');
	await page.goto(SOFA);
	expect(await stored(page)).toBeNull();
	await page.goto('/ru');
	await expect(page.locator('#viewed')).toBeHidden();
	await page.locator('#sections .card__open').first().click();
	await page.keyboard.press('Escape');
	await expect(page.locator('#overlay')).toBeHidden();
	await expect(page.locator('#viewed')).toBeHidden();
	expect(await stored(page)).toBeNull();
});

test('junk in the storage and products no longer sold do not break the page', async ({ page }) => {
	await allow(page, 'accept');
	await page.addInitScript(() => localStorage.setItem('arzonol:viewed', '["gone", 7, "t04", null, "t04"]'));
	await page.goto('/ru');
	await expect.poll(() => shown(page)).toEqual(['t04']);
	await page.addInitScript(() => localStorage.setItem('arzonol:viewed', '["gone"]'));
	await page.reload();
	await expect(page.locator('#viewed')).toBeHidden();
	await page.addInitScript(() => localStorage.setItem('arzonol:viewed', '{broken'));
	await page.reload();
	await expect(page.locator('#viewed')).toBeHidden();
});

test('the place for the block is kept from the start: the page does not jump', async ({ page }) => {
	await allow(page, 'accept');
	await page.addInitScript(() => {
		localStorage.setItem('arzonol:viewed', '["t04","f05"]');
		addEventListener('DOMContentLoaded', () => ((window as never as { first: number }).first = document.querySelector('#price-gap')!.getBoundingClientRect().top + scrollY));
	});
	for (const width of [393, 1280]) {
		await page.setViewportSize({ width, height: 900 });
		await page.goto('/ru');
		await expect.poll(() => shown(page)).toEqual(['t04', 'f05']);
		const [first, now] = await page.evaluate(() => [(window as never as { first: number }).first, document.querySelector('#price-gap')!.getBoundingClientRect().top + scrollY]);
		expect(Math.abs(now - first), `${width}px`).toBeLessThanOrEqual(4);
	}
});

test('a product opened from a rail joins the block and what is on the screen stays put', async ({ page }) => {
	await allow(page, 'accept');
	await page.goto('/ru');
	const card = page.locator('#sections .card').first();
	await card.scrollIntoViewIfNeeded();
	const id = await card.getAttribute('data-id');
	const before = (await card.boundingBox())!.y;
	await card.locator('.card__open').click();
	await expect(page.locator('#overlay')).toHaveClass(/is-open/);
	await page.keyboard.press('Escape');
	await expect(page.locator('#overlay')).toBeHidden();
	expect(await shown(page)).toEqual([id]);
	expect(Math.abs((await card.boundingBox())!.y - before)).toBeLessThanOrEqual(2);
	// товар, который уже в блоке, места не меняет
	await page.locator('#sections .card__open').nth(1).click();
	await page.keyboard.press('Escape');
	await expect.poll(() => shown(page)).toHaveLength(2);
	const order = await shown(page);
	await page.locator('#viewed [data-viewed]').nth(1).click();
	await page.keyboard.press('Escape');
	await expect(page.locator('#overlay')).toBeHidden();
	expect(await shown(page)).toEqual(order);
});

test('a member sees own views on another device; signing out leaves none behind', async ({ page, browser }) => {
	await allow(page, 'accept');
	await signUp(page.request, 'viewed');
	const recorded = page.waitForResponse((r) => r.url().includes('/api/analytics/view/'));
	await page.goto(SOFA);
	await recorded;

	// другое устройство: тот же вход, свой браузер, запоминать не разрешили
	const other = await browser.newContext({ storageState: { cookies: await page.context().cookies(), origins: [] } });
	const phone = await other.newPage();
	await allow(phone, 'reject');
	await phone.goto('/ru');
	await expect.poll(() => shown(phone)).toEqual(['f01']);
	expect(await stored(phone)).toBeNull();
	await other.close();

	await page.goto('/ru');
	await expect.poll(() => shown(page)).toEqual(['f01']);
	await page.goto('/ru/cabinet');
	await page.locator('#cab-logout-btn').click();
	await expect.poll(() => stored(page)).toBe('[]');
	await page.goto('/ru');
	await expect(page.locator('#viewed')).toBeHidden();
});

for (const lang of ['ru', 'uz', 'en'])
	test(`every product fits its place: ${lang}`, async ({ page }) => {
		await allow(page, 'accept');
		await page.addInitScript(() => localStorage.setItem('arzonol:viewed', '["t04","f05","q03","t02","f01","t09","q02","f10"]'));
		for (const width of [320, 393, 800, 1280]) {
			await page.setViewportSize({ width, height: 800 });
			await page.goto(`/${lang}`);
			await expect.poll(() => shown(page)).toHaveLength(8);
			const state = await page.locator('#viewed').evaluate((block) => ({
				side: document.documentElement.scrollWidth - innerWidth,
				cut: [...block.querySelectorAll<HTMLElement>('.viewed__item')].filter((el) => el.offsetHeight).filter((el) => {
					const info = el.querySelector<HTMLElement>('.viewed__info')!;
					return info.scrollWidth > info.clientWidth + 1 || info.offsetHeight > el.clientHeight - 8;
				}).length,
				visible: [...block.querySelectorAll<HTMLElement>('.viewed__item')].filter((el) => el.offsetHeight).length
			}));
			expect(state, `${width}px`).toEqual({ side: 0, cut: 0, visible: width > 768 ? 4 : 8 });
		}
	});
