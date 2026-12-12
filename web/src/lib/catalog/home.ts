import type { Category, Product } from '../types.ts';
import { sortAndFilter, type ViewFilters } from './view.ts';

/* Состав главной — перенос из frontend/assets/js/data.js */
export const SECTIONS: readonly string[] = ['mebel', 'qurilish', 'texnika'];

export const CONSTELLATION: readonly { id: string; kind: 'bare' | 'card'; w: number }[] = [
	{ id: 'f01', kind: 'bare', w: 132 },
	{ id: 't04', kind: 'card', w: 156 },
	{ id: 'q01', kind: 'bare', w: 104 },
	{ id: 'f10', kind: 'card', w: 172 },
	{ id: 't03', kind: 'bare', w: 148 },
	{ id: 'q09', kind: 'bare', w: 96 },
	{ id: 'f04', kind: 'card', w: 164 },
	{ id: 't09', kind: 'bare', w: 120 },
	{ id: 'q03', kind: 'card', w: 144 },
	{ id: 'f05', kind: 'bare', w: 128 },
	{ id: 't01', kind: 'bare', w: 112 },
	{ id: 'q08', kind: 'card', w: 152 }
];

export const PARTNERS: readonly { id: string; kind: 'market' | 'brand'; name: string; color: string }[] = [
	{ id: 'uzum', kind: 'market', name: 'Uzum Market', color: '#7000ff' },
	{ id: 'olcha', kind: 'market', name: 'Olcha.uz', color: '#f04e23' },
	{ id: 'texnomart', kind: 'market', name: 'Texnomart', color: '#e31e24' },
	{ id: 'mediapark', kind: 'market', name: 'Mediapark', color: '#0066b3' },
	{ id: 'asaxiy', kind: 'market', name: 'Asaxiy', color: '#1a7f4e' },
	{ id: 'idea', kind: 'market', name: 'Idea', color: '#ff6b00' },
	{ id: 'elmakon', kind: 'market', name: 'Elmakon', color: '#004b93' },
	{ id: 'zoodmall', kind: 'market', name: 'ZoodMall', color: '#00b2a9' },
	{ id: 'milan', kind: 'brand', name: 'Milan Mebel', color: '#b0553f' },
	{ id: 'artel', kind: 'brand', name: 'Artel', color: '#d95f4c' },
	{ id: 'grohe', kind: 'brand', name: 'Grohe', color: '#0066b3' },
	{ id: 'knauf', kind: 'brand', name: 'Knauf', color: '#2f6fd0' },
	{ id: 'apple', kind: 'brand', name: 'Apple', color: '#111827' },
	{ id: 'samsung', kind: 'brand', name: 'Samsung', color: '#1428a0' },
	{ id: 'bosch', kind: 'brand', name: 'Bosch', color: '#e21a22' }
];

export interface HomeSection {
	category: Category;
	items: Product[];
}

/* Ленты главной в заданном порядке. Раздел, категории которого нет в
   справочнике, пропускается — страница от этого не падает */
export function homeSections(products: Product[], categories: Category[], filters: ViewFilters): HomeSection[] {
	return SECTIONS.flatMap((id) => {
		const category = categories.find((c) => c.id === id);
		if (!category) return [];
		return [{ category, items: sortAndFilter(products.filter((p) => p.cat === id), filters) }];
	});
}

export function bestsellers(products: Product[], filters: ViewFilters): Product[] {
	return sortAndFilter(products, filters).slice(0, 8);
}

/* «Созвездие» над заголовком; товара может не оказаться в каталоге */
export function constellation(products: Product[]): { product: Product; kind: 'bare' | 'card'; w: number }[] {
	return CONSTELLATION.flatMap(({ id, kind, w }) => {
		const product = products.find((p) => p.id === id);
		return product ? [{ product, kind, w }] : [];
	});
}
