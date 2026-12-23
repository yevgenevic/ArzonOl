import { expect, test } from 'vitest';
import { createTranslator, loadDict } from '../i18n/index.ts';
import type { Product } from '../types.ts';
import { assistantProduct, assistantReply, prompts } from './assistant.ts';

const base = { cat: 'tech', sold: 1, image: '', thumbs: [], specs: {}, history: [], availability: [], offersCount: 2, minPrice: 1000 };
const guest = (id: string, brand: string, ru: string, reviews: number): Product =>
	({ ...base, id, brand, title: { ru, uz: ru, en: ru }, rating: 4.5, reviews, offers: [] }) as unknown as Product;
const member = (p: Product): Product =>
	({ ...p, offers: [
		{ platform: 'uzum', price: 1000, inStock: true, delivery: 2, url: '#' },
		{ platform: 'olcha', price: 1500, inStock: true, delivery: 1, url: '#' }
	] }) as Product;

const platforms = [{ id: 'uzum', name: 'Uzum', color: '', site_url: '' }, { id: 'olcha', name: 'Olcha', color: '', site_url: '' }];
const ctx = async (products: Product[]) => ({ products, platforms, regionOffset: 0, i18n: createTranslator('ru', await loadDict('ru')) });

const tv = guest('t1', 'Samsung', 'Телевизор QLED', 12);
const sofa = guest('f1', 'Milan', 'Угловой диван', 40);

test('finds the product named in the question', () => {
	expect(assistantProduct('Где дешевле Samsung?', [sofa, tv])?.id).toBe('t1');
	expect(assistantProduct('привет', [sofa, tv])).toBeNull();
});

test('guest advice names no price and no shop', async () => {
	const reply = assistantReply('Samsung qayerda arzon?', await ctx([sofa, tv]));
	expect(reply).toContain('Samsung Телевизор QLED: 4.5 / 5, 12 отзывов.');
	expect(reply).toContain('Войдите в аккаунт');
	expect(reply).not.toMatch(/сум|Uzum|1 000/);
});

test('member advice names the best shop, savings and delivery', async () => {
	const reply = assistantReply('Samsung narx', await ctx([member(tv)]));
	expect(reply).toContain('лучшее предложение — Uzum');
	expect(reply).toContain('Экономия');
	expect(reply).toContain('Доставка: 2');
});

test('off-topic, bonus and review questions get the old canned answers', async () => {
	const c = await ctx([sofa, tv]);
	expect(assistantReply('какая погода?', c)).toBe('Я отвечаю только о каталоге ArzonOL, ценах, маркетплейсах и выборе товара.');
	expect(assistantReply('bonus bormi', c)).toContain('нет данных о бонусах');
	expect(assistantReply('review', c)).toBe('Больше всего отзывов у товара Milan Угловой диван — 40 отзывов.');
	expect(assistantReply('tejamkor narx', c)).toContain('Войдите');
});

test('prompts come from the dictionary', async () => {
	const { i18n } = await ctx([]);
	expect(prompts(i18n, false).map((p) => p.label)).toEqual(['Максимальная выгода', 'Больше отзывов', 'Сравнить', 'Доставка']);
	expect(prompts(i18n, true)).toHaveLength(3);
});

test('every ready-made question gets a real answer in every language', async () => {
	for (const lang of ['ru', 'uz', 'en'] as const) {
		const i18n = createTranslator(lang, await loadDict(lang));
		const c = { products: [sofa, member(tv)], platforms, regionOffset: 0, i18n };
		for (const { text } of prompts(i18n, false)) {
			const reply = assistantReply(text, c);
			expect([i18n.t('aiChat.scope'), i18n.t('aiChat.askProduct')], `${lang}: ${text}`).not.toContain(reply);
		}
		expect(assistantReply(prompts(i18n, false)[3].text, c)).toContain('Olcha');
		expect(assistantReply(prompts(i18n, false)[3].text, { ...c, products: [sofa] })).toBe(i18n.t('aiChat.signIn'));
	}
});

test('linking words of a title are not an answer', () => {
	const stand = guest('s1', 'ModernLine', 'Тумба под телевизор', 5);
	expect(assistantProduct('подскажи что-нибудь', [stand])).toBeNull();
	expect(assistantProduct('нужны телевизоры', [sofa, tv])?.id).toBe('t1');
});
