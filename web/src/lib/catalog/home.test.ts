import { expect, test } from 'vitest';
import type { Category, Product } from '../types.ts';
import { DEFAULT_FILTERS } from './view.ts';
import { CONSTELLATION, PARTNERS, SECTIONS, constellation, homeSections, partnerCount } from './home.ts';

const cat = (id: string): Category => ({ id, icon: '#000', glyph: 'g', label: { ru: id, uz: id, en: id }, hint: { ru: '', uz: '', en: '' } });
const product = (id: string, c: string, minPrice: number | null): Product => ({ id, cat: c, brand: 'B', title: { ru: id, uz: id, en: id }, rating: 0, reviews: 0, sold: 0, image: '', thumbs: [], minPrice, offersCount: 0, availability: [], offers: [], history: [] });

test('constants are the old ones', () => {
	expect(SECTIONS).toEqual(['mebel', 'qurilish', 'texnika']);
	expect(CONSTELLATION).toHaveLength(12);
	expect(CONSTELLATION[0]).toEqual({ id: 'f01', kind: 'bare', w: 132 });
	expect(PARTNERS.filter((p) => p.kind === 'market')).toHaveLength(8);
	expect(PARTNERS.filter((p) => p.kind === 'brand')).toHaveLength(7);
});

test('sections follow the fixed order, are sorted, and skip unknown categories', () => {
	const products = [product('t1', 'texnika', 5), product('m2', 'mebel', 9), product('m1', 'mebel', 3)];
	const sections = homeSections(products, [cat('texnika'), cat('mebel')], DEFAULT_FILTERS);
	expect(sections.map((s) => s.category.id)).toEqual(['mebel', 'texnika']);
	expect(sections[0].items.map((p) => p.id)).toEqual(['m1', 'm2']);
	expect(homeSections(products, [], DEFAULT_FILTERS)).toEqual([]);
});

test('a category without products still gets an empty section', () => {
	expect(homeSections([], [cat('mebel')], DEFAULT_FILTERS)).toEqual([{ category: cat('mebel'), items: [] }]);
});

test('constellation skips missing products', () => {
	expect(constellation([product('f01', 'mebel', 1)])).toEqual([{ product: product('f01', 'mebel', 1), kind: 'bare', w: 132 }]);
	expect(constellation([])).toEqual([]);
});

test('a company sign shows how many products it has, for guests and members', () => {
	const [uzum, artel] = ['uzum', 'artel'].map((id) => PARTNERS.find((p) => p.id === id)!);
	const guest = { ...product('a', 'mebel', 1), brand: 'Artel', availability: [{ platform: 'uzum', inStock: false }] };
	const member = { ...product('b', 'mebel', 1), offers: [{ platform: 'uzum' }] } as Product;
	expect(partnerCount([guest, member], uzum)).toBe(2);
	expect(partnerCount([guest, member], artel)).toBe(1);
	expect(partnerCount([], uzum)).toBe(0);
});
