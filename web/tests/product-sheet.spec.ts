import { expect, test, type Page } from '@playwright/test';

const F01 = '/ru/product/uglovoy-divan-milan-f01';
const card = (page: Page) => page.locator('.card[data-id=f01] .card__open').first();

async function openFromHome(page: Page) {
	await page.goto('/ru');
	await card(page).click();
	await expect(page.locator('#overlay')).toHaveClass(/is-open/);
	await expect(page).toHaveURL(F01);
}

test('card click opens the window and changes the address', async ({ page }) => {
	await openFromHome(page);
	await expect(page.locator('#overlay #sheet-title')).toHaveText('Угловой диван «Милан»');
	await expect(page.locator('.shell')).toHaveAttribute('inert', '');
	await expect(page.locator('body')).toHaveClass(/no-scroll/);
});

test('back closes the window, forward opens it again', async ({ page }) => {
	await openFromHome(page);
	await page.goBack();
	await expect(page).toHaveURL('/ru');
	await expect(page.locator('#overlay')).toBeHidden();
	await expect(page.locator('body')).not.toHaveClass(/no-scroll/);
	await expect(card(page)).toBeFocused();
	await page.goForward();
	await expect(page.locator('#overlay')).toHaveClass(/is-open/);
});

for (const how of ['cross', 'bottom', 'backdrop', 'escape'] as const) {
	test(`${how} closes the window and takes the history entry back`, async ({ page }) => {
		// Нижняя кнопка на телефоне скрыта (как в старой витрине), затемнение — только на телефоне
		await page.setViewportSize(how === 'bottom' ? { width: 1280, height: 900 } : { width: 375, height: 812 });
		await openFromHome(page);
		if (how === 'cross') await page.locator('#overlay .sheet__close').click();
		if (how === 'bottom') await page.locator('#overlay .btn-sheet-close-bottom').click();
		if (how === 'backdrop') await page.locator('#sheet-backdrop').click({ position: { x: 10, y: 10 } });
		if (how === 'escape') await page.keyboard.press('Escape');
		await expect(page).toHaveURL('/ru');
		await expect(page.locator('#overlay')).toBeHidden();
	});
}

test('reload with the window open shows the product page', async ({ page }) => {
	await openFromHome(page);
	await page.reload();
	await expect(page.locator('h1#sheet-title')).toHaveText('Угловой диван «Милан»');
	await expect(page.locator('#overlay')).toBeHidden();
});

test('card is a real link to the product page', async ({ page }) => {
	await page.goto('/ru');
	await expect(card(page)).toHaveAttribute('href', F01);
	let documents = 0;
	page.on('framenavigated', (frame) => {
		if (frame === page.mainFrame()) documents++;
	});
	await card(page).click();
	await expect(page.locator('#overlay')).toHaveClass(/is-open/);
	expect(documents).toBeLessThanOrEqual(1); // shallow: только смена адреса
	await expect(page.locator('h1')).not.toHaveText('Угловой диван «Милан»');
});

test('constellation and search suggestion open the product', async ({ page }) => {
	await page.goto('/ru');
	const orbit = page.locator('.orbit:not([aria-hidden])').first();
	const id = await orbit.getAttribute('data-open');
	await orbit.click({ force: true });
	await expect(page.locator('#overlay')).toHaveClass(/is-open/);
	await expect(page).toHaveURL(new RegExp(`-${id}$`));
	await page.keyboard.press('Escape');
	await expect(page.locator('#overlay')).toBeHidden();

	await page.locator('#q').fill('диван');
	const suggest = page.locator('[data-suggest]').first();
	const sid = await suggest.getAttribute('data-suggest');
	await suggest.click();
	await expect(page.locator('#overlay')).toHaveClass(/is-open/);
	await expect(page).toHaveURL(new RegExp(`-${sid}$`));
});

test('view is sent to analytics and its failure is harmless', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	const views: string[] = [];
	await page.route('**/api/analytics/view/**', (route) => {
		views.push(new URL(route.request().url()).pathname);
		return route.abort();
	});
	await openFromHome(page);
	await expect.poll(() => views).toContain('/api/analytics/view/f01');
	await page.goto(F01);
	await expect.poll(() => views.length).toBe(2);
	expect(errors).toEqual([]);
});
