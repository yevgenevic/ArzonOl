import { expect, test } from 'vitest';
import { pickLang, swapLang } from './detect';

test('cookie wins, then the first browser language, then ru', () => {
	expect(pickLang('uz', 'ru-RU,ru;q=0.9')).toBe('uz');
	expect(pickLang(undefined, 'uz-Latn-UZ,ru;q=0.9')).toBe('uz');
	expect(pickLang(undefined, 'en-US,en;q=0.9,uz;q=0.8')).toBe('en');
	expect(pickLang(undefined, 'de-DE,uz;q=0.9')).toBe('ru');
});

test('garbage falls back to ru', () => {
	for (const header of [null, '', '*', ';;;', 'x'.repeat(10000)]) expect(pickLang(undefined, header)).toBe('ru');
	for (const cookie of ['xx', 'UZ', '<script>', '']) expect(pickLang(cookie, null)).toBe('ru');
	expect(pickLang('xx', 'en')).toBe('en');
});

test('swapLang replaces only the language segment', () => {
	expect(swapLang({ pathname: '/ru', search: '', hash: '' }, 'uz')).toBe('/uz');
	expect(swapLang({ pathname: '/ru/search', search: '?q=divan', hash: '#top' }, 'en')).toBe('/en/search?q=divan#top');
	expect(swapLang({ pathname: '/ru/category/ru', search: '', hash: '' }, 'uz')).toBe('/uz/category/ru');
});
