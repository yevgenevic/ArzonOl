import { expect, test } from '@playwright/test';
import { gzipSync } from 'node:zlib';

// Бюджет JavaScript страницы товара: 100 KiB в gzip (сумма по файлам). На 12.12.2026
// после этапа 4 (AI: помощник, разбор, вердикт, комплект) — 95.3 KiB; тест ловит дальнейший рост
test('product page JavaScript stays within budget', async ({ page }) => {
	const bodies: Promise<Buffer>[] = [];
	page.on('response', (r) => {
		if (/javascript/.test(r.headers()['content-type'] ?? '')) bodies.push(r.body());
	});
	await page.goto('/ru/product/uglovoy-divan-milan-f01', { waitUntil: 'load' });
	await page.waitForTimeout(1000);
	const total = (await Promise.all(bodies)).reduce((sum, b) => sum + gzipSync(b, { level: 9 }).length, 0);
	console.log(`product page JS: ${(total / 1024).toFixed(1)} KiB gzip`);
	expect(total).toBeLessThanOrEqual(100 * 1024);
});
