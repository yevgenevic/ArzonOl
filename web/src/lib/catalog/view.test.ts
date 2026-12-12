import { expect, test } from 'vitest';
import type { Product } from '../types.ts';
import { DEFAULT_FILTERS, effectiveSort, sortAndFilter, truncateMiddle } from './view.ts';

const product = (id: string, extra: Partial<Product> = {}): Product => ({
	id, cat: 'x', brand: 'B', title: { ru: id, uz: id, en: id }, rating: 0, reviews: 0, sold: 0,
	image: '', thumbs: [], minPrice: null, offersCount: 0, availability: [], offers: [], history: [], ...extra
});
const ids = (list: Product[]) => list.map((p) => p.id).join();

test('guest filters use availability, not hidden prices', () => {
	const list = [
		product('a', { availability: [{ platform: 'uzum', inStock: true }] }),
		product('b', { availability: [{ platform: 'olcha', inStock: false }] })
	];
	expect(ids(sortAndFilter(list, { sort: 'priceAsc', inStockOnly: true, platform: 'uzum' }))).toBe('a');
	expect(ids(sortAndFilter(list, { ...DEFAULT_FILTERS, platform: 'olcha' }))).toBe('');
});

test('price sort uses the lowest price and puts products without one last', () => {
	const list = [product('none'), product('a', { minPrice: 500 }), product('b', { minPrice: 300 })];
	expect(ids(sortAndFilter(list, DEFAULT_FILTERS))).toBe('b,a,none');
	expect(ids(list)).toBe('none,a,b'); // исходный массив не тронут
});

test('other sorts', () => {
	const list = [product('a', { rating: 4, sold: 9 }), product('b', { rating: 5, sold: 1 })];
	expect(ids(sortAndFilter(list, { ...DEFAULT_FILTERS, sort: 'ratingDesc' }))).toBe('b,a');
	expect(ids(sortAndFilter(list, { ...DEFAULT_FILTERS, sort: 'popularDesc' }))).toBe('a,b');
});

test('effectiveSort survives junk and keeps savings for members only', () => {
	for (const junk of [undefined, null, 42, 'hack', {}, []]) expect(effectiveSort(junk, false)).toBe('priceAsc');
	expect(effectiveSort('ratingDesc', false)).toBe('ratingDesc');
	expect(effectiveSort('savingsDesc', false)).toBe('priceAsc');
	expect(effectiveSort('savingsDesc', true)).toBe('savingsDesc');
});

test('truncateMiddle keeps both ends and counts characters, not code units', () => {
	expect(truncateMiddle('короткий', 40)).toBe('короткий');
	const cut = truncateMiddle('a'.repeat(30) + 'b'.repeat(30), 40);
	expect([...cut]).toHaveLength(40);
	expect(cut).toMatch(/^a+…b+$/);
	expect([...truncateMiddle('🔥'.repeat(50), 10)]).toHaveLength(10);
});
