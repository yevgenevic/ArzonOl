import { expect, test, type Page } from '@playwright/test';

/* Переход в магазин — заработок сайта: ссылки идут через /api/go, главная
   кнопка окна товара ведёт в самый дешёвый магазин. Демо-каталог ссылок не
   имеет, поэтому ответ API подменяется настоящими адресами */
async function signUp(page: Page) {
	const r = await page.request.post('/api/auth/register', {
		data: { email: `go-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`, password: 'test12345', name: 'Тест', lang: 'ru', region: 'tashkent' }
	});
	expect(r.status()).toBe(200);
}

async function realLinks(page: Page) {
	await page.route('**/api/products', async (route) => {
		const response = await route.fetch();
		const body = await response.json();
		for (const p of body.products) for (const o of p.offers ?? []) o.url = `https://${o.platform}.example/item/${p.id}`;
		await route.fulfill({ response, json: body });
	});
}

test('member: buy button leads to the cheapest shop through the click counter', async ({ page }) => {
	await signUp(page);
	await realLinks(page);
	await page.goto('/ru/product/uglovoy-divan-milan-f01');
	const buy = page.locator('#sheet-buy');
	await expect(buy).toBeVisible();
	await expect(buy.locator('.sheet__buy-shop')).toHaveText('Купить в Uzum Market');
	expect((await buy.textContent())?.replace(/\D/g, '')).toBe('8900000');
	await expect(buy).toHaveAttribute('href', '/api/go/f01/uzum?src=buy');
	await expect(buy).toHaveAttribute('rel', 'sponsored nofollow noopener');
	await expect(buy).toHaveAttribute('target', '_blank');
	// Сравнение рядом — значок с подписью для экранного диктора
	await expect(page.locator('#sheet-compare')).toHaveAttribute('aria-label', 'К сравнению');
	await page.locator('#sheet-compare').click();
	await expect(page.locator('#sheet-compare')).toHaveAttribute('aria-pressed', 'true');
	// Каждая строка магазина — тоже через счётчик; источник — страница товара
	const links = page.locator('#sheet-offers a.offer-row__btn');
	await expect(links.first()).toHaveAttribute('href', '/api/go/f01/uzum?src=page');
	expect(await links.evaluateAll((els) => els.every((a) => (a as HTMLAnchorElement).rel.includes('sponsored')))).toBe(true);
});

test('product window marks its links as coming from the window', async ({ page }) => {
	await signUp(page);
	await realLinks(page);
	await page.goto('/ru');
	await expect(page.locator('#user-menu-btn')).toBeVisible();
	await page.locator('.card[data-id=f01] .card__open').first().click();
	await expect(page.locator('#sheet-offers a.offer-row__btn').first()).toHaveAttribute('href', '/api/go/f01/uzum?src=sheet');
});

test('guests keep compare as the main button; demo catalog leads members to shop search', async ({ page }) => {
	await page.goto('/ru/product/uglovoy-divan-milan-f01');
	await expect(page.locator('#sheet-buy')).toHaveCount(0);
	await expect(page.locator('#sheet-compare-label')).toHaveText('К сравнению');
	await signUp(page);
	await page.reload();
	// Демо-предложения ведут на поиск в магазине; у недоступных магазинов остаётся заглушка
	await expect(page.locator('#sheet-buy')).toHaveAttribute('href', '/api/go/f01/uzum?src=buy');
	await expect(page.locator('#sheet-offers a.offer-row__btn')).toHaveCount(3);
	await expect(page.locator('#sheet-offers button.offer-row__btn')).toHaveCount(2); // ZoodMall — заглушка, Texnomart — нет в наличии
});
