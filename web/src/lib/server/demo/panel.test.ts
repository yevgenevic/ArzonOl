import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { LANGS } from '#lib/i18n/index.ts';
import { panelAnswer, sellerAnswer } from './panel.ts';
import { panelHtml, panelPage } from './panel-page.ts';

/* Vercel собирает только папку web, поэтому админка для демо лежит здесь копией.
   Разошлись — скопировать заново из frontend/ */
test.each([
	['src/lib/server/demo/admin.html', 'admin.html'],
	['static/assets/js/api.js', 'assets/js/api.js'],
	['static/assets/js/admin.js', 'assets/js/admin.js'],
	['static/assets/js/admin-demand.js', 'assets/js/admin-demand.js'],
	['static/assets/js/admin-sellers.js', 'assets/js/admin-sellers.js'],
	['static/assets/js/admin-charts.js', 'assets/js/admin-charts.js'],
	['static/assets/css/admin.css', 'assets/css/admin.css']
])('%s is the same file as in the real admin panel', (copy, original) => {
	expect(readFileSync(copy, 'utf8') === readFileSync(`../frontend/${original}`, 'utf8')).toBe(true);
});

test('the demo page closes indexing, takes nothing from outside and has every font file', () => {
	expect(panelPage('ru', 'https://demo.test').headers.get('content-security-policy')).toContain("script-src 'self'");
	for (const { id } of LANGS) {
		const html = panelHtml(id, 'https://demo.test');
		expect(html).toContain(`<html lang="${id}"`);
		expect(html).toContain('noindex');
		expect(html).toContain('demo.viewOnly');
		expect(html).toMatch(/id="form-api-key" disabled/);
		expect(html).not.toMatch(/googleapis|gstatic|undefined/);
	}
});

const NOW = Date.UTC(2028, 1, 29, 10);
const ask = (method: string, path: string) => panelAnswer(method, path.split('?')[0], new URLSearchParams(path.split('?')[1]), NOW);

test('the demo panel answers with test data that never gets old', () => {
	const shops = ask('GET', '/api/admin/integrations')!.data as { platforms: { connected: boolean; has_api_key: boolean }[]; logs: { created_at: string; status: string }[] };
	expect(shops.platforms.length).toBeGreaterThan(5);
	// Договоров с магазинами ещё нет: показывать их подключёнными нельзя
	expect(shops.platforms.some((p) => p.connected || p.has_api_key)).toBe(false);
	expect(shops.logs[0].created_at).toBe('2028-02-29 08:00:00');
	expect(shops.logs.every((l) => l.status === 'demo')).toBe(true);
	const { errors } = ask('GET', '/api/admin/errors')!.data as { errors: { message: string; last_seen: string }[] };
	expect(errors[0].last_seen).toBe('2028-02-29 07:00:00');
	expect(errors.every((e) => e.message.startsWith('Example: '))).toBe(true);
	expect(ask('GET', '/api/stats/full?days=90')!.data).toMatchObject({ days: 90 });
	expect(ask('GET', '/api/stats/full?days=7')!.status).toBe(422);
});

test('the sample seller cabinet never gets old and cannot be changed', () => {
	const { seller, offers, days } = sellerAnswer('GET', NOW).data as { seller: { phone: string; telegram: string }; offers: { updated: string; daysLeft: number }[]; days: { date: string }[] };
	// Кода 00 в Узбекистане нет: номер примера никому не принадлежит
	expect(seller).toMatchObject({ phone: '+998000000000', telegram: '' });
	expect(days).toHaveLength(30);
	expect(days[29].date).toBe('2028-02-29');
	expect(offers.every((o) => o.daysLeft > 0 && NOW - Date.parse(`${o.updated.replace(' ', 'T')}Z`) < 7 * 86400000)).toBe(true);
	expect(sellerAnswer('PUT')).toEqual({ status: 403, data: { detail: 'view-only' } });
});

test('nothing in the demo panel can be changed', () => {
	for (const [method, path] of [['POST', 'integrations/save'], ['POST', 'platforms/create'], ['DELETE', 'errors'], ['DELETE', 'errors/1']])
		expect(ask(method, `/api/admin/${path}`)).toEqual({ status: 403, data: { detail: 'view-only' } });
	expect(ask('POST', '/api/admin/integrations/sync/uzum')).toMatchObject({ status: 200, data: { demo: true } });
	expect(ask('GET', '/api/admin/unknown')).toBeNull();
	expect(ask('GET', '/api/products')).toBeNull();
});
