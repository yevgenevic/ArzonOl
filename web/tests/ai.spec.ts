import { expect, test, type Page } from './fixtures.ts';

/* AI-функции. На стенде ключа AI нет: без подмены чат отвечает по каталогу,
   с подменой ответов API проверяется вывод */
const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });
const HOSTILE = '<img src=x onerror="window.__pwned=1"><b>жирный</b>';

async function signUp(page: Page) {
	const response = await page.request.post('/api/auth/register', {
		data: { email: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`, password: 'test12345', name: 'Тест', lang: 'ru', region: 'tashkent' }
	});
	expect(response.status()).toBe(200);
}

test('assistant without an AI key answers from the catalog and says so', async ({ page }) => {
	await page.goto('/uz');
	await page.locator('#ai-assistant-toggle').click();
	await expect(page.locator('#ai-assistant')).toHaveClass(/is-open/);
	await expect(page.locator('#ai-assistant-toggle')).toHaveAttribute('aria-expanded', 'true');
	await expect(page.locator('.ai-message--bot').first()).toContainText('Salom! Men ArzonOL maslahatchisiman.');
	await expect(page.locator('#ai-assistant-prompts button')).toHaveCount(4);
	await page.locator('#ai-assistant-prompts button', { hasText: 'Ko‘p sharhli' }).click();
	await expect(page.locator('.ai-message--user')).toHaveText('Eng ko‘p sharh yig‘gan tovar qaysi?');
	await expect(page.locator('.ai-message--bot').nth(1)).toContainText('Eng ko‘p sharh yig‘gan tovar');
	await expect(page.locator('.ai-message--error')).toHaveText('AI serveri javob bermadi — katalog ma’lumotlari asosida javob berdim.');
	// Очистка — снова одно приветствие
	await page.locator('#ai-assistant-reset').click();
	await expect(page.locator('#ai-assistant-messages > *')).toHaveCount(1);
	await page.keyboard.press('Escape');
	await expect(page.locator('#ai-assistant')).not.toHaveClass(/is-open/);
});

test('assistant knows the product of the page and gives a guest no prices', async ({ page }) => {
	await page.goto('/ru/product/uglovoy-divan-milan-f01');
	await page.locator('#ai-assistant-toggle').click();
	await expect(page.locator('#ai-assistant-context')).toBeVisible();
	await expect(page.locator('#ai-assistant-prompts button')).toHaveCount(3);
	const advice = page.locator('.ai-message--bot').nth(1);
	await expect(advice).toContainText('Войдите в аккаунт');
	await expect(advice).not.toContainText('сум');
	// На главной товара нет — и подсказки общие
	await page.keyboard.press('Escape');
	await page.goto('/ru');
	await page.locator('#ai-assistant-toggle').click();
	await expect(page.locator('#ai-assistant-context')).toBeHidden();
	await expect(page.locator('#ai-assistant-prompts button')).toHaveCount(4);
});

test('Esc closes the assistant before the product window under it', async ({ page }) => {
	await page.goto('/ru');
	await page.locator('#ai-assistant-toggle').click();
	await page.locator('.card .card__open').first().click();
	await expect(page.locator('#overlay')).toHaveClass(/is-open/);
	await expect(page.locator('#ai-assistant')).toHaveClass(/is-open/);
	await page.keyboard.press('Escape');
	await expect(page.locator('#ai-assistant')).not.toHaveClass(/is-open/);
	await expect(page.locator('#overlay')).toHaveClass(/is-open/);
	await page.keyboard.press('Escape');
	await expect(page.locator('#overlay')).toBeHidden();
});

test('model replies are shown as text, never as markup', async ({ page }) => {
	await page.route('**/api/ai/chat', (route) => route.fulfill(json({ reply: HOSTILE })));
	await page.goto('/ru');
	await page.locator('#ai-assistant-toggle').click();
	await page.fill('#ai-assistant-input', 'Где дешевле Samsung?');
	await page.keyboard.press('Enter');
	await expect(page.locator('.ai-message--bot').nth(1)).toHaveText(HOSTILE);
	await expect(page.locator('#ai-assistant-messages img, #ai-assistant-messages b')).toHaveCount(0);
	await expect(page.locator('.ai-message--error')).toHaveCount(0);
	expect(await page.evaluate(() => (window as { __pwned?: number }).__pwned)).toBeUndefined();
});

test('a slow model does not block the page and shows typing', async ({ page }) => {
	let release = () => {};
	await page.route('**/api/ai/chat', (route) => new Promise<void>((resolve) => (release = resolve)).then(() => route.fulfill(json({ reply: 'Готово' }))));
	await page.goto('/ru');
	await page.locator('#ai-assistant-toggle').click();
	await page.fill('#ai-assistant-input', 'mebel narx');
	await page.keyboard.press('Enter');
	await expect(page.locator('#ai-typing')).toBeVisible();
	await expect(page.locator('#ai-assistant-status')).toHaveText('печатает…');
	await expect(page.locator('.ai-assistant__send')).toBeDisabled();
	// Страница живёт: окно товара открывается и закрывается
	await page.keyboard.press('Escape');
	await page.locator('.card[data-id=f01] .card__open').first().click();
	await expect(page.locator('#overlay')).toHaveClass(/is-open/);
	await page.keyboard.press('Escape');
	await expect(page.locator('#overlay')).toBeHidden();
	release();
	// Пока страницу листали вниз к карточке, кнопка помощника ушла; прокрутка вверх её возвращает
	await page.mouse.wheel(0, -300);
	await page.locator('#ai-assistant-toggle').click();
	await expect(page.locator('.ai-message--bot').last()).toHaveText('Готово');
	await expect(page.locator('#ai-typing')).toHaveCount(0);
});

test('guest product review: summary as text, no price advisor request', async ({ page }) => {
	let advisorCalls = 0;
	await page.route('**/api/ai/price-advisor/**', (route) => (advisorCalls++, route.fulfill(json({}))));
	let reviewCalls = 0;
	await page.route('**/api/ai/reviews-summary/**', (route) => (reviewCalls++, route.fulfill(json({ rating: 4.6, pros: [HOSTILE, 'Удобный'], cons: ['Тяжёлый'], verdict: 'Хороший выбор' }))));
	await page.goto('/ru/product/uglovoy-divan-milan-f01');
	await expect(page.locator('#sheet-ai-panel')).toBeHidden();
	expect(reviewCalls).toBe(0); // грузится только по клику
	await page.locator('#sheet-ai-toggle').click();
	await expect(page.locator('#sheet-ai-toggle')).toHaveAttribute('aria-expanded', 'true');
	await expect(page.locator('.ai-reviews__item--pro')).toHaveCount(2);
	await expect(page.locator('.ai-reviews__item--pro').first()).toHaveText(HOSTILE);
	await expect(page.locator('#sheet-ai-reviews img')).toHaveCount(0);
	await expect(page.locator('.ai-reviews__verdict')).toContainText('Хороший выбор');
	await expect(page.locator('#sheet-ai-advisor')).toHaveCount(0);
	expect(advisorCalls).toBe(0);
	// Свернуть и раскрыть снова — из памяти, без нового запроса
	await page.locator('#sheet-ai-toggle').click();
	await expect(page.locator('#sheet-ai-panel')).toBeHidden();
	await page.locator('#sheet-ai-toggle').click();
	await expect(page.locator('.ai-reviews__item--con')).toHaveText('Тяжёлый');
	expect(reviewCalls).toBe(1);
});

test('AI failure hides the review block and leaves the page working', async ({ page }) => {
	await page.route('**/api/ai/reviews-summary/**', (route) => route.fulfill(json({ detail: 'AI not configured' }, 503)));
	await page.goto('/ru/product/uglovoy-divan-milan-f01');
	await page.locator('#sheet-ai-toggle').click();
	await expect(page.locator('#sheet-ai-reviews')).toHaveCount(0);
	await expect(page.locator('#sheet-compare')).toBeEnabled();
});

test('member price advisor suggests a target that fills the alert form', async ({ page }) => {
	await signUp(page);
	await page.route('**/api/ai/price-advisor/**', (route) => route.fulfill(json({ status: 'great_deal', badge: 'Отличная цена', advice: 'Берите сейчас', target_price: 7777000 })));
	await page.route('**/api/ai/reviews-summary/**', (route) => route.fulfill(json({ error: 'no' })));
	await page.goto('/ru');
	await expect(page.locator('#user-menu-btn')).toBeVisible();
	await page.locator('.card[data-id=f01] .card__open').first().click();
	await page.locator('#sheet-ai-toggle').click();
	await expect(page.locator('#sheet-ai-advisor')).toHaveClass(/is-great-deal/);
	await expect(page.locator('.ai-advisor__badge')).toHaveText('Отличная цена');
	await page.locator('.ai-advisor__action').click();
	await expect(page.locator('#alert-modal')).toHaveClass(/is-open/);
	await expect(page.locator('#alert-target-price')).toHaveValue('7777000');
});

test('compare verdict appears under the table; failure leaves only the table', async ({ page }) => {
	let body: { product_ids?: string[] } = {};
	await page.route('**/api/ai/compare-verdict', (route) => {
		body = route.request().postDataJSON();
		return route.fulfill(json({ key_differences: ['Размер', HOSTILE], recommendations: [{ product_id: 'f01', title: 'Диван', for_whom: 'Для семьи' }], best_value: 'Диван выгоднее' }));
	});
	await page.addInitScript(() => localStorage.setItem('arzonol:compare', '["f01","f02"]'));
	await page.goto('/ru');
	await page.locator('.topnav [data-open-compare]').click();
	await page.locator('#open-compare-modal').click();
	await expect(page.locator('.compare-ai__diff-item')).toHaveCount(2);
	await expect(page.locator('.compare-ai__diff-item').nth(1)).toHaveText(HOSTILE);
	await expect(page.locator('.compare-ai__best-text')).toHaveText('Диван выгоднее');
	expect(body.product_ids).toEqual(['f01', 'f02']);

	await page.unroute('**/api/ai/compare-verdict');
	await page.route('**/api/ai/compare-verdict', (route) => route.abort());
	await page.reload();
	await page.addInitScript(() => localStorage.setItem('arzonol:compare', '["f01","f03"]'));
	await page.reload();
	await page.locator('.topnav [data-open-compare]').click();
	await page.locator('#open-compare-modal').click();
	await expect(page.locator('.matrix-product-card')).toHaveCount(2);
	await expect(page.locator('.compare-modal__ai-verdict')).toHaveCount(0);
});

test('bundle builder: preset, guest prices hidden, items go to compare', async ({ page }) => {
	await page.route('**/api/ai/bundle-builder', async (route) => {
		const sent = route.request().postDataJSON();
		expect(sent.budget).toBe(12000000);
		await route.fulfill(json({
			bundle_title: 'Гостиная', rationale: HOSTILE, total_price: null, total_savings: null,
			items: [
				{ id: 'f01', brand: 'Milan', title: 'Диван', image: '/assets/img/logo.png', price: null, platform: null },
				{ id: 'f02', brand: 'B', title: 'Тумба', image: '/assets/img/logo.png', price: null, platform: null }
			]
		}));
	});
	await page.goto('/ru');
	await page.locator('#ai-assistant-toggle').click();
	await page.locator('#ai-bundle-trigger').click();
	await expect(page.locator('#ai-assistant')).not.toHaveClass(/is-open/);
	await expect(page.locator('#bundle-modal')).toHaveClass(/is-open/);
	await page.locator('.bundle-chip').nth(2).click();
	await expect(page.locator('#bundle-query-input')).toHaveValue('диван тумба телевизор стеллаж комод');
	await expect(page.locator('.bundle-product-card')).toHaveCount(2);
	await expect(page.locator('.bundle-results__rationale')).toContainText(HOSTILE);
	await expect(page.locator('.bundle-product-card__price').first()).toHaveText('Цены скрыты');
	await expect(page.locator('.bundle-summary-bar__total-val')).toHaveText('Цены скрыты');
	await page.locator('[data-bundle-add-compare]').click();
	await expect(page.locator('#bundle-modal')).toBeHidden();
	await expect(page.locator('#toast')).toContainText('Товары комплекта добавлены в сравнение');
	await expect(page.locator('#badge-compare')).toHaveText('2');
});
