import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { expect, test } from 'vitest';
import { loadDict } from './index.ts';
import en from './en.ts';
import ru from './ru.ts';
import uz from './uz.ts';

test('generated dictionaries equal the old storefront dictionary', () => {
	const context = vm.createContext({ localStorage: { getItem: () => null, setItem() {} }, navigator: { language: 'ru' }, document: { documentElement: {} }, Intl });
	vm.runInContext(readFileSync('../frontend/assets/js/i18n.js', 'utf8') + ';globalThis.T = TRANSLATIONS;', context);
	const old = JSON.parse(JSON.stringify((context as unknown as { T: Record<string, unknown> }).T));
	expect({ ru, uz, en }).toEqual(old);
});

test('extra keys exist in all three languages and never shadow old ones', async () => {
	const extra = ['meta.home.title', 'meta.home.description', 'meta.category.title', 'meta.category.description', 'meta.search.title', 'notFound.title', 'notFound.text', 'notFound.home', 'gate.allTitle', 'gate.allText', 'meta.product.title', 'meta.product.description', 'meta.product.descriptionNoPrice'];
	for (const [lang, generated] of [['ru', ru], ['uz', uz], ['en', en]] as const) {
		const dict = await loadDict(lang);
		expect(Object.keys(dict)).toHaveLength(332);
		for (const key of extra) {
			expect(typeof dict[key], `${lang} ${key}`).toBe('string');
			expect(key in generated, key).toBe(false);
		}
	}
});

test('assistant texts are the old AI_COPY word for word', async () => {
	const src = readFileSync('../frontend/assets/js/app.js', 'utf8');
	const body = src.slice(src.indexOf('const AI_COPY = ') + 'const AI_COPY = '.length, src.indexOf('const aiText')).trim().replace(/;$/, '');
	const old = vm.runInNewContext(`(${body})`) as Record<string, Record<string, string | { label: string; text: string }[]>>;
	for (const lang of ['ru', 'uz', 'en'] as const) {
		const dict = await loadDict(lang);
		for (const [key, value] of Object.entries(old[lang])) {
			if (Array.isArray(value)) {
				value.forEach((item, i) => {
					expect(dict[`aiChat.${key}.${i + 1}.label`]).toBe(item.label);
					expect(dict[`aiChat.${key}.${i + 1}.text`]).toBe(item.text);
				});
			} else {
				expect(dict[`aiChat.${key}`], `${lang} ${key}`).toBe(value);
			}
		}
	}
});
