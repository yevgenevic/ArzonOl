import { expect, test } from '@playwright/test';

const API = 'http://127.0.0.1:8100';
type P = { id: string; minPrice: number | null; offers: { price: number }[] };

test('guest pages carry the lowest price and no other price of any product', async ({ playwright, request }) => {
	const member = await playwright.request.newContext({ baseURL: API });
	const signup = await member.post('/api/auth/register', {
		headers: { origin: API },
		data: { email: `leak-${Date.now()}@example.com`, password: 'TestPassword123', name: 'Leak test' }
	});
	expect(signup.status()).toBe(200);
	const products: P[] = (await (await member.get('/api/products')).json()).products;
	expect(products.some((p) => p.offers.length > 1)).toBe(true);

	const open = new Set(products.map((p) => p.minPrice).filter((v): v is number => v !== null));
	const closed = [...new Set(products.flatMap((p) => p.offers.map((o) => o.price)))].filter((price) => !open.has(price));
	expect(closed.length).toBeGreaterThan(20);

	for (const path of ['/ru', '/uz', '/en', '/ru/category/mebel', '/ru/category/texnika', '/ru/category/qurilish', '/ru/search?q=divan']) {
		// Все числа страницы целиком — и из разметки, и из вложенных данных. Сравниваем
		// числа, а не подстроки: закрытая цена 890000 не должна «найтись» внутри 8900000
		const html = (await (await request.get(path)).text()).replace(/[\s\u00a0\u202f]/g, '');
		const numbers = new Set(html.match(/\d+/g) ?? []);
		for (const price of closed) expect(numbers.has(String(price)), `${path}: ${price}`).toBe(false);
		const shown = products.filter((p) => p.minPrice !== null && html.includes(`data-id="${p.id}"`));
		expect(shown.length, path).toBeGreaterThan(0);
		for (const p of shown) expect(numbers.has(String(p.minPrice)), `${path}: ${p.id}`).toBe(true);
	}
	await member.dispose();
});
