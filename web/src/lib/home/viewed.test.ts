import { expect, test } from 'vitest';
import type { Product } from '../types.ts';
import { DROP, readViewed, viewedItems } from './viewed.ts';

const device = (viewed: string, cookies = '"accept"') => ({ getItem: (key: string) => ({ 'arzonol:cookies': cookies, 'arzonol:viewed': viewed })[key] ?? null });
const product = (id: string, minPrice: number | null) => ({ id, minPrice, offers: [] }) as unknown as Product;
const at = (id: string, price: number | null = null) => ({ id, price });

test('reads pairs, first records without a price, and survives junk', () => {
	expect(readViewed(device('[["a", 5], "b", ["c", null], ["d", "7"], 9, null, [3, 4]]'))).toEqual([at('a', 5), at('b'), at('c'), at('d')]);
	for (const junk of ['{bad', '{"a":1}', 'null']) expect(readViewed(device(junk))).toEqual([]);
	expect(readViewed(device('[["a", 5]]', '"reject"'))).toEqual([]);
});

test('says how much cheaper a product has become; dearer, unknown and sold out say nothing', () => {
	const products = [product('same', 10), product('up', 12), product('down', 7), product('unknown', 7), product('out', null)];
	const items = viewedItems(products, [at('same', 10), at('up', 10), at('unknown'), at('out', 10), at('down', 10)]);
	expect(items.map((i) => [i.product.id, i.price, i.drop])).toEqual([['down', 7, 3], ['same', 10, 0], ['up', 12, 0], ['unknown', 7, 0], ['out', null, 0]]);
});

test('the first list wins, products no longer sold are skipped, no more than eight', () => {
	const products = 'abcdefghij'.split('').map((id) => product(id, 7));
	expect(viewedItems(products, [at('a', 7)], [at('gone', 9), at('a', 9), at('b', 8)]).map((i) => [i.product.id, i.drop])).toEqual([['b', 1], ['a', 0]]);
	expect(viewedItems(products, products.map((p) => at(p.id)))).toHaveLength(8);
});

test('every language says the sum', () => {
	for (const text of Object.values(DROP)) for (const line of [text.short, text.full]) expect(line).toContain('{sum}');
});
