import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { Product } from '../types.ts';
import { autoSize, defaults, EXTRAS, KINDS, layout, NUMBER, sizeLimits, type Kind } from './layout.ts';
import { addable, build, finishes, fit, floorTotal, groups, projectQuery, readProject, setCount, setNumber, shopping, start, swap, type Project, type Slot } from './plan.ts';
import { footprint, overlap } from './space.ts';
import { GHOSTS, THINGS, type ThingId } from './things.ts';
import { total } from '../catalog/basket.ts';
import { MATERIALS } from '../repair/calc.ts';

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
function problems(kind: Kind, n: number, size = autoSize(kind, n), want = defaults(kind, n, size), l = layout(kind, n, size, want)): string[] {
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

test('a bathroom: tiles only, what the catalogue has is in the total, the plumbing is only drawn', () => {
	const bath = start('bath');
	const l = build(bath, products);
	expect(l.placed).toEqual({ t02: 1, t10: 1 });
	expect(l.spots.map((s) => s.id).sort()).toEqual(['sink', 't02', 't10', 'toilet']);
	expect(build(start('flat'), products).spots.some((s) => s.id === 'shower')).toBe(true);
	expect(shopping(l, bath, products).map((x) => x.id).sort()).toEqual(['q01', 'q11', 'q12', 't02', 't10']);
	// Стены 2 × (2,4 + 2) × 2,7 м без двери, запас 10%, в упаковке 1,44 м²
	expect(finishes(l, 'tile', 'tile').find((f) => f.key === 'wallTile')!.packs).toBe(Math.ceil(((2 * 4.4 * 2.7 - 0.9 * 2.1) * 1.1) / 1.44));
	expect(finishes(l, 'none', 'none')).toEqual([]);
	expect(readProject(new URLSearchParams(projectQuery(bath)))).toEqual(bath);
	// Обоев в санузле нет, а плитки на стенах спальни
	for (const bad of ['object=bath&walls=paint', 'object=bath&floor=laminate', 'object=bedroom&walls=tile']) expect(readProject(new URLSearchParams(bad)), bad).toBeNull();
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

/* ---------- Выбор товара ---------- */

/* В настоящем каталоге на каждое место пока один товар: пробуем с добавленными */
const extra = (id: string, title: string, minPrice: number) => ({ ...products.find((p) => p.id === 'f11')!, id, minPrice, title: { ru: title, uz: title, en: title } }) as Product;
const wide: Product[] = [
	...products,
	extra('p1', 'Стул белый', 450_000),
	extra('p2', 'Стул красный', 520_000),
	extra('p3', 'Стулья серые, комплект 6 шт', 2_400_000),
	extra('p4', 'Стол обеденный 180×90', 3_900_000),
	extra('p5', 'Диван 200×90', 4_300_000),
	{ ...extra('p6', 'Ламинат 32 класс Орех 2 м², м²', 99_000), cat: 'qurilish' } as Product
];
const kitchen = start('kitchen');
const pickOf = (p: Project, slot: Slot) => p.picks?.[slot];
const chairs = (p: Project, list = wide) => Object.fromEntries((build(p, list).parts.f11 ?? []).map(({ of, count }) => [of.product, count]));
const seen = (p: Project) => build(p, wide).spots.filter((s) => s.id === 'f11').map((s) => s.of?.product).sort();
const ok = (x: ReturnType<typeof swap>): Project => {
	expect(x).toHaveProperty('kind');
	return x as Project;
};

test('another product takes the whole place: as many chairs as there were', () => {
	const white = ok(swap(kitchen, 'f11', 'p1', wide));
	expect(chairs(kitchen)).toEqual({ f11: 1 });
	expect(chairs(white)).toEqual({ p1: 4 });
	expect(seen(white)).toEqual(['p1', 'p1', 'p1', 'p1']);
	expect(shopping(build(white, wide), white, wide).find((x) => x.id === 'p1')).toMatchObject({ thing: 'f11', count: 4, sum: 1_800_000 });
	// Обратно — и от выбора не осталось следа
	expect(ok(swap(white, 'f11', 'f11', wide))).toEqual(kitchen);
	// Комплект по шесть: меньше одного не купить
	expect(chairs(ok(swap(kitchen, 'f11', 'p3', wide)))).toEqual({ p3: 1 });
	expect(chairs(ok(swap({ ...start('cafe'), n: 40 }, 'f11', 'p3', wide)))).toEqual({ p3: 7 });
});

test('two of these and two of those', () => {
	let p = ok(swap(kitchen, 'f11', 'p1', wide));
	p = ok(setCount(p, 'f11', 2, wide, 'p1'));
	p = ok(setCount(p, 'f11', 2, wide, 'p2'));
	expect(chairs(p)).toEqual({ p1: 2, p2: 2 });
	expect(seen(p)).toEqual(['p1', 'p1', 'p2', 'p2']);
	const [group] = groups(build(p, wide), wide).filter((g) => g.id === 'f11');
	expect(group).toMatchObject({ pieces: 4, sum: 1_940_000 });
	expect(group.lines.map((l) => [l.id, l.count])).toEqual([['p2', 2], ['p1', 2]]);
	expect(problems('kitchen', 0, undefined, undefined, build(p, wide))).toEqual([]);

	// Один вид убрали — остался другой, и он теперь главный
	const red = ok(setCount(p, 'f11', 0, wide, 'p1'));
	expect(chairs(red)).toEqual({ p2: 2 });
	expect(pickOf(red, 'f11')).toEqual({ main: 'p2' });
	const none = ok(setCount(red, 'f11', 0, wide, 'p2'));
	expect(build(none, wide).placed.f11).toBeUndefined();
	// Третий вид поверх двух не вытесняет их молча
	const third = setCount(p, 'f11', 1, wide, 'f11');
	if ('kind' in third) expect(chairs(third)).toMatchObject({ p1: 2, p2: 2, f11: 1 });
	else expect(third).toEqual({ full: true });
});

test('a set of four and two more chairs: the set is bought whole', () => {
	const p = ok(setCount(start('cafe'), 'f11', 2, wide, 'p1'));
	const before = build(start('cafe'), wide);
	const l = build(p, wide);
	expect(chairs(p)).toEqual({ f11: before.placed.f11, p1: 2 });
	expect(l.spots.filter((s) => s.id === 'f11')).toHaveLength(before.placed.f11! * 4 + 2);
	expect(problems('cafe', p.n, undefined, undefined, l)).toEqual([]);
});

test('other sizes stand without overlapping, a thing too big is refused', () => {
	for (const [kind, n] of objects) {
		let p: Project = { ...start(kind), n };
		for (const [slot, product] of [['f04', 'p4'], ['f01', 'p5'], ['f11', 'p2'], ['f05', 'f11'], ['t09', 't06']] as [Slot, string][]) {
			const next = swap(p, slot, product, wide);
			if ('kind' in next) p = next;
		}
		expect(problems(kind, n, undefined, undefined, build(p, wide)), `${kind} ${n}`).toEqual([]);
	}
	const huge = [...wide, extra('p7', 'Диван 390×170', 1)];
	expect(swap({ ...start('living'), size: { w: 4, d: 3.5 } }, 'f01', 'p7', huge)).toEqual({ full: true });
});

test('the real catalogue: soft chairs at the desks, porcelain on the bathroom walls', () => {
	const six: Project = { ...start('office'), n: 6 };
	const soft = ok(swap(six, 'f05', 'f11', products));
	const line = shopping(build(soft, products), soft, products).find((x) => x.thing === 'f05')!;
	expect(line).toMatchObject({ id: 'f11', count: 2 });
	expect(build(soft, products).spots.filter((s) => s.id === 'f05')).toHaveLength(8);
	const flat = ok(swap(start('flat'), 'wallTile', MATERIALS.floorTile.id, products));
	const tiles = shopping(build(flat, products), flat, products).filter((x) => x.id === MATERIALS.floorTile.id);
	expect(tiles.map((x) => x.finish).sort()).toEqual(['floorTile', 'wallTile']);
});

test('another laminate: its own pack, price and tint', () => {
	const living = start('living');
	const own = ok(swap(living, 'laminate', 'p6', wide));
	const line = shopping(build(own, wide), own, wide).find((x) => x.finish === 'laminate')!;
	const l = build(own, wide);
	expect(line).toMatchObject({ id: 'p6', count: Math.ceil((l.w * l.d * 1.1) / 2 - 1e-9) });
	expect(line.sum).toBe(line.count * 2 * 99_000);
	expect(ok(swap(own, 'laminate', 'q04', wide))).toEqual(living);
});

test('the choice stays when the number of people changes, and yields to a budget', () => {
	const seats = (p: Project) => build(p, wide).spots.filter((s) => s.id === 'f11').length;
	const cafe = ok(setCount(ok(swap(start('cafe'), 'f11', 'p1', wide)), 'f11', 6, wide, 'p2'));
	for (const n of [8, 40]) {
		const next = setNumber(cafe, n);
		expect(pickOf(next, 'f11'), `${n}`).toEqual({ main: 'p1', more: { p2: 6 } });
		expect(seats(next), `${n}`).toBe(n);
		expect(chairs(next), `${n}`).toEqual({ p1: n - 6, p2: 6 });
	}
	const four = setNumber(cafe, 4);
	expect(seats(four)).toBe(4);

	const sum = (p: Project) => total(shopping(build(p, wide), p, wide));
	const rich = ok(swap(start('living'), 'f01', 'p5', wide));
	expect(sum(rich)).not.toBe(sum(start('living')));
	const cut = fit(rich, sum(rich) - 1, wide);
	expect(sum(cut)).toBeLessThan(sum(rich));
	expect(pickOf(cut, 'f01')).toEqual({ main: 'p5' });
});

test('the choice travels in the link, old links open as before', () => {
	let p = ok(swap(kitchen, 'f11', 'p1', wide));
	p = ok(setCount(ok(setCount(p, 'f11', 2, wide, 'p1')), 'f11', 2, wide, 'p2'));
	p = ok(swap(p, 'floorTile', 'q11', products));
	const query = projectQuery(p);
	expect(query).toMatch(/&items=f11-2&pick=f11-p1\.f11-p2-2/);
	expect(readProject(new URLSearchParams(query))).toEqual(p);
	expect(projectQuery(kitchen)).not.toContain('pick');
	expect(readProject(new URLSearchParams('object=kitchen&floor=tile&walls=paint&items=f11-2'))).toEqual({ ...kitchen, counts: { f11: 2 } });
	for (const bad of ['f11', 'f11-', 'z99-p1', 'f11-<b>', 'gold-q01', 'wallTile-q01-2', 'f11-p1-9999', 'constructor-p1', 'f11-p1-2-3'])
		expect(readProject(new URLSearchParams(`object=kitchen&pick=${encodeURIComponent(bad)}`)), bad).toBeNull();
	// Товар сняли с продажи или он не сюда: на его месте обычный
	for (const gone of ['f11-p99', 'f11-f01', 'f11-p99-2']) expect(chairs(readProject(new URLSearchParams(`object=kitchen&pick=${gone}`))!, products), gone).toEqual({ f11: 1 });
	// Обычного товара нет, а другой есть
	expect(chairs(kitchen, wide.filter((x) => x.id !== 'f11'))).toEqual({ p1: 4 });
});
