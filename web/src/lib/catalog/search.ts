import type { Lang } from '../i18n/index.ts';
import type { Category, Product } from '../types.ts';

/* Многоязычный поиск — перенос из frontend/assets/js/search.js: узбекский
   (латиница и кириллица), русский, английский и синонимы. Таблицы и порядок
   шагов не менялись. Отличие одно: корпус слов товара лежит не в самом товаре,
   а внутри созданного поиска — на сервере объекты товаров общие для всех
   запросов и языков. */
const SEARCH_SYNONYMS: Record<string, string[]> = {
	smartphones: [
		'смартфон', 'смартфоны', 'телефон', 'телефоны', 'сотка', 'мобильник',
		'smartfon', 'smartfonlar', 'telefon', 'telefonlar', 'sotka', 'mobil',
		'smartphone', 'smartphones', 'phone', 'phones', 'mobile', 'cellphone'
	],
	laptops: [
		'ноутбук', 'ноутбуки', 'ноут', 'компьютер', 'компьютеры', 'комп', 'лэптоп',
		'noutbuk', 'noutbuklar', 'nout', 'kompyuter', 'kompyuterlar', 'komp', 'leptop',
		'laptop', 'laptops', 'notebook', 'notebooks', 'computer', 'pc', 'macbook', 'макбук'
	],
	audio: [
		'наушники', 'наушник', 'гарнитура', 'уши', 'вкладыши', 'беспроводные наушники',
		'quloqchin', 'quloqchinlar', 'naushnik', 'naushniklar', 'garnitura', 'simsiz quloqchin',
		'headphones', 'headphone', 'earphones', 'earbuds', 'headset', 'airpods', 'аирподс', 'эйрподс', 'buds'
	],
	tablets: [
		'планшет', 'планшеты', 'таблет', 'айпад',
		'planshet', 'planshetlar', 'tab',
		'tablet', 'tablets', 'ipad'
	],
	apple: ['apple', 'эппл', 'эпл', 'яблоко', 'айфон', 'iphone', 'айпад', 'ipad', 'макбук', 'macbook', 'airpods', 'аирподс', 'эйрподс'],
	samsung: ['samsung', 'самсунг', 'galaxy', 'галакси'],
	xiaomi: ['xiaomi', 'redmi', 'сяоми', 'ксиаоми', 'редми', 'poco', 'поко'],
	sony: ['sony', 'сони'],
	huawei: ['huawei', 'хуавей', 'honor', 'хонор'],
	asus: ['asus', 'асус'],
	lenovo: ['lenovo', 'леново', 'thinkpad'],
	acer: ['acer', 'асер', 'эйсер'],
	jbl: ['jbl', 'жбл', 'джбл']
};

export const CYR_TO_LAT: Record<string, string> = {
	'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'yo', 'ж': 'j',
	'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o',
	'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'x', 'ц': 'ts',
	'ч': 'ch', 'ш': 'sh', 'щ': 'sh', 'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu',
	'я': 'ya', 'ў': "o'", 'ғ': "g'", 'қ': 'q', 'ҳ': 'h'
};

const LAT_TO_CYR: Record<string, string> = {
	'sh': 'ш', 'ch': 'ч', 'yo': 'ё', 'yu': 'ю', 'ya': 'я', 'ts': 'ц',
	"o'": 'ў', "g'": 'ғ', "o‘": 'ў', "g‘": 'ғ', "o`": 'ў', "g`": 'ғ',
	'a': 'а', 'b': 'б', 'v': 'в', 'g': 'г', 'd': 'д', 'e': 'е', 'j': 'ж',
	'z': 'з', 'i': 'и', 'y': 'й', 'k': 'к', 'l': 'л', 'm': 'м', 'n': 'н',
	'o': 'о', 'p': 'п', 'r': 'р', 's': 'с', 't': 'т', 'u': 'у', 'f': 'ф',
	'x': 'х', 'q': 'қ', 'h': 'ҳ', 'w': 'в', 'c': 'к'
};

export function normalizeSearchText(text: unknown): string {
	if (!text) return '';
	return String(text)
		.toLowerCase()
		.replace(/[‘`ʼ’]/g, "'")
		.replace(/[^a-zа-яёўғқҳ0-9\s']/gi, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}

function cyrToLat(str: string): string {
	return str
		.split('')
		.map((c) => CYR_TO_LAT[c] ?? c)
		.join('');
}

function latToCyr(str: string): string {
	let res = str;
	for (const k of ['sh', 'ch', 'yo', 'yu', 'ya', 'ts', "o'", "g'", 'o‘', 'g‘']) {
		if (LAT_TO_CYR[k]) res = res.replaceAll(k, LAT_TO_CYR[k]);
	}
	return res
		.split('')
		.map((c) => LAT_TO_CYR[c] ?? c)
		.join('');
}

/* Как ещё пишут бренд: «самсунг», «сяоми» */
export const brandSpellings = (brand: string): string[] => SEARCH_SYNONYMS[brand.toLowerCase()] ?? [];

export interface CatalogSearch {
	/* Пустой запрос ничего не фильтрует; запрос, пустой после нормализации, не находит ничего */
	match(product: Product, query: string): boolean;
	/* Найденное по убыванию оценки; название сравнивается на языке страницы */
	search(query: string, lang: Lang): Product[];
}

export function createSearch(products: Product[], categories: Category[]): CatalogSearch {
	const corpora = new Map<string, string>();

	function corpusOf(p: Product): string {
		let corpus = corpora.get(p.id);
		if (corpus === undefined) {
			const cat = categories.find((c) => c.id === p.cat);
			const catLabels = cat ? `${cat.label?.ru || ''} ${cat.label?.uz || ''} ${cat.label?.en || ''}` : '';
			const catSynonyms = (SEARCH_SYNONYMS[p.cat] || []).join(' ');
			const brandSynonyms = brandSpellings(p.brand || '').join(' ');
			const titles = `${p.title?.ru || ''} ${p.title?.uz || ''} ${p.title?.en || ''}`;
			const norm = normalizeSearchText(
				`${p.brand || ''} ${titles} ${p.cat || ''} ${catLabels} ${catSynonyms} ${brandSynonyms}`
			);
			corpus = `${norm} ${cyrToLat(norm)} ${latToCyr(norm)}`;
			corpora.set(p.id, corpus);
		}
		return corpus;
	}

	function match(p: Product, q: string): boolean {
		const normQuery = normalizeSearchText(q);
		// «🔥🔥🔥», «!!!» или «手机» после нормализации пустые — они не должны находить весь каталог
		if (!normQuery) return !String(q ?? '').trim();
		const corpus = corpusOf(p);
		return normQuery
			.split(/\s+/)
			.filter(Boolean)
			.every((term) => corpus.includes(term) || corpus.includes(cyrToLat(term)) || corpus.includes(latToCyr(term)));
	}

	function score(p: Product, needle: string, lang: Lang): number {
		let total = 0;
		const title = (p.title?.[lang] ?? p.title?.ru ?? '').toLowerCase();
		const brand = (p.brand || '').toLowerCase();
		const normNeedle = normalizeSearchText(needle);
		if (title.includes(normNeedle)) total += 100;
		if (brand.includes(normNeedle)) total += 80;
		if (p.cat && normNeedle.includes(p.cat)) total += 50;
		if (corpusOf(p).includes(normNeedle)) total += 30;
		return total;
	}

	function search(query: string, lang: Lang): Product[] {
		const needle = String(query ?? '').trim();
		if (!needle) return [];
		const matched = products.filter((p) => match(p, needle));
		matched.sort((a, b) => score(b, needle, lang) - score(a, needle, lang));
		return matched;
	}

	return { match, search };
}
