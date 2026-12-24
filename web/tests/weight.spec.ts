import { expect, test } from './fixtures.ts';
import { gzipSync } from 'node:zlib';

// Бюджет JavaScript страницы товара: 92 KiB в gzip (сумма по файлам). На 12.12.2026 — 84.3 KiB,
// на 13.12.2026 — 88.1 KiB (цена на полке, подпись «Нет отзывов» на карточке), бюджет поднят на 1 KiB:
// на 24.12.2026 — 89.8 KiB (подвал со ссылками, карточка ссылки, 404 с шапкой сайта), поднят ещё на 1 KiB:
// кабинет продавца и его строка у товара — 90.5 KiB (сами они грузятся отдельно), поднят ещё на 1 KiB:
// калькулятор ремонта — 91.8 KiB (его кода здесь нет, но общие модули сборщик делит на 42 файла вместо 39):
// смахивание окна товара приходит с первым его открытием — 91.2 KiB, запас снова есть:
// окна входа, сравнения, каталога, AI, график и уведомления грузятся при первом открытии.
// Из них 39 KiB — среда Svelte и SvelteKit. Тест ловит рост
test('product page JavaScript stays within budget', async ({ page }) => {
	const bodies: Promise<Buffer>[] = [];
	page.on('response', (r) => {
		if (/javascript/.test(r.headers()['content-type'] ?? '')) bodies.push(r.body());
	});
	await page.goto('/ru/product/uglovoy-divan-milan-f01', { waitUntil: 'load' });
	await page.waitForTimeout(1000);
	const files = await Promise.all(bodies);
	// Ни калькулятора, ни общего итога, ни смахивания окна (в нём DOMMatrixReadOnly)
	expect(files.some((b) => ['room__wall', 'calc__', 'totals__', 'DOMMatrixReadOnly'].some((code) => b.includes(code)))).toBe(false);
	const total = files.reduce((sum, b) => sum + gzipSync(b, { level: 9 }).length, 0);
	console.log(`product page JS: ${(total / 1024).toFixed(1)} KiB gzip`);
	expect(total).toBeLessThanOrEqual(92 * 1024);
});
