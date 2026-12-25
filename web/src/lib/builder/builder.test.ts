import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { Product } from '../types.ts';
import { autoSize, defaults, EXTRAS, KINDS, layout, NUMBER, sizeLimits, type Kind } from './layout.ts';
import { addable, build, finishes, fit, floorTotal, projectQuery, readProject, setCount, setNumber, shopping, start, type Project } from './plan.ts';
import { footprint, overlap } from './space.ts';
import { GHOSTS, THINGS, type ThingId } from './things.ts';
import { total } from '../catalog/basket.ts';

/* Каталог демо: 36 товаров с самыми низкими ценами и характеристиками */
const read = (name: string) => JSON.parse(readFileSync(`src/lib/server/demo/${name}.json`, 'utf8'));
const products: Product[] = read('products').products;
const details: Record<string, { specs: { label: { ru: string }; value: { ru: string } }[] }> = read('details');

const objects: [Kind, number][] = KINDS.flatMap((kind) => {
	const range = NUMBER[kind];
	if (!range) return [[kind, 0]] as [Kind, number][];
	return Array.from({ length: (range.max - range.min) / range.step + 1 }, (_, i) => [kind, range.min + i * range.step] as [Kind, number]);
});

/* Вещи на полу не пересекаются и не выходят за стены; стулья заходят под свой стол */
function problems(kind: Kind, n: number, size = autoSize(kind, n), want = defaults(kind, n, size)): string[] {
	const l = layout(kind, n, size, want);
	const floor = l.spots.filter((s) => s.y === 0).map((s) => ({ id: s.id, rect: footprint(s) }));
	const out: string[] = [];
	for (const [i, a] of floor.entries()) {
		if (a.rect.x0 < -0.01 || a.rect.z0 < -0.01 || a.rect.x1 > l.w + 0.01 || a.rect.z1 > l.d + 0.01) out.push(`${a.id} outside`);
		for (const b of floor.slice(i + 1)) if (overlap(a.rect, b.rect) && [a.id, b.id].sort().join() !== 'f04,f11') out.push(`${a.id} × ${b.id}`);
	}
	return out;
}

test('every object of every size holds all it needs, and nothing overlaps', () => {
	for (const [kind, n] of objects) {
		const size = autoSize(kind, n);
		const want = defaults(kind, n, size);
		const { placed } = layout(kind, n, size, want);
		for (const [id, count] of Object.entries(want)) expect(placed[id as ThingId] ?? 0, `${kind} ${n}: ${id}`).toBe(count);
		expect(problems(kind, n), `${kind} ${n}`).toEqual([]);
	}
});

test('own sizes: from the smallest to the largest room nothing overlaps', () => {
	for (const [kind, n] of objects) {
		const limits = sizeLimits(kind, n);
		if (!limits || n % 3) continue;
		for (const w of [limits.w[0], (limits.w[0] + limits.w[1]) / 2, limits.w[1]]) for (const d of limits.d) expect(problems(kind, n, { w, d }), `${kind} ${n} ${w}×${d}`).toEqual([]);
	}
});

test('no furniture stands in a doorway', () => {
	for (const [kind, n] of objects) {
		const l = layout(kind, n, autoSize(kind, n), defaults(kind, n, autoSize(kind, n)));
		for (const wall of l.walls)
			for (const o of wall.openings.filter((o) => o.kind === 'door')) {
				const flat = wall.z0 === wall.z1;
				const [x, z] = flat ? [wall.x0 + o.at, wall.z0] : [wall.x0, wall.z0 + o.at];
				const way = { x0: x - (flat ? 0.33 : 0.5), x1: x + (flat ? 0.33 : 0.5), z0: z - (flat ? 0.5 : 0.33), z1: z + (flat ? 0.5 : 0.33) };
				expect(l.spots.filter((s) => s.y === 0 && overlap(footprint(s), way)).map((s) => s.id), `${kind} ${n}`).toEqual([]);
			}
	}
});

test('sizes of things are the sizes in the catalogue', () => {
	let checked = 0;
	for (const [id, { size }] of Object.entries(THINGS)) {
		const text = details[id]?.specs.find((s) => s.label.ru === 'Размеры')?.value.ru;
		const numbers = text?.replace(/,/g, '.').match(/[\d.]+/g)?.map(Number);
		if (!numbers) continue;
		checked++;
		numbers.forEach((cm, i) => expect(size[i], `${id} ${text}`).toBeCloseTo(cm / 100, 2));
	}
	expect(checked).toBeGreaterThan(8);
	for (const id of Object.keys(THINGS)) expect(products.some((p) => p.id === id), id).toBe(true);
	for (const kind of KINDS) for (const id of EXTRAS[kind]) expect(id in GHOSTS).toBe(false);
});

const office: Project = { ...start('office'), n: 12 };

test('the list is what stands in the room, dearest first, finishes last', () => {
	const l = build(office, products);
	const lines = shopping(l, office, products);
	const count = Object.fromEntries(lines.map((x) => [x.id, x.count]));
	expect(count).toMatchObject({ f04: 12, f05: 12, f08: 2, f06: 1, t11: 1 });
	const price = (id: string) => products.find((p) => p.id === id)!.minPrice!;
	expect(lines.find((x) => x.id === 'f05')!.sum).toBe(price('f05') * 12);
	const things = lines.filter((x) => !x.finish).map((x) => x.sum!);
	expect(things).toEqual([...things].sort((a, b) => b - a));
	expect(lines.slice(things.length).map((x) => x.finish)).toEqual(expect.arrayContaining(['laminate', 'paint']));
	expect(total(lines)).toBe(lines.reduce((s, x) => s + x.sum!, 0));
});

test('chairs are sold in fours: a café for 40 needs ten sets', () => {
	const cafe = { ...start('cafe'), n: 40 };
	const l = build(cafe, products);
	expect(l.spots.filter((s) => s.id === 'f11')).toHaveLength(40);
	expect(l.placed.f11).toBe(10);
});

test('finishes: bathrooms are tiled, a hotel bathroom is not counted twice', () => {
	const flat = build(start('flat'), products);
	expect(floorTotal(flat)).toBeCloseTo(flat.w * flat.d, 1);
	expect(finishes(flat, 'laminate', 'paint').map((f) => f.key)).toEqual(['laminate', 'floorTile', 'paint', 'wallTile', 'grout']);
	expect(finishes(flat, 'none', 'none')).toEqual([]);
	const hotel = build({ ...start('hotel'), n: 7 }, products);
	// 7 номеров по 18 м² и коридор на 4 номера в длину
	expect(floorTotal(hotel)).toBeCloseTo(7 * 18 + 4 * 3.6 * 1.5, 1);
	const tiles = finishes(hotel, 'laminate', 'none').find((f) => f.key === 'floorTile')!;
	expect(tiles.packs).toBe(Math.ceil((7 * 4 * 1.1) / 1.44));
});

test('changing a quantity: it fits, it does not fit, it has nothing to stand on', () => {
	const more = setCount(office, 'f08', 4, products) as Project;
	expect(build(more, products).placed.f08).toBe(4);
	expect(setCount(office, 'f01', 30, products)).toEqual({ full: true });
	const bare = setCount(office, 'f06', 0, products) as Project;
	expect(build(bare, products).placed.t11).toBeUndefined();
	expect(setCount(bare, 't11', 1, products)).toEqual({ base: ['f07', 'f06'] });
	// Комод вернули — вернулась и кофемашина
	expect(build(setCount(bare, 'f06', 1, products) as Project, products).placed.t11).toBe(1);
	expect(addable(bare, build(bare, products), products).map((p) => p.id)).toEqual(expect.arrayContaining(['f06', 'f01']));
});

test('another number of people counts anew but keeps what was removed and added', () => {
	const own: Project = { ...office, counts: { f05: 20, t11: 0, f01: 1 } };
	expect(setNumber(own, 20).counts).toEqual({ t11: 0, f01: 1 });
	expect(build(setNumber(own, 20), products).placed.f05).toBe(20);
	expect(setNumber({ ...start('flat'), size: { w: 9, d: 9 } }, 3).size).toBeNull();
});

test('a tight room holds fewer desks than asked', () => {
	const tight = build({ ...office, size: { w: 4, d: 4 } }, products);
	expect(tight.placed.f04).toBeGreaterThan(0);
	expect(tight.placed.f04).toBeLessThan(12);
	expect(tight.placed.f05).toBeLessThanOrEqual(12);
});

test('budget: the least needed goes first, the core stays', () => {
	const sum = (p: Project) => total(shopping(build(p, products), p, products));
	const cut = fit(office, sum(office) - 5_000_000, products);
	expect(sum(cut)).toBeLessThanOrEqual(sum(office) - 5_000_000);
	expect(build(cut, products).placed.f05).toBe(12);
	expect(cut.counts.t11).toBe(0);
	expect(fit(office, sum(office), products)).toEqual(office);
	const poor = build(fit(start('kitchen'), 1, products), products).placed;
	expect(poor.f07).toBe(1);
});

test('a project survives the trip through a link, a broken link does not', () => {
	const own: Project = { kind: 'office', n: 9, size: { w: 7.5, d: 6 }, floor: 'tile', walls: 'none', counts: { f01: 1, t11: 0 } };
	const query = projectQuery(own);
	expect(query).toBe('object=office&n=9&size=7.5x6&floor=tile&walls=none&items=f01-1.t11-0');
	expect(readProject(new URLSearchParams(query))).toEqual(own);
	expect(readProject(new URLSearchParams('object=cafe'))).toEqual(start('cafe'));
	for (const [from, to] of [['office', 'palace'], ['n=9', 'n=900'], ['n=9', 'n=1.5'], ['7.5x6', '7.5'], ['7.5x6', '99x99'], ['7.5x6', '7x6x5'], ['tile', 'gold'], ['f01-1', 'z99-1'], ['f01-1', '<b>']])
		expect(readProject(new URLSearchParams(query.replace(from, to))), `${from} → ${to}`).toBeNull();
	expect(readProject(new URLSearchParams())).toBeNull();
});
