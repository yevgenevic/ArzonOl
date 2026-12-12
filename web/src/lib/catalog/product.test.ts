import { expect, test } from 'vitest';
import type { Product } from '../types.ts';
import { galleryImages, offersView } from './product.ts';

const base: Product = {
	id: 'f01',
	cat: 'furniture',
	brand: 'Brand',
	title: { ru: 'Диван', uz: 'Divan', en: 'Sofa' },
	rating: 4.5,
	reviews: 10,
	sold: 3,
	image: '/a.jpg',
	thumbs: ['/a.jpg'],
	minPrice: 1000,
	offersCount: 0,
	availability: [],
	offers: [],
	history: []
};

test('guest sees a placeholder row per offer, none when there are no offers', () => {
	expect(offersView({ ...base, offersCount: 4, offers: [] }, false)).toEqual({ kind: 'locked', count: 4 });
	expect(offersView({ ...base, offersCount: 0, offers: [] }, false)).toEqual({ kind: 'empty' });
});

test('gallery has no duplicates and no empty sources', () => {
	expect(galleryImages({ image: '/a.jpg', thumbs: ['/a.jpg', '', '/b.jpg', '/b.jpg'] })).toEqual(['/a.jpg', '/b.jpg']);
	expect(galleryImages({ image: '', thumbs: [] })).toEqual(['']); // одна рамка с заглушкой
});
