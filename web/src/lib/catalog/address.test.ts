import { expect, test } from 'vitest';
import type { Product } from '../types.ts';
import { findByRef, productPath, productSlug } from './address.ts';

test('slug is the title in latin letters', () => {
	expect(productSlug('Burchak divan «Milan»')).toBe('burchak-divan-milan');
	expect(productSlug('Угловой диван «Милан»')).toBe('uglovoy-divan-milan');
	expect(productSlug('Corner Sofa "Milan"')).toBe('corner-sofa-milan');
	expect(productSlug('Ўзбек қўғирчоқ')).toBe('ozbek-qogirchoq');
	expect(productSlug('Café Crème 2.0')).toBe('cafe-creme-2-0');
	expect(productSlug('Oʻzbek')).toBe('ozbek');
});
test('strange titles', () => {
	expect(productSlug('')).toBe('');
	expect(productSlug('«»!!! — ***')).toBe('');
	expect(productSlug('🛋️')).toBe('');
	const long = productSlug('очень '.repeat(40));
	expect(long.length).toBeLessThanOrEqual(60);
	expect(long).not.toMatch(/^-|-$/);
	expect(productSlug('a'.repeat(100))).toBe('a'.repeat(60));
});
test('path and ref', () => {
	const p = { id: 'f01', title: { ru: 'Угловой диван «Милан»', uz: 'Burchak divan «Milan»', en: 'Corner Sofa "Milan"' } };
	expect(productPath(p, 'uz')).toBe('/uz/product/burchak-divan-milan-f01');
	expect(productPath({ ...p, title: { ru: '!!!', uz: '!!!', en: '!!!' } }, 'ru')).toBe('/ru/product/f01');
});
test('product is found only by the id at the end', () => {
	const products = [{ id: 'f01' }, { id: 't01' }, { id: 'a-1' }] as Product[];
	expect(findByRef('burchak-divan-milan-f01', products)?.id).toBe('f01');
	expect(findByRef('f01', products)?.id).toBe('f01');
	expect(findByRef('anything-t01', products)?.id).toBe('t01');
	expect(findByRef('x-a-1', products)?.id).toBe('a-1');
	expect(findByRef('f011', products)).toBeUndefined();
	expect(findByRef('', products)).toBeUndefined();
	expect(findByRef('FOO-F01', products)).toBeUndefined();
});
