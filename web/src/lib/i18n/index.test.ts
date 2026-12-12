import { describe, expect, test } from 'vitest';
import { createTranslator, isLang, loadDict, type Lang, type Localized } from './index';

const make = async (lang: Lang) => createTranslator(lang, await loadDict(lang));
const N = ' '; // разделитель разрядов
const B = ' '; // перед валютой

test('three dictionaries have the same 300 keys', async () => {
	const [ru, uz, en] = await Promise.all((['ru', 'uz', 'en'] as const).map(loadDict));
	expect(Object.keys(ru)).toHaveLength(300);
	expect(Object.keys(uz).sort()).toEqual(Object.keys(ru).sort());
	expect(Object.keys(en).sort()).toEqual(Object.keys(ru).sort());
});

describe('prices', () => {
	test('ru', async () => {
		const i = await make('ru');
		expect(i.money(8900000)).toBe(`8${N}900${N}000${B}сум`);
		expect(i.money(0)).toBe(`0${B}сум`);
		expect(i.formatPriceFrom(8900000)).toBe(`от 8${N}900${N}000${B}сум`);
		expect(i.formatSavings(1300000, 13)).toBe(`выгода до 1${N}300${N}000${B}сум (13%)`);
	});
	test('uz puts the word after the price', async () => {
		const i = await make('uz');
		expect(i.formatPriceFrom(8900000)).toBe(`8${N}900${N}000${B}so'm dan`);
		expect(i.formatSavings(1300000, 13)).toBe(`foyda 1${N}300${N}000${B}so'm (13%)`);
	});
	test('en', async () => {
		const i = await make('en');
		expect(i.formatPriceFrom(8900000)).toBe(`from 8${N}900${N}000${B}UZS`);
		expect(i.formatSavings(1300000, 13)).toBe(`save up to 1${N}300${N}000${B}UZS (13%)`);
	});
});

test('plural forms', async () => {
	const ru = await make('ru');
	expect([1, 2, 5, 11, 21].map((n) => ru.plural('count', n))).toEqual(['товар', 'товара', 'товаров', 'товаров', 'товар']);
	expect(ru.formatDelivery(1)).toBe('1 дн.');
	const en = await make('en');
	expect([1, 2].map((n) => en.plural('count', n))).toEqual(['product', 'products']);
	expect([en.formatDelivery(1), en.formatDelivery(2)]).toEqual(['1 day', '2 days']);
	expect((await make('uz')).formatDelivery(5)).toBe('5 kun');
});

test('lookups', async () => {
	const uz = await make('uz');
	expect(uz.t('nav.home')).toBe('Bosh sahifa');
	expect(uz.t('html.lang')).toBe('uz');
	expect(uz.t('no.such.key')).toBe('no.such.key');
	expect(uz.tr('plain')).toBe('plain');
	expect(uz.tr({ ru: 'а', uz: 'b', en: 'c' })).toBe('b');
	expect(uz.tr({ ru: 'а' } as Localized)).toBe('а');
	const filled = uz.fill('favorites.clearConfirm', { n: 3 });
	expect(filled).toContain('3');
	expect(filled).not.toContain('{n}');
});

test('isLang', () => {
	expect(['ru', 'uz', 'en'].every(isLang)).toBe(true);
	expect([undefined, '', 'UZ', 'de', 'ru-RU', 42].some(isLang)).toBe(false);
});
