import { expect, test } from 'vitest';
import { groupDigits, priceRange, readPhone, readPrice, readTelegram } from './input.ts';
import { form, glue, sellerTexts } from './texts.ts';
import { ago, daysAgo, phoneText } from './when.ts';

test('phone and Telegram are read the way people write them', () => {
	for (const text of ['90 123-45-67', '+998 (90) 123 45 67', '998901234567']) expect(readPhone(text)).toBe('+998901234567');
	for (const text of ['', '12345', '+7 900 123-45-67', '00 123 45 67']) expect(readPhone(text)).toBeNull();
	for (const text of ['@sklad_uz', 'https://t.me/sklad_uz', 't.me/sklad_uz/', ' sklad_uz ']) expect(readTelegram(text)).toBe('sklad_uz');
	expect(readTelegram('')).toBe('');
	for (const text of ['склад', 'ab', 'https://example.com/shop']) expect(readTelegram(text)).toBeNull();
	expect(phoneText('+998901234567')).toBe('+998 90 123-45-67');
});

test('a price keeps only digits and the server hint is understood', () => {
	expect(readPrice('139 000 сум')).toBe(139000);
	expect(groupDigits(1390000)).toBe('1 390 000');
	expect(groupDigits(0)).toBe('');
	expect(priceRange('price-range:68000:77000')).toEqual({ low: 68000, high: 77000 });
	expect(priceRange('view-only')).toBeNull();
});

test('days are counted by the calendar in Tashkent', () => {
	const now = Date.UTC(2026, 11, 24, 20); // 25 декабря, 01:00 в Ташкенте
	expect(daysAgo('2026-12-24 19:30:00', now)).toBe(0);
	expect(ago('2026-12-24 18:30:00', 'ru', now)).toBe('вчера');
	expect(ago('2026-12-20 10:00:00', 'ru', now)).toBe('5 дней назад');
	expect(ago('2026-12-22 10:00:00', 'ru', now)).toBe('3 дня назад');
	expect(ago('2026-12-20 10:00:00', 'uz', now)).toBe('5 kun oldin');
});

test('words agree with numbers and units stay with them', () => {
	const { ru, uz, en } = sellerTexts;
	expect([1, 2, 5, 21].map((n) => form(ru.due, n, 'ru'))).toEqual(['1 цену пора подтвердить', '2 цены пора подтвердить', '5 цен пора подтвердить', '21 цену пора подтвердить']);
	expect(form(uz.due, 2, 'uz')).toBe('2 ta narxni tasdiqlash vaqti keldi');
	expect(form(en.due, 1, 'en')).toBe('1 price needs confirming');
	expect(glue('Цемент М400, мешок 50 кг')).toBe('Цемент М400, мешок 50\u00a0кг');
	expect(glue('Профиль 60×27 оцинкованный, 3 м')).toBe('Профиль 60×27 оцинкованный, 3\u00a0м');
});
