import { usual, type Variant } from './fits.ts';
import { shift, sizeOf, Space, type Left, type Side, type Spot } from './space.ts';
import { thing, type GhostId, type ThingId } from './things.ts';

/* Объект → комнаты, стены и расставленные вещи. Чистый расчёт без рисования: по нему
   рисуют 3D и план, по нему же считают список покупок. Что стоит в комнате, то и в списке */

export const KINDS = ['flat', 'office', 'cafe', 'hotel', 'bedroom', 'living', 'kitchen', 'bath'] as const;
export type Kind = (typeof KINDS)[number];
export type RoomKind = 'living' | 'bedroom' | 'kitchen' | 'bath' | 'hall' | 'office' | 'cafe';

export const HEIGHT = 2.7;
export const DOOR = { width: 0.9, height: 2.1 };
export const WINDOW = { width: 1.5, height: 1.4, sill: 0.8 };

export interface Room {
	kind: RoomKind;
	x: number;
	z: number;
	w: number;
	d: number;
	doors: number;
	windows: number;
}
export interface Opening {
	kind: 'door' | 'window';
	/* Середина проёма от начала стены */
	at: number;
}
/* Стена по осям: from меньше to. outer — сторона дома, у внутренних её нет */
export interface Wall {
	x0: number;
	z0: number;
	x1: number;
	z1: number;
	outer?: Side;
	openings: Opening[];
}
export type Counts = Partial<Record<ThingId, number>>;
/* Какие товары и сколько покупок каждого стоит на месте вещи */
export interface Part {
	of: Variant;
	count: number;
}
export type Parts = Partial<Record<ThingId, Part[]>>;
export interface Layout {
	w: number;
	d: number;
	rooms: Room[];
	walls: Wall[];
	spots: Spot[];
	/* Сколько покупок поместилось: стулья считаются комплектами */
	placed: Counts;
	/* То же по товарам, если на одном месте их несколько */
	parts: Parts;
}
export interface Size {
	w: number;
	d: number;
}

/* Главное число объекта: комнаты, люди, места, номера. У отдельной комнаты его нет */
export const NUMBER: Partial<Record<Kind, { min: number; max: number; step: number; start: number }>> = {
	flat: { min: 1, max: 4, step: 1, start: 2 },
	office: { min: 1, max: 40, step: 1, start: 12 },
	cafe: { min: 4, max: 80, step: 4, start: 40 },
	hotel: { min: 2, max: 24, step: 1, start: 8 }
};

/* ---------- Размеры ---------- */

/* Вверх до 10 см: при округлении вниз последний стол уже не встал бы */
const round = (n: number) => Math.ceil(n * 10 - 1e-6) / 10;

const HOTEL = { w: 3.6, d: 5, hall: 1.5, bathW: 2, bathD: 2, bathDoor: 1.45 };
const HALL = 1.5;
/* Ряды квартиры: сверху комнаты с окнами на одну сторону, внизу — на другую, между ними коридор */
const FLATS: Record<number, { top: [RoomKind, number][]; bottom: [RoomKind, number][] }> = {
	1: { top: [['living', 5.6]], bottom: [['kitchen', 3.5], ['bath', 2.1]] },
	2: { top: [['living', 4.5], ['bedroom', 3.7]], bottom: [['kitchen', 5.4], ['bath', 2.8]] },
	3: { top: [['living', 5.4], ['bedroom', 4.1]], bottom: [['kitchen', 3.6], ['bath', 2.3], ['bedroom', 3.6]] },
	4: { top: [['living', 5], ['bedroom', 3.7], ['bedroom', 3.7]], bottom: [['kitchen', 5.4], ['bath', 3.1], ['bedroom', 3.9]] }
};
const FLAT_D = { top: 3.9, bottom: 3.5 };

const DESK = { w: 1.4, row: 1.5, side: 1.2, back: 1.2, front: 1.1, aisle: 0.4 };
const TABLE = { w: 2.05, d: 2.1, side: 0.3, back: 2.4, front: 1 };

const nearest = <T,>(list: T[], score: (item: T) => number): T => list.reduce((best, item) => (score(item) < score(best) ? item : best));

function officeSize(people: number): Size {
	const options = Array.from({ length: Math.min(people, 10) }, (_, i) => {
		const columns = i + 1;
		const rows = Math.ceil(people / columns);
		return { w: round(Math.max(3, columns * DESK.w + 2 * DESK.side)), d: round(DESK.back + rows * DESK.row + Math.floor((rows - 1) / 2) * DESK.aisle + DESK.front) };
	});
	return nearest(options, ({ w, d }) => w * d * (1 + Math.abs(Math.log(w / d / 1.25))));
}

function cafeSize(seats: number): Size {
	const tables = Math.ceil(seats / 4);
	const options = Array.from({ length: Math.min(Math.max(tables, 2), 9) }, (_, i) => {
		const columns = i + 1;
		return { w: round(Math.max(5.2, columns * TABLE.w + 2 * TABLE.side)), d: round(TABLE.back + Math.ceil(tables / columns) * TABLE.d + TABLE.front) };
	});
	return nearest(options, ({ w, d }) => w * d * (1 + Math.abs(Math.log(w / d / 1.25))));
}

const hotelGrid = (rooms: number) => {
	const lines = rooms <= 4 ? (rooms <= 2 ? 1 : 2) : rooms <= 14 ? 2 : 4;
	return { lines, columns: Math.ceil(rooms / lines) };
};

/* Размер, который подходит объекту без подсказки человека */
export function autoSize(kind: Kind, n: number): Size {
	if (kind === 'office') return officeSize(n);
	if (kind === 'cafe') return cafeSize(n);
	if (kind === 'flat') return { w: round(FLATS[n].top.reduce((s, [, w]) => s + w, 0)), d: FLAT_D.top + HALL + FLAT_D.bottom };
	if (kind === 'hotel') {
		const { lines, columns } = hotelGrid(n);
		return { w: round(columns * HOTEL.w), d: lines * HOTEL.d + Math.ceil(lines / 2) * HOTEL.hall };
	}
	if (kind === 'bedroom') return { w: 4.2, d: 3.6 };
	if (kind === 'living') return { w: 5, d: 4 };
	if (kind === 'bath') return { w: 2.4, d: 2 };
	return { w: 4.2, d: 3.6 };
}

/* Пределы своих размеров. У гостиницы номера одинаковые, поэтому размер не меняется */
export function sizeLimits(kind: Kind, n: number): { w: [number, number]; d: [number, number] } | null {
	if (kind === 'hotel') return null;
	if (kind === 'flat') {
		const { w, d } = autoSize(kind, n);
		return { w: [w, round(w * 1.5)], d: [d, 13] };
	}
	if (kind === 'office') return { w: [3, 24], d: [3, 24] };
	if (kind === 'cafe') return { w: [4.5, 28], d: [4.5, 28] };
	if (kind === 'bath') return { w: [1.6, 5], d: [1.6, 5] };
	return { w: [3, 9], d: [3, 9] };
}

/* ---------- Сколько чего нужно ---------- */

export function defaults(kind: Kind, n: number, { w, d }: Size): Counts {
	const cool = Math.max(1, Math.ceil((w * d) / 35));
	if (kind === 'office') return { f04: n, f05: n, f08: Math.max(1, Math.ceil(n / 6)), f06: n >= 4 ? 1 : 0, t11: n >= 4 ? 1 : 0, t05: n >= 8 ? 1 : 0, t01: n >= 15 ? 1 : 0, t03: cool };
	if (kind === 'cafe') {
		const tables = Math.ceil(n / 4);
		return { f04: tables, f11: tables, f07: 1, t12: 1, t07: 1, q08: 1, t08: 1, t01: 1, t11: 1, t05: 1, t03: cool };
	}
	if (kind === 'hotel') return { f02: n, f10: n, f06: n, f12: n, t04: n, t03: n, t10: n };
	const sleep: Counts = { f02: 1, f10: 1, f03: 1, f06: 1, t03: 1 };
	const rest: Counts = { f01: 1, f09: 1, t04: 1, f08: 1, t03: 1 };
	const cook: Counts = { f07: 1, t12: 1, t07: 1, q08: 1, t08: 1, t01: 1, t05: 1, f04: 1, f11: 1 };
	if (kind === 'bedroom') return sleep;
	if (kind === 'living') return rest;
	if (kind === 'kitchen') return cook;
	if (kind === 'bath') return { t02: 1, t10: 1 };
	return { ...rest, ...cook, f02: n - 1, f10: n - 1, f03: Math.max(1, n - 1), f06: n - 1, f12: 1, t02: 1, t10: 1, t03: n };
}

/* Что можно добавить, кроме того, что уже стоит по умолчанию */
export const EXTRAS: Record<Kind, ThingId[]> = {
	flat: ['t11', 't09', 'f05', 'f08', 'f06'],
	office: ['f06', 't11', 't05', 't01', 't04', 'f01', 'f08', 't09'],
	cafe: ['f01', 'f08', 'f06', 't04', 't09'],
	hotel: ['f08', 'f05', 't05'],
	bedroom: ['t04', 'f08', 'f05', 'f04', 't09'],
	living: ['f06', 'f04', 'f11', 'f05', 't09', 'f03'],
	kitchen: ['t11', 't02', 't03', 'f06', 't04', 't09'],
	bath: []
};

/* Без чего вещи негде стоять */
export const BASES: Partial<Record<ThingId, ThingId[]>> = { f10: ['f02'], t07: ['f07'], t12: ['f07'], q08: ['f07'], t11: ['f07', 'f06'], t05: ['f07', 'f06'] };

/* ---------- Мебель по комнатам ---------- */

/* Свободные места сверху: на кухне между мойкой и плитой, на комоде два */
class Tops {
	private free: { on: number; dx: number; y: number }[] = [];
	private s: Space;
	constructor(s: Space) {
		this.s = s;
	}
	kitchen(on: number | null) {
		if (on === null) return;
		// Места на столешнице сдвигаются вместе с длиной кухни
		const k = sizeOf(this.s.spots[on])[0] / thing('f07').size[0];
		this.s.top('q08', on, -0.9 * k, -0.2, 0.89);
		this.s.top('t12', on, 0.3 * k, 0.02, 0.86);
		this.s.top('t07', on, 0.3 * k, 0.035, 0.14);
		this.free.push({ on, dx: 0.9 * k, y: 0.89 }, { on, dx: -0.3 * k, y: 0.89 });
	}
	dresser(on: number | null) {
		if (on === null) return;
		const y = sizeOf(this.s.spots[on])[2];
		this.free.push({ on, dx: 0.22, y }, { on, dx: -0.16, y });
	}
	fill() {
		for (const id of ['t05', 't11'] as const)
			while (this.free.length && this.s.need(id) > 0) {
				const { on, dx, y } = this.free.shift()!;
				this.s.top(id, on, dx, 0, y);
			}
	}
}

const mattress = (s: Space, bed: number | null) => s.top('f10', bed, 0, 0.02, 0.3);

/* Телевизор: на тумбе, если она есть, иначе на стене */
function screen(s: Space, stand: number | null, sides: Side[], near?: number) {
	if (s.need('t04') <= 0) return;
	if (stand !== null) s.top('t04', stand, 0, -0.04, sizeOf(s.spots[stand])[2]);
	else {
		const at = s.hang('t04', sides, near);
		if (at !== null) s.spots[at].y = 1.15;
	}
}

function bedroom(s: Space, tops: Tops) {
	mattress(s, s.wall('f02', ['e', 'w', 'n'], { from: 'middle', front: 0.45 }));
	s.wall('f03', ['w', 's', 'n', 'e'], { front: 0.5 });
	tops.dresser(s.wall('f06', ['n', 'w', 's', 'e'], { front: 0.45 }));
	s.hang('t03', ['e', 's', 'w', 'n']);
}

function living(s: Space) {
	const stand = s.wall('f09', ['w', 'n', 's'], { from: 'middle', front: 0.8 });
	screen(s, stand, ['w', 's']);
	s.wall('f01', ['e', 'n', 's'], { from: 'middle', front: 0.5 });
	s.wall('f08', ['w', 's', 'n', 'e'], { front: 0.4 });
	s.hang('t03', ['n', 's', 'w', 'e']);
}

/* Стол ставим туда, где вокруг него просторнее */
function dining(s: Space): boolean {
	for (const room of [0.6, 0.45, 0.3, 0.12, 0]) {
		const places: [number, number][] = [];
		for (let x = 0.7; x <= s.w - 0.7; x += 0.1) for (let z = 0.7; z <= s.d - 0.7; z += 0.1) places.push([x, z]);
		places.sort((a, b) => Math.hypot(a[0] - s.w * 0.42, a[1] - s.d * 0.45) - Math.hypot(b[0] - s.w * 0.42, b[1] - s.d * 0.45));
		for (const r of s.w > s.d ? ([0, 90] as const) : ([90, 0] as const)) for (const [x, z] of places) if (s.table(x, z, r, 4, room) !== null) return true;
	}
	return false;
}

function kitchen(s: Space, tops: Tops) {
	tops.kitchen(s.wall('f07', ['e', 'n', 'w'], { front: 0.8 }));
	s.wall('t08', ['e', 'n', 'w', 's'], { front: 0.6 });
	s.wall('t01', ['w', 'n', 'e', 's'], { front: 0.6 });
	dining(s);
	tops.fill();
}

function bath(s: Space) {
	s.put('shower', 0.47, 0.47);
	s.wall('toilet', ['e', 'n', 'w'], { front: 0.35, gap: 0.12 });
	s.wall('sink', ['e', 'w', 'n', 's'], { front: 0.35, gap: 0.08 });
	s.wall('t02', ['w', 'e', 'n', 's'], { front: 0.35 });
	s.hang('t10', ['w', 'e', 's']);
}

/* Санузел отдельным объектом: туалет без душа. Унитаз напротив двери, водонагреватель над
   стиральной машиной. В тесной комнате подход к вещам уже */
function washroom(s: Space) {
	const machine = s.wall('t02', ['w', 'n', 'e'], { front: 0.35 });
	for (const [id, sides] of [['toilet', ['n', 'e', 'w']], ['sink', ['e', 'n', 'w']]] as [GhostId, Side[]][])
		[0.35, 0.2, 0].some((front) => s.wall(id, sides, { from: 'middle', front, room: front && 0.12 }) !== null);
	s.hang('t10', ['w', 'e', 'n'], machine === null ? undefined : 0.4);
}

/* Рабочее место: кресло перед столом и ноутбук на нём, экраном к креслу */
function seat(s: Space, desk: number, dz: number) {
	const { x, z, r } = s.spots[desk];
	const [dx, dy] = shift(r, 0, dz);
	const chair = s.put('f05', x + dx, z + dy, (r + (dz > 0 ? 180 : 0)) % 360);
	if (chair === null) return;
	const [lx, lz] = shift(r, 0, dz > 0 ? 0.1 : -0.1);
	s.spots.push({ id: 'laptop', x: x + lx, y: sizeOf(s.spots[desk])[2], z: z + lz, r: (r + (dz > 0 ? 0 : 180)) % 360, on: desk });
}

function office(s: Space, tops: Tops) {
	const people = s.need('f04');
	// В тесной комнате ряд подходит ближе к стене
	const rows = Math.max(1, Math.floor((s.d - DESK.back - 0.3 + 0.01) / (DESK.row + DESK.aisle / 2)));
	const step = Math.max(DESK.w, s.widest('f04'));
	const fits = [DESK.side, 0.8, 0.4].map((side) => Math.max(1, Math.floor((s.w - 2 * side + 0.01) / step)));
	const columns = fits.find((c) => c * rows >= people) ?? fits[2];
	const left = (s.w - columns * step) / 2 + step / 2;
	let z = DESK.back;
	for (let row = 0, seated = 0; seated < people && z < s.d; row++) {
		// Столы стоят парами друг к другу: в чётном ряду кресло за столом, в нечётном — перед ним
		const [desk, side] = row % 2 === 0 ? [z + 1.1, -0.75] : [z + 0.4, 0.75];
		for (let c = 0; c < columns && seated < people; c++) {
			const x = left + c * step;
			const at = s.put('f04', x, desk);
			if (at === null) continue;
			seated++;
			seat(s, at, side);
		}
		z += DESK.row + (row % 2 ? DESK.aisle : 0);
	}
	const dresser = s.wall('f06', ['w', 'e', 's', 'n'], { front: 0.5 });
	tops.dresser(dresser);
	tops.fill();
	s.wall('t01', ['w', 'e', 's', 'n'], { front: 0.5 });
	while (s.wall('f08', ['e', 'n', 'w', 's'], { front: 0.45 }) !== null);
	screen(s, null, ['w', 'e', 's']);
	while (s.hang('t03', ['n', 'e', 'w', 's']) !== null);
}

function cafe(s: Space, tops: Tops) {
	tops.kitchen(s.wall('f07', ['n'], { front: 0.8, gap: 0.2 }));
	s.wall('t08', ['n'], { front: 0.6 });
	s.wall('t01', ['n'], { front: 0.6 });
	tops.fill();
	const step = Math.max(TABLE.w, s.widest('f04') + TABLE.w - thing('f04').size[0]);
	const columns = Math.max(1, Math.floor((s.w - 2 * TABLE.side + 0.01) / step));
	const first = (s.w - (columns - 1) * step) / 2;
	for (let z = TABLE.back + TABLE.d / 2; z <= s.d - 0.7; z += TABLE.d) for (let c = 0; c < columns; c++) s.table(first + c * step, z, 0);
	while (s.hang('t03', ['n', 'w', 'e', 's']) !== null);
}

function suite(s: Space, tops: Tops) {
	mattress(s, s.wall('f02', ['e'], { front: 0.5 }));
	const dresser = s.wall('f06', ['w'], { from: 'start', front: 0.5, gap: 0.9 });
	if (dresser !== null) screen(s, null, ['w'], s.spots[dresser].z);
	tops.dresser(dresser);
	s.wall('f12', ['w', 'n'], { from: 'end', front: 0.5 });
	s.hang('t03', ['e', 'n']);
}

/* Что просят сверх обычного: ставим в любое свободное место */
function more(s: Space, tops: Tops, kind: RoomKind) {
	const sides: Side[] = ['w', 'e', 'n', 's'];
	const fits: Record<RoomKind, ThingId[]> = {
		living: ['f03', 'f01', 'f09', 'f08', 'f06', 'f04', 'f05', 'f02', 't09'],
		bedroom: ['f02', 'f03', 'f06', 'f08', 'f04', 'f05', 't09'],
		kitchen: ['t01', 't08', 't02', 'f06', 'f08', 't09'],
		bath: ['t02'],
		hall: ['f12', 'f03'],
		office: ['f04', 'f06', 't01', 'f01', 'f08', 'f05', 't09'],
		cafe: ['f01', 'f06', 't01', 't08', 'f08', 'f05', 't09']
	};
	for (const id of fits[kind]) {
		while (s.need(id) > 0) {
			const at = s.wall(id, sides, { front: id === 'f04' ? 0.75 : thing(id).size[2] > 0.3 ? 0.4 : 0 });
			if (at === null) break;
			if (id === 'f06') tops.dresser(at);
			// К столу у стены — своё кресло
			if (id === 'f04' && kind === 'office') seat(s, at, 0.78);
			if (id === 'f02') mattress(s, at);
		}
	}
	if (kind === 'living' || kind === 'kitchen') while (s.need('f04') > 0 && dining(s));
	if (kind !== 'bath' && kind !== 'hall') {
		while (s.need('f11') > 0 && s.wall('f11', sides, { front: 0.2, gap: 0.05, room: 0.03 }) !== null);
		tops.fill();
		while (s.need('t04') > 0) {
			const at = s.hang('t04', sides);
			if (at === null) break;
			s.spots[at].y = 1.15;
		}
		while (s.hang('t03', sides) !== null);
	}
	if (kind === 'bath') while (s.hang('t10', sides) !== null);
}

/* ---------- Объект целиком ---------- */

interface Cell {
	kind: RoomKind;
	x: number;
	z: number;
	w: number;
	d: number;
	/* 180 — комната по другую сторону коридора: её дверь смотрит в обратную сторону */
	turn: 0 | 180;
	doors: { side: Side; at: number }[];
	windows: { side: Side; at: number }[];
	suite?: boolean;
	bathBox?: boolean;
}

/* Окна по длине стены: одно на каждые 2,4 м */
const windowsAlong = (length: number, side: Side) => {
	const count = Math.max(1, Math.floor(length / 2.4));
	return Array.from({ length: count }, (_, i) => ({ side, at: (length * (i + 0.5)) / count }));
};

function cells(kind: Kind, n: number, { w, d }: Size): Cell[] {
	if (kind === 'flat') {
		const { top, bottom } = FLATS[n];
		const auto = autoSize('flat', n);
		const kx = w / auto.w;
		const kz = (d - HALL) / (auto.d - HALL);
		const [up, down] = [FLAT_D.top * kz, FLAT_D.bottom * kz];
		const row = (list: [RoomKind, number][], z: number, depth: number, turn: 0 | 180): Cell[] => {
			let x = 0;
			return list.map(([room, width]) => {
				const cw = width * kx;
				const cell: Cell = { kind: room, x, z, w: cw, d: depth, turn, doors: [{ side: 's', at: room === 'bath' ? cw / 2 : 0.6 }], windows: room === 'bath' ? [] : room === 'kitchen' ? [{ side: 'n', at: cw * 0.42 }] : windowsAlong(cw, 'n') };
				x += cw;
				return cell;
			});
		};
		return [
			...row(top, 0, up, 0),
			{ kind: 'hall', x: 0, z: up, w, d: HALL, turn: 0, doors: [{ side: 'w', at: HALL / 2 }], windows: [] },
			...row(bottom, up + HALL, down, 180)
		];
	}
	if (kind === 'hotel') {
		const { lines, columns } = hotelGrid(n);
		const out: Cell[] = [];
		let z = 0;
		let left = n;
		for (let line = 0; line < lines; line++) {
			const turn = line % 2 ? 180 : 0;
			for (let c = 0; c < columns && left > 0; c++, left--)
				out.push({ kind: 'bedroom', x: c * HOTEL.w, z, w: HOTEL.w, d: HOTEL.d, turn, doors: [{ side: 's', at: 0.75 }], windows: [{ side: 'n', at: HOTEL.w / 2 }], suite: true });
			z += HOTEL.d;
			if (line % 2 === 0) {
				out.push({ kind: 'hall', x: 0, z, w: columns * HOTEL.w, d: HOTEL.hall, turn: 0, doors: [{ side: 'w', at: HOTEL.hall / 2 }], windows: [] });
				z += HOTEL.hall;
			}
		}
		return out;
	}
	const room: RoomKind = kind;
	return [{ kind: room, x: 0, z: 0, w, d, turn: 0, doors: [{ side: 's', at: room === 'bath' ? 0.6 : 0.7 }], windows: room === 'bath' ? [] : room === 'cafe' ? windowsAlong(d, 'e').filter((o) => o.at > 1.4) : room === 'kitchen' ? [{ side: 'n', at: w * 0.42 }] : windowsAlong(w, 'n') }];
}

/* Точка комнаты → точка объекта */
const place = (cell: Cell, x: number, z: number): [number, number] => (cell.turn ? [cell.x + cell.w - x, cell.z + cell.d - z] : [cell.x + x, cell.z + z]);

/* want — сколько покупок обычного товара, parts — где выбраны другие */
export function layout(kind: Kind, n: number, size: Size, want: Counts, parts: Parts = {}): Layout {
	const left: Left = new Map();
	for (const [id, count] of Object.entries(want) as [ThingId, number][]) left.set(id, [{ of: usual(id), left: count * (thing(id).pack ?? 1) }]);
	for (const [id, list] of Object.entries(parts) as [ThingId, Part[]][]) left.set(id, list.map(({ of, count }) => ({ of, left: count * of.pack })));

	const list = cells(kind, n, size);
	const spots: Spot[] = [];
	const rooms: Room[] = [];
	const walls = new Walls();
	const spaces: { cell: Cell; s: Space; tops: Tops; kind: RoomKind; dx: number; dz: number }[] = [];

	for (const cell of list) {
		const s = new Space(cell.w, cell.d, left);
		for (const o of cell.doors) s.door(o.side, o.at);
		for (const o of cell.windows) s.window(o.side, o.at, WINDOW.width);
		// Дверь комнаты открывается и в коридор: со стороны коридора к ней тоже нужен проход
		if (cell.kind === 'hall')
			for (const other of list) {
				if (other === cell) continue;
				for (const o of other.doors) {
					const [x, z] = place(other, o.at, other.d);
					if (Math.abs(z - cell.z) < 0.01) s.door('n', x - cell.x);
					if (Math.abs(z - cell.z - cell.d) < 0.01) s.door('s', x - cell.x);
				}
			}
		const tops = new Tops(s);
		if (cell.suite) {
			// Санузел номера — отдельная коробка в углу у двери
			const [bw, bd] = [HOTEL.bathW, HOTEL.bathD];
			s.reserve({ x0: cell.w - bw, x1: cell.w, z0: cell.d - bd, z1: cell.d });
			spaces.push({ cell, s: new Space(bw, bd, left), tops, kind: 'bath', dx: cell.w - bw, dz: cell.d - bd });
			spaces.at(-1)!.s.door('w', HOTEL.bathDoor, 0.7);
		}
		spaces.push({ cell, s, tops, kind: cell.kind, dx: 0, dz: 0 });
		walls.room(cell);
		if (cell.suite) {
			const [x0, z0] = place(cell, cell.w - HOTEL.bathW, cell.d - HOTEL.bathD);
			const [x1, z1] = place(cell, cell.w, cell.d);
			walls.add(x0, z0, x0, z1);
			walls.add(x0, z0, x1, z0);
			walls.open(...place(cell, cell.w - HOTEL.bathW, cell.d - HOTEL.bathD + HOTEL.bathDoor), 'door');
			const area = { w: HOTEL.bathW, d: HOTEL.bathD, doors: 1, windows: 0 };
			rooms.push({ kind: 'bath', x: Math.min(x0, x1), z: Math.min(z0, z1), ...area });
		}
		rooms.push({ kind: cell.kind, x: cell.x, z: cell.z, w: cell.w, d: cell.d, doors: cell.doors.length, windows: cell.windows.length });
	}

	for (const { cell, s, tops, kind: room } of spaces) {
		if (kind === 'bath') washroom(s);
		else if (room === 'bath') bath(s);
		else if (cell.suite) suite(s, tops);
		else if (room === 'living') living(s);
		else if (room === 'bedroom') bedroom(s, tops);
		else if (room === 'kitchen') kitchen(s, tops);
		else if (room === 'office') office(s, tops);
		else if (room === 'cafe') cafe(s, tops);
		else s.wall('f12', ['e', 'n', 's'], { from: 'middle', front: 0.5 });
	}
	for (const { s, tops, kind: room } of spaces) more(s, tops, room);

	const pieces = new Map<ThingId, Map<Variant, number>>();
	for (const { cell, s, dx, dz } of spaces) {
		const base = spots.length;
		for (const spot of s.spots) {
			const [x, z] = place(cell, spot.x + dx, spot.z + dz);
			spots.push({ ...spot, x, z, r: (spot.r + cell.turn) % 360, ...(spot.on === undefined ? {} : { on: spot.on + base }) });
			if (!spot.of) continue;
			const own = pieces.get(spot.id as ThingId) ?? new Map<Variant, number>();
			pieces.set(spot.id as ThingId, own.set(spot.of, (own.get(spot.of) ?? 0) + 1));
		}
	}
	const [placed, bought]: [Counts, Parts] = [{}, {}];
	for (const [id, own] of pieces) {
		bought[id] = [...own].map(([of, n]) => ({ of, count: Math.ceil(n / of.pack) }));
		placed[id] = bought[id]!.reduce((sum, p) => sum + p.count, 0);
	}
	return { ...size, rooms, walls: walls.done(size), spots, placed, parts: bought };
}

/* Стены комнат: общая стена двух комнат рисуется один раз */
class Walls {
	private list: Wall[] = [];
	private holes: { x: number; z: number; kind: Opening['kind'] }[] = [];

	add(xa: number, za: number, xb: number, zb: number) {
		this.list.push({ x0: Math.min(xa, xb), z0: Math.min(za, zb), x1: Math.max(xa, xb), z1: Math.max(za, zb), openings: [] });
	}

	open(x: number, z: number, kind: Opening['kind']) {
		this.holes.push({ x, z, kind });
	}

	room(cell: Cell) {
		const { x, z, w, d } = cell;
		this.add(x, z, x + w, z);
		this.add(x, z + d, x + w, z + d);
		this.add(x, z, x, z + d);
		this.add(x + w, z, x + w, z + d);
		const point = ({ side, at }: { side: Side; at: number }): [number, number] => (side === 'n' ? place(cell, at, 0) : side === 's' ? place(cell, at, d) : side === 'w' ? place(cell, 0, at) : place(cell, w, at));
		for (const o of cell.doors) this.open(...point(o), 'door');
		for (const o of cell.windows) this.open(...point(o), 'window');
	}

	done({ w, d }: Size): Wall[] {
		const near = (a: number, b: number) => Math.abs(a - b) < 0.01;
		const out: Wall[] = [];
		for (const flat of [true, false]) {
			const lines = new Map<string, [number, number][]>();
			for (const s of this.list) {
				if (near(s.z0, s.z1) !== flat) continue;
				const key = (flat ? s.z0 : s.x0).toFixed(2);
				lines.set(key, [...(lines.get(key) ?? []), flat ? [s.x0, s.x1] : [s.z0, s.z1]]);
			}
			for (const [key, parts] of lines) {
				parts.sort((a, b) => a[0] - b[0]);
				const merged: [number, number][] = [];
				for (const [from, to] of parts) {
					const last = merged.at(-1);
					if (last && from <= last[1] + 0.01) last[1] = Math.max(last[1], to);
					else merged.push([from, to]);
				}
				const at = Number(key);
				for (const [from, to] of merged) {
					const outer: Side | undefined = near(at, 0) ? (flat ? 'n' : 'w') : near(at, Number((flat ? d : w).toFixed(2))) ? (flat ? 's' : 'e') : undefined;
					const openings = this.holes
						.filter((h) => near(flat ? h.z : h.x, at) && (flat ? h.x : h.z) > from && (flat ? h.x : h.z) < to)
						.map((h) => ({ kind: h.kind, at: (flat ? h.x : h.z) - from }))
						.sort((a, b) => a.at - b.at);
					out.push(flat ? { x0: from, x1: to, z0: at, z1: at, outer, openings } : { x0: at, x1: at, z0: from, z1: to, outer, openings });
				}
			}
		}
		return out;
	}
}
