import { expect, test } from 'vitest';
import type { Category, Product } from '../types.ts';
import { createSearch, normalizeSearchText } from './search.ts';

const product = (id: string, brand: string, cat: string, ru: string, uz: string, en: string): Product => ({
	id, cat, brand, title: { ru, uz, en }, rating: 0, reviews: 0, sold: 0, image: '', thumbs: [],
	minPrice: null, offersCount: 0, availability: [], offers: [], history: []
});
const cats: Category[] = [{ id: 'mebel', icon: '', glyph: '', label: { ru: 'Мебель', uz: 'Mebel', en: 'Furniture' }, hint: { ru: '', uz: '', en: '' } }];
const list = [
	product('a', 'Samsung', 'x', 'Телефон', 'Telefon', 'Phone'),
	product('b', 'Artel', 'y', 'Холодильник', 'Muzlatkich', 'Fridge'),
	product('c', 'Milan', 'mebel', 'Угловой диван «Милан»', 'Burchak divan «Milan»', 'Corner sofa Milan')
];
const ids = (found: Product[]) => found.map((p) => p.id).join();

test('emoji or punctuation-only query finds nothing', () => {
	const s = createSearch(list, cats);
	for (const q of ['🔥🔥🔥', '!!!', '手机', '  ?? ']) expect(s.search(q, 'ru'), q).toHaveLength(0);
	expect(list.filter((p) => s.match(p, '🔥🔥🔥'))).toHaveLength(0);
	expect(ids(s.search('samsung', 'ru'))).toBe('a');
	expect(list.filter((p) => s.match(p, ''))).toHaveLength(3);
	expect(s.search('   ', 'ru')).toEqual([]);
});

test('finds across alphabets, languages, synonyms and category names', () => {
	const s = createSearch(list, cats);
	expect(ids(s.search('divan', 'ru'))).toBe('c');   // латиницей по русскому названию
	expect(ids(s.search('диван', 'uz'))).toBe('c');   // кириллицей по узбекскому
	expect(ids(s.search('sofa', 'ru'))).toBe('c');    // английское название
	expect(ids(s.search('самсунг', 'ru'))).toBe('a'); // синоним бренда
	expect(ids(s.search('мебель', 'ru'))).toBe('c');  // название категории
	expect(ids(s.search('угловой милан', 'ru'))).toBe('c'); // все слова запроса
	expect(s.search('диван самсунг', 'ru')).toEqual([]);
});

test('does not write into products and survives odd input', () => {
	const frozen = list.map((p) => Object.freeze({ ...p }));
	const s = createSearch(frozen, cats);
	expect(() => s.search('divan', 'ru')).not.toThrow();
	expect(Object.keys(frozen[0])).not.toContain('_searchCorpus');
	expect(() => s.search("o'zbek ' \" < > & %00 " + 'x'.repeat(5000), 'en')).not.toThrow();
});

test('title match on the page language ranks first', () => {
	const two = [
		product('brand', 'Divan', 'x', 'Кресло', 'Kreslo', 'Chair'),
		product('title', 'Other', 'x', 'Диван', 'Divan', 'Sofa')
	];
	expect(ids(createSearch(two, cats).search('divan', 'uz'))).toBe('title,brand');
});

test('normalizeSearchText', () => {
	expect(normalizeSearchText('  Oʻzbek  DIVAN!! ')).toBe('o zbek divan');
	expect(normalizeSearchText("O‘zbek")).toBe("o'zbek");
	expect(normalizeSearchText(null)).toBe('');
});
