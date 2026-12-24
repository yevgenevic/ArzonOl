import { expect, test, type Page } from './fixtures.ts';

/* Телефон и планшет: то, что ломалось на узком и невысоком экране. Демо без сервера */
test.use({ baseURL: 'http://localhost:4175', hasTouch: true, isMobile: true });

async function signIn(page: Page) {
	await page.goto('/ru');
	await page.locator('#price-gap [data-auth=register]').click();
	await page.locator('#auth-submit').click();
	await expect(page.locator('#auth-modal')).not.toHaveClass(/is-open/);
}

/* 360×440 — тот же телефон с открытой клавиатурой: Android уменьшает саму страницу */
for (const [width, height] of [[360, 640], [360, 440], [667, 375], [844, 390]]) {
	test(`the assistant's question field is on screen at ${width}x${height}`, async ({ page }) => {
		await page.setViewportSize({ width, height });
		await page.goto('/ru/category/mebel');
		await page.locator('#ai-assistant-toggle').click();
		await expect(page.locator('#ai-assistant')).toHaveClass(/is-open/);
		// Поле обрезала сама панель, поэтому проверяем не размеры, а что под пальцем именно оно
		const reachable = (selector: string) =>
			page.locator(selector).evaluate((el) => {
				const box = el.getBoundingClientRect();
				const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
				return !!hit && el.contains(hit);
			});
		for (const selector of ['#ai-assistant-input', '.ai-assistant__send', '#ai-assistant-close']) await expect.poll(() => reachable(selector)).toBe(true);
	});
}

test('the cabinet name keeps its line on a tablet and on a phone turned sideways', async ({ page }) => {
	await signIn(page);
	for (const [width, height] of [[769, 1024], [820, 1180], [844, 390], [1024, 768]]) {
		await page.setViewportSize({ width, height });
		await page.goto('/ru/cabinet');
		const name = page.locator('#cabinet-name');
		await expect(name).toBeVisible();
		const line = await name.evaluate((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).fontSize));
		expect(line, `${width}px`).toBeLessThan(1.5);
	}
});

test('prices on the cards stay readable on the narrowest phones', async ({ page }) => {
	for (const width of [320, 360]) {
		for (const path of ['/ru', '/ru/category/texnika', '/uz']) {
			await page.setViewportSize({ width, height: 640 });
			await page.goto(path);
			await expect(page.locator('.tag__price').first()).toBeAttached();
			const prices = await page.locator('.tag__price').evaluateAll((tags) =>
				tags.map((tag) => {
					const num = tag.querySelector('.tag__num')!;
					const text = document.createRange();
					text.selectNodeContents(num);
					return { size: parseFloat(getComputedStyle(num).fontSize), spare: tag.getBoundingClientRect().right - text.getBoundingClientRect().right };
				})
			);
			expect(Math.min(...prices.map((p) => p.size)), `${path} ${width}px`).toBeGreaterThanOrEqual(12);
			expect(Math.min(...prices.map((p) => p.spare)), `${path} ${width}px`).toBeGreaterThanOrEqual(0);
		}
	}
});

test('the Uzbek overpayment line fits a 320px phone', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 640 });
	await page.goto('/uz');
	const spare = await page.locator('.gap__sum b').evaluate((el) => {
		const text = document.createRange();
		text.selectNodeContents(el);
		return el.closest('.gap__main')!.getBoundingClientRect().right - text.getBoundingClientRect().right;
	});
	expect(spare).toBeGreaterThan(0);
});
