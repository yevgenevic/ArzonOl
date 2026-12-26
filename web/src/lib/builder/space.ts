import { usual, type Size3, type Variant } from './fits.ts';
import { GHOSTS, thing, type GhostId, type ThingId } from './things.ts';

/* Комната, в которую ставят вещи. Свои координаты: x вправо, z к двери. Стены: n — дальняя
   (с окном), s — с дверью, w — левая, e — правая. Поворот r в градусах: 0 — вещь смотрит
   на дверь, 90 — вправо */
export type Side = 'n' | 'e' | 's' | 'w';
export interface Rect {
	x0: number;
	z0: number;
	x1: number;
	z1: number;
}
export interface Spot {
	id: ThingId | GhostId;
	x: number;
	y: number;
	z: number;
	r: number;
	/* Номер вещи, на которой стоит эта, в том же списке */
	on?: number;
	/* Какой товар здесь стоит. У серых вещей его нет */
	of?: Variant;
}
/* Сколько ещё поставить: на одном месте могут быть разные товары, первые ставятся первыми */
export interface Portion {
	of: Variant;
	left: number;
}
export type Left = Map<ThingId, Portion[]>;

const FACING: Record<Side, number> = { n: 0, w: 90, s: 180, e: 270 };
const STEP = 0.05;
const EPS = 1e-6;

export const sizeOf = ({ id, of }: Pick<Spot, 'id' | 'of'>): Size3 => of?.size ?? (id in GHOSTS ? GHOSTS[id as GhostId] : thing(id as ThingId).size);

/* Место на полу с учётом поворота */
export function footprint({ id, of, x, z, r }: Pick<Spot, 'id' | 'of' | 'x' | 'z' | 'r'>): Rect {
	const [w, d] = sizeOf({ id, of });
	const [a, b] = r % 180 === 0 ? [w, d] : [d, w];
	return { x0: x - a / 2, z0: z - b / 2, x1: x + a / 2, z1: z + b / 2 };
}
export const overlap = (a: Rect, b: Rect) => a.x0 < b.x1 - EPS && b.x0 < a.x1 - EPS && a.z0 < b.z1 - EPS && b.z0 < a.z1 - EPS;

/* Сдвиг точки вещи (dx вправо, dz вперёд от её середины) в координаты комнаты */
export function shift(r: number, dx: number, dz: number): [number, number] {
	const a = (r * Math.PI) / 180;
	const [c, s] = [Math.round(Math.cos(a)), Math.round(Math.sin(a))];
	return [dx * c + dz * s, -dx * s + dz * c];
}

export class Space {
	spots: Spot[] = [];
	/* Занятый пол и проходы, где мебели быть не должно */
	private solid: Rect[] = [];
	private keep: Rect[] = [];
	/* Занятые участки стен на высоте кондиционера и телевизора */
	private high: { side: Side; from: number; to: number }[] = [];

	readonly w: number;
	readonly d: number;
	/* Сколько ещё можно поставить. Общий счёт на все комнаты объекта */
	private left: Left;

	constructor(w: number, d: number, left: Left) {
		this.w = w;
		this.d = d;
		this.left = left;
	}

	need = (id: ThingId) => (this.left.get(id) ?? []).reduce((sum, p) => sum + p.left, 0);
	/* Что встанет следующим */
	private next = (id: ThingId | GhostId): Variant | undefined => (id in GHOSTS ? undefined : (this.left.get(id as ThingId)?.find((p) => p.left > 0)?.of ?? usual(id as ThingId)));
	private size = (id: ThingId | GhostId) => sizeOf({ id, of: this.next(id) });
	/* Самая широкая из оставшихся: по ней считают шаг ряда */
	widest = (id: ThingId) => Math.max(0, ...(this.left.get(id) ?? []).filter((p) => p.left > 0).map((p) => p.of.size[0]));

	door(side: Side, at: number, width = 0.9) {
		this.keep.push(this.strip(side, at - width / 2 - 0.05, at + width / 2 + 0.05, 0.95));
		this.high.push({ side, from: at - width / 2, to: at + width / 2 });
	}

	/* Окно не закрывают высокой мебелью и не вешают на него вещи ниже кондиционера */
	private windows: { side: Side; from: number; to: number }[] = [];
	window(side: Side, at: number, width: number) {
		this.windows.push({ side, from: at - width / 2, to: at + width / 2 });
	}

	reserve(rect: Rect) {
		this.solid.push(rect);
	}

	private strip(side: Side, from: number, to: number, depth: number): Rect {
		if (side === 'n') return { x0: from, x1: to, z0: 0, z1: depth };
		if (side === 's') return { x0: from, x1: to, z0: this.d - depth, z1: this.d };
		if (side === 'w') return { x0: 0, x1: depth, z0: from, z1: to };
		return { x0: this.w - depth, x1: this.w, z0: from, z1: to };
	}

	free(rect: Rect, room = 0): boolean {
		const near = { x0: rect.x0 - room, z0: rect.z0 - room, x1: rect.x1 + room, z1: rect.z1 + room };
		return rect.x0 >= -EPS && rect.z0 >= -EPS && rect.x1 <= this.w + EPS && rect.z1 <= this.d + EPS && !this.solid.some((s) => overlap(near, s)) && !this.keep.some((s) => overlap(rect, s));
	}

	private take(id: ThingId | GhostId): Pick<Spot, 'id' | 'of'> | null {
		if (id in GHOSTS) return { id };
		const portion = this.left.get(id as ThingId)?.find((p) => p.left > 0);
		if (!portion) return null;
		portion.left--;
		return { id, of: portion.of };
	}

	/* Поставить в точку. false — занято или больше не нужно */
	put(id: ThingId | GhostId, x: number, z: number, r = 0, { room = 0, front = 0 } = {}): number | null {
		const rect = footprint({ id, of: this.next(id), x, z, r });
		if (!this.free(rect, room)) return null;
		if (front && !this.free(this.ahead(rect, r, front))) return null;
		const item = this.take(id);
		if (!item) return null;
		this.solid.push(rect);
		return this.spots.push({ ...item, x, y: 0, z, r }) - 1;
	}

	/* Полоса перед вещью: к шкафу и столу нужно подойти */
	private ahead(rect: Rect, r: number, depth: number): Rect {
		if (r === 0) return { ...rect, z0: rect.z1, z1: rect.z1 + depth };
		if (r === 180) return { ...rect, z1: rect.z0, z0: rect.z0 - depth };
		if (r === 90) return { ...rect, x0: rect.x1, x1: rect.x1 + depth };
		return { ...rect, x1: rect.x0, x0: rect.x0 - depth };
	}

	private along(side: Side, at: number, depth: number): [number, number] {
		if (side === 'n') return [at, depth / 2];
		if (side === 's') return [at, this.d - depth / 2];
		if (side === 'w') return [depth / 2, at];
		return [this.w - depth / 2, at];
	}

	private length = (side: Side) => (side === 'n' || side === 's' ? this.w : this.d);

	/* Первое свободное место у стен из списка. from — откуда смотреть: начало, конец, середина */
	wall(id: ThingId | GhostId, sides: Side[], { from = 'start', front = 0.55, gap = 0.02, room = 0 }: { from?: 'start' | 'end' | 'middle'; front?: number; gap?: number; room?: number } = {}): number | null {
		if (!(id in GHOSTS) && this.need(id as ThingId) <= 0) return null;
		const [w, d, h] = this.size(id);
		for (const side of sides) {
			const len = this.length(side);
			const places: number[] = [];
			for (let at = w / 2 + gap; at <= len - w / 2 - gap + EPS; at += STEP) places.push(at);
			if (from === 'end') places.reverse();
			if (from === 'middle') places.sort((a, b) => Math.abs(a - len / 2) - Math.abs(b - len / 2) || a - b);
			for (const at of places) {
				// Высокое не загораживает окно и не встаёт под то, что уже висит
				if (h > 1.1 && [...this.windows, ...this.high].some((o) => o.side === side && at - w / 2 < o.to && at + w / 2 > o.from)) continue;
				const [x, z] = this.along(side, at, d + 0.04);
				const spot = this.put(id, x, z, FACING[side], { front, room });
				if (spot !== null) {
					if (h > 1.1) this.high.push({ side, from: at - w / 2, to: at + w / 2 });
					return spot;
				}
			}
		}
		return null;
	}

	/* Повесить на стену. near — у какого места стены лучше */
	hang(id: ThingId, sides: Side[], near?: number): number | null {
		const { up = 1.2 } = thing(id);
		const [w, d] = this.size(id);
		if (this.need(id) <= 0) return null;
		for (const side of sides) {
			const len = this.length(side);
			const want = near ?? len / 2;
			const places: number[] = [];
			for (let at = w / 2 + 0.1; at <= len - w / 2 - 0.1 + EPS; at += STEP) places.push(at);
			places.sort((a, b) => Math.abs(a - want) - Math.abs(b - want) || a - b);
			const at = places.find((p) => !this.high.some((o) => o.side === side && p - w / 2 < o.to && p + w / 2 > o.from) && (up > 2.1 || !this.windows.some((o) => o.side === side && p - w / 2 < o.to && p + w / 2 > o.from)));
			if (at === undefined) continue;
			const item = this.take(id)!;
			this.high.push({ side, from: at - w / 2, to: at + w / 2 });
			const [x, z] = this.along(side, at, d + 0.02);
			return this.spots.push({ ...item, x, y: up, z, r: FACING[side] }) - 1;
		}
		return null;
	}

	/* Поставить на вещь: dx и dz от её середины, y — высота */
	top(id: ThingId, on: number | null, dx: number, dz: number, y: number): number | null {
		const item = on === null ? null : this.take(id);
		if (on === null || !item) return null;
		const base = this.spots[on];
		const [x, z] = shift(base.r, dx, dz);
		return this.spots.push({ ...item, x: base.x + x, y: base.y + y, z: base.z + z, r: base.r, on }) - 1;
	}

	/* Стол со стульями вокруг: стулья задвинуты и занимают место вместе со столом */
	table(x: number, z: number, r: 0 | 90, seats = 4, room = 0): number | null {
		const [w, d] = this.size('f04');
		const out = 0.3;
		const [a, b] = r === 0 ? [w, d + 2 * out] : [d + 2 * out, w];
		const rect = { x0: x - a / 2, z0: z - b / 2, x1: x + a / 2, z1: z + b / 2 };
		if (this.need('f04') <= 0 || !this.free(rect, room)) return null;
		const at = this.put('f04', x, z, r);
		if (at === null) return null;
		this.solid.push(rect);
		// У длинного стола стулья стоят шире, у короткого — почти вплотную
		const apart = Math.max(0.26, (w * 0.34) / 1.4);
		const places = [[-apart, -1], [apart, -1], [-apart, 1], [apart, 1]] as const;
		for (const [dx, side] of places.slice(0, seats)) {
			const deep = this.size('f11')[1];
			const item = this.take('f11');
			if (!item) break;
			const [sx, sz] = shift(r, dx, side * (d / 2 + out - deep / 2));
			this.spots.push({ ...item, x: x + sx, y: 0, z: z + sz, r: (r + (side > 0 ? 180 : 0)) % 360 });
		}
		return at;
	}
}
