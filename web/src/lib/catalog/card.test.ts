import { expect, test } from 'vitest';
import type { Platform, Product } from '../types.ts';
import { firstGrapheme, tagView } from './card.ts';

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

test('member tag: cheapest shop first, sold-out shops last', () => {
	const offer = (platform: string, price: number, inStock = true) => ({ platform, price, inStock, delivery: 1, url: '' });
	const offers = [offer('gone', 100, false), offer('dear', 300), offer('cheap', 200)];
	const availability = offers.map(({ platform, inStock }) => ({ platform, inStock }));
	expect(tagView({ ...base, offers, availability }, platforms).shops.map((s) => s.id)).toEqual(['cheap', 'dear', 'gone']);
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
});
