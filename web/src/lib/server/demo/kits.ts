/* Подбор комплекта для демо без сервера — копия pick_kit из backend/kits.py.
   Правила объяснены там. Одинаковые ответы сверяет kits.test.ts по
   tests/fixtures/kits.json (его пишет backend/demo_snapshot.py) */

export const DEFAULT_BUDGET = 15_000_000;
const KIT_SIZE = 4;

export interface KitItem {
	id: string;
	cat: string;
	/* Все слова о товаре и только слова о том, что это за вещь */
	words: string[];
	kind: string[];
	price: number;
}

const STOPWORDS = new Set(
	(
		'для под нужен нужна нужно нужны хочу мне это или все весь вся чтобы надо ключ комплект набор собрать собери купить недорого новая новую ' +
		"uchun kerak menga bor yoki hamma boshqa to'plam yangi the for and need want with some all kit set buy new"
	).split(' ')
);

type Kind = 'texnika' | 'mebel' | 'qurilish';
type Room = { words: string[]; main: string[] } & Record<Kind, string[]>;
const list = (text: string) => text.split(' ').filter(Boolean);

const ROOMS: Room[] = [
	{
		words: list('кухн кухон oshxona kitchen'),
		main: list('духов варочн посудомо микроволн холодильник смеситель'),
		texnika: list('духов варочн посудомо микроволн холодильник смеситель кофемашин'),
		mebel: list('кухонн обеденн стул'),
		qurilish: list('плитк краск ламинат смеситель затирк')
	},
	{
		words: list('спальн yotoqxona yotoq bedroom'),
		main: list('кроват матрас шкаф комод кондиционер'),
		texnika: list('кондиционер телевизор пылесос'),
		mebel: list('кроват матрас шкаф комод'),
		qurilish: list('ламинат обои краск утеплител гипсокартон')
	},
	{
		words: list('гостин зал mehmonxona living lounge'),
		main: list('диван телевизор тумб стеллаж комод'),
		texnika: list('телевизор кондиционер робот пылесос'),
		mebel: list('диван тумб стеллаж комод'),
		qurilish: list('ламинат обои краск гипсокартон')
	},
	{
		words: list('ванн санузл туалет vanna hammom bathroom toilet'),
		main: list('плитк керамогранит затирк водонагревател'),
		texnika: list('водонагревател стиральн'),
		mebel: [],
		qurilish: list('плитк керамогранит затирк гипсокартон')
	},
	{
		words: list("прихож коридор dahliz yo'lak hallway corridor"),
		main: list('прихож керамогранит обои краск'),
		texnika: [],
		mebel: list('прихож шкаф комод'),
		qurilish: list('керамогранит обои краск')
	},
	{
		words: list('офис кабинет ofis kabinet office'),
		main: list('кресл стеллаж кондиционер'),
		texnika: list('кондиционер'),
		mebel: list('кресл стеллаж комод'),
		qurilish: list('ламинат краск обои')
	}
];

const KINDS: Record<Kind, { words: string[]; slots: string[] }> = {
	texnika: { words: list('техник электро texnik applianc'), slots: list('холодильник стиральн телевизор кондиционер микроволн пылесос') },
	mebel: { words: list('мебел mebel furnitur'), slots: list('диван кроват шкаф обеденн стул комод') },
	qurilish: {
		words: list("ремонт отделк строит стройк стройматер ta'mir remont qurilish renovat repair building"),
		slots: list('ламинат краск обои плитк гипсокартон затирк')
	}
};

const SYNONYMS: Record<string, string> = { плит: 'варочн' };

export const wordsOf = (text: string): string[] =>
	text.toLowerCase().replaceAll('ё', 'е').replace(/[‘’`ʻʼ]/g, "'").match(/[\p{L}\p{N}_']+/gu) ?? [];

const ENDING = /(ами|ями|ого|ему|ыми|ими|ый|ий|ой|ая|яя|ое|ее|ые|ие|ую|юю|ов|ев|ей|ам|ям|ах|ях|ом|ем|[аеиоуыэюяьй])$/;
const stem = (word: string) => (word.length > 4 ? word.replace(ENDING, '') : word);

/* «тумба» из «тумба под телевизор», «jo'mrak» из «oshxona uchun jo'mrak» */
export function kindWords(ru: string, uz: string): string[] {
	const head = ru.split(/\s(?:под|для|с|со|на|без|из)\s/)[0];
	const tail = uz.match(/\s(?:osti|uchun)\s(.*)$/s)?.[1] ?? uz;
	return wordsOf(`${head} ${tail}`);
}

const starts = (words: string[], prefixes: string[]) =>
	words.some((w) => prefixes.some((p) => (p.length > 3 ? w.startsWith(p) : stem(w) === p || w.slice(0, -1) === p)));

/* Назван ли в запросе сам товар */
export const mentions = (item: KitItem, query: string) =>
	starts(item.kind, wordsOf(query).filter((w) => w.length > 2 && !STOPWORDS.has(w)).map((w) => SYNONYMS[stem(w)] ?? stem(w)));

function slots(rooms: Room[], kinds: Kind[]): string[] {
	if (!rooms.length) return kinds.flatMap((kind) => KINDS[kind].slots);
	const named = rooms.flatMap((room) => kinds.flatMap((kind) => room[kind]));
	return named.length ? named : rooms.flatMap((room) => room.main);
}

function* combinations(n: number, size: number, from = 0): Generator<number[]> {
	if (!size) return yield [];
	for (let i = from; i <= n - size; i++) for (const rest of combinations(n, size - 1, i + 1)) yield [i, ...rest];
}

/* Названы ли комната или вид товаров: тогда вопрос — про комплект, а не про один товар */
export function kitTopic(query: string): boolean {
	const words = wordsOf(query);
	return ROOMS.some((r) => starts(words, r.words)) || Object.values(KINDS).some((k) => starts(words, k.words));
}

export function pickKit<T extends KitItem>(items: T[], query: string, budget?: number | null, category?: string | null): T[] {
	let limit = budget && budget > 0 ? budget : DEFAULT_BUDGET;
	const pool = category ? items.filter((it) => it.cat === category) : items;
	const words = wordsOf(query);
	let rooms = ROOMS.filter((room) => starts(words, room.words));
	const kinds = (Object.keys(KINDS) as Kind[]).filter((kind) => starts(words, KINDS[kind].words));
	const known = [...rooms.flatMap((r) => r.words), ...kinds.flatMap((k) => KINDS[k].words)];
	const asked = words.filter((w) => w.length > 2 && !STOPWORDS.has(w) && !starts([w], known)).map((w) => SYNONYMS[stem(w)] ?? stem(w));

	const picked: T[] = [];
	const used = new Set<string>();

	function cheapest(prefix: string): T | undefined {
		const free = pool.filter((it) => !used.has(it.id));
		const byKind = free.filter((it) => starts(it.kind, [prefix]));
		const found = byKind.length ? byKind : free.filter((it) => starts(it.words, [prefix]));
		return found.reduce<T | undefined>((best, it) => (best && best.price <= it.price ? best : it), undefined);
	}

	function fill(prefixes: string[], room: number): void {
		const options: { item: T; weight: number }[] = [];
		const places = prefixes.slice(0, 10);
		places.forEach((prefix, place) => {
			const item = cheapest(prefix);
			if (!item || item.price > limit) return;
			used.add(item.id);
			options.push({ item, weight: place === 0 ? places.length * 4 : places.length * 2 - place });
		});
		let best: number[] = [];
		let bestWeight = 0;
		let bestTotal = 0;
		for (let size = 1; size <= Math.min(room, options.length); size++)
			for (const combo of combinations(options.length, size)) {
				const total = combo.reduce((sum, i) => sum + options[i].item.price, 0);
				if (total > limit) continue;
				const weight = combo.reduce((sum, i) => sum + options[i].weight, 0);
				if (!best.length || weight > bestWeight || (weight === bestWeight && total < bestTotal)) [best, bestWeight, bestTotal] = [combo, weight, total];
			}
		for (const i of best) {
			picked.push(options[i].item);
			limit -= options[i].item.price;
		}
	}

	fill(asked, KIT_SIZE);
	if (asked.length && !picked.length && !rooms.length && !kinds.length) return [];
	if (picked.length && !rooms.length && !kinds.length) rooms = ROOMS.filter((room) => starts(picked[0].kind, room.main)).slice(0, 1);
	if ((rooms.length || kinds.length) && picked.length < KIT_SIZE) fill(slots(rooms, kinds), KIT_SIZE - picked.length);
	return picked;
}
