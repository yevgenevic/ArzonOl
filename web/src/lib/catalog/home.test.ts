import { expect, test } from 'vitest';
import type { Category, Product } from '../types.ts';
import { DEFAULT_FILTERS } from './view.ts';
import { CONSTELLATION, PARTNERS, SECTIONS, bestsellers, constellation, homeSections } from './home.ts';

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

test('bestsellers are the first eight; constellation skips missing products', () => {
	const many = Array.from({ length: 12 }, (_, i) => product('p' + i, 'mebel', i + 1));
	expect(bestsellers(many, DEFAULT_FILTERS).map((p) => p.id)).toEqual(['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7']);
	expect(constellation([product('f01', 'mebel', 1)])).toEqual([{ product: product('f01', 'mebel', 1), kind: 'bare', w: 132 }]);
	expect(constellation([])).toEqual([]);
});
