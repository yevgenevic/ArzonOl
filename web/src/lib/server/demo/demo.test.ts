import { readFileSync } from 'node:fs';
import type { Cookies } from '@sveltejs/kit';
import { expect, test } from 'vitest';
import type { Product } from '../../types.ts';
import { budgetIn, demoAnswer } from './answer.ts';
import { demoGet } from './index.ts';
import { kindWords, pickKit, wordsOf } from './kits.ts';
import closed from './offers.json';

/* Браузер одного человека */
function visitor() {
	const jar = new Map<string, string>();
	const cookies = {
		get: (name: string) => jar.get(name),
		getAll: () => [...jar].map(([name, value]) => ({ name, value })),
		set: (name: string, value: string) => void jar.set(name, value),
		delete: (name: string) => void jar.delete(name)
	} as unknown as Cookies;
	const ask = (method: string, url: string, body: unknown = null) => {
		const [path, query] = url.split('?');
		return demoAnswer({ method, path, query: new URLSearchParams(query), body }, cookies) as { status: number; location?: string; data: any };
	};
	return { jar, ask };
}
const signedIn = () => {
	const v = visitor();
	v.ask('POST', '/api/auth/login', { lang: 'ru', region: 'tashkent' });
	return v;
};

const guest = (demoGet('/api/products').data as { products: Product[] }).products;

test('kits are picked exactly as on the server', () => {
	const prices = closed as Record<string, { offers: { price: number; inStock: boolean }[] }>;
	const items = guest.flatMap((p) => {
		const own = prices[p.id].offers.filter((o) => o.inStock);
		const { ru, uz, en } = p.title;
		return own.length ? [{ id: p.id, cat: p.cat, words: wordsOf(`${ru} ${uz} ${en} ${p.brand}`), kind: kindWords(ru, uz), price: own[0].price }] : [];
	});
	const cases = JSON.parse(readFileSync('../tests/fixtures/kits.json', 'utf8')) as { query: string; budget: number | null; ids: string[] }[];
	expect(cases.length).toBeGreaterThan(40);
	for (const { query, budget, ids } of cases) expect(pickKit(items, query, budget).map((it) => it.id), `${query} ${budget}`).toEqual(ids);
});

test('a guest gets no closed price from any answer', () => {
	const { ask } = visitor();
	const open = new Set(guest.map((p) => p.minPrice));
	const secret = Object.values(closed as Record<string, { offers: { price: number }[] }>).flatMap((p) => p.offers.map((o) => o.price)).filter((price) => !open.has(price));
	const answers = [
		ask('GET', '/api/products'),
		ask('GET', '/api/products/f10'),
		ask('GET', '/api/products/f10/details'),
		ask('GET', '/api/ai/reviews-summary/f10?lang=ru'),
		ask('POST', '/api/ai/bundle-builder', { query: 'кухня', budget: 15000000, lang: 'ru' }),
		ask('POST', '/api/ai/compare-verdict', { product_ids: ['f01', 'f10', 't04'], lang: 'ru' }),
		ask('POST', '/api/ai/chat', { message: 'техника для кухни до 15 млн', lang: 'ru' })
	];
	for (const { status, data } of answers) {
		expect(status).toBe(200);
		const numbers = new Set((JSON.stringify(data).replace(/(\d)[ \u00a0\u202f](?=\d)/g, '$1').match(/\d{5,}/g) ?? []).map(Number));
		expect(secret.filter((price) => numbers.has(price))).toEqual([]);
	}
	expect(answers[0].data.unlocked).toBe(false);
	expect(answers[4].data.total_price).toBeNull();
	for (const path of ['/api/auth/me', '/api/tracked', '/api/compare', '/api/notifications', '/api/profile/activity', '/api/ai/price-advisor/f10?lang=ru']) expect(ask('GET', path).status, path).toBe(401);
});

test('signing in opens prices and remembers no email or password', () => {
	const { ask, jar } = visitor();
	const { data } = ask('POST', '/api/auth/register', { email: 'real@person.uz', password: 'secret-word', name: 'Real', lang: 'uz', region: 'samarkand' });
	expect(data.user).toMatchObject({ name: 'Demo mehmon', region: 'samarkand', lang: 'uz', isAdmin: true });
	expect(JSON.stringify([...jar])).not.toMatch(/real@person|secret-word|Real/);
	const list = ask('GET', '/api/products').data;
	expect(list.unlocked).toBe(true);
	expect(list.products.every((p: Product) => p.offers.length === p.offersCount && p.history.length > 0)).toBe(true);
	expect(ask('GET', '/api/auth/me').data.user.region).toBe('samarkand');
	expect(ask('GET', '/api/ai/price-advisor/f10?lang=en').data.advice).toMatch(/\w/);
});

test('tracking, compare, history and profile live until sign-out', () => {
	const { ask, jar } = signedIn();
	const min = guest.find((p) => p.id === 'f10')!.minPrice!;
	ask('POST', '/api/tracked', { product_id: 'f10', target_price: min, contact: '@someone' });
	ask('POST', '/api/tracked', { product_id: 't04' });
	expect(ask('GET', '/api/tracked').data.tracked).toEqual([
		{ product_id: 'f10', target_price: min, contact: '' },
		{ product_id: 't04', target_price: null, contact: '' }
	]);
	expect(JSON.stringify([...jar])).not.toContain('someone');
	expect(ask('GET', '/api/notifications').data.notifications).toEqual([{ product_id: 'f10', target: min, current: min }]);
	ask('DELETE', '/api/tracked/f10');
	expect(ask('GET', '/api/tracked').data.tracked).toHaveLength(1);
	ask('PUT', '/api/compare', ['f01', 't04']);
	expect(ask('GET', '/api/compare').data.compare).toEqual(['f01', 't04']);
	ask('POST', '/api/analytics/view/f01');
	ask('POST', '/api/analytics/search', { query: 'диван', results: 1, lang: 'ru' });
	const activity = ask('GET', '/api/profile/activity').data;
	expect([activity.viewed[0].id, activity.searches[0].query]).toEqual(['f01', 'диван']);
	expect(ask('PUT', '/api/profile', { name: 'Инвестор', region: 'bukhara', lang: 'ru' }).data.user.name).toBe('Инвестор');
	expect(ask('GET', '/api/auth/me').data.user.name).toBe('Инвестор');
	ask('POST', '/api/auth/logout');
	expect(jar.size).toBe(0);
	expect(ask('GET', '/api/products').data.unlocked).toBe(false);
});

test('broken input is refused and never breaks the answer', () => {
	const { ask, jar } = signedIn();
	expect(ask('POST', '/api/tracked', { product_id: 'nope' }).status).toBe(404);
	expect(ask('POST', '/api/tracked', { product_id: 'f10', target_price: -5 }).status).toBe(422);
	expect(ask('PUT', '/api/compare', ['f01', 'f02', 'f03', 'f04', 'f05']).status).toBe(422);
	expect(ask('POST', '/api/ai/bundle-builder', { query: 'x' }).status).toBe(422);
	expect(ask('GET', '/api/admin/unknown').status).toBe(404);
	jar.set('demo-compare', '{oops');
	jar.set('demo-searches', '[1,2]');
	jar.set('demo-track-f01', 'NaN');
	expect(ask('GET', '/api/compare').data.compare).toEqual([]);
	expect(ask('GET', '/api/profile/activity').data.searches).toEqual([]);
	expect(ask('GET', '/api/tracked').data.tracked[0].target_price).toBeNull();
});

test('cookies stay small even when everything is tracked and viewed', () => {
	const { ask, jar } = signedIn();
	for (const p of guest) {
		ask('POST', '/api/tracked', { product_id: p.id, target_price: 999999999 });
		ask('POST', `/api/analytics/view/${p.id}`);
	}
	for (let i = 0; i < 20; i++) ask('POST', '/api/analytics/search', { query: `${i} ${'длинный запрос '.repeat(20)}` });
	const size = [...jar].reduce((sum, [name, value]) => sum + name.length + encodeURIComponent(value).length + 3, 0);
	expect(size).toBeLessThan(8000);
	expect(Math.max(...[...jar.values()].map((v) => encodeURIComponent(v).length))).toBeLessThan(4000);
});

test('a shop link leads to the shop with our mark', () => {
	const { ask } = visitor();
	const { status, location } = ask('GET', '/api/go/f10/uzum?src=sheet');
	expect(status).toBe(302);
	expect(location).toMatch(/^https:\/\/uzum\.uz\/.*utm_source=arzonol/);
	expect(ask('GET', '/api/go/f10/nowhere').status).toBe(404);
});

test('the sample shop opens its prices and contacts only after sign-in', () => {
	const guest = visitor().ask('GET', '/api/shops/1');
	expect(guest.status).toBe(200);
	expect(guest.data.offers).toHaveLength(6);
	expect(JSON.stringify(guest.data)).not.toMatch(/price|low|phone|address|\+998/);
	const { data } = signedIn().ask('GET', '/api/shops/1');
	expect(data.offers.every((o: { price: number }) => o.price > 0)).toBe(true);
	expect(data.phone).toMatch(/^\+99800/); // такого номера быть не может
	expect(visitor().ask('GET', '/api/shops/2').status).toBe(404);
});

test('the assistant builds a kit, leaves the rest to the page', () => {
	const { ask } = visitor();
	const say = (message: string, more = {}) => ask('POST', '/api/ai/chat', { message, lang: 'ru', ...more }).data.reply as string;
	expect(say('Подбери технику для кухни до 15 млн')).toMatch(/Духовой шкаф[\s\S]*Вместе/);
	const sofa = say('посоветуй диван до 12 млн');
	expect(sofa).toContain('диван');
	expect(sofa.split('\n')).toHaveLength(2);
	expect(say('Где дешевле Samsung?')).toBe('');
	expect(say('Стоит ли брать этот товар для кухни?', { product_id: 'f10' })).toBe('');
	expect([budgetIn('до 10 млн'), budgetIn('5 000 000 сум'), budgetIn('1,5 mln'), budgetIn('матрас 160×200'), budgetIn('диван')]).toEqual([10000000, 5000000, 1500000, null, null]);
});

test('the comparison is told from the catalogue', () => {
	const { ask } = visitor();
	for (const lang of ['ru', 'uz', 'en']) {
		const { data } = ask('POST', '/api/ai/compare-verdict', { product_ids: ['t04', 'f01'], lang });
		expect(data.key_differences).toHaveLength(3);
		expect(data.recommendations.map((r: { product_id: string }) => r.product_id)).toEqual(['t04', 'f01']);
		expect(JSON.stringify(data)).not.toMatch(/undefined|NaN|null/);
	}
	expect(ask('POST', '/api/ai/compare-verdict', { product_ids: ['t04'] }).status).toBe(404);
});

test('price history is current, different for every product and closed to a guest', () => {
	const list = (v: ReturnType<typeof visitor>) => v.ask('GET', '/api/products').data.products as Product[];
	const now = new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 7);
	const mine = list(signedIn());
	expect(new Set(mine.map((p) => p.history.at(-1)!.date))).toEqual(new Set([now]));
	expect(signedIn().ask('GET', '/api/products/f01').data.product.history.at(-1).date).toBe(now);
	// Одинаковые «−12%» у всех товаров выглядели подделкой
	const shapes = mine.map((p) => p.history.map((h) => Math.round((h.price / p.history.at(-1)!.price) * 100)).join());
	expect(new Set(shapes).size).toBe(mine.length);
	expect(mine.some((p) => p.history[0].price < p.history.at(-1)!.price)).toBe(true);
	expect(list(visitor()).every((p) => !p.history.length)).toBe(true);
});
