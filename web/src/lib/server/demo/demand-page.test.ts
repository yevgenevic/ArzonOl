import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { demandPage } from './demand-page.ts';

/* Vercel собирает только папку web, поэтому код отчёта лежит в static/demand копией.
   Разошлись — скопировать заново из frontend/assets */
test.each([
	['admin-demand.js', 'js'],
	['admin-charts.js', 'js'],
	['admin.css', 'css']
])('%s is the same file as in the admin panel', (name, kind) => {
	expect(readFileSync(`static/demand/${name}`, 'utf8') === readFileSync(`../frontend/assets/${kind}/${name}`, 'utf8')).toBe(true);
});

test('the page has its language, closed indexing and every font file', async () => {
	const page = demandPage('uz', 'https://demo.test');
	const html = await page.text();
	expect(page.headers.get('content-security-policy')).toContain("script-src 'self'");
	expect(html).toContain('<html lang="uz">');
	expect(html).toContain('noindex');
	expect(html).toContain('https://demo.test/og/uz.jpg');
	expect(html).not.toContain('undefined');
	const data = html.match(/id="demand-data">(.*)<\/script>/)![1];
	expect(Object.keys(JSON.parse(data))).toEqual(['30', '90', '364']);
});
