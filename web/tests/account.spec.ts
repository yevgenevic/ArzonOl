import type { Route } from '@playwright/test';
import { expect, test, type Page } from './fixtures.ts';
import { codeFor, signUp as signUpAs } from './mail.ts';

/* Сквозные сценарии вошедшего покупателя. База стенда свежая на каждый прогон;
   вход ограничен 20 попытками за 10 минут с адреса — регистраций здесь немного */
const PASSWORD = 'test12345';
const email = (tag: string) => `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;

/* Вход без формы: cookie сессии ложится в контекст страницы */
const signUp = (page: Page, tag: string) => signUpAs(page.request, tag, { password: PASSWORD });

/* Второй шаг регистрации в окне: код из письма */
async function confirmMail(page: Page, mail: string) {
	await expect(page.locator('#mail-code')).toBeFocused();
	await page.fill('#mail-code', codeFor(mail));
	await page.locator('#mail-submit').click();
}

const card = (page: Page, id: string) => page.locator(`.card[data-id=${id}]`).first();

test('signing up in the window unlocks prices once and the gate is gone', async ({ page }) => {
	await page.goto('/ru/product/uglovoy-divan-milan-f01');
	await expect(page.locator('.offers-gate')).toBeVisible();
	await page.locator('.offers-gate [data-auth=register]').click();
	await expect(page.locator('#auth-modal')).toHaveClass(/is-open/);
	await expect(page.locator('#auth-title')).toHaveText('Регистрация');
	await page.fill('#auth-name', 'Алишер');
	const mail = email('form');
	await page.fill('#auth-email', mail);
	await page.fill('#auth-password', PASSWORD);
	await page.locator('#auth-submit').click();
	await confirmMail(page, mail);
	await expect(page.locator('#auth-modal')).toBeHidden();
	await expect(page.locator('.offers-gate')).toHaveCount(0);
	const best = page.locator('#sheet-offers .offer-row--best');
	await expect(best).toHaveCount(1);
	// Лучшая цена отмечена бирюзовым, а не жёлтым с чёрной рамкой из старого вида
	await expect(best).toHaveCSS('border-top-color', 'rgb(0, 113, 122)');
	await expect(best.locator('.offer-row__best-badge')).toHaveCSS('background-color', 'rgb(0, 113, 122)');
	await expect(page.locator('#sheet-chart-box')).toBeVisible();
	await expect(page.locator('#toast')).toContainText('Цены открыты');
	await expect(page.locator('#user-menu-btn')).toContainText('Алишер');
	// Анимация открытия — только в момент входа
	await page.reload();
	await expect(page.locator('#sheet-offers .offer-row--best')).toHaveCount(1);
	expect(await page.evaluate(() => document.documentElement.classList.contains('is-unlocking'))).toBe(false);
});

test('wrong password shows a translated error in the form', async ({ page }) => {
	await page.goto('/uz');
	await page.locator('#auth-actions [data-auth=login]').click();
	await page.fill('#auth-email', 'nobody@example.com');
	await page.fill('#auth-password', 'wrongpass');
	await page.locator('#auth-submit').click();
	await expect(page.locator('#auth-error')).toBeVisible();
	await expect(page.locator('#auth-error')).not.toContainText('Неверный');
	await expect(page.locator('#auth-modal')).toHaveClass(/is-open/);
	// Вкладки переключают режим, почта остаётся
	await page.locator('#tab-auth-register').click();
	await expect(page.locator('#auth-email')).toHaveValue('nobody@example.com');
	await expect(page.locator('#auth-name-row')).not.toHaveClass(/is-collapsed/);
});

test('member sees full tags; logout leaves no prices behind', async ({ page }) => {
	await signUp(page, 'tags');
	await page.goto('/ru');
	const member = card(page, 'f01').locator('.tag--member');
	await expect(member.locator('.tag__shop.has-logo img').first()).toBeVisible();
	// Первым стоит магазин, который назван самым дешёвым
	await expect(member.locator('.tag__shop').first()).toHaveAttribute('title', (await member.locator('.tag__legend b').textContent()) ?? '');
	await expect(card(page, 'f01').locator('.tag__legend b')).not.toBeEmpty();
	await expect(page.locator('#sort-select option[value=savingsDesc]')).toBeEnabled();
	// Плашки цены в ряду одной высоты и на одной линии, какой бы длины ни были подписи
	const uneven = await page.locator('.scroller__track').evaluateAll((tracks) =>
		tracks.map((track) => {
			const boxes = [...track.querySelectorAll('.tag')].map((tag) => tag.getBoundingClientRect());
			const spread = (values: number[]) => Math.max(...values) - Math.min(...values);
			return Math.round(spread(boxes.map((b) => b.top)) + spread(boxes.map((b) => b.bottom)));
		})
	);
	expect(uneven.length).toBeGreaterThan(0);
	expect(uneven.every((px) => px === 0), uneven.join()).toBe(true);
	// В окне товара левая колонка кончается там же, где кнопки справа: без пустого места
	await card(page, 'f01').locator('.card__open').click();
	await expect(page.locator('#sheet-chart')).toBeVisible();
	await expect
		.poll(() =>
			page.evaluate(() => {
				const bottom = (s: string) => document.querySelector(s)!.getBoundingClientRect().bottom;
				return Math.round(Math.abs(bottom('#sheet-chart-box') - bottom('#sheet .sheet__actions')));
			})
		)
		.toBeLessThanOrEqual(1);
	await page.goto('/ru/cabinet');
	await page.locator('#tab-settings').click();
	await page.locator('#cab-logout-btn').click();
	await expect(page).toHaveURL(/\/ru$/);
	await expect(page.locator('#toast')).toContainText('Вы вышли');
	await expect(card(page, 'f01').locator('.tag--guest')).toBeVisible();
	await expect(page.locator('.tag--member')).toHaveCount(0);
	// Перезагрузка тоже гостевая
	await page.reload();
	await expect(page.locator('.tag--member')).toHaveCount(0);
});

test('guest heart opens sign-up; member heart tracks and the counters follow', async ({ page }) => {
	await page.goto('/ru');
	await card(page, 'f01').locator('.fav').click();
	await expect(page.locator('#auth-modal')).toHaveClass(/is-open/);
	await page.keyboard.press('Escape');
	await expect(page.locator('#auth-modal')).toBeHidden();

	await signUp(page, 'fav');
	await page.reload();
	await expect(page.locator('#user-menu-btn')).toBeVisible();
	await card(page, 'f01').locator('.fav').click();
	await expect(card(page, 'f01').locator('.fav')).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('#badge-fav')).toHaveText('1');
	// Переход — когда сервер принял отметку: иначе запрос оборвётся вместе со страницей
	await expect.poll(async () => (await (await page.request.get('/api/tracked')).json()).tracked.length).toBe(1);
	await page.goto('/ru/favorites');
	await expect(page.locator('#results-grid .card')).toHaveCount(1);
	// Очистка — в два нажатия
	await page.locator('#results-clear').click();
	await expect(page.locator('#results-clear')).toContainText('(1)');
	await page.locator('#results-clear').click();
	await expect(page.locator('#results-grid .card')).toHaveCount(0);
	await expect(page.locator('#badge-fav')).toBeHidden();
	await page.reload();
	await expect(page.locator('#results-grid .card')).toHaveCount(0);
});

test('price alert over the product window adds a tracked row in the cabinet', async ({ page }) => {
	const email = await signUp(page, 'alert');
	await page.goto('/ru');
	await card(page, 'f01').locator('.card__open').click();
	await page.locator('#sheet-alert-btn').click();
	await expect(page.locator('#alert-modal')).toHaveClass(/is-open/);
	const target = Number(await page.locator('#alert-target-price').inputValue());
	expect(target).toBeGreaterThan(0);
	// Письмо уходит на почту аккаунта: другой контакт не спрашиваем
	await expect(page.locator('#alert-form input')).toHaveCount(2);
	await expect(page.getByLabel(`Прислать письмо на ${email}`)).toBeChecked();
	await expect(page.locator('#alert-modal')).not.toContainText(/telegram/i);
	const now = Number((await page.locator('#alert-now').textContent())!.replace(/\D/g, ''));
	expect(now).toBeGreaterThan(target);
	await page.locator('#alert-form button[type=submit]').click();
	await expect(page.locator('#alert-modal')).toBeHidden();
	await expect(page.locator('#toast')).toContainText('пришлём письмо');
	// Цена не ниже нынешней — цель достигнута сразу, ждать нечего
	await page.locator('#sheet-alert-btn').click();
	await page.fill('#alert-target-price', String(now));
	await page.locator('#alert-form button[type=submit]').click();
	await expect(page.locator('#toast')).toContainText('уже стоит столько');
	// Окно товара под подпиской осталось открытым; Esc закрывает его, а не два окна сразу
	await expect(page.locator('#overlay')).toHaveClass(/is-open/);
	await page.keyboard.press('Escape');
	await expect(page.locator('#overlay')).toBeHidden();
	// Обещанное окном: сработавшая цена видна на главной и в кабинете
	await expect(page.locator('#notifications .notif__item')).toHaveCount(1);
	await page.goto('/ru/cabinet');
	await expect(page.locator('.cab-row')).toHaveCount(1);
	await expect(page.locator('.cab-row')).toContainText('цель достигнута');
	await expect(page.locator('#cabinet-count')).toHaveText('1');
	await page.locator('.cab-row__del').click();
	await expect(page.locator('.cab-row')).toHaveCount(0);
	await expect(page.locator('#track-hints .track-empty')).toBeVisible();
});

test('price letters follow one choice in the tracking window and in the cabinet', async ({ page }) => {
	await signUp(page, 'letters');
	const saved = async () => (await (await page.request.get('/api/auth/me')).json()).user.priceLetters;
	await page.goto('/ru/product/f01');
	await page.locator('#sheet-alert-btn').click();
	await page.locator('#alert-letters').uncheck();
	await page.locator('#alert-form button[type=submit]').click();
	await expect(page.locator('#toast')).toContainText('вы увидите это на сайте');
	expect(await saved()).toBe(false);
	// Отказ помнится: галочка не возвращается сама
	await page.locator('#sheet-alert-btn').click();
	await expect(page.locator('#alert-letters')).not.toBeChecked();
	await page.goto('/ru/cabinet');
	const box = page.getByLabel('Присылать письмо, когда товар подешевеет');
	await expect(box).not.toBeChecked();
	await box.check();
	await expect(page.locator('#toast')).toContainText('Письма о ценах включены');
	expect(await saved()).toBe(true);
	// Сервер отказал — переключатель показывает правду
	await page.route('**/api/profile/letters', (route) => route.fulfill({ status: 500, body: '{}' }));
	await box.click();
	await expect(page.locator('#toast')).not.toContainText('Письма о ценах');
	await expect(box).toBeChecked();
	expect(await saved()).toBe(true);
});

test('empty lists offer something to track, and a heart there fills them at once', async ({ page }) => {
	// Гостю история цен закрыта: популярное, вход и ни одного процента
	await page.goto('/ru/favorites');
	await expect(page.locator('#track-picks .card')).toHaveCount(4);
	await expect(page.locator('#track-picks-title')).toHaveText('Популярные товары');
	await expect(page.locator('#track-hints')).not.toContainText('%');
	await expect(page.locator('#controls-bar')).toBeHidden();
	await page.locator('.track-empty [data-auth]').click();
	await expect(page.locator('#auth-modal')).toHaveClass(/is-open/);

	await signUp(page, 'hints');
	await page.goto('/ru/cabinet');
	await expect(page.locator('.track-empty')).toBeVisible();
	const picks = page.locator('#track-picks .card');
	await expect(picks).toHaveCount(4);
	for (const text of await picks.locator('.tag__gap').allTextContents()) expect(text).toMatch(/^−\d+% за 5 месяцев$/);
	await picks.first().locator('.fav').click();
	await expect(page.locator('.cab-row')).toHaveCount(1);
	await expect(page.locator('.cab-row__trend')).toHaveText(/^−\d+% за 5 месяцев$/);
	await expect(page.locator('#cabinet-count')).toHaveText('1');
	// Карточка не исчезает из-под пальца, а заголовок не прилипает к списку
	await expect(picks.first().locator('.fav')).toHaveAttribute('aria-pressed', 'true');
	const row = (await page.locator('.cab-row').boundingBox())!;
	expect((await page.locator('#track-picks-title').boundingBox())!.y - row.y - row.height).toBeGreaterThanOrEqual(24);

	// Своя цена, заданная прямо из кабинета, сразу видна в строке
	await page.locator('.cab-row__open').click();
	await page.locator('#sheet-alert-btn').click();
	await page.locator('#alert-form button[type=submit]').click();
	await expect(page.locator('.cab-row__goal')).toContainText('цель');
	await page.goto('/ru/favorites');
	await expect(page.locator('#results-grid .card')).toHaveCount(1);
	await expect(page.locator('#results-grid .tag__gap')).toHaveText(/^−\d+% за 5 месяцев$/);
	await expect(page.locator('.track-empty')).toHaveCount(0);
});

test('compare takes four products, refuses the fifth and shows the table', async ({ page }) => {
	await page.goto('/ru/category/mebel');
	const ids = await page.locator('#results-grid .card').evaluateAll((els) => els.slice(0, 5).map((el) => (el as HTMLElement).dataset.id!));
	for (const id of ids) {
		await card(page, id).locator('.card__open').click();
		await page.locator('#sheet-compare').click();
		await page.keyboard.press('Escape');
		await expect(page.locator('#overlay')).toBeHidden();
	}
	await expect(page.locator('#toast')).toContainText('до 4');
	await expect(page.locator('#badge-compare')).toHaveText('4');
	await page.locator('.topnav [data-open-compare]').click();
	await expect(page.locator('#drawer')).toHaveClass(/is-open/);
	await expect(page.locator('#compare-list .compare-item')).toHaveCount(4);
	await page.locator('#compare-list [data-del-compare]').first().click();
	await expect(page.locator('#compare-list .compare-item')).toHaveCount(3);
	await page.locator('#open-compare-modal').click();
	await expect(page.locator('#compare-modal')).toHaveClass(/is-open/);
	await expect(page.locator('#drawer')).not.toHaveClass(/is-open/);
	await expect(page.locator('.matrix-product-card')).toHaveCount(3);
	// Гостю цены в таблице закрыты
	await expect(page.locator('.matrix-val-price').first()).toHaveText(/./);
	await page.keyboard.press('Escape');
	await expect(page.locator('#compare-modal')).toBeHidden();
});

/* Ответ сервера приходит с задержкой: нажать успевают раньше */
const slow = (page: Page, url: string, ms: number) =>
	page.route(url, async (route) => {
		if (route.request().method() === 'GET') await new Promise((done) => setTimeout(done, ms));
		await route.continue();
	});

/* Чужой обработчик ухода (счётчик, расширение) срабатывает раньше нашего */
const otherLeaveHandler = (page: Page) => page.addInitScript(() => addEventListener('pagehide', () => {}));

test('clicks made before the server answers are kept', async ({ page }) => {
	await otherLeaveHandler(page);
	await signUp(page, 'early');
	const saved = async (what: 'compare' | 'tracked') => (await (await page.request.get(`/api/${what}`)).json())[what].map((x: string | { product_id: string }) => (typeof x === 'string' ? x : x.product_id)).sort();
	await page.request.put('/api/compare', { data: ['f02'] });

	// Цены уже видны, а кто вошёл, ещё не известно
	await slow(page, '**/api/auth/me', 1500);
	await page.goto('/ru/product/uglovoy-divan-milan-f01');
	await expect(page.locator('#sheet-chart-box')).toBeVisible();
	await expect(page.locator('#user-menu-btn')).toHaveCount(0);
	await page.locator('#sheet-compare').click();
	await page.locator('#sheet-fav').click();
	await expect(page.locator('#auth-modal')).toHaveCount(0);
	await expect(page.locator('#user-menu-btn')).toBeVisible();
	await expect.poll(() => saved('compare')).toEqual(['f01', 'f02']);
	await expect.poll(() => saved('tracked')).toEqual(['f01']);
	await expect(page.locator('#sheet-compare')).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('#sheet-fav')).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('#badge-compare')).toHaveText('2');
	await page.unroute('**/api/auth/me');

	// Человек известен, а его списки ещё в пути
	await slow(page, '**/api/compare', 1500);
	await slow(page, '**/api/tracked', 1500);
	await page.reload();
	await expect(page.locator('#user-menu-btn')).toBeVisible();
	await page.locator('#sheet-compare').click();
	await page.locator('#sheet-fav').click();
	await page.waitForTimeout(2200);
	await expect.poll(() => saved('compare')).toEqual(['f02']);
	await expect.poll(() => saved('tracked')).toEqual([]);
	await expect(page.locator('#sheet-compare')).toHaveAttribute('aria-pressed', 'false');
	await expect(page.locator('#sheet-fav')).toHaveAttribute('aria-pressed', 'false');

	// Страницу закрыли раньше, чем нажатое сохранилось
	await page.unroute('**/api/compare');
	await page.unroute('**/api/tracked');
	await page.route('**/api/compare', stuck);
	await page.route('**/api/tracked', stuck);
	await page.locator('#sheet-compare').click();
	await page.locator('#sheet-fav').click();
	expect(await saved('compare')).toEqual(['f02']);
	expect(await saved('tracked')).toEqual([]);
	await leave(page, '**/api/compare', '**/api/tracked');
	await page.goto('/ru/product/uglovoy-divan-milan-f01');
	await expect.poll(() => saved('compare')).toEqual(['f01', 'f02']);
	await expect.poll(() => saved('tracked')).toEqual(['f01']);
	await expect(page.locator('#sheet-compare')).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('#sheet-fav')).toHaveAttribute('aria-pressed', 'true');
	// Подтверждённое больше не ждёт отправки
	await expect.poll(() => page.evaluate(() => localStorage.getItem('arzonol:unsaved'))).toBe('[[],[]]');

	// Кнопка входа в эти мгновения ведёт в кабинет, а не просит войти ещё раз
	await slow(page, '**/api/auth/me', 1500);
	await page.reload();
	await page.locator('#auth-actions [data-auth=login]').click();
	await expect(page.locator('#cabinet-name')).toHaveText('Тест');
	await expect(page.locator('#auth-modal')).toHaveCount(0);
});

test('clearing the list on a slow line is final', async ({ page }) => {
	await otherLeaveHandler(page);
	await signUp(page, 'clear');
	const saved = async () => (await (await page.request.get('/api/tracked')).json()).tracked.length;
	const cards = page.locator('#results-grid .card');
	const fill = async () => {
		for (const id of ['f01', 'f02']) await page.request.post('/api/tracked', { data: { product_id: id } });
		await page.goto('/ru/favorites');
		await expect(cards).toHaveCount(2);
		await expect(page.locator('#user-menu-btn')).toBeVisible();
	};
	const clear = async () => {
		await page.locator('#results-clear').click();
		await page.locator('#results-clear').click();
		await expect(cards).toHaveCount(0);
	};
	await fill();

	// Список уже на экране, а кто вошёл, ещё не известно; потом — известно, но списки в пути
	for (const url of ['**/api/auth/me', '**/api/tracked']) {
		await slow(page, url, 1500);
		await page.reload();
		await expect(cards).toHaveCount(2);
		if (url.endsWith('tracked')) await expect(page.locator('#user-menu-btn')).toBeVisible();
		await clear();
		await page.waitForTimeout(2200);
		await expect(cards).toHaveCount(0);
		await expect(page.locator('#badge-fav')).toBeHidden();
		await expect.poll(saved).toBe(0);
		await page.unroute(url);
		await fill();
	}

	// Страницу закрыли раньше, чем удаление ушло: его доделает следующая
	await page.route('**/api/tracked/*', stuck);
	await clear();
	expect(await saved()).toBe(2);
	await leave(page, '**/api/tracked/*');
	await page.goto('/ru/favorites');
	await expect.poll(saved).toBe(0);
	await expect(cards).toHaveCount(0);
	await fill();

	// Сервер отказал: список возвращается, и об этом сказано
	await page.route('**/api/tracked/*', (route) => route.fulfill({ status: 500, body: '{}' }));
	await page.locator('#results-clear').click();
	await page.locator('#results-clear').click();
	await expect(page.locator('#toast')).toContainText('Не удалось сохранить');
	await expect(cards).toHaveCount(2);
	expect(await saved()).toBe(2);
});

test('a row removed in the cabinet is gone even if the page is left at once', async ({ page }) => {
	await otherLeaveHandler(page);
	await signUp(page, 'row');
	for (const id of ['f01', 'f02']) await page.request.post('/api/tracked', { data: { product_id: id } });
	await page.goto('/ru/cabinet');
	await expect(page.locator('.cab-row')).toHaveCount(2);
	await page.route('**/api/tracked/*', stuck);
	await page.locator('[data-untrack=f01]').click();
	await expect(page.locator('#badge-fav')).toHaveText('1');
	await leave(page, '**/api/tracked/*');
	await page.goto('/ru/cabinet');
	await expect(page.locator('.cab-row')).toHaveCount(1);
	await expect.poll(async () => (await (await page.request.get('/api/tracked')).json()).tracked.map((r: { product_id: string }) => r.product_id)).toEqual(['f02']);
});

test('an expired session gives the early heart back and says so', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('arzonol:member', '1'));
	await slow(page, '**/api/products', 1500);
	await page.goto('/ru');
	await card(page, 'f01').locator('.fav').click();
	await expect(card(page, 'f01').locator('.fav')).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('#toast')).toContainText('Не удалось сохранить');
	await expect(card(page, 'f01').locator('.fav')).toHaveAttribute('aria-pressed', 'false');
	await card(page, 'f01').locator('.fav').click();
	await expect(page.locator('#auth-modal')).toHaveClass(/is-open/);
});

/* Сохранение не доходит до сервера: страницу закрывают раньше. Сначала уходим:
   снятый перехват сам отпустил бы ждущие запросы */
const stuck = (route: Route) => (route.request().method() === 'GET' ? route.continue() : undefined);
async function leave(page: Page, ...urls: string[]) {
	await page.goto('about:blank');
	for (const url of urls) await page.unroute(url);
}

test('signing up on a slow line keeps the prices open and the guest picks', async ({ page }) => {
	await otherLeaveHandler(page);
	const compared = async () => (await (await page.request.get('/api/compare')).json()).compare;
	await page.goto('/ru/product/uglovoy-divan-milan-f01');
	await page.locator('#sheet-compare').click();
	await expect(page.locator('#badge-compare')).toHaveText('1');

	// Ответ гостю приходит, когда человек уже вошёл
	let release = () => {};
	const held = new Promise<void>((done) => (release = done));
	let first = true;
	await page.route('**/api/products', async (route) => {
		if (!first) return route.continue();
		first = false;
		const response = await route.fetch();
		await held;
		await route.fulfill({ response });
	});
	await page.route('**/api/compare', stuck);
	await page.reload();
	await page.locator('.offers-gate [data-auth=register]').click();
	await page.fill('#auth-name', 'Гость');
	const mail = email('slow-line');
	await page.fill('#auth-email', mail);
	await page.fill('#auth-password', PASSWORD);
	await page.locator('#auth-submit').click();
	await confirmMail(page, mail);
	await expect(page.locator('#auth-modal')).toBeHidden();
	await expect(page.locator('#sheet-chart-box')).toBeVisible();
	const late = page.waitForResponse('**/api/products');
	release();
	await late;
	await page.waitForTimeout(500);
	await expect(page.locator('.offers-gate')).toHaveCount(0);
	await expect(page.locator('#sheet-chart-box')).toBeVisible();
	await expect(page.locator('#badge-compare')).toHaveText('1');

	// Ушли раньше, чем сравнение сохранилось: сохранит следующая страница
	expect(await compared()).toEqual([]);
	await leave(page, '**/api/compare');
	await page.goto('/ru');
	await expect.poll(compared).toEqual(['f01']);
	await expect(page.locator('#badge-compare')).toHaveText('1');
});

test('member compare is stored on the server and rolls back on a network error', async ({ page }) => {
	await signUp(page, 'compare');
	await page.goto('/ru');
	await card(page, 'f01').locator('.card__open').click();
	// У вошедшего главная кнопка — покупка, сравнение — значок с состоянием
	await page.locator('#sheet-compare').click();
	await expect(page.locator('#sheet-compare')).toHaveAttribute('aria-pressed', 'true');
	await expect.poll(async () => (await (await page.request.get('/api/compare')).json()).compare).toEqual(['f01']);

	await page.route('**/api/compare', (route) => (route.request().method() === 'PUT' ? route.abort() : route.continue()));
	await page.locator('#sheet-compare').click();
	await expect(page.locator('#toast')).toContainText('Не удалось сохранить');
	await expect(page.locator('#sheet-compare')).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('#badge-compare')).toHaveText('1');
});

test('tracking rolls back when the server refuses', async ({ page }) => {
	await signUp(page, 'rollback');
	await page.goto('/ru');
	await expect(page.locator('#user-menu-btn')).toBeVisible();
	await page.route('**/api/tracked', (route) => (route.request().method() === 'POST' ? route.fulfill({ status: 500, body: '{}' }) : route.continue()));
	await card(page, 'f01').locator('.fav').click();
	await expect(page.locator('#toast')).toContainText('Не удалось сохранить');
	await expect(card(page, 'f01').locator('.fav')).toHaveAttribute('aria-pressed', 'false');
});

test('garbage in storage does not break the page', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await page.addInitScript(() => {
		localStorage.setItem('arzonol:favorites', '{"x":1}');
		localStorage.setItem('arzonol:compare', '[1,null,"f01",{"a":2}]');
		localStorage.setItem('arzonol:notif-dismissed', 'not json');
		localStorage.setItem('arzonol:member', '1');
	});
	await page.goto('/ru');
	await expect(page.locator('#badge-compare')).toHaveText('1');
	await expect(page.locator('#badge-fav')).toBeHidden();
	// Признак входа устарел: сессии нет — страница гостевая, приглашение войти вернулось
	await page.goto('/ru/product/uglovoy-divan-milan-f01');
	await expect(page.locator('.offers-gate')).toBeVisible();
	expect(errors).toEqual([]);
});

test('guest html and data carry no member prices even for a signed-in browser', async ({ page }) => {
	await signUp(page, 'leak');
	const response = await page.request.get('/ru/product/uglovoy-divan-milan-f01');
	const html = await response.text();
	expect(html).not.toContain('"offers":[{');
	expect(html).not.toContain('offer-row--best');
});

test('cabinet: guest is sent to sign in; member edits profile and sees activity', async ({ page }) => {
	await page.goto('/ru/cabinet');
	await expect(page).toHaveURL(/\/ru$/);
	await expect(page.locator('#auth-modal')).toHaveClass(/is-open/);
	await expect(page.locator('#auth-title')).toHaveText('Вход в ArzonOL');
	await page.keyboard.press('Escape');

	await signUp(page, 'cabinet');
	await page.goto('/ru/cabinet');
	await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
	await page.locator('#tab-settings').click();
	await page.fill('#prof-name', 'Новое имя');
	await page.locator('#profile-form button[type=submit]').click();
	await expect(page.locator('#profile-msg')).toHaveText('Сохранено');
	await expect(page.locator('#cabinet-name')).toHaveText('Новое имя');
	await expect(page.locator('#user-menu-btn')).toContainText('Новое имя');
	await page.fill('#pw-current', 'wrong-password');
	await page.fill('#pw-new', 'another123');
	await page.locator('#password-form button[type=submit]').click();
	await expect(page.locator('#password-msg')).toHaveText('Текущий пароль указан неверно');
	// Вкладки — стрелками
	await page.locator('#tab-settings').focus();
	await page.keyboard.press('ArrowLeft');
	await expect(page.locator('#tab-tracked')).toBeFocused();
	await expect(page.locator('#pane-tracked')).toBeVisible();
});

test('cabinet: prices come first, then views and searches; signing out is in settings', async ({ page }) => {
	await signUp(page, 'order');
	const { products } = (await (await page.request.get('/api/products')).json()) as { products: { id: string; minPrice: number }[] };
	const post = (url: string, data: object) => page.request.post(url, { data });
	await post('/api/tracked', { product_id: 'f01', target_price: 1000 });
	for (const id of ['q03', 't04']) await post(`/api/analytics/view/${id}`, {});
	for (const query of ['Диван', 'ламинат', 'диван', 'ламинат']) await post('/api/analytics/search', { query });

	for (const [width, height] of [[1440, 900], [393, 852], [320, 640]]) {
		await page.setViewportSize({ width, height });
		await page.goto('/ru/cabinet');
		const parts = ['.cab-row', '#cabinet-viewed', '#cabinet-searches', '#track-picks'];
		for (const part of parts) await expect(page.locator(part).first()).toBeVisible();
		const tops = await page.evaluate((list) => list.map((part) => document.querySelector(part)!.getBoundingClientRect().top + scrollY), parts);
		expect(tops, `${width}px`).toEqual([...tops].sort((a, b) => a - b));
		expect(tops[0], `${width}px`).toBeLessThan(330); // цены видны сразу, без прокрутки
		expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
	}

	// Просмотренное — с ценой; один запрос, набранный дважды, стоит один раз
	const viewed = page.locator('#cabinet-viewed [data-viewed]');
	await expect(viewed).toHaveCount(2);
	const price = products.find((p) => p.id === 't04')!.minPrice;
	expect((await page.locator('[data-viewed=t04] b').innerText()).replace(/\D/g, '')).toBe(String(price));
	expect((await page.locator('#cabinet-searches button').allInnerTexts()).map((q) => q.toLowerCase()).sort()).toEqual(['диван', 'ламинат']);

	await expect(page.locator('#cab-logout-btn')).toBeHidden();
	await page.locator('#tab-settings').click();
	await expect(page.locator('#cab-logout-btn')).toBeVisible();
	await page.locator('#tab-tracked').click();
	await page.locator('[data-viewed=t04]').click();
	await expect(page.locator('#overlay')).toHaveClass(/is-open/);
	await page.keyboard.press('Escape');
	await page.locator('#cabinet-searches button', { hasText: 'ламинат' }).click();
	await expect(page).toHaveURL(/\/ru\/search\?q=/);
});

test('cabinet: without the history the prices still work', async ({ page }) => {
	await signUp(page, 'nohistory');
	await page.request.post('/api/tracked', { data: { product_id: 'f01', target_price: 1000 } });
	await page.route('**/api/profile/activity', (route) => route.fulfill({ status: 500, body: '{}' }));
	await page.goto('/ru/cabinet');
	await expect(page.locator('.cab-row')).toHaveCount(1);
	await expect(page.locator('#track-picks .card').first()).toBeVisible();
	await expect(page.locator('.cab-recent')).toHaveCount(0);
});
