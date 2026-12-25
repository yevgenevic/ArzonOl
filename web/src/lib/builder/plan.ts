import { toLine, total, type Line } from '../catalog/basket.ts';
import { COATS, DOOR as DOOR_AREA, GROUT_FLOOR, GROUT_WALL, MATERIALS, PAINT_PER_LITRE, paperLength, SPARE, toBuy, WINDOW as WINDOW_AREA, type MaterialKey } from '../repair/calc.ts';
import type { Product } from '../types.ts';
import { autoSize, BASES, defaults, EXTRAS, HEIGHT, KINDS, layout, NUMBER, sizeLimits, type Counts, type Kind, type Layout, type Room, type Size } from './layout.ts';
import { isThing, type ThingId } from './things.ts';

/* Выбор человека → комната и список покупок */
export type FloorFinish = 'laminate' | 'tile' | 'none';
export type WallFinish = 'paint' | 'wallpaper' | 'none';
export interface Project {
	kind: Kind;
	n: number;
	/* null — размер подбираем сами */
	size: Size | null;
	floor: FloorFinish;
	walls: WallFinish;
	/* Что человек поменял: сколько штук вместо обычного */
	counts: Counts;
}
export const FLOORS: FloorFinish[] = ['laminate', 'tile', 'none'];
export const WALLS: WallFinish[] = ['paint', 'wallpaper', 'none'];

export const start = (kind: Kind): Project => ({ kind, n: NUMBER[kind]?.start ?? 0, size: null, floor: kind === 'cafe' || kind === 'kitchen' ? 'tile' : 'laminate', walls: 'paint', counts: {} });

export const sizeFor = (p: Project): Size => p.size ?? autoSize(p.kind, p.n);

/* Чего нет в каталоге, того нет ни в комнате, ни в списке. Обычный набор считаем по
   подобранному размеру: в тесной комнате кондиционеров столько, сколько нужно ей */
export function wanted(p: Project, products: Pick<Product, 'id'>[]): Counts {
	const sold = new Set(products.map((x) => x.id));
	const all = { ...defaults(p.kind, p.n, sizeFor(p)), ...p.counts };
	return Object.fromEntries(Object.entries(all).filter(([id, count]) => count! > 0 && sold.has(id)));
}

export const build = (p: Project, products: Pick<Product, 'id'>[]): Layout => layout(p.kind, p.n, sizeFor(p), wanted(p, products));

/* ---------- Отделка ---------- */

const area = (rooms: Room[]) => rooms.reduce((s, r) => s + r.w * r.d, 0);
const perimeter = (rooms: Room[]) => rooms.reduce((s, r) => s + 2 * (r.w + r.d), 0);
const wallArea = (rooms: Room[]) => rooms.reduce((s, r) => s + Math.max(0, 2 * (r.w + r.d) * HEIGHT - r.doors * DOOR_AREA - r.windows * WINDOW_AREA), 0);

/* Санузел входит в номер гостиницы: из пола номера его вычитаем */
function split(rooms: Room[]): { dry: Room[]; wet: Room[]; inside: number } {
	const wet = rooms.filter((r) => r.kind === 'bath');
	const dry = rooms.filter((r) => r.kind !== 'bath');
	const within = (b: Room, r: Room) => b.x >= r.x - 0.01 && b.z >= r.z - 0.01 && b.x + b.w <= r.x + r.w + 0.01 && b.z + b.d <= r.z + r.d + 0.01;
	return { dry, wet, inside: area(wet.filter((b) => dry.some((r) => within(b, r)))) };
}

export function floorTotal(l: Layout): number {
	const { dry, wet, inside } = split(l.rooms);
	return area(dry) + area(wet) - inside;
}

export interface Finish {
	key: MaterialKey;
	packs: number;
	amount: number;
}
export function finishes(l: Layout, floor: FloorFinish, walls: WallFinish): Finish[] {
	const { dry, wet, inside } = split(l.rooms);
	const [dryFloor, wetFloor] = [area(dry) - inside, area(wet)];
	const out: Finish[] = [];
	const add = (key: MaterialKey, quantity: number) => {
		const need = toBuy(key, quantity);
		if (need.packs > 0) out.push({ key, ...need });
	};
	// В санузле плитка при любом выборе, если полы и стены вообще меняют
	const tiledFloor = floor === 'none' ? 0 : wetFloor + (floor === 'tile' ? dryFloor : 0);
	const tiledWalls = walls === 'none' ? 0 : wallArea(wet);
	if (floor === 'laminate') add('laminate', dryFloor * SPARE);
	add('floorTile', tiledFloor * SPARE);
	if (walls === 'paint') add('paint', (wallArea(dry) * COATS * SPARE) / PAINT_PER_LITRE);
	if (walls === 'wallpaper') add('wallpaper', paperLength(perimeter(dry), HEIGHT));
	add('wallTile', tiledWalls * SPARE);
	add('grout', tiledFloor * GROUT_FLOOR + tiledWalls * GROUT_WALL);
	return out;
}

/* ---------- Список покупок ---------- */

export interface BuyLine extends Line {
	id: string;
	/* Мебель и техника: штук или комплектов. У отделки — сколько упаковок */
	count: number;
	finish?: MaterialKey;
}
export function shopping(l: Layout, p: Pick<Project, 'floor' | 'walls'>, products: Product[]): BuyLine[] {
	const find = (id: string) => products.find((x) => x.id === id);
	const things = (Object.entries(l.placed) as [ThingId, number][]).flatMap(([id, count]) => {
		const product = find(id);
		return product ? [{ id, count, ...toLine(product, count) }] : [];
	});
	const finish = finishes(l, p.floor, p.walls).flatMap(({ key, packs, amount }) => {
		const product = find(MATERIALS[key].id);
		return product ? [{ id: product.id, count: packs, finish: key, ...toLine(product, amount) }] : [];
	});
	// Сначала то, на что уходит больше денег
	const bySum = (a: BuyLine, b: BuyLine) => (b.sum ?? 0) - (a.sum ?? 0) || a.id.localeCompare(b.id);
	return [...things.sort(bySum), ...finish.sort(bySum)];
}

/* Что ещё можно поставить: из обычного набора убранное и из дополнительного */
export function addable(p: Project, l: Layout, products: Product[]): Product[] {
	const ids = new Set([...(Object.keys(defaults(p.kind, p.n, sizeFor(p))) as ThingId[]), ...EXTRAS[p.kind]]);
	return [...ids].filter((id) => !l.placed[id]).flatMap((id) => products.find((x) => x.id === id) ?? []);
}

/* Другое число людей или комнат: убранное и добавленное человеком остаётся, а сколько чего
   нужно, считаем заново. Свой размер квартиры зависит от числа комнат, поэтому сбрасывается */
export function setNumber(p: Project, n: number): Project {
	const usual = defaults(p.kind, p.n, sizeFor(p));
	const counts = Object.fromEntries((Object.entries(p.counts) as [ThingId, number][]).filter(([id, count]) => count === 0 || !usual[id]));
	return { ...p, n, size: p.kind === 'flat' ? null : p.size, counts };
}

/* Поменять количество. Ответ — новый проект или причина, почему столько не поставить */
export type Refusal = { full: true } | { base: ThingId[] };
export function setCount(p: Project, id: ThingId, count: number, products: Product[]): Project | Refusal {
	const now = build(p, products).placed;
	const next: Project = { ...p, counts: { ...p.counts, [id]: Math.max(0, count) } };
	// Лишние запросы, которые не поместились раньше, забываем: иначе они всплыли бы сами
	for (const key of Object.keys(next.counts) as ThingId[]) if (key !== id && next.counts[key]! > (now[key] ?? 0) && !BASES[key]) next.counts[key] = now[key] ?? 0;
	if (count <= (now[id] ?? 0)) return next;
	const placed = build(next, products).placed;
	if ((placed[id] ?? 0) >= count) return next;
	const bases = BASES[id]?.filter((b) => products.some((x) => x.id === b));
	return bases?.length && !bases.some((b) => placed[b]) ? { base: bases } : { full: true };
}

/* ---------- Бюджет ---------- */

/* Чем жертвуем первым, если денег не хватает */
const SPARE_FIRST: ThingId[] = ['t09', 't11', 't05', 'f01', 't04', 't01', 'f08', 'f06', 't08', 'f12', 't03', 'f09', 't02', 't07', 'f03', 'f11', 't12'];
/* Без чего объект теряет смысл */
const CORE: Record<Kind, ThingId[]> = { flat: ['f01'], office: [], cafe: ['f11', 'f07', 't12'], hotel: ['t10'], bedroom: [], living: ['f01'], kitchen: ['t12', 'f11'] };

export function fit(p: Project, budget: number, products: Product[]): Project {
	let next = p;
	const sum = (x: Project) => total(shopping(build(x, products), x, products));
	for (const id of SPARE_FIRST) {
		if (sum(next) <= budget) break;
		if (CORE[p.kind].includes(id) || !build(next, products).placed[id]) continue;
		next = { ...next, counts: { ...next.counts, [id]: 0 } };
	}
	return next;
}

/* ---------- Ссылка ---------- */

export function projectQuery(p: Project): string {
	const q = new URLSearchParams({ object: p.kind });
	if (NUMBER[p.kind]) q.set('n', `${p.n}`);
	if (p.size) q.set('size', `${p.size.w}x${p.size.d}`);
	q.set('floor', p.floor);
	q.set('walls', p.walls);
	const own = Object.entries(p.counts);
	if (own.length) q.set('items', own.map(([id, count]) => `${id}-${count}`).join('.'));
	return q.toString();
}

/* Адрес могли обрезать или поправить руками: хоть что-то не так — null */
export function readProject(query: Pick<URLSearchParams, 'get'>): Project | null {
	const kind = KINDS.find((k) => k === query.get('object'));
	if (!kind) return null;
	const base = start(kind);
	const range = NUMBER[kind];
	const n = range ? Number(query.get('n') ?? range.start) : 0;
	if (range && !(Number.isInteger(n) && n >= range.min && n <= range.max && (n - range.min) % range.step === 0)) return null;
	const floor = FLOORS.find((f) => f === (query.get('floor') ?? base.floor));
	const walls = WALLS.find((f) => f === (query.get('walls') ?? base.walls));
	if (!floor || !walls) return null;

	let size: Size | null = null;
	const text = query.get('size');
	if (text) {
		const [w, d, rest] = text.split('x').map(Number);
		const limits = sizeLimits(kind, n);
		if (!limits || rest !== undefined || !(w >= limits.w[0] && w <= limits.w[1] && d >= limits.d[0] && d <= limits.d[1])) return null;
		size = { w, d };
	}
	const counts: Counts = {};
	for (const part of (query.get('items') ?? '').split('.').filter(Boolean)) {
		const [, id, count] = /^([a-z]\d\d)-(\d{1,3})$/.exec(part) ?? [];
		if (!id || !isThing(id)) return null;
		counts[id] = Number(count);
	}
	return { kind, n, size, floor, walls, counts };
}
