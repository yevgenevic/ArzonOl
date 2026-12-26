import { MATERIALS, type MaterialKey } from '../repair/calc.ts';
import type { Product } from '../types.ts';
import type { Kind } from './layout.ts';
import { isThing, shape, thing, type Shape, type ThingId } from './things.ts';

/* Какие товары каталога подходят на место вещи. Обычный товар места записан в THINGS, остальные
   узнаём по русскому названию: каталог пополняют из админки, и новый стул должен появиться
   здесь сам. Правила строгие: лучше не предложить товар, чем предложить неподходящий */

export type Size3 = readonly [number, number, number];
export interface Variant {
	product: string;
	/* Какую модель рисовать */
	shape: Shape;
	size: Size3;
	/* Сколько предметов в одной покупке */
	pack: number;
	/* Цвет на рисунке. У обычного товара его нет: модель уже его цвета */
	tint?: string;
	/* Размера в названии нет: в комнате стоит вещь обычного размера */
	guessed?: true;
}

/* ---------- Что это за товар ---------- */

interface Rule {
	/* Само название, без «для кухни» и размеров */
	name: RegExp;
	/* Что ещё должно быть в названии и чего быть не должно */
	also?: RegExp;
	not?: RegExp;
}
/* Начало слова: \b в JavaScript не знает кириллицы, а просмотр назад не знают старые iPhone */
const word = (text: string) => new RegExp(`(?:^|[^а-я])(?:${text})`);
const KIDS = 'детск|кукольн|игрушеч|садов';

const RULES: [Shape, Rule][] = [
	['f01', { name: word('диван(?!н)'), not: word(`${KIDS}|офисн`) }],
	['f02', { name: word('кровать|кровати'), not: word(`${KIDS}|диван|двухъярус|раскладн|чердак|надувн|медицинск`) }],
	['f03', { name: word('шкаф|гардероб'), not: word(`${KIDS}|духов|навесн|вытяжн|холодильн|кухонн|ванн|винн|книжн|электр|сушильн|металлическ`) }],
	['f04', { name: word('стол(?![а-я])'), not: word(`${KIDS}|журнальн|туалетн|барн|теннис|бильярд|пеленальн|приставн|сервировочн|складн|письменн|компьютерн`) }],
	['f05', { name: word('кресл|стул(?![а-я])'), also: word('офисн|компьютерн|эргоном|руководит|персонал|геймер|игров'), not: word(KIDS) }],
	['f06', { name: word('комод'), not: word(`${KIDS}|пеленальн`) }],
	['f07', { name: word('гарнитур|кухн[яи]'), also: word('кухн|кухон'), not: word(`${KIDS}|углов`) }],
	['f08', { name: word('стеллаж'), not: word(`${KIDS}|складск|гаражн|торгов`) }],
	['f09', { name: word('тумб'), also: word('тв(?![а-я])|телевиз') }],
	['f10', { name: word('матрас(?!н)'), not: word(`${KIDS}|надувн|топпер`) }],
	['f11', { name: word('стул(?:ья|ьев)?(?![а-я])'), not: word(`${KIDS}|барн|офисн|компьютерн|складн|эргоном`) }],
	['f12', { name: word('прихож') }],
	['t01', { name: word('холодильник'), not: word('автомоб|мини|винн|встраив') }],
	['t02', { name: word('стиральн[а-я]* машин|стирально') }],
	['t03', { name: word('кондиционер(?!н)|сплит'), not: word('мобильн|напольн|кассетн|потолочн|автомоб') }],
	['t04', { name: word('телевизор') }],
	['t05', { name: word('микроволн|свч'), not: word('встраив') }],
	['t06', { name: word('пылесос'), not: word('робот|строительн|промышленн|автомоб|ручн') }],
	['t07', { name: word('духов') }],
	['t08', { name: word('посудомо'), not: word('встраив|настольн') }],
	['t09', { name: word('робот'), also: word('пылесос') }],
	['t10', { name: word('водонагреват|бойлер'), not: word('проточн|газов|напольн') }],
	['t11', { name: word('кофемашин|кофеварк'), not: word('встраив|капельн') }],
	['t12', { name: word('варочн') }],
	['q08', { name: word('смесител'), also: word('кухн') }]
];
const FINISHES: [MaterialKey, Rule][] = [
	['laminate', { name: word('ламинат(?!о)') }],
	['floorTile', { name: word('керамогранит') }],
	['floorTile', { name: word('плитк'), also: word('напольн') }],
	['wallTile', { name: word('плитк|кафел'), also: word('настенн|для стен|кафел'), not: word('напольн') }],
	['wallpaper', { name: word('обои') }],
	['paint', { name: word('краск'), not: word('фасад|для пола|дерев|металл|эмал|аэрозол|потол') }],
	['grout', { name: word('затирк') }]
];

/* На одно место подходят и товары соседнего вида. Стулья к рабочим столам — только в офисе */
const ACCEPTS: Partial<Record<ThingId, (kind: Kind) => Shape[]>> = {
	f05: (kind) => (kind === 'office' ? ['f05', 'f11'] : ['f05']),
	t09: () => ['t09', 't06']
};
const FINISH_ACCEPTS: Partial<Record<MaterialKey, MaterialKey[]>> = { wallTile: ['wallTile', 'floorTile'] };

const CATS: Record<string, string> = { f: 'mebel', t: 'texnika', q: 'qurilish' };
const plain = (p: Product) => (p.title.ru ?? '').toLowerCase().replaceAll('ё', 'е').replace(/[\u00a0\u202f]/g, ' ');
/* «Тумба под телевизор» — тумба, «Кронштейн для телевизора» — не телевизор */
const lead = (title: string) => title.split(/[,(\d]| (?:для|под|с|со|на|в|из|к|от|и) /)[0];

function find<K extends string>(rules: [K, Rule][], title: string): K | null {
	const name = lead(title);
	const found = new Set(rules.filter(([, r]) => r.name.test(name) && (!r.also || r.also.test(title)) && !r.not?.test(title)).map(([key]) => key));
	return found.size === 1 ? [...found][0] : null;
}

/* ---------- Размер, комплект и цвет из названия ---------- */

const num = (text: string) => Number(text.replace(',', '.'));

/* В сантиметрах: «140×80», «160 см», «2.4м», у телевизора дюймы */
function sizeFrom(title: string, is: Shape): Size3 | null {
	const [w, d, h] = shape(is).size;
	const inch = is === 't04' ? /(\d{2,3})\s?(?:"|″|”|''|дюйм)/.exec(title) : null;
	if (inch) return [num(inch[1]) * 0.0224, d, num(inch[1]) * 0.0129];
	const sides = /(\d+(?:[.,]\d+)?)\s?[×xх*]\s?(\d+(?:[.,]\d+)?)(?:\s?[×xх*]\s?(\d+(?:[.,]\d+)?))?/.exec(title);
	const one = /(\d+(?:[.,]\d+)?)\s?(см|м)(?![а-я²\d])/.exec(title);
	const metres = (n: number) => (n > 10 ? n / 100 : n);
	let size: Size3 | null = null;
	if (sides) {
		const [a, b, c] = sides.slice(1).map((n) => (n ? metres(num(n)) : 0));
		// У кровати пишут место для матраса: рама шире и длиннее
		size = is === 'f02' ? [a + 0.1, b + 0.1, h] : [a, b, c || h];
	} else if (one) size = [one[2] === 'м' ? num(one[1]) : num(one[1]) / 100, d, h];
	// «Стол 6 мест, 2 м доставка»: число явно не про размер
	const real = size?.every((n, i) => n > [w, d, h][i] * 0.4 && n < [w, d, h][i] * 2.2);
	return real ? size : null;
}

const packFrom = (title: string) => Math.min(24, Math.max(1, Number(/(\d+)\s?шт/.exec(title)?.[1] ?? 1)));

const COLOURS: [RegExp, string][] = [
	[word('бел'), '#eef0ee'], [word('черн'), '#2c3036'], [word('графит|антрацит'), '#4a525b'], [word('сер(?:ый|ая|ое|ые|о)'), '#8f979d'],
	[word('серебр|стальн|нерж'), '#b9c1c7'], [word('беж|кремов|слонов'), '#d9c9ad'], [word('коричн|орех|венге|шоколад'), '#7b5638'], [word('зелен|изумруд|олив'), '#6d8a5e'],
	[word('син|голуб'), '#44688f'], [word('красн|бордо'), '#a3403c'], [word('желт|горчич'), '#d2a63f'], [word('розов|пудров'), '#d9a3a0'], [word('дуб|сосн|бук|ясен'), '#cf9f63']
];
/* Цвет не назван: виды вещей на рисунке всё равно различаются */
const FURNITURE = ['#b5654a', '#47767f', '#c9a24d', '#7a7291', '#9aa3a8'];
const WOOD = ['#8a5f3f', '#d8cbb5', '#737d83', '#c79a63'];
const WOODEN: ThingId[] = ['f03', 'f04', 'f06', 'f07', 'f08', 'f09', 'f12'];
const DEVICES = ['#5b646c', '#e3e6e4', '#8b9399', '#c4b8a6'];
const colourOf = (title: string) => COLOURS.find(([r]) => r.test(title))?.[1];

/* ---------- Что подходит ---------- */

/* Обычный товар места: размеры и комплект — из THINGS */
export const usual = (id: ThingId): Variant => ({ product: id, shape: id, size: thing(id).size, pack: thing(id).pack ?? 1 });

const cache = new WeakMap<Product[], Map<string, unknown>>();
function once<T>(products: Product[], key: string, make: () => T): T {
	let own = cache.get(products);
	if (!own) cache.set(products, (own = new Map()));
	if (!own.has(key)) own.set(key, make());
	return own.get(key) as T;
}

/* Вид товара. Свой товар места известен по номеру, даже если его переименовали */
const shapeOf = (p: Product): Shape | null => (isThing(p.id) ? p.id : find(RULES.filter(([id]) => CATS[id[0]] === p.cat), plain(p)));

/* Все товары на это место: сначала обычный */
export function variants(id: ThingId, kind: Kind, products: Product[]): Variant[] {
	return once(products, `${kind}/${id}`, () => {
		const shapes = once(products, 'shapes', () => new Map(products.map((p) => [p.id, shapeOf(p)])));
		const accepts = ACCEPTS[id]?.(kind) ?? [id];
		const other = products.filter((p) => p.id !== id && accepts.includes(shapes.get(p.id)!)).sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
		const palette = WOODEN.includes(id) ? WOOD : id[0] === 'f' ? FURNITURE : DEVICES;
		return [
			...(products.some((p) => p.id === id) ? [usual(id)] : []),
			...other.map((p, i): Variant => {
				if (isThing(p.id)) return usual(p.id);
				const is = shapes.get(p.id)!;
				const title = plain(p);
				const size = sizeFrom(title, is);
				return { product: p.id, shape: is, size: size ?? shape(is).size, pack: packFrom(title), ...(is === id ? { tint: colourOf(title) ?? palette[i % palette.length] } : {}), ...(size ? {} : { guessed: true as const }) };
			})
		];
	});
}

export interface Material {
	product: string;
	/* Сколько в упаковке: м², метров, литров или килограммов */
	pack: number;
	byArea?: true;
	/* Упаковка в названии не указана: считаем целыми метрами */
	loose?: true;
	/* Ширина рулона обоев */
	width?: number;
	tint?: string;
}

/* Обычные материалы — из калькулятора ремонта */
const known = new Map(Object.entries(MATERIALS).map(([key, m]) => [m.id, { key: key as MaterialKey, material: { product: m.id, pack: m.pack, byArea: m.byArea } as Material }]));

function materialOf(p: Product): { key: MaterialKey; material: Material } | null {
	const own = known.get(p.id);
	if (own) return own;
	const title = plain(p);
	const key = p.cat === 'qurilish' ? find(FINISHES, title) : null;
	if (!key) return null;
	const tint = colourOf(title);
	const read = (r: RegExp) => num(r.exec(title)?.[1] ?? '') || 0;
	const make = (rest: Omit<Material, 'product'>) => ({ key, material: { product: p.id, ...(tint ? { tint } : {}), ...rest } });
	if (MATERIALS[key].byArea) {
		// Цена за м²; сколько метров в упаковке, видно, только если это написано
		if (!/,\s*м²\s*$/.test(title)) return null;
		const pack = read(/(\d+(?:[.,]\d+)?)\s?м²/);
		return make({ byArea: true, ...(pack ? { pack } : { pack: 1, loose: true }) });
	}
	if (key === 'wallpaper') {
		const [, width, length] = /(\d[.,]\d+)\s?[×xх*]\s?(\d+(?:[.,]\d+)?)/.exec(title) ?? [];
		return width ? make({ width: num(width), pack: num(length) }) : null;
	}
	const pack = key === 'paint' ? read(/(\d+(?:[.,]\d+)?)\s?л(?![а-я])/) : read(/(\d+(?:[.,]\d+)?)\s?кг/);
	return pack ? make({ pack }) : null;
}

/* Материалы для этой отделки: сначала обычный. Без размера упаковки сосчитать нельзя, таких здесь нет */
export function materials(key: MaterialKey, products: Product[]): Material[] {
	return once(products, `finish/${key}`, () => {
		const accepts = FINISH_ACCEPTS[key] ?? [key];
		const all = products.flatMap((p) => materialOf(p) ?? []).filter((m) => accepts.includes(m.key)).map((m) => m.material);
		const first = MATERIALS[key].id;
		return all.sort((a, b) => Number(b.product === first) - Number(a.product === first) || a.product.localeCompare(b.product, 'en', { numeric: true }));
	});
}
