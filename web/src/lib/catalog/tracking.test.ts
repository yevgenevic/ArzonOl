import { expect, test } from 'vitest';
import type { Product } from '../types.ts';
import { popular, priceChange, priceDrops } from './tracking.ts';

const product = (id: string, cat: string, from: number, now: number, more: Partial<Product> = {}) =>
	({
		id, cat, reviews: 1,
		offers: [{ platform: 'uzum', price: now, inStock: true, delivery: 1, url: '' }],
		history: [{ date: '2026-07', price: from }, { date: '2026-12', price: now }],
		...more
	}) as unknown as Product;

test('price change is told in every language', () => {
	const down = product('a', 'x', 200, 150);
	expect(priceChange(down, 'ru')).toEqual({ text: '−25% за 5 месяцев', down: true });
	expect(priceChange(down, 'uz')).toEqual({ text: '5 oyda −25%', down: true });
	expect(priceChange(down, 'en')).toEqual({ text: '−25% in 5 months', down: true });
	expect(priceChange(product('a', 'x', 100, 110), 'ru')).toEqual({ text: '+10% за 5 месяцев', down: false });
	expect(priceChange(product('a', 'x', 1000, 999), 'ru')).toEqual({ text: 'почти без изменений', down: false });
	const months = (from: string) => priceChange(product('a', 'x', 0, 150, { history: [{ date: from, price: 200 }, { date: '2026-12', price: 150 }] }), 'ru')!.text;
	expect([months('2026-11'), months('2026-10'), months('2026-12')]).toEqual(['−25% за 1 месяц', '−25% за 2 месяца', '−25%']);
});

test('a guest has no history and gets no change', () => {
	expect(priceChange(product('a', 'x', 200, 150, { offers: [], history: [] }), 'ru')).toBeNull();
	expect(priceDrops([product('a', 'x', 200, 150, { offers: [], history: [] })])).toEqual([]);
});

test('picks: the biggest drops in stock, at most two from a section', () => {
	const ids = (list: Product[]) => list.map((p) => p.id);
	const sold = { offers: [{ platform: 'uzum', price: 50, inStock: false, delivery: 1, url: '' }] };
	const list = [product('a1', 'a', 100, 90), product('a2', 'a', 100, 70), product('a3', 'a', 100, 80), product('b1', 'b', 100, 94), product('b2', 'b', 100, 99), product('b3', 'b', 100, 130), product('c1', 'c', 100, 50, sold)];
	expect(ids(priceDrops(list))).toEqual(['a2', 'a3', 'b1']);
	const rated = (id: string, cat: string, reviews: number) => product(id, cat, 1, 1, { reviews });
	expect(ids(popular([rated('a', 'x', 5), rated('b', 'x', 9), rated('c', 'x', 7), rated('d', 'y', 1)]))).toEqual(['b', 'c', 'd']);
});
