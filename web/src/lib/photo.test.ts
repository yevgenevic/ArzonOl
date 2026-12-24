import { readFileSync, readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import { PHOTO_WIDTHS, photoSet } from './photo.ts';

const files = (folder: string) =>
	readdirSync(new URL(`../../static/${folder}`, import.meta.url), { recursive: true, encoding: 'utf8' })
		.map((file) => file.replaceAll('\\', '/'))
		.filter((file) => /\.\w+$/.test(file) && !/(^|\/)\./.test(file))
		.sort();

test('every catalogue photo has its light copies and nothing else is left behind', () => {
	const wanted = files('assets/img/products').flatMap((file) => PHOTO_WIDTHS.map((w) => file.replace(/\.jpg$/, `-${w}.webp`)));
	expect(files('photos')).toEqual(wanted.sort());
});

test('only catalogue photos get light copies', () => {
	expect(photoSet('/assets/img/products/furniture/f01-2.jpg')).toBe(
		'/photos/furniture/f01-2-240.webp 240w, /photos/furniture/f01-2-560.webp 560w, /photos/furniture/f01-2-900.webp 900w'
	);
	for (const src of ['/api/photos/abc', 'https://shop.uz/a.jpg', 'data:image/png;base64,AA', '/assets/img/products/../a.jpg', '', null, undefined])
		expect(photoSet(src)).toBeUndefined();
});

test('both Vercel projects keep pictures in the browser by the same rule', () => {
	const headers = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')).headers;
	expect(headers('../../vercel.json')).toHaveLength(2);
	expect(headers('../../../vercel.json')).toEqual(headers('../../vercel.json'));
});
