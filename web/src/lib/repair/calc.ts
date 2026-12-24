import { lowestPrice } from '../catalog/prices.ts';
import type { Product } from '../types.ts';

/* Калькулятор ремонта: размеры комнаты → что и сколько купить → где дешевле.
   Все размеры в метрах, площади в квадратных метрах */

export interface Room {
	length: number;
	width: number;
	height: number;
	doors: number;
	windows: number;
}

export type Floor = 'laminate' | 'tile' | 'none';
export type Walls = 'wallpaper' | 'paint' | 'tile' | 'none';
export type Ceiling = 'paint' | 'drywall' | 'none';
export interface Plan {
	floor: Floor;
	walls: Walls;
	ceiling: Ceiling;
}
export type Place = keyof Plan;
export type MaterialKey = 'laminate' | 'floorTile' | 'wallTile' | 'grout' | 'wallpaper' | 'paint' | 'drywall' | 'profile';

/* Товар каталога и сколько его в одной упаковке. byArea — цена стоит за м², а не за
   упаковку. Размеры взяты из характеристик товара, calc.test.ts сверяет их с каталогом */
export const MATERIALS: Record<MaterialKey, { id: string; pack: number; byArea?: true }> = {
	laminate: { id: 'q04', pack: 2.13, byArea: true },
	floorTile: { id: 'q01', pack: 1.44, byArea: true },
	wallTile: { id: 'q11', pack: 1.44, byArea: true },
	grout: { id: 'q12', pack: 5 }, // кг
	wallpaper: { id: 'q10', pack: 10 }, // м в рулоне
	paint: { id: 'q03', pack: 10 }, // л
	drywall: { id: 'q05', pack: 3 }, // лист 1,2×2,5 м
	profile: { id: 'q06', pack: 3 } // м
};

/* Какой товар нужен для каждого выбора: нет его в каталоге — нет и выбора */
export const OPTIONS: { floor: Partial<Record<Floor, MaterialKey>>; walls: Partial<Record<Walls, MaterialKey>>; ceiling: Partial<Record<Ceiling, MaterialKey>> } = {
	floor: { laminate: 'laminate', tile: 'floorTile' },
	walls: { wallpaper: 'wallpaper', paint: 'paint', tile: 'wallTile' },
	ceiling: { paint: 'paint', drywall: 'drywall' }
};

const SPARE = 1.1; // подрезка при прямой укладке: 5–10 %, берём верхнюю границу
const DOOR = 0.9 * 2.1;
const WINDOW = 1.5 * 1.4;
const PAPER_WIDTH = 1.06;
const PAPER_TRIM = 0.1; // припуск на подрезку полосы
const PAINT_PER_LITRE = 8; // м² в один слой
const COATS = 2;
const PROFILE_PER_M2 = 2.9; // м, система КНАУФ П113
/* Затирка, кг/м² при шве 3 мм: таблица расхода Ceresit CE 40 для плитки 60×60 и 30×60 */
const GROUT_FLOOR = 0.3;
const GROUT_WALL = 0.4;

export const LIMITS = { side: [0.5, 30], height: [2, 6], doors: [0, 4], windows: [0, 6] } as const;

/* «3,5» и «3.5» → 3.5; не число или вне пределов → null */
export function readSize(text: string, [min, max]: readonly [number, number]): number | null {
	const value = /^\s*\d+([.,]\d+)?\s*$/.test(text) ? Number(text.replace(',', '.')) : NaN;
	return value >= min && value <= max ? value : null;
}

/* Комната и материалы в адресе: ?room=4x3.2x2.7&doors=1&windows=1&floor=laminate&… */
export function roomQuery(room: Room, plan: Plan): string {
	const { length, width, height, doors, windows } = room;
	return new URLSearchParams({ room: [length, width, height].join('x'), doors: `${doors}`, windows: `${windows}`, ...plan }).toString();
}

/* Обратно из адреса. Его могли обрезать или поправить руками: хоть что-то не так — null */
export function readRoom(query: Pick<URLSearchParams, 'get'>): { room: Room; plan: Plan } | null {
	const sizes = (query.get('room') ?? '').split('x');
	const [length, width, height] = [LIMITS.side, LIMITS.side, LIMITS.height].map((limit, i) => readSize(sizes[i] ?? '', limit));
	const count = (key: 'doors' | 'windows') => {
		const text = query.get(key) ?? '';
		return /^\d$/.test(text) && Number(text) <= LIMITS[key][1] ? Number(text) : null;
	};
	const choice = <P extends Place>(place: P): Plan[P] | null => {
		const value = query.get(place) ?? '';
		return value === 'none' || Object.hasOwn(OPTIONS[place], value) ? (value as Plan[P]) : null;
	};
	const [doors, windows] = [count('doors'), count('windows')];
	const [floor, walls, ceiling] = [choice('floor'), choice('walls'), choice('ceiling')];
	if (sizes.length !== 3 || !length || !width || !height || doors === null || windows === null || !floor || !walls || !ceiling) return null;
	return { room: { length, width, height, doors, windows }, plan: { floor, walls, ceiling } };
}

export const floorArea = (r: Room): number => r.length * r.width;
export const wallArea = (r: Room): number => Math.max(0, 2 * (r.length + r.width) * r.height - r.doors * DOOR - r.windows * WINDOW);

/* Вверх до целого, но 3.0000000001 из-за дробей — это всё ещё 3 */
const up = (n: number): number => Math.ceil(n - 1e-9);

export interface Need {
	key: MaterialKey;
	places: Place[];
	/* Сколько упаковок, рулонов или листов купить */
	packs: number;
	/* На что умножается цена: м² у плитки и ламината, упаковки у остального */
	amount: number;
}

export function needs(room: Room, plan: Plan): Need[] {
	const floor = floorArea(room);
	const walls = wallArea(room);
	const list: Need[] = [];
	const add = (key: MaterialKey, places: Place[], quantity: number) => {
		const { pack, byArea } = MATERIALS[key];
		const packs = up(quantity / pack);
		if (packs > 0) list.push({ key, places, packs, amount: byArea ? Math.round(packs * pack * 100) / 100 : packs });
	};

	if (plan.floor === 'laminate') add('laminate', ['floor'], floor * SPARE);
	if (plan.floor === 'tile') add('floorTile', ['floor'], floor * SPARE);

	if (plan.walls === 'wallpaper') {
		// Полосы идут по всему периметру: обрезки уходят над дверями и под окнами
		const strips = up((2 * (room.length + room.width)) / PAPER_WIDTH);
		const fromRoll = Math.floor(MATERIALS.wallpaper.pack / (room.height + PAPER_TRIM));
		add('wallpaper', ['walls'], up(strips / fromRoll) * MATERIALS.wallpaper.pack);
	}
	if (plan.walls === 'tile') add('wallTile', ['walls'], walls * SPARE);

	// Затирка и краска общие: одна упаковка на пол и стены, одно ведро на стены и потолок
	const tiled: Place[] = [...(plan.floor === 'tile' ? (['floor'] as const) : []), ...(plan.walls === 'tile' ? (['walls'] as const) : [])];
	add('grout', tiled, (plan.floor === 'tile' ? floor * GROUT_FLOOR : 0) + (plan.walls === 'tile' ? walls * GROUT_WALL : 0));
	const painted: Place[] = [...(plan.walls === 'paint' ? (['walls'] as const) : []), ...(plan.ceiling === 'paint' ? (['ceiling'] as const) : [])];
	add('paint', painted, (((plan.walls === 'paint' ? walls : 0) + (plan.ceiling === 'paint' ? floor : 0)) * COATS * SPARE) / PAINT_PER_LITRE);

	if (plan.ceiling === 'drywall') {
		add('drywall', ['ceiling'], floor * SPARE);
		add('profile', ['ceiling'], floor * PROFILE_PER_M2 * SPARE);
	}
	return list;
}

export interface Line {
	need: Need;
	product: Product;
	/* Самая низкая сумма за нужное количество; null — нигде нет в наличии */
	sum: number | null;
}

const cost = (price: number, need: Need): number => Math.round(price * need.amount);

/* Снятый с продажи товар в список не попадает */
export function toLines(list: Need[], products: Product[]): Line[] {
	return list.flatMap((need) => {
		const product = products.find((p) => p.id === MATERIALS[need.key].id);
		if (!product) return [];
		const price = lowestPrice(product);
		return [{ need, product, sum: price === null ? null : cost(price, need) }];
	});
}

export const total = (lines: Line[]): number => lines.reduce((sum, l) => sum + (l.sum ?? 0), 0);

export interface ShopRow {
	platform: string;
	/* Сумма за то, что есть в магазине. У гостя цен магазинов нет — null */
	sum: number | null;
	missing: MaterialKey[];
}

/* Весь список в одном магазине. Сначала те, где есть всё, от дешёвого к дорогому;
   за ними те, где не хватает одного товара */
export function shopRows(lines: Line[]): ShopRow[] {
	const wanted = lines.filter((l) => l.sum !== null);
	const priced = wanted.length > 0 && wanted.every((l) => l.product.offers.length > 0);
	const stock = wanted.map((l) => new Map<string, number>((priced ? l.product.offers : l.product.availability).filter((o) => o.inStock).map((o) => [o.platform, 'price' in o ? cost(o.price as number, l.need) : 0])));
	const rows = [...new Set(stock.flatMap((s) => [...s.keys()]))].map((platform) => ({
		platform,
		sum: priced ? stock.reduce((sum, s) => sum + (s.get(platform) ?? 0), 0) : null,
		missing: wanted.filter((_, i) => !stock[i].has(platform)).map((l) => l.need.key)
	}));
	return rows
		.filter((r) => r.missing.length === 0 || (r.missing.length === 1 && wanted.length > 2))
		.sort((a, b) => a.missing.length - b.missing.length || (a.sum ?? 0) - (b.sum ?? 0));
}
