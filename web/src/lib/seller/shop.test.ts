import { expect, test } from 'vitest';
import { LANGS } from '../i18n/index.ts';
import { shopTexts, sinceText } from './shop-texts.ts';
import { shopId, shopPath, shopRef } from './shop.ts';
import { sellerTexts } from './texts.ts';

test('a shop address is readable and is found by the number at its end', () => {
	expect(shopPath({ id: 7, name: 'Стройматериалы у Алишера' }, 'uz')).toBe('/uz/shop/stroymaterialy-u-alishera-7');
	expect(shopRef({ id: 7, name: '☆☆☆' })).toBe('7');
	expect(['stroymaterialy-u-alishera-7', '7', 'seller-12', 'magazin-24-3'].map(shopId)).toEqual([7, 7, 12, 3]);
	expect(['', 'namuna', 'namuna7', '0', 'x-0', '7-', '12345678901'].map(shopId)).toEqual([0, 0, 0, 0, 0, 0, 0]);
});

test('the month of the first day is told in every language, by Tashkent time', () => {
	const at = '2026-10-31 20:00:00'; // в Ташкенте уже 1 ноября
	expect(LANGS.map(({ id }) => sinceText(shopTexts[id], at))).toEqual(['С ноября 2026', '2026-yil noyabrdan beri', 'Since November 2026']);
});

test('seller help answers the same questions in every language', () => {
	for (const { id } of LANGS) {
		expect(sellerTexts[id].help).toHaveLength(5);
		expect(Object.keys(shopTexts[id])).toEqual(Object.keys(shopTexts.ru));
	}
});
