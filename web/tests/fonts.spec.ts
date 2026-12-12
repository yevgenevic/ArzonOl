import { expect, test } from './fixtures.ts';

/* Шрифты лежат у нас: страница не ходит ни на какие чужие адреса, а заголовки
   и текст набраны своими шрифтами, а не запасными системными */
test('fonts come from our own site and nothing else is requested', async ({ page }) => {
	const external: string[] = [];
	page.on('request', (r) => {
		if (!['127.0.0.1', 'localhost'].includes(new URL(r.url()).hostname)) external.push(r.url());
	});
	await page.goto('/ru');
	await page.evaluate(() => document.fonts.ready);
	const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight}`));
	expect(loaded).toContain('Golos Text 400');
	expect(loaded).toContain('Sofia Sans Extra Condensed 800');
	expect(external).toEqual([]);
	const csp = (await page.request.get('/ru')).headers()['content-security-policy'] ?? '';
	expect(csp).not.toContain('googleapis');
});
