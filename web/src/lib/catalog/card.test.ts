import { expect, test } from 'vitest';
import type { Platform, Product } from '../types.ts';
import { firstGrapheme, inkOn, tagView } from './card.ts';

const platforms: Platform[] = [{ id: 'uzum', name: 'Uzum Market', color: '#7000ff', site_url: '' }];
const base: Product = { id: 'p', cat: 'x', brand: 'B', title: { ru: 'т', uz: 't', en: 't' }, rating: 0, reviews: 0, sold: 0, image: '', thumbs: [], minPrice: 900, offersCount: 3, availability: [], offers: [], history: [] };

test('guest tag: lowest price, shops in the given order, stock count', () => {
	const view = tagView({ ...base, availability: [{ platform: 'uzum', inStock: true }, { platform: 'ghost', inStock: false }] }, platforms);
	expect(view.price).toBe(900);
	expect(view.shops).toEqual([
		{ id: 'uzum', name: 'Uzum Market', color: '#7000ff', letter: 'U', out: false },
		{ id: 'ghost', name: 'ghost', color: '#787574', letter: 'g', out: true }
	]);
	expect([view.inStock, view.total]).toEqual([1, 2]);
});

test('odd products still give a tag', () => {
	expect(tagView({ ...base, minPrice: null }, platforms).price).toBeNull();
	expect(tagView(base, platforms)).toMatchObject({ shops: [], inStock: 0, total: 3 });
	expect(tagView(base, [])).toMatchObject({ total: 3 });
});

test('helpers', () => {
	expect(firstGrapheme('🦊 Fox')).toBe('🦊');
	expect(firstGrapheme('  Olcha')).toBe('O');
	expect(firstGrapheme(null)).toBe('');
	expect(inkOn('#111827')).toBe('#ffffff');
	expect(inkOn('#ffd400')).toBe('#000000');
});
