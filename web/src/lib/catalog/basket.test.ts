import { expect, test } from 'vitest';
import type { Product } from '../types.ts';
import { shopRows, toLine, total } from './basket.ts';

/* Цены по магазинам: число — цена, минус — нет в наличии */
const product = (id: string, prices: Record<string, number>): Product => {
	const offers = Object.entries(prices).map(([platform, p]) => ({ platform, price: Math.abs(p), inStock: p > 0, delivery: 1, url: '#demo' }));
	const stock = offers.filter((o) => o.inStock).map((o) => o.price);
	return { id, cat: 'mebel', brand: '', title: { ru: id, uz: id, en: id }, rating: 0, reviews: 0, sold: 0, image: '', thumbs: [], minPrice: stock.length ? Math.min(...stock) : null, offersCount: offers.length, availability: [], offers, history: [] };
};
const sofa = product('sofa', { a: 900, b: 1000 });
const chair = product('chair', { a: 120, b: 100, c: 90 });
const lamp = product('lamp', { a: 50, c: 40 });
const gone = product('gone', { a: -10 });
const rows = (...lines: ReturnType<typeof toLine>[]) => shopRows(lines).map((r) => [r.platform, r.sum, r.missing.map((p) => p.id)]);

test('the amount multiplies the price, and a cheap shop for many chairs wins', () => {
	expect(total([toLine(sofa, 1), toLine(chair, 1)])).toBe(990);
	expect(total([toLine(sofa, 1), toLine(chair, 6)])).toBe(1440);
	expect(rows(toLine(sofa, 1), toLine(chair, 1))).toEqual([['a', 1020, []], ['b', 1100, []]]);
	expect(rows(toLine(sofa, 1), toLine(chair, 6))).toEqual([['b', 1600, []], ['a', 1620, []]]);
});

test('a shop may lack up to a third of the list; of two products none', () => {
	expect(rows(toLine(sofa, 1), toLine(chair, 1), toLine(lamp, 1))).toEqual([['a', 1070, []], ['c', 130, ['sofa']], ['b', 1100, ['lamp']]]);
	expect(rows(toLine(sofa, 1), toLine(lamp, 1))).toEqual([['a', 950, []]]);
});

test('what nobody has is left out of the sum and of the comparison', () => {
	const lines = [toLine(sofa, 1), toLine(gone, 3), toLine(chair, 1)];
	expect(lines[1].sum).toBeNull();
	expect(total(lines)).toBe(990);
	expect(shopRows(lines).map((r) => r.platform)).toEqual(['a', 'b']);
	expect(shopRows([toLine(gone, 1)])).toEqual([]);
});
