import { expect, test, type Page } from './fixtures.ts';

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

// Передумали: Esc и сразу снова карточка, пока окно ещё гаснет. Окно разворачивается
// обратно, а не остаётся закрытым при адресе товара
test('the window opens again when the card is clicked while it is closing', async ({ page }) => {
	await openFromHome(page);
	await page.keyboard.press('Escape');
	await expect(page).toHaveURL('/ru');
	await card(page).click({ force: true });
	await expect(page).toHaveURL(F01);
	await expect(page.locator('#overlay')).toHaveClass(/is-open/);
	await expect(page.locator('#overlay')).toHaveCSS('opacity', '1');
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
	// Товары плывут: первый мог уже уйти за край ленты, щёлкаем по тому, который видно
	const orbit = await page.waitForFunction(() => {
		for (const el of document.querySelectorAll<HTMLElement>('.orbit')) {
			const box = el.getBoundingClientRect();
			const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
			if (el.contains(document.elementFromPoint(x, y))) return { id: el.dataset.open!, x, y };
		}
	});
	const { id, x, y } = (await orbit.jsonValue())!;
	await page.mouse.click(x, y);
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

test.describe('swipe on a phone', () => {
	test.use({ viewport: { width: 375, height: 812 } });

	async function drag(page: Page, dy: number, pauseMs: number) {
		const box = (await page.locator('#sheet-grabber').boundingBox())!;
		const x = box.x + box.width / 2;
		const y = box.y + box.height / 2;
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x, y + dy, { steps: 10 });
		if (pauseMs) await page.waitForTimeout(pauseMs);
		await page.mouse.up();
	}

	test('a long pull down closes the sheet', async ({ page }) => {
		await openFromHome(page);
		await page.waitForTimeout(500);
		await drag(page, 400, 0);
		await expect(page).toHaveURL('/ru');
		await expect(page.locator('#overlay')).toBeHidden();
	});

	test('a short slow pull returns the sheet', async ({ page }) => {
		await openFromHome(page);
		await page.waitForTimeout(500);
		await drag(page, 40, 150);
		await expect(page).toHaveURL(F01);
		await expect(page.locator('#overlay')).toHaveClass(/is-open/);
		await expect.poll(() => page.locator('#sheet').evaluate((el) => el.style.transform)).toBe('');
	});

	test('closing by swipe works with reduced motion', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await openFromHome(page);
		// Код смахивания приходит вместе с первым открытием окна
		await page.waitForTimeout(500);
		await drag(page, 400, 0);
		await expect(page).toHaveURL('/ru');
		await expect(page.locator('#overlay')).toBeHidden();
	});
});
