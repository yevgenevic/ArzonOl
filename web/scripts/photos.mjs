// Лёгкие копии фото товаров для телефонов и компьютеров: static/photos/<раздел>/<имя>-<ширина>.webp.
// Запуск после добавления или замены фото: node scripts/photos.mjs. Нужен cwebp (brew install webp).
// Ширины — PHOTO_WIDTHS в src/lib/photo.ts; photo.test.ts проверяет, что копии есть у всех фото.
import { execFile } from 'node:child_process';
import { mkdir, readdir, rm } from 'node:fs/promises';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { PHOTO_WIDTHS } from '../src/lib/photo.ts';

const run = promisify(execFile);
const path = (relative) => fileURLToPath(new URL(`../static/${relative}`, import.meta.url));

const jobs = [];
await rm(path('photos'), { recursive: true, force: true });
for (const folder of await readdir(path('assets/img/products'))) {
	if (folder.startsWith('.')) continue;
	await mkdir(path(`photos/${folder}`), { recursive: true });
	for (const file of await readdir(path(`assets/img/products/${folder}`))) {
		if (!file.endsWith('.jpg')) continue;
		for (const width of PHOTO_WIDTHS) jobs.push([folder, file.slice(0, -4), width]);
	}
}
const total = jobs.length;
await Promise.all(
	Array.from({ length: Math.max(1, cpus().length - 2) }, async () => {
		for (let job = jobs.pop(); job; job = jobs.pop()) {
			const [folder, name, width] = job;
			await run('cwebp', [
				...['-quiet', '-m', '6', '-q', '82', '-sharp_yuv', '-metadata', 'none', '-resize', String(width), '0'],
				path(`assets/img/products/${folder}/${name}.jpg`),
				...['-o', path(`photos/${folder}/${name}-${width}.webp`)]
			]);
		}
	})
);
console.log(`Готово: ${total} файлов в static/photos`);
