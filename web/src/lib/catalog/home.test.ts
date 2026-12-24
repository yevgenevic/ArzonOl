import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { Category, Product } from '../types.ts';
import { DEFAULT_FILTERS } from './view.ts';
import { CONSTELLATION, PARTNERS, SECTIONS, TILES, constellation, homeSections, partnerCount, soldByUnit, tilePhoto } from './home.ts';
import { createSearch } from './search.ts';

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

test('a company tile counts what its filter will show, for guests and members', () => {
	const [uzum, artel] = ['uzum', 'artel'].map((id) => PARTNERS.find((p) => p.id === id)!);
	const guest = { ...product('a', 'mebel', 1), brand: 'Artel', availability: [{ platform: 'uzum', inStock: true }] };
	const soldOut = { ...product('c', 'mebel', 1), availability: [{ platform: 'uzum', inStock: false }] };
	const member = { ...product('b', 'mebel', 1), offers: [{ platform: 'uzum', price: 1, inStock: true }] } as Product;
	expect(partnerCount([guest, member, soldOut], uzum)).toBe(2);
	expect(partnerCount([guest, member], artel)).toBe(1);
	expect(partnerCount([], uzum)).toBe(0);
});

const demo = JSON.parse(readFileSync('../backend/data/demo_catalog.json', 'utf8')) as { PRODUCTS: Product[]; CATEGORIES: Category[] };

test('every tile line finds its product first, in all three languages', () => {
	const expected: Record<string, string[]> = { mebel: ['f01', 'f03', 'f02', 'f04'], qurilish: ['q11', 'q04', 'q03', 'q10'], texnika: ['t01', 't02', 't04', 't03'] };
	const { search } = createSearch(demo.PRODUCTS, demo.CATEGORIES);
	for (const [category, ids] of Object.entries(expected))
		for (const lang of ['ru', 'uz', 'en'] as const)
			TILES[category].links.forEach(({ q }, i) => {
				const found = search(q[lang], lang).map((p) => p.id);
				expect(found, `${category} ${lang} ${q[lang]}`).toContain(ids[i]);
				expect(found.length, `${category} ${lang} ${q[lang]}: ${found}`).toBeLessThanOrEqual(3);
			});
});

test('a tile takes its own photo, else the first one of the category', () => {
	const p = (id: string, image: string) => ({ ...product(id, 'mebel', 1), image });
	expect(tilePhoto('mebel', [p('a', 'a.jpg'), p('f01', 'sofa.jpg')])).toBe('sofa.jpg');
	expect(tilePhoto('mebel', [p('a', ''), p('b', 'b.jpg')])).toBe('b.jpg');
	expect(tilePhoto('texnika', [p('a', 'a.jpg')])).toBeUndefined();
});

test('building materials sold by unit are told from single items', () => {
	const byUnit = demo.PRODUCTS.filter(soldByUnit).map((p) => p.id);
	expect(byUnit).toEqual(['q01', 'q02', 'q03', 'q04', 'q05', 'q06', 'q07', 'q09', 'q10', 'q11', 'q12']);
});
