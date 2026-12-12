import { expect, test } from '@playwright/test';

test('page loads shared styles under the CSP', async ({ page }) => {
	const violations: string[] = [];
	page.on('console', (message) => {
		if (/content security policy/i.test(message.text())) violations.push(message.text());
	});
	const response = await page.goto('/');
	expect(response!.status()).toBe(200);
	const csp = response!.headers()['content-security-policy'];
	expect(csp).toContain("script-src 'self'");
	expect(csp).not.toMatch(/script-src[^;]*unsafe-inline/);
	expect(csp).toContain("frame-ancestors 'none'");
	// общий файл стилей старой витрины применился: он задаёт переменную цвета
	expect(await page.evaluate(() =>
		getComputedStyle(document.documentElement).getPropertyValue('--ease-out').trim()
	)).toBe('cubic-bezier(0.23, 1, 0.32, 1)');
	// правило из app.css: значки 20×20
	expect(await page.evaluate(() => {
		const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		document.body.append(svg);
		return getComputedStyle(svg).width;
	})).toBe('20px');
	// атрибут style не заблокирован политикой: витрина им пользуется (`style="--shop:…"`)
	expect(await page.evaluate(() => {
		const probe = document.createElement('div');
		probe.setAttribute('style', 'width: 7px');
		document.body.append(probe);
		return getComputedStyle(probe).width;
	})).toBe('7px');
	expect(violations).toEqual([]);
});
