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
		expect(Object.keys(dict)).toHaveLength(259);
		for (const key of extra) {
			expect(typeof dict[key], `${lang} ${key}`).toBe('string');
			expect(key in generated, key).toBe(false);
		}
	}
});
