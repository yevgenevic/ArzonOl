import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { MATERIALS, type MaterialKey } from '../repair/calc.ts';
import type { Product } from '../types.ts';
import { materials, usual, variants, type Variant } from './fits.ts';
import { KINDS } from './layout.ts';
import { THINGS, type ThingId } from './things.ts';

const products: Product[] = JSON.parse(readFileSync('src/lib/server/demo/products.json', 'utf8')).products;
const CATS: Record<string, string> = { f: 'mebel', t: 'texnika', q: 'qurilish' };
const ids = Object.keys(THINGS) as ThingId[];

/* Каталог и ещё товары, как их добавляют из админки: номер p1, p2… и название */
const withMore = (cat: string, ...titles: string[]): Product[] => [
	...products,
	...titles.map((title, i) => ({ ...products[0], id: `p${i + 1}`, cat, title: { ru: title, uz: title, en: title }, minPrice: 1000 }) as Product)
];
const others = (id: ThingId, titles: string[]): Variant[] => variants(id, 'flat', withMore(CATS[id[0]], ...titles)).filter((v) => /^p/.test(v.product));
const finishes = (key: MaterialKey, titles: string[]) => materials(key, withMore('qurilish', ...titles)).filter((m) => /^p/.test(m.product));

test('the catalogue: every place has its usual product first and only what really suits it', () => {
	const choice: string[] = [];
	for (const kind of KINDS)
		for (const id of ids) {
			const list = variants(id, kind, products);
			expect(list[0], id).toEqual(usual(id));
			if (list.length > 1) choice.push(`${kind}: ${list.map((v) => v.product).join(' ')}`);
		}
	// Пылесос вместо робота везде, мягкие стулья к рабочим столам — только в офисе
	expect(choice.filter((x) => !x.endsWith('t09 t06'))).toEqual(['office: f05 f11']);
	expect(choice.filter((x) => x.endsWith('t09 t06'))).toHaveLength(KINDS.length);
	for (const key of Object.keys(MATERIALS) as MaterialKey[])
		expect(materials(key, products).map((m) => m.product), key).toEqual(key === 'wallTile' ? [MATERIALS.wallTile.id, MATERIALS.floorTile.id] : [MATERIALS[key].id]);
});

test('a new product finds its place by the title', () => {
	const cases: [ThingId, string][] = [
		['f01', 'Диван-кровать серый 220×95'], ['f02', 'Кровать двуспальная 180×200'], ['f03', 'Шкаф-купе 240 см'], ['f04', 'Стол обеденный раздвижной 160×90'],
		['f05', 'Кресло компьютерное чёрное'], ['f06', 'Комод белый 4 ящика'], ['f07', 'Кухонный гарнитур 3 м'], ['f08', 'Стеллаж для книг'], ['f09', 'Тумба под телевизор 180 см'],
		['f10', 'Матрас ортопедический 160×200'], ['f11', 'Стул деревянный'], ['f12', 'Прихожая с зеркалом'], ['t01', 'Холодильник Samsung 350 л'], ['t02', 'Стиральная машина 8 кг'],
		['t03', 'Сплит-система 9000 BTU'], ['t04', 'Телевизор 65" 4K'], ['t05', 'Микроволновка 20 л'], ['t07', 'Духовой шкаф электрический'], ['t08', 'Посудомоечная машина 45 см'],
		['t09', 'Робот-пылесос с базой'], ['t10', 'Водонагреватель 100 л'], ['t11', 'Кофеварка рожковая'], ['t12', 'Варочная панель газовая'], ['q08', 'Смеситель для кухни чёрный']
	];
	for (const [id, title] of cases) {
		expect(others(id, [title]).map((v) => v.product), title).toEqual(['p1']);
		// И больше никуда не попал
		const wrong = ids.filter((x) => x !== id && x[0] === id[0] && others(x, [title]).length);
		expect(wrong, title).toEqual([]);
	}
});

test('what does not suit is not offered', () => {
	const cases: [ThingId, string[]][] = [
		['f11', ['Стулья барные', 'Стул детский', 'Чехол на стул', 'Стул складной', 'Стульчик для кормления', 'Стол обеденный']],
		['f04', ['Стол журнальный', 'Стол письменный', 'Столешница дубовая', 'Скатерть на стол']],
		['f01', ['Подушка для дивана', 'Детский диван', 'Диванный столик']],
		['f02', ['Кровать детская', 'Раскладная кровать', 'Матрас для кровати']],
		['f03', ['Шкаф навесной', 'Ручка для шкафа']],
		['t01', ['Холодильник автомобильный', 'Полка для холодильника']],
		['t04', ['Кронштейн для телевизора', 'Пульт для телевизора']],
		['t02', ['Подставка под стиральную машину']],
		['t11', ['Кофемолка', 'Таблетки для кофемашин']]
	];
	for (const [id, titles] of cases) expect(others(id, titles).map((v) => titles[Number(v.product.slice(1)) - 1]), id).toEqual([]);
	// Стул из раздела техники — ошибка в каталоге, а не стул
	expect(variants('f11', 'cafe', withMore('texnika', 'Стул белый')).map((v) => v.product)).toEqual(['f11']);
});

test('size, set and colour come from the title, a strange size is not believed', () => {
	const [table, set, sofa, plain, odd, bed, tv] = [
		others('f04', ['Стол обеденный 180×90'])[0], others('f11', ['Стулья белые, комплект 6 шт'])[0], others('f01', ['Диван серый 2.1м'])[0], others('f04', ['Стол обеденный'])[0],
		others('f04', ['Стол 900×600'])[0], others('f02', ['Кровать 140×200'])[0], others('t04', ['Телевизор 65 дюймов'])[0]
	];
	expect(table.size.slice(0, 2)).toEqual([1.8, 0.9]);
	expect(table.guessed).toBeUndefined();
	expect(set).toMatchObject({ pack: 6, tint: '#eef0ee', guessed: true });
	expect(sofa.size[0]).toBeCloseTo(2.1);
	expect(plain).toMatchObject({ size: THINGS.f04.size, guessed: true, pack: 1 });
	expect(odd).toMatchObject({ size: THINGS.f04.size, guessed: true });
	expect(bed.size[0]).toBeCloseTo(1.5);
	expect(tv.size[0]).toBeCloseTo(1.456);
	// Два товара без названного цвета на рисунке всё равно различаются
	const [one, two] = others('f11', ['Стул Лофт', 'Стул Венский']);
	expect(one.tint).toBeTruthy();
	expect(one.tint).not.toBe(two.tint);
});

test('a material without a clear pack is counted loosely or left out', () => {
	expect(finishes('laminate', ['Ламинат 33 класс Дуб 2,13 м², м²'])).toEqual([{ product: 'p1', byArea: true, pack: 2.13, tint: '#cf9f63' }]);
	expect(finishes('laminate', ['Ламинат 33 класс, м²'])).toEqual([{ product: 'p1', byArea: true, pack: 1, loose: true }]);
	expect(finishes('laminate', ['Ламинат 33 класс', 'Подложка под ламинат, м²'])).toEqual([]);
	expect(finishes('wallpaper', ['Обои флизелиновые 0,53×10 м'])).toEqual([{ product: 'p1', width: 0.53, pack: 10 }]);
	expect(finishes('paint', ['Краска для стен белая 5 л', 'Краска фасадная 10 л', 'Краска для стен'])).toEqual([{ product: 'p1', pack: 5, tint: '#eef0ee' }]);
	expect(finishes('grout', ['Затирка серая 2 кг'])).toMatchObject([{ product: 'p1', pack: 2 }]);
});
