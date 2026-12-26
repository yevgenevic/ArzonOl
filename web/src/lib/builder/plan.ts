import { toLine, total, type Line } from '../catalog/basket.ts';
import { COATS, DOOR as DOOR_AREA, GROUT_FLOOR, GROUT_WALL, MATERIALS, PAINT_PER_LITRE, paperLength, SPARE, toBuy, WINDOW as WINDOW_AREA, type MaterialKey } from '../repair/calc.ts';
import type { Product } from '../types.ts';
import { materials, variants, type Material, type Variant } from './fits.ts';
import { autoSize, BASES, defaults, EXTRAS, HEIGHT, KINDS, layout, NUMBER, sizeLimits, type Counts, type Kind, type Layout, type Part, type Parts, type Room, type Size } from './layout.ts';
import { isThing, packOf, type Shape, type ThingId } from './things.ts';

/* Выбор человека → комната и список покупок */
export type FloorFinish = 'laminate' | 'tile' | 'none';
export type WallFinish = 'paint' | 'wallpaper' | 'tile' | 'none';
export interface Project {
	kind: Kind;
	n: number;
	/* null — размер подбираем сами */
	size: Size | null;
	floor: FloorFinish;
	walls: WallFinish;
	/* Что человек поменял: сколько штук вместо обычного */
	counts: Counts;
	/* Какие товары он выбрал вместо обычных */
	picks?: Picks;
}
/* main — товар вместо обычного, его число в counts. more — ещё товары рядом с ним, у каждого
   своё число: два таких стула и два других */
export interface Choice {
	main?: string;
	more?: Record<string, number>;
}
export type Slot = ThingId | MaterialKey;
export type Picks = Partial<Record<Slot, Choice>>;
/* В санузле только плитка. В квартире и гостинице он облицован при любом выборе, поэтому
   плитки для стен там в списке нет */
export const floorsFor = (kind: Kind): FloorFinish[] => (kind === 'bath' ? ['tile', 'none'] : ['laminate', 'tile', 'none']);
export const wallsFor = (kind: Kind): WallFinish[] => (kind === 'bath' ? ['tile', 'none'] : ['paint', 'wallpaper', 'none']);

export const start = (kind: Kind): Project => ({ kind, n: NUMBER[kind]?.start ?? 0, size: null, floor: kind === 'cafe' || kind === 'kitchen' ? 'tile' : floorsFor(kind)[0], walls: wallsFor(kind)[0], counts: {} });

export const sizeFor = (p: Project): Size => p.size ?? autoSize(p.kind, p.n);

/* Чего нет в каталоге, того нет ни в комнате, ни в списке. Обычный набор считаем по
   подобранному размеру: в тесной комнате кондиционеров столько, сколько нужно ей.
   Главный товар места идёт первым, даже если рядом с ним уже хватает других */
function mainOf(p: Project, id: ThingId, products: Product[]): Variant | undefined {
	const sold = variants(id, p.kind, products);
	return sold.find((v) => v.product === p.picks?.[id]?.main) ?? sold[0];
}
export function parts(p: Project, products: Product[]): Parts {
	const usual = defaults(p.kind, p.n, sizeFor(p));
	const out: Parts = {};
	for (const id of new Set([...Object.keys(usual), ...Object.keys(p.counts), ...Object.keys(p.picks ?? {})].filter(isThing))) {
		const main = mainOf(p, id, products);
		if (!main) continue;
		const more = Object.entries(p.picks?.[id]?.more ?? {}).flatMap(([product, count]): Part[] => {
			const of = variants(id, p.kind, products).find((v) => v.product === product);
			return of && of !== main && count > 0 ? [{ of, count }] : [];
		});
		// Сколько нужно объекту, минус то, что человек уже взял другими товарами
		const need = (usual[id] ?? 0) * packOf(id) - pieces(more);
		const count = p.counts[id] ?? Math.max(0, Math.ceil(need / main.pack));
		if (count > 0 || more.length) out[id] = [{ of: main, count }, ...more];
	}
	return out;
}
const pieces = (list: Part[] | undefined) => (list ?? []).reduce((sum, { of, count }) => sum + count * of.pack, 0);
const bought = (list: Part[] | undefined, product: string | undefined) => list?.find((x) => x.of.product === product)?.count ?? 0;

export const wanted = (p: Project, products: Product[]): Counts => Object.fromEntries(Object.entries(parts(p, products)).map(([id, list]) => [id, list!.reduce((sum, x) => sum + x.count, 0)]));

/* Другие товары садятся за стол первыми: из комплекта на четверых за ним останется столько, сколько мест */
export function build(p: Project, products: Product[]): Layout {
	const list = Object.entries(parts(p, products)) as [ThingId, Part[]][];
	return layout(p.kind, p.n, sizeFor(p), {}, Object.fromEntries(list.map(([id, [main, ...more]]) => [id, [...more, main]])));
}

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
	/* Нет, если такого материала сейчас нет в каталоге */
	of?: Material;
}
export function material(key: MaterialKey, picks: Picks | undefined, products: Product[]): Material | undefined {
	const sold = materials(key, products);
	return sold.find((m) => m.product === picks?.[key]?.main) ?? sold[0];
}
export function finishes(l: Layout, floor: FloorFinish, walls: WallFinish, choose: (key: MaterialKey) => Material | undefined = () => undefined): Finish[] {
	const { dry, wet, inside } = split(l.rooms);
	const [dryFloor, wetFloor] = [area(dry) - inside, area(wet)];
	const out: Finish[] = [];
	const add = (key: MaterialKey, quantity: number) => {
		const of = choose(key);
		const need = toBuy(key, quantity, of);
		if (need.packs > 0) out.push({ key, ...need, ...(of ? { of } : {}) });
	};
	// В санузле плитка при любом выборе, если полы и стены вообще меняют
	const tiledFloor = floor === 'none' ? 0 : wetFloor + (floor === 'tile' ? dryFloor : 0);
	const tiledWalls = walls === 'none' ? 0 : wallArea(wet);
	if (floor === 'laminate') add('laminate', dryFloor * SPARE);
	add('floorTile', tiledFloor * SPARE);
	if (walls === 'paint') add('paint', (wallArea(dry) * COATS * SPARE) / PAINT_PER_LITRE);
	if (walls === 'wallpaper') add('wallpaper', paperLength(perimeter(dry), HEIGHT, choose('wallpaper')));
	add('wallTile', tiledWalls * SPARE);
	add('grout', tiledFloor * GROUT_FLOOR + tiledWalls * GROUT_WALL);
	return out;
}

/* ---------- Список покупок ---------- */

export interface BuyLine extends Line {
	id: string;
	/* Мебель и техника: штук или комплектов. У отделки — сколько упаковок */
	count: number;
	/* Место в комнате и что на нём стоит */
	thing?: ThingId;
	of?: Variant;
	finish?: MaterialKey;
	/* Упаковка неизвестна: показываем только метры */
	loose?: true;
}
/* Место в комнате целиком: на нём могут стоять два разных товара */
export interface Group {
	id: ThingId;
	/* Как назвать: вместо робота может стоять обычный пылесос */
	is: Shape;
	lines: BuyLine[];
	/* Сколько предметов видно в комнате: четыре стула, а не один комплект */
	pieces: number;
	sum: number;
}
export function groups(l: Layout, products: Product[]): Group[] {
	return (Object.entries(l.parts) as [ThingId, Part[]][])
		.map(([id, list]) => {
			const lines = list.flatMap(({ of, count }): BuyLine[] => {
				const product = products.find((x) => x.id === of.product);
				return product ? [{ id: product.id, thing: id, of, count, ...toLine(product, count) }] : [];
			});
			const shapes = new Set(list.map(({ of }) => of.shape));
			return { id, is: shapes.size === 1 ? list[0].of.shape : id, lines: lines.sort(bySum), pieces: pieces(list), sum: total(lines) };
		})
		.filter((g) => g.lines.length)
		.sort((a, b) => b.sum - a.sum || a.id.localeCompare(b.id));
}
const bySum = (a: BuyLine, b: BuyLine) => (b.sum ?? 0) - (a.sum ?? 0) || a.id.localeCompare(b.id);

/* Сначала то, на что уходит больше денег; товары одного места стоят рядом */
export function shopping(l: Layout, p: Pick<Project, 'floor' | 'walls' | 'picks'>, products: Product[]): BuyLine[] {
	const finish = finishes(l, p.floor, p.walls, (key) => material(key, p.picks, products)).flatMap(({ key, packs, amount, of }): BuyLine[] => {
		const product = products.find((x) => x.id === of?.product);
		return product ? [{ id: product.id, count: packs, finish: key, ...(of?.loose ? { loose: true as const } : {}), ...toLine(product, amount) }] : [];
	});
	return [...groups(l, products).flatMap((g) => g.lines), ...finish.sort(bySum)];
}

/* Что ещё можно поставить: из обычного набора убранное и из дополнительного */
export function addable(p: Project, l: Layout, products: Product[]): { id: ThingId; product: Product }[] {
	const ids = new Set([...(Object.keys(defaults(p.kind, p.n, sizeFor(p))) as ThingId[]), ...EXTRAS[p.kind]]);
	return [...ids].filter((id) => !l.placed[id]).flatMap((id) => {
		const product = products.find((x) => x.id === variants(id, p.kind, products)[0]?.product);
		return product ? [{ id, product }] : [];
	});
}

/* Другое число людей или комнат: убранное и добавленное человеком остаётся, а сколько чего
   нужно, считаем заново: недостающее добирает главный товар места. Свой размер квартиры
   зависит от числа комнат, поэтому сбрасывается */
export function setNumber(p: Project, n: number): Project {
	const usual = defaults(p.kind, p.n, sizeFor(p));
	const counts = Object.fromEntries((Object.entries(p.counts) as [ThingId, number][]).filter(([id, count]) => count === 0 || !usual[id]));
	let next: Project = { ...p, n, size: p.kind === 'flat' ? null : p.size, counts };
	const need = defaults(p.kind, n, sizeFor(next));
	// Людей стало меньше, чем других стульев: лишние не нужны
	for (const [id, { main, more }] of Object.entries(p.picks ?? {}) as [ThingId, Choice][]) {
		if (!usual[id] || !more) continue;
		let left = need[id] ?? 0;
		next = withPick(next, id, { main, more: Object.fromEntries(Object.entries(more).map(([product, count]) => {
			const keep = Math.min(count, left * packOf(id));
			left -= keep / packOf(id);
			return [product, keep];
		})) });
	}
	return next;
}

/* Пустой выбор в проекте не держим: по нему решают, менял ли человек что-нибудь */
function withPick(p: Project, slot: Slot, { main, more }: Choice): Project {
	const some = Object.fromEntries(Object.entries(more ?? {}).filter(([, n]) => n > 0));
	const own: Choice = { ...(main && main !== slot ? { main } : {}), ...(Object.keys(some).length ? { more: some } : {}) };
	const next = { ...p, picks: { ...p.picks, [slot]: own } };
	if (!Object.keys(own).length) delete next.picks[slot];
	if (!Object.keys(next.picks).length) delete (next as Project).picks;
	return next;
}

/* Поменять количество. Ответ — новый проект или причина, почему столько не поставить.
   product — какого из товаров места; без него главного */
export type Refusal = { full: true } | { base: ThingId[] };
export function setCount(p: Project, id: ThingId, count: number, products: Product[], product?: string): Project | Refusal {
	const now = build(p, products).parts;
	const placed = (key: ThingId) => bought(now[key], mainOf(p, key, products)?.product);
	const n = Math.max(0, count);
	const counts = { ...p.counts };
	// Лишние запросы, которые не поместились раньше, забываем: иначе они всплыли бы сами
	for (const key of Object.keys(counts) as ThingId[]) if (key !== id && counts[key]! > placed(key) && !BASES[key]) counts[key] = placed(key);
	const main = mainOf(p, id, products)?.product;
	const what = product ?? main;
	const pick = p.picks?.[id];
	const next = promote(
		what === main || !what
			? { ...p, counts: { ...counts, [id]: n } }
			: // Рядом появился другой товар: сколько было главного, столько и остаётся
				withPick({ ...p, counts: { ...counts, [id]: counts[id] ?? placed(id) } }, id, { ...pick, more: { ...pick?.more, [what]: n } }),
		id
	);
	if (count <= bought(now[id], what)) return next;
	const then = build(next, products).parts;
	// Поместился сам и не вытеснил соседей по месту
	if (bought(then[id], what) >= count && (now[id] ?? []).every(({ of, count: was }) => of.product === what || bought(then[id], of.product) >= was)) return next;
	const bases = BASES[id]?.filter((b) => variants(b, p.kind, products).length);
	return bases?.length && !bases.some((b) => then[b]) ? { base: bases } : { full: true };
}

/* Главного товара не осталось — им становится следующий */
function promote(p: Project, id: ThingId): Project {
	const [first, ...rest] = Object.entries(p.picks?.[id]?.more ?? {});
	if (p.counts[id] !== 0 || !first) return p;
	return withPick({ ...p, counts: { ...p.counts, [id]: first[1] } }, id, { main: first[0], more: Object.fromEntries(rest) });
}

/* Заменить всё, что стоит на этом месте, другим товаром: предметов останется столько же */
export function swap(p: Project, slot: Slot, product: string, products: Product[]): Project | Refusal {
	if (!isThing(slot)) return withPick(p, slot, { main: product === MATERIALS[slot].id ? undefined : product });
	const now = build(p, products).parts[slot];
	const of = variants(slot, p.kind, products).find((v) => v.product === product);
	if (!of) return p;
	const next = withPick(p, slot, { main: product });
	const own = p.counts[slot] !== undefined || p.picks?.[slot]?.more;
	if (own) next.counts = { ...p.counts, [slot]: Math.ceil(pieces(now) / of.pack) };
	return pieces(build(next, products).parts[slot]) < pieces(now) ? { full: true } : next;
}

/* ---------- Бюджет ---------- */

/* Чем жертвуем первым, если денег не хватает */
const SPARE_FIRST: ThingId[] = ['t09', 't11', 't05', 'f01', 't04', 't01', 'f08', 'f06', 't08', 'f12', 't03', 'f09', 't02', 't07', 'f03', 'f11', 't12'];
/* Без чего объект теряет смысл */
const CORE: Record<Kind, ThingId[]> = { flat: ['f01'], office: [], cafe: ['f11', 'f07', 't12'], hotel: ['t10'], bedroom: [], living: ['f01'], kitchen: ['t12', 'f11'], bath: [] };

export function fit(p: Project, budget: number, products: Product[]): Project {
	let next = p;
	const sum = (x: Project) => total(shopping(build(x, products), x, products));
	for (const id of SPARE_FIRST) {
		if (sum(next) <= budget) break;
		if (CORE[p.kind].includes(id) || !build(next, products).placed[id]) continue;
		next = withPick({ ...next, counts: { ...next.counts, [id]: 0 } }, id, { main: next.picks?.[id]?.main });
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
	// Место-товар и место-товар-количество: «f11-p3.f11-p7-2»
	const picks = (Object.entries(p.picks ?? {}) as [Slot, Choice][]).flatMap(([slot, { main, more }]) => [...(main ? [`${slot}-${main}`] : []), ...Object.entries(more ?? {}).map(([product, count]) => `${slot}-${product}-${count}`)]);
	if (picks.length) q.set('pick', picks.join('.'));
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
	const floor = floorsFor(kind).find((f) => f === (query.get('floor') ?? base.floor));
	const walls = wallsFor(kind).find((f) => f === (query.get('walls') ?? base.walls));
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
	// Есть ли такой товар и подходит ли он сюда, решит каталог
	const picks: Picks = {};
	for (const part of (query.get('pick') ?? '').split('.').filter(Boolean)) {
		const [, slot, product, count] = /^([a-zA-Z]{4,12}|[a-z]\d\d)-([a-z]\d{1,7})(?:-(\d{1,3}))?$/.exec(part) ?? [];
		if (!slot || !(isThing(slot) || (Object.hasOwn(MATERIALS, slot) && !count))) return null;
		const own = (picks[slot as Slot] ??= {});
		if (count) own.more = { ...own.more, [product]: Number(count) };
		else own.main = product;
	}
	return { kind, n, size, floor, walls, counts, ...(Object.keys(picks).length ? { picks } : {}) };
}
