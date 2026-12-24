import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { shopRows, total } from '../catalog/basket.ts';
import type { Offer, Product } from '../types.ts';
import { LIMITS, MATERIALS, needs, readRoom, readSize, roomQuery, toLines, wallArea, type MaterialKey, type Plan, type Room } from './calc.ts';

const bedroom: Room = { length: 4, width: 3.2, height: 2.7, doors: 1, windows: 1 };
const none: Plan = { floor: 'none', walls: 'none', ceiling: 'none' };
const packs = (room: Room, plan: Partial<Plan>) => Object.fromEntries(needs(room, { ...none, ...plan }).map((n) => [n.key, n.packs]));

test('sizes: comma or dot, only within the limits', () => {
	expect(readSize('3,5', LIMITS.side)).toBe(3.5);
	expect(readSize(' 3.5 ', LIMITS.side)).toBe(3.5);
	for (const bad of ['', 'abc', '-3', '3,', '1e1', '0', '31', '3 5']) expect(readSize(bad, LIMITS.side), bad).toBeNull();
});

test('a room survives the trip through a link, a broken link does not', () => {
	const room: Room = { length: 10.75, width: 3.2, height: 2.7, doors: 0, windows: 6 };
	const plan: Plan = { floor: 'tile', walls: 'none', ceiling: 'drywall' };
	const query = roomQuery(room, plan);
	expect(query).toBe('room=10.75x3.2x2.7&doors=0&windows=6&floor=tile&walls=none&ceiling=drywall');
	expect(readRoom(new URLSearchParams(query))).toEqual({ room, plan });
	for (const [from, to] of [['10.75x', ''], ['10.75', '99'], ['x2.7', 'x2.7x1'], ['2.7', '<b>'], ['windows=6', 'windows=7'], ['doors=0&', ''], ['doors=0', 'doors=-1'], ['tile', 'gold'], ['tile', 'toString'], ['&ceiling=drywall', '']])
		expect(readRoom(new URLSearchParams(query.replace(from, to))), `${from} → ${to}`).toBeNull();
	expect(readRoom(new URLSearchParams())).toBeNull();
});

test('laminate and tiles are bought in whole packs with 10% to spare, and paid by the metre', () => {
	// 12,8 м² + 10 % = 14,08 м²: 7 пачек по 2,13 м²
	expect(needs(bedroom, { ...none, floor: 'laminate' })).toEqual([{ key: 'laminate', places: ['floor'], packs: 7, amount: 14.91 }]);
	// 14,08 / 1,44 = 9,8 → 10 пачек; затирки 12,8 × 0,3 = 3,84 кг → одна упаковка
	expect(packs(bedroom, { floor: 'tile' })).toEqual({ floorTile: 10, grout: 1 });
});

test('wallpaper is counted in strips, not in square metres', () => {
	// Периметр 14,4 м → 14 полос, из рулона выходит 3 полосы по 2,8 м → 5 рулонов
	expect(packs(bedroom, { walls: 'wallpaper' })).toEqual({ wallpaper: 5 });
	// Высокий потолок: из рулона только 2 полосы → 7 рулонов
	expect(packs({ ...bedroom, height: 3.3 }, { walls: 'wallpaper' })).toEqual({ wallpaper: 7 });
	// Самая высокая комната: одна полоса с рулона, а не ни одной
	expect(packs({ ...bedroom, height: LIMITS.height[1] }, { walls: 'wallpaper' })).toEqual({ wallpaper: 14 });
});

test('doors and windows are not painted or tiled', () => {
	expect(wallArea(bedroom)).toBeCloseTo(38.88 - 1.89 - 2.1);
	expect(wallArea({ length: 0.5, width: 0.5, height: 2, doors: 4, windows: 6 })).toBe(0);
	expect(packs({ length: 0.5, width: 0.5, height: 2, doors: 4, windows: 6 }, { walls: 'paint' })).toEqual({});
});

test('paint for walls and ceiling comes from the same cans, grout is shared too', () => {
	// (34,89 + 12,8) × 2 слоя × 1,1 / 8 = 13,1 л → 2 ведра, а не 1 + 1 по отдельности посчитанных
	const both = needs(bedroom, { ...none, walls: 'paint', ceiling: 'paint' });
	expect(both).toEqual([{ key: 'paint', places: ['walls', 'ceiling'], packs: 2, amount: 2 }]);
	// Пол 3,96 × 0,3 + стены 18,11 × 0,4 = 8,4 кг → 2 упаковки
	expect(packs({ length: 2.2, width: 1.8, height: 2.5, doors: 1, windows: 0 }, { floor: 'tile', walls: 'tile' })).toEqual({ floorTile: 4, wallTile: 14, grout: 2 });
});

test('drywall ceiling: sheets and the ceiling profile', () => {
	// 14,08 / 3 = 4,7 → 5 листов; 12,8 × 2,9 × 1,1 / 3 = 13,6 → 14 профилей
	expect(packs(bedroom, { ceiling: 'drywall' })).toEqual({ drywall: 5, profile: 14 });
});

const offer = (platform: string, price: number, inStock = true): Offer => ({ platform, price, inStock, delivery: 1, url: '#demo' });
const product = (key: MaterialKey, offers: Offer[], guest = false): Product => {
	const stock = offers.filter((o) => o.inStock).map((o) => o.price);
	return {
		id: MATERIALS[key].id, cat: 'qurilish', brand: '', title: { ru: '', uz: '', en: '' }, rating: 0, reviews: 0, sold: 0, image: '', thumbs: [],
		minPrice: stock.length ? Math.min(...stock) : null,
		offersCount: offers.length,
		availability: guest ? offers.map(({ platform, inStock }) => ({ platform, inStock })) : [],
		offers: guest ? [] : offers,
		history: []
	};
};
const plan: Plan = { floor: 'laminate', walls: 'wallpaper', ceiling: 'paint' };
const shelf = (guest = false) => [
	product('laminate', [offer('a', 100), offer('b', 90), offer('c', 80)], guest),
	product('wallpaper', [offer('a', 1000), offer('b', 1500), offer('c', 900, false)], guest),
	product('paint', [offer('a', 2000), offer('b', 1900), offer('c', 1800), offer('d', 1)], guest)
];

test('the lowest sum takes every material where it is cheapest and in stock', () => {
	const lines = toLines(needs(bedroom, plan), shelf());
	expect(lines.map((l) => l.sum)).toEqual([Math.round(80 * 14.91), 5000, 1]);
	expect(total(lines)).toBe(1193 + 5000 + 1);
});

test('one shop for everything: complete shops first, then those that lack one thing', () => {
	expect(shopRows(toLines(needs(bedroom, plan), shelf())).map((r) => ({ ...r, missing: r.missing.map((p) => p.id) }))).toEqual([
		{ platform: 'a', sum: 1491 + 5000 + 2000, missing: [] },
		{ platform: 'b', sum: 1342 + 7500 + 1900, missing: [] },
		{ platform: 'c', sum: 1193 + 1800, missing: [MATERIALS.wallpaper.id] }
	]);
	expect(shopRows([])).toEqual([]);
});

test('a guest learns who has everything, but not the price', () => {
	const rows = shopRows(toLines(needs(bedroom, plan), shelf(true)));
	expect(rows.map((r) => [r.platform, r.missing.length])).toEqual([['a', 0], ['b', 0], ['c', 1]]);
	expect(rows.every((r) => r.sum === null)).toBe(true);
	expect(total(toLines(needs(bedroom, plan), shelf(true)))).toBe(1193 + 5000 + 1);
});

test('a material nobody has is shown without a price and does not hide the shops', () => {
	const [laminate, , paint] = shelf();
	const lines = toLines(needs(bedroom, plan), [laminate, product('wallpaper', [offer('a', 5, false)]), paint]);
	expect(lines.map((l) => l.sum)).toEqual([1193, null, 1]);
	expect(shopRows(lines).map((r) => r.platform)).toEqual(['c', 'b', 'a']);
	// Товара нет в каталоге — нет и строки
	expect(toLines(needs(bedroom, plan), [laminate]).map((l) => l.need.key)).toEqual(['laminate']);
});

test('pack sizes are the ones in the catalogue', () => {
	const read = (name: string) => JSON.parse(readFileSync(`../backend/data/${name}.json`, 'utf8'));
	const { PRODUCTS } = read('demo_catalog') as { PRODUCTS: Product[] };
	const details = (read('demo_details') as { products: Record<string, { specs: [string, { ru: string }][] }> }).products;
	const spec = (key: MaterialKey, name: string) => details[MATERIALS[key].id].specs.find(([id]) => id === name)?.[1].ru;
	const title = (key: MaterialKey) => PRODUCTS.find((p) => p.id === MATERIALS[key].id)!.title.ru;
	expect(spec('laminate', 'pack')).toBe('2,13 м²');
	expect(spec('floorTile', 'pack')).toContain('1,44 м²');
	expect(spec('wallTile', 'pack')).toContain('1,44 м²');
	expect(spec('grout', 'pack')).toBe('5 кг');
	expect(spec('wallpaper', 'size')).toBe('1,06×10 м');
	expect([spec('paint', 'volume'), spec('paint', 'coverage')]).toEqual(['10 л', 'до 8 м²/л']);
	expect(spec('drywall', 'size')).toBe('1200×2500 мм');
	expect([spec('profile', 'size'), spec('profile', 'length')]).toEqual(['60×27 мм', '3 м']);
	for (const key of ['laminate', 'floorTile', 'wallTile'] as const) expect(title(key), key).toMatch(/м²$/);
});
