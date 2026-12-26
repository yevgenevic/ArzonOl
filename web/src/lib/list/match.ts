import { brandSpellings, CYR_TO_LAT, normalizeSearchText } from '../catalog/search.ts';
import type { Category, Product } from '../types.ts';
import type { Wish } from './rows.ts';
import { parse, unitOf, type Num, type Parsed, type Unit } from './units.ts';

/* Подбор товара для каждой строки списка. Слова и алфавиты — те же, что в поиске
   сайта, но поиск требует все слова сразу и ищет их где угодно, а в списках пишут
   «стульев», «кафель», «холодилник» и «клей для обоев». Поэтому здесь слова
   сравниваются по основе, и видно, какое из них не нашлось */

/* ---------- Основа слова: одна для кириллицы, латиницы и обоих узбекских письменностей ---------- */

const RU_END = /(?:иями|ями|ами|ого|его|ому|ему|ыми|ими|ьев|ья|ев|ов|ей|ой|ий|ый|ая|яя|ое|ее|ые|ие|ую|юю|ых|их|ым|им|ом|ем|ам|ям|ах|ях|лари|лар|си|а|я|ы|и|о|е|у|ю|ь|й)$/;
const LAT_END = /(?:larning|larni|lari|lar|ning|aya|ya|oye|iye|oy|iy|yy|dan|ni|ga|si|es|s|e|i|a|o|u|y)$/;

function strip(word: string): string {
	const end = /[а-яўғқҳ]/.test(word) ? RU_END : LAT_END;
	const stem = word.replace(end, '');
	return stem.length < 3 ? word : /^(?:mashinasi|машинаси)$/.test(word) ? stem.slice(0, -1) : stem;
}

export function key(word: string): string {
	const lat = [...strip(word.replaceAll("'", ''))].map((c) => CYR_TO_LAT[c] ?? c).join('');
	return lat
		.replaceAll("'", '')
		.replace(/kh/g, 'x').replace(/zh/g, 'j').replace(/ph/g, 'f').replace(/ck/g, 'k')
		.replace(/sh/g, 'S').replace(/ch/g, 'C')
		.replace(/yo/g, 'e').replace(/y/g, 'i').replace(/h/g, 'x').replace(/[qc]/g, 'k')
		.replace(/(.)\1+/g, '$1')
		// «плиток» и «плитка», «кресел» и «кресло»
		.replace(/(?<=[^aeiou])[oe](?=[kcnl]$)/, '');
}

/* Опечатка: одна буква в слове от пяти, две — от девяти. Начало слова путают редко:
   «сайдинг» — не «sliding» */
function typo(a: string, b: string): boolean {
	const limit = Math.min(a.length, b.length) >= 9 ? 2 : 1;
	if (a.slice(0, 3 - limit) !== b.slice(0, 3 - limit) || Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > limit) return false;
	let row = Array.from({ length: b.length + 1 }, (_, i) => i);
	for (let i = 1; i <= a.length; i++) {
		const next = [i];
		for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
		row = next;
	}
	return row[b.length] <= limit;
}

/* «Стиралка» — «стиральная», «посудомойка» — «посудомоечная», «офис» — «офисное» */
function sameRoot(a: string, b: string): boolean {
	const [short, long] = a.length < b.length ? [a, b] : [b, a];
	if (short.length > 2 && long.startsWith(short) && /^(?:n|ov|ovn|ev|sk)$/.test(long.slice(short.length))) return true;
	let i = 0;
	while (i < a.length && a[i] === b[i]) i++;
	return i >= 6 && i >= Math.max(a.length, b.length) * 0.7;
}

/* ---------- Слова строки ---------- */

/* Ничего не говорят о товаре: предлоги, «купить», единицы без числа */
const STOP = new Set(
	'и или а в во на с со у к от до из по за под для без не нужен нужна нужно нужны надо купить желательно можно любой любая любые примерно около новый новая новые хороший хорошая хорошие недорогой недорогая дешевый дешевая размер размером цвет цвета модель марка марки бренд фирма фирмы производство шт va yoki uchun bilan kerak olish yangi yaxshi arzon taxminan rangi olcham olchami ва учун билан керак янги яхши the a an for with of and or in to need buy new good cheap any size color colour about per'.split(' ')
);
const AFTER = new Set('в во на с со к от из по под для без with for of in on'.split(' '));
/* Такие слова без второго не значат ничего: машина бывает и швейной */
const GENERIC = new Set('машина машинка печь панель набор комплект прибор система изделие мебель техника оборудование материал товар полотно mashina mashinasi moshina pech pechi panel paneli mebel mebeli jihoz toplam machine set unit kit system device panel material furniture cleaner'.split(' ').map(key));
const COLOURS = new Set('white black red grey gray brown beige blue green yellow oq qora qizil kulrang jigarrang yashil sariq'.split(' ').map(key));
const ADJECTIVE = /[а-я]{2}(?:ый|ий|ой|ая|яя|ое|ее|ые|ие|ого|его|ому|ему|ую|юю|ых|их|ым|им|ыми|ими)$/;
/* Как товар называют иначе. Значения — слова из каталога */
const ALSO: Record<string, string[]> = {
	кафель: ['плитка', 'koshin'], kafel: ['плитка', 'koshin'], плитка: ['керамогранит'], плита: ['варочная'], матрац: ['матрас'],
	гипрок: ['гипсокартон'], гкл: ['гипсокартон'], гклв: ['гипсокартон'], свч: ['микроволновая'], кран: ['смеситель'], kran: ['смеситель'],
	сплит: ['кондиционер'], split: ['кондиционер'], телик: ['телевизор'], гардероб: ['шкаф', 'wardrobe'], шифоньер: ['шкаф', 'wardrobe'], шифонер: ['шкаф', 'wardrobe'],
	muzlatgich: ['muzlatkich'], музлатгич: ['muzlatkich'], fridge: ['refrigerator'], shifoner: ['шкаф', 'wardrobe'], shkaf: ['шкаф'], бош: ['bosch'], элджи: ['lg'], делонги: ['delonghi'], церезит: ['ceresit'], церсанит: ['cersanit'],
	грое: ['grohe'], грохе: ['grohe'], дрим: ['dreame'], дриме: ['dreame'], кронотекс: ['kronotex']
};
const also = new Map(Object.entries(ALSO).map(([word, list]) => [key(word), list.map(key)]));

interface Word {
	raw: string;
	key: string;
	/* Стоит после «для», «с», «под» или перед «uchun»: уточнение, а не сам товар */
	after: boolean;
	adjective: boolean;
	/* Номер куска между запятыми и числами */
	part: number;
}

function wordsOf(text: string): Word[] {
	const out: Word[] = [];
	text.split(/[,;()/]|\s\d+(?:\.\d+)?(?=\s|$)/).forEach((piece, part) => {
		let after = false;
		const own: Word[] = [];
		for (const raw of normalizeSearchText(piece.replaceAll('ё', 'е')).split(' ')) {
			if (raw === 'uchun' || raw === 'учун') own.forEach((w) => (w.after = true));
			if (AFTER.has(raw)) after = true;
			if (!raw || STOP.has(raw) || unitOf(raw) || raw.length < 2 || /^[\d']+$/.test(raw)) continue;
			own.push({ raw, key: key(raw), after, adjective: ADJECTIVE.test(raw), part });
		}
		// «Oshxona uchun jo'mrak» — кран; а «divan uchun» без продолжения — всё-таки диван
		if (own.length && own.every((w) => w.after)) own.forEach((w) => (w.after = false));
		out.push(...own);
	});
	return out;
}

/* ---------- Товар ---------- */

/* head — само название («диван»), core — определение перед ним («угловой») */
type Role = 'head' | 'core' | 'brand' | 'other';
const WEIGHT: Record<Role, number> = { head: 3, core: 1.5, brand: 1.5, other: 1 };

interface Entry {
	product: Product;
	words: Map<string, Role>;
	/* Слова как написаны, без отсечения окончаний: «диван», но не «дивана» */
	exact: Set<string>;
	/* Последнее слово узбекского и английского названия: в «tile grout» это затирка, а не плитка */
	tails: string[];
	/* Начало русского названия. Чем меньше в нём лишнего, тем ближе товар: «пылесос» — не «робот-пылесос» */
	own: Map<string, Role>;
	numbers: Set<number>;
	pairs: Set<string>;
	/* Числа с единицами из названия: «мешок 50 кг», «100 шт» */
	packs: Num[];
	area: boolean;
}

function entryOf(product: Product): Entry {
	const words = new Map<string, Role>();
	const exact = new Set<string>();
	const own = new Map<string, Role>();
	const tails: string[] = [];
	const numbers = new Set<number>();
	const pairs = new Set<string>();
	const packs: Num[] = [];
	const add = (k: string, role: Role) => {
		const now = words.get(k);
		if (!now || WEIGHT[role] > WEIGHT[now]) words.set(k, role);
	};
	for (const lang of ['ru', 'uz', 'en'] as const) {
		const title = product.title[lang] ?? '';
		const { nums, pairs: sizes, rest } = parse(title);
		for (const n of nums) {
			numbers.add(n.n);
			if (n.unit && n.unit !== 'spec') packs.push(n);
		}
		for (const size of sizes) {
			pairs.add(size.key);
			for (const n of size.key.split('×')) numbers.add(Number(n));
		}
		for (const [, n] of rest.matchAll(/(\d+(?:\.\d+)?)/g)) numbers.add(Number(n));

		// Название идёт до первой запятой, числа или предлога
		const lead = title.toLowerCase().replace(/^[\d\s]+/, '').split(/[,\d(]/)[0];
		const named = wordsOf(lead).filter((w) => !w.after && !GENERIC.has(w.key) && !COLOURS.has(w.key));
		const heads = lang === 'ru' ? named.filter((w) => !w.adjective && /[а-я]/.test(w.raw)) : named.slice(lang === 'en' ? -2 : -1);
		const head = new Set((heads.length ? heads : named.slice(-1)).map((w) => w.key));
		if (lang !== 'ru' && named.length) tails.push(named.at(-1)!.key);
		const core = new Set(wordsOf(lead).filter((w) => !w.after).map((w) => w.key));
		for (const w of wordsOf(rest)) {
			add(w.key, head.has(w.key) ? 'head' : core.has(w.key) ? 'core' : 'other');
			exact.add(plainKey(w.raw));
		}
		if (lang === 'ru') for (const k of core) own.set(k, head.has(k) ? 'head' : 'core');
	}
	for (const name of [product.brand, ...brandSpellings(product.brand)]) for (const w of wordsOf(name.toLowerCase())) add(w.key, 'brand');
	return { product, words, exact, own, tails, numbers, pairs, packs, area: /,\s*м²\s*$/.test(product.title.ru ?? '') };
}
const plainKey = (raw: string) => [...raw.replaceAll("'", '')].map((c) => CYR_TO_LAT[c] ?? c).join('').replaceAll("'", '');

/* ---------- Количество ---------- */

const MAX = 999;
const clamp = (n: number) => Math.min(MAX, Math.max(1, Math.ceil(n - 1e-9)));

export interface Fit {
	product: Product;
	amount: number;
	/* «2000 шт», а продаётся по «100 шт»: количество пересчитано */
	need?: string;
	pack?: string;
	/* Пересчитать нельзя («50 м» обоев) или число слишком велико: количество проверяет человек */
	check?: boolean;
	missing: string[];
}

/* Длины пишут в разных единицах: 160 см, 1,6 м и 1600 мм */
const LENGTH = [1, 10, 100, 1000, 0.1, 0.01, 0.001];

function count(entry: Entry, wish: Wish, { nums, pairs }: Parsed): Omit<Fit, 'product'> {
	const { product, packs } = entry;
	// Материалы продают мерой, у техники и мебели литры и метры — свойство товара
	const measured = product.cat === 'qurilish';
	const packed = (n: Num | { n: number; unit: Unit | null }) => packs.some((p) => p.unit === n.unit && p.n === n.n);
	const known = ({ n, raw, unit }: Num) =>
		entry.numbers.has(n) || entry.numbers.has(n * 1000) || (unit === 'm' || /[мmсc][мm]$/.test(raw) ? LENGTH.some((k) => entry.numbers.has(Number((n * k).toFixed(3)))) : false);

	const missing = pairs.filter((p) => (entry.pairs.size ? !entry.pairs.has(p.key) : !p.key.split('×').every((n) => entry.numbers.has(Number(n))))).map((p) => p.raw);
	// Размер упаковки уже назван («Кирпич, 100 шт»): количество считает упаковки
	const named = nums.some(packed);
	const left = nums.filter((n) => !packed(n) && !(n.unit === null || n.unit === 'spec' ? known(n) : !measured && known(n)));
	let ask: { n: number; unit: Unit | null; raw: string } | null = wish.amount;
	const usable = (n: Num) => n.unit === 'piece' || n.unit === 'pack' || (measured && n.unit !== null && n.unit !== 'spec');
	if (!ask) {
		ask = left.find((n) => n.unit === 'piece' || n.unit === 'pack') ?? left.find(usable) ?? left.find((n) => n.edge && n.n <= (measured ? 9999 : 20)) ?? null;
	}
	missing.push(...left.filter((n) => n !== ask).map((n) => n.raw));
	if (!ask) return { amount: 1, missing };

	const { n, raw } = ask;
	const unit = ask.unit ?? 'piece';
	const big = (amount: number) => ({ amount: clamp(amount), missing, ...(amount > MAX ? { check: true, need: raw } : {}) });
	if (unit === 'pack' || (unit === 'piece' && named)) return big(n);
	const pack = packs.find((p) => p.unit === unit && p.n > 1);
	if (unit === 'piece') return pack ? { ...big(n / pack.n), need: raw, pack: pack.raw } : big(n);
	if (!measured) return { amount: 1, missing, check: true, need: raw };
	if (unit === 'm2' && entry.area) return big(n);
	if (!pack) return { amount: 1, missing, check: true, need: raw };
	return n === pack.n ? { amount: 1, missing } : { ...big(n / pack.n), need: raw, pack: pack.raw };
}

/* ---------- Подбор ---------- */

export interface Found {
	wish: Wish;
	/* exact — совпало всё, что написано; similar — не всё, решает человек */
	status: 'exact' | 'similar' | 'none';
	/* Первый — лучший, остальные тоже подходят */
	options: Fit[];
}

const MAX_OPTIONS = 6;

/* null — это раздел («Мебель»), а не товар */
export function createMatcher(products: Product[], categories: Category[]): (wish: Wish) => Found | null {
	const entries = products.map(entryOf);
	const sections = new Set(categories.flatMap((c) => [c.id, ...Object.values(c.label)]).map((s) => normalizeSearchText(s)));
	const vocabulary = new Map<string, [number, Role][]>();
	entries.forEach((entry, i) => {
		for (const [k, role] of entry.words) vocabulary.set(k, [...(vocabulary.get(k) ?? []), [i, role]]);
	});

	/* Где встречается слово и насколько это точно: само слово, другое его название или опечатка */
	const SAME = 1, OTHER_NAME = 0.8, TYPO = 0.6;
	type Hits = Map<number, { role: Role; near: number }>;
	const cache = new Map<string, Hits>();
	function lookup(k: string): Hits {
		let hits = cache.get(k);
		if (hits) return hits;
		hits = new Map();
		const put = (list: [number, Role][] | undefined, near: number) => {
			for (const [i, role] of list ?? []) {
				const now = hits!.get(i);
				if (!now || WEIGHT[role] * near > WEIGHT[now.role] * now.near) hits!.set(i, { role, near });
			}
		};
		put(vocabulary.get(k), SAME);
		for (const [word, list] of vocabulary) if (word !== k && sameRoot(k, word)) put(list, SAME);
		for (const other of also.get(k) ?? []) put(vocabulary.get(other), OTHER_NAME);
		if (!hits.size) for (const [word, list] of vocabulary) if (typo(k, word)) put(list, TYPO);
		cache.set(k, hits);
		return hits;
	}

	/* «Кофе машина», «гипсо картон»: два слова вместо одного */
	function glue(words: Word[]): Word[] {
		const out: Word[] = [];
		for (let i = 0; i < words.length; i++) {
			const [a, b] = [words[i], words[i + 1]];
			const joined = b && key(a.raw + b.raw);
			if (joined && a.part === b.part && vocabulary.get(joined)?.some(([, role]) => role === 'head')) {
				out.push({ ...a, raw: a.raw + b.raw, key: joined, adjective: false });
				i++;
			} else out.push(a);
		}
		return out;
	}

	return (wish) => {
		if (sections.has(normalizeSearchText(wish.text))) return null;
		const parsed = parse(wish.text);
		const words = glue(wordsOf(parsed.rest));
		const none: Found = { wish, status: 'none', options: [] };
		if (!words.length) return none;

		const hits = words.map((w) => lookup(w.key));
		const isBrand = (i: number) => hits[i].size > 0 && [...hits[i].values()].every((h) => h.role === 'brand');
		// Сам товар в строке: первое существительное, а если их нет — последнее прилагательное
		const nouns = words.map((_, i) => i).filter((i) => !words[i].after && !isBrand(i) && !GENERIC.has(words[i].key));
		const main = nouns.find((i) => !words[i].adjective) ?? (words.some((w) => GENERIC.has(w.key)) ? undefined : nouns.at(-1));
		const latin = !/[а-я]/.test(parsed.rest);

		const scored = entries.flatMap((entry, i) => {
			let score = 0;
			let evidence = false;
			let sure = true;
			const missing: string[] = [];
			const seen = new Set<string>();
			words.forEach((w, j) => {
				const hit = hits[j].get(i);
				const generic = GENERIC.has(w.key);
				if (!hit) return void (generic || missing.push(w.raw));
				score += (generic ? 0.5 : WEIGHT[hit.role]) * hit.near;
				// Опечатка в самом названии: «каска» — не «краска», пусть решает человек
				if (hit.near === TYPO && hit.role === 'head') sure = false;
				for (const k of entry.words.keys()) if (k === w.key || sameRoot(k, w.key)) seen.add(k);
				if (generic || w.after) return;
				if (hit.role === 'head') evidence ||= j === main || latin || entry.exact.has(plainKey(w.raw));
				if (hit.role === 'core') evidence ||= j === main && !latin;
			});
			const generic = words.some((w, j) => GENERIC.has(w.key) && hits[j].get(i));
			const brandOnly = words.every((_, j) => isBrand(j));
			// «Стиральная машина», «kir yuvish»: ни одного имени товара, но совпало всё
			if (!evidence && !missing.length && (generic || (latin && words.length > 1)) && !words.every((w) => GENERIC.has(w.key)) && !brandOnly) evidence = true;
			// «Стиральная машина Bosch 9 кг»: определение и общее слово вместе — уже товар
			if (!evidence && generic && words.some((w, j) => !GENERIC.has(w.key) && !w.after && hits[j].get(i)?.role === 'core')) evidence = true;
			if (brandOnly && !missing.length) (evidence = true), (sure = false);
			if (!evidence) return [];
			const fit: Fit = { product: entry.product, ...count(entry, wish, parsed) };
			score -= fit.missing.length * 0.7;
			for (const [k, role] of entry.own) if (!seen.has(k)) score -= role === 'head' ? 0.4 : 0.2;
			if (latin && !entry.tails.some((k) => seen.has(k))) score -= 0.4;
			fit.missing = [...missing, ...fit.missing];
			return [{ fit, score, exact: sure && !fit.missing.length }];
		});
		if (!scored.length) return none;
		const exact = scored.some((s) => s.exact);
		const pool = scored.filter((s) => s.exact === exact).sort((a, b) => b.score - a.score || b.fit.product.sold - a.fit.product.sold);
		const options = pool.filter((s) => s.score >= pool[0].score * 0.6).slice(0, MAX_OPTIONS).map((s) => s.fit);
		// «LG», а не «lg»: слово показываем так, как его написал человек
		const lower = wish.text.toLowerCase().replaceAll('ё', 'е');
		const written = (word: string) => (lower.includes(word) ? wish.text.slice(lower.indexOf(word), lower.indexOf(word) + word.length) : word);
		return { wish, status: exact ? 'exact' : 'similar', options: options.map((o) => ({ ...o, missing: o.missing.map(written) })) };
	};
}
