import { expect, test, type Page } from './fixtures.ts';

/* Демо без сервера (Vercel): та же сборка с API_ORIGIN=demo на порту 4175.
   Всё, что показывают по ссылке, должно работать без FastAPI */
test.use({ baseURL: 'http://localhost:4175' });

const digits = (text: string | null) => (text ?? '').replace(/\D/g, '');

/* Ни один запрос к /api не должен отвечать ошибкой */
function watchApi(page: Page): string[] {
	const failed: string[] = [];
	page.on('response', (r) => new URL(r.url()).pathname.startsWith('/api/') && r.status() >= 400 && failed.push(`${r.status()} ${r.url()}`));
	page.on('pageerror', (e) => failed.push(e.message));
	return failed;
}

async function enter(page: Page) {
	await page.locator('#price-gap [data-auth=register]').click();
	await expect(page.locator('#auth-modal')).toHaveClass(/is-open/);
	await page.locator('#auth-submit').click();
	await expect(page.locator('#auth-modal')).not.toHaveClass(/is-open/);
}

for (const [lang, title, button] of [['ru', 'Вход в демо', 'Войти в демо'], ['uz', 'Demoga kirish', 'Demoga kirish'], ['en', 'Demo sign-in', 'Enter the demo']])
	test(`one button opens every price: ${lang}`, async ({ page }) => {
		const failed = watchApi(page);
		await page.goto(`/${lang}`);
		await expect(page.locator('.gap__bar').nth(1).locator('.gap__base')).toHaveText('');
		await page.locator('#price-gap [data-auth=register]').click();
		await expect(page.locator('#auth-title')).toHaveText(title);
		await expect(page.locator('#auth-submit-label')).toHaveText(button);
		await expect(page.locator('#auth-modal input')).toHaveCount(0);
		await page.locator('#auth-submit').click();
		for (const i of [0, 1, 2, 3]) await expect.poll(async () => digits(await page.locator('.gap__base').nth(i).textContent()).length).toBeGreaterThan(5);
		await page.reload();
		await expect.poll(async () => digits(await page.locator('.gap__base').nth(3).textContent()).length).toBeGreaterThan(5);
		expect(failed).toEqual([]);
	});

test('a guest gets no closed price in the page', async ({ page }) => {
	const html = await (await page.request.get('/ru')).text();
	const { products } = await (await page.request.get('/api/products')).json();
	expect(products.every((p: { offers: unknown[]; history: unknown[] }) => !p.offers.length && !p.history.length)).toBe(true);
	// Вторая цена матраса из витрины «Один товар, разные цены»
	expect(html.replace(/\s/g, '')).not.toContain('3450000');
});

test('product window: offers, chart, analysis and the shop link', async ({ page }) => {
	const failed = watchApi(page);
	await page.goto('/ru');
	await enter(page);
	await page.locator('.gap__foot .btn').click();
	await expect(page.locator('#overlay')).toHaveClass(/is-open/);
	await expect(page.locator('#overlay .offer-row')).toHaveCount(4);
	await page.locator('#sheet-ai-toggle').click();
	await expect(page.locator('#sheet-ai-panel')).toContainText('Рейтинг каталога');
	const href = await page.locator('#overlay a[href*="/api/go/"]').first().getAttribute('href');
	const go = await page.request.get(href!, { maxRedirects: 0 });
	expect(go.status()).toBe(302);
	expect(go.headers().location).toMatch(/^https:\/\/.+utm_source=arzonol/);
	expect(failed).toEqual([]);
});

test('tracking, compare and the cabinet work and survive a reload', async ({ page }) => {
	const failed = watchApi(page);
	await page.goto('/ru');
	await enter(page);
	const hearts = page.locator('#sections .card .fav');
	// Два нажатия подряд: ни одно не теряется
	await hearts.nth(0).click();
	await hearts.nth(1).click();
	await page.goto('/ru/category/mebel');
	await page.reload();
	await expect(page.locator('.fav[aria-pressed=true]')).toHaveCount(2);
	await page.goto('/ru/cabinet');
	await expect(page.locator('#cabinet-count')).toHaveText('2');
	await expect(page.locator('#cabinet-name')).toHaveText('Гость демо');
	await page.locator('#tab-settings').click();
	await expect(page.locator('#password-form')).toHaveCount(0);
	await page.fill('#prof-name', 'Инвестор');
	await page.locator('#profile-form button[type=submit]').click();
	await expect(page.locator('#cabinet-name')).toHaveText('Инвестор');
	await expect(page.locator('#demo-card')).toContainText('стираются после выхода');
	expect((await page.locator('#profile-form button[type=submit]').boundingBox())!.height).toBeGreaterThanOrEqual(40);
	await page.locator('#cab-logout-btn').click();
	await expect(page).toHaveURL(/\/ru$/);
	await expect(page.locator('#price-gap [data-auth]')).toBeVisible();
	expect(await page.context().cookies('http://localhost:4175/api')).toEqual([]);
	expect(failed).toEqual([]);
});

test('own kit and the assistant answer without a server', async ({ page }) => {
	const failed = watchApi(page);
	await page.goto('/ru');
	await page.fill('#kit-query', 'диван');
	await page.fill('#kit-budget', '12000000');
	await page.locator('.kit__submit').click();
	await expect(page.locator('[data-kit-item=f01]')).toBeVisible();
	await page.fill('#kit-query', 'космический корабль');
	await page.locator('.kit__submit').click();
	await expect(page.locator('.kit__empty')).toContainText('не нашлось');
	await enter(page);
	await page.locator('.ai-fab').click();
	const panel = page.locator('#ai-assistant');
	for (const [question, answer] of [['Подбери технику для кухни до 15 млн', /Духовой шкаф/], ['Где дешевле матрас?', /Uzum Market/], ['Какой маркетплейс доставляет быстрее?', /Быстрее всех/], ['Какая погода?', /только о каталоге/]] as const) {
		await panel.locator('input').fill(question);
		await panel.locator('input').press('Enter');
		await expect(panel).toContainText(answer);
	}
	await expect(panel).not.toContainText('AI-сервер не ответил');
	// Длинный разговор не обрезает кнопки-подсказки
	const chips = page.locator('#ai-assistant-prompts');
	expect(await chips.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
	expect(failed).toEqual([]);
});

/* Выход из кабинета. Здесь, а не в account.spec.ts: у демо нет предела в 20 входов за 10 минут */
test('a session that really ended still says so in the cabinet', async ({ page }) => {
	await page.goto('/ru');
	await enter(page);
	let asked = 0;
	await page.route('**/api/tracked', async (route) => {
		if (route.request().method() === 'GET' && ++asked === 2) await page.context().clearCookies();
		await route.continue({ headers: { ...route.request().headers(), ...(asked === 2 ? { cookie: '' } : {}) } });
	});
	await page.goto('/ru/cabinet');
	await expect(page.locator('#toast')).toContainText('Сессия закончилась');
});

/* Кабинет ещё ждёт список, а человек уже вышел: ответ 401 на старый запрос не новость */
for (const [when, title] of [['after', 'after the goodbye'], ['before', 'just before it']] as const)
	test(`signing out says only goodbye when an old answer comes ${title}`, async ({ page }) => {
		await page.goto('/ru');
		await enter(page);
		let release = () => {};
		const gate = new Promise<void>((open) => (release = open));
		let asked = 0;
		await page.route('**/api/tracked', async (route) => {
			// Первый запрос — загрузка сессии, второй — список в кабинете
			if (route.request().method() === 'GET' && ++asked === 2) await gate;
			await route.continue();
		});
		const late = page.waitForResponse((r) => r.url().endsWith('/api/tracked') && r.status() === 401);
		if (when === 'before')
			await page.route('**/api/auth/logout', async (route) => {
				const response = await route.fetch();
				release();
				await late;
				await route.fulfill({ response });
			});
		await page.goto('/ru/cabinet');
		await expect.poll(() => asked).toBe(2);
		await page.evaluate(() => {
			const seen: string[] = ((window as unknown as { seen: string[] }).seen = []);
			const box = document.getElementById('toast')!;
			new MutationObserver(() => box.textContent && seen.at(-1) !== box.textContent && seen.push(box.textContent)).observe(box, { childList: true, characterData: true, subtree: true });
		});
		await page.locator('#cab-logout-btn').click();
		await expect(page).toHaveURL(/\/ru$/);
		await expect(page.locator('#toast')).toContainText('Вы вышли');
		release();
		await late;
		await page.waitForTimeout(300);
		expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual(['Вы вышли из аккаунта']);
		// Вышел сам — окно входа не навязываем
		await expect(page.locator('#auth-modal.is-open')).toHaveCount(0);
	});

test('the seller cabinet of the sample shop is open to look at, not to change', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await page.goto('/ru');
	await page.locator('.footer a[href="/ru/cabinet?seller"]').click();
	// Гостя не отправляем на главную: сначала объясняем, что это
	await expect(page.locator('.seller-intro h1')).toHaveText('Стать продавцом');
	await page.locator('.seller-intro__actions .btn').click();
	await page.locator('#auth-submit').click();
	await expect(page.locator('.seller-head h1')).toHaveText('Namuna Qurilish');
	await expect(page.locator('.good')).toHaveCount(6);
	await expect(page.locator('.seller-remind')).toContainText('2 цены пора подтвердить');
	await page.locator('.seller-remind .btn').click();
	await expect(page.locator('#toast')).toHaveText('Это пример: изменения не сохраняются');

	await page.locator('.seller-tools__add').click();
	await page.locator('.seller-dialog input[type=search]').fill('керамогранит');
	await page.locator('.seller-found button').first().click();
	await page.locator('.seller-dialog input[name=price]').pressSequentially('180000');
	await expect(page.locator('.seller-dialog input[name=price]')).toHaveValue('180 000');
	await expect(page.locator('.seller-hint')).toHaveText('Будет самой низкой на сайте');
	await page.locator('.seller-dialog button[type=submit]').click();
	await expect(page.locator('.seller-dialog .seller-error')).toHaveText('Это пример: изменения не сохраняются');
	await page.keyboard.press('Escape');
	await expect(page.locator('.seller-dialog')).toHaveCount(0);

	await page.locator('.seller-demo__switch button').nth(1).click();
	await page.locator('.seller-form button[type=submit]').click();
	await expect(page.locator('.seller-error')).toHaveText('Укажите название магазина');
	await page.locator('.seller__back').click();
	await expect(page.locator('#cabinet-seller')).toBeVisible();
	expect(errors).toEqual([]);
});

test('a buyer sees how to reach the seller, and the sample one says it is a sample', async ({ page }) => {
	await page.goto('/ru');
	await enter(page);
	await page.goto('/ru/product/q04');
	const row = page.locator('.offer-row--seller');
	await expect(row).toContainText('Namuna Qurilish');
	await expect(row).toContainText('обновлено сегодня');
	await expect(row).toContainText('Ташкент, Строительный рынок');
	await row.getByText('Позвонить').click();
	await expect(page.locator('#toast')).toHaveText('Это пример продавца: настоящих контактов у него нет');
	// Продавец — не магазин: в фильтр по магазинам не попадает
	await page.goto('/ru/category/qurilish');
	await expect(page.locator('#platform-chips button').first()).toBeVisible();
	await expect(page.locator('#platform-chips')).not.toContainText('Namuna');
});
