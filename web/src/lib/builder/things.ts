/* Вещи из каталога, которые конструктор умеет ставить в комнату. Размеры в метрах:
   ширина, глубина, высота; спереди вещь смотрит на +z. Там, где размер есть в
   характеристиках товара, он взят оттуда (things.test.ts сверяет) */
export interface Thing {
	size: readonly [number, number, number];
	/* floor — на полу, wall — висит на стене, top — стоит на другой вещи или встроена в неё */
	where: 'floor' | 'wall' | 'top';
	/* Сколько предметов в одной покупке: стулья продают по четыре */
	pack?: number;
	/* Высота низа для настенных */
	up?: number;
}

export const THINGS = {
	f01: { size: [2.8, 1.8, 0.9], where: 'floor' },
	f02: { size: [1.7, 2.1, 1.05], where: 'floor' },
	f03: { size: [2.1, 0.6, 2.3], where: 'floor' },
	f04: { size: [1.4, 0.8, 0.75], where: 'floor' },
	f05: { size: [0.66, 0.66, 1.2], where: 'floor' },
	f06: { size: [0.8, 0.42, 0.9], where: 'floor' },
	f07: { size: [2.4, 0.6, 2.15], where: 'floor' },
	f08: { size: [0.8, 0.35, 1.8], where: 'floor' },
	f09: { size: [1.6, 0.4, 0.5], where: 'floor' },
	f10: { size: [1.6, 2, 0.24], where: 'top' },
	f11: { size: [0.48, 0.54, 0.86], where: 'floor', pack: 4 },
	f12: { size: [1.2, 0.35, 2], where: 'floor' },
	t01: { size: [0.91, 0.72, 1.79], where: 'floor' },
	t02: { size: [0.6, 0.47, 0.85], where: 'floor' },
	t03: { size: [0.88, 0.22, 0.3], where: 'wall', up: 2.3 },
	t04: { size: [1.23, 0.08, 0.71], where: 'top' },
	t05: { size: [0.46, 0.34, 0.27], where: 'top' },
	t07: { size: [0.595, 0.56, 0.595], where: 'top' },
	t08: { size: [0.6, 0.6, 0.85], where: 'floor' },
	t09: { size: [0.35, 0.35, 0.1], where: 'floor' },
	t10: { size: [0.45, 0.45, 0.8], where: 'wall', up: 1.45 },
	t11: { size: [0.25, 0.4, 0.36], where: 'top' },
	t12: { size: [0.6, 0.52, 0.06], where: 'top' },
	q08: { size: [0.06, 0.2, 0.3], where: 'top' }
} as const satisfies Record<string, Thing>;

export type ThingId = keyof typeof THINGS;
/* Своего места у обычного пылесоса нет: его ставят вместо робота */
export type Shape = ThingId | 't06';
const VACUUM: Thing = { size: [0.3, 0.42, 0.3], where: 'floor' };
export const shape = (id: Shape): Thing => (id === 't06' ? VACUUM : THINGS[id]);
export const thing = (id: ThingId): Thing => THINGS[id];
/* Сколько предметов в одной покупке: стулья продают по четыре */
export const packOf = (id: ThingId): number => thing(id).pack ?? 1;
export const isThing = (id: string): id is ThingId => Object.hasOwn(THINGS, id);

/* Чего в каталоге нет, но без чего комната непонятна. На рисунке серое, в сумму не входит */
export type GhostId = 'toilet' | 'sink' | 'shower' | 'laptop';
export const GHOSTS: Record<GhostId, readonly [number, number, number]> = {
	toilet: [0.38, 0.66, 0.8],
	sink: [0.6, 0.46, 0.85],
	shower: [0.9, 0.9, 2],
	laptop: [0.34, 0.24, 0.23]
};
