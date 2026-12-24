import type { Translator } from '../i18n/index.ts';
import { bestOffer, deliveryDays, priceTrend, savings } from '../catalog/prices.ts';
import type { Platform, Product } from '../types.ts';

/* Ответы помощника без модели — assistantProduct, assistantProductAdvice и
   assistantReply старой витрины. Считает по тем же данным каталога, что видит
   человек: гостю цен нет, и ответ их не называет */

export interface ReplyContext {
	products: Product[];
	platforms: Platform[];
	regionOffset: number;
	i18n: Translator;
}

export const aiText = (i18n: Translator, key: string): string => i18n.t(`aiChat.${key}`);

/* Служебные слова названий: «тумба под телевизор» не ответ на «подскажи» */
const LINKING = /^(под|для|без|над|uchun|osti|the|for|and|with)$/;

/* «Samsungdan» и «Samsung», «стиральную» и «стиральная» — одно слово */
function sameWord(word: string, term: string): boolean {
	if (word.startsWith(term)) return true;
	let same = 0;
	while (same < word.length && word[same] === term[same]) same++;
	return same >= 5 && same >= term.length - 3;
}

export function assistantProduct(query: string, products: Product[]): Product | null {
	const words = query.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 2 && !LINKING.test(word));
	let best: { product: Product; score: number } | null = null;
	for (const product of products) {
		const terms = `${product.brand} ${Object.values(product.title || {}).join(' ')}`
			.toLocaleLowerCase()
			.split(/[^\p{L}\p{N}]+/u)
			.filter((term) => term.length > 2 && !LINKING.test(term));
		const score = terms.reduce((total, term) => total + (words.some((word) => sameWord(word, term)) ? term.length : 0), 0);
		if (!best || score > best.score) best = { product, score };
	}
	return best?.score ? best.product : null;
}

/* «12 отзывов» / «1 review» — число и согласованное слово */
const reviewsText = (i18n: Translator, n: number) => `${n.toLocaleString('ru-RU')} ${i18n.plural('sheet.reviews', n)}`;

export function assistantProductAdvice(product: Product | null, ctx: ReplyContext): string {
	const { i18n } = ctx;
	if (!product) return aiText(i18n, 'askProduct');
	const name = `${product.brand} ${i18n.tr(product.title)}`;
	if (!product.offers?.length) {
		return `${name}: ${product.rating.toFixed(1)} / 5, ${reviewsText(i18n, product.reviews)}. ${aiText(i18n, 'signIn')}`;
	}
	const best = bestOffer(product);
	if (!best) return `${name}: ${i18n.t('sheet.outOfStock')}.`;
	const gain = savings(product);
	const shop = ctx.platforms.find((p) => p.id === best.platform)?.name ?? best.platform;
	const parts = [
		`${name}: ${aiText(i18n, 'best')} — ${shop}, ${i18n.money(best.price)}.`,
		gain.amount ? `${aiText(i18n, 'save')}: ${i18n.money(gain.amount)} (${gain.percent}%).` : '',
		// Частный продавец срока доставки не называет
		`${best.seller ? '' : `${aiText(i18n, 'delivery')}: ${i18n.formatDelivery(deliveryDays(best, ctx.regionOffset))}; `}${reviewsText(i18n, product.reviews)}.`,
		priceTrend(product).isAllTimeLow ? aiText(i18n, 'allTime') : ''
	];
	// Слова из словаря — со строчной, а здесь каждое начинает предложение
	return parts.filter(Boolean).map((part) => part[0].toLocaleUpperCase() + part.slice(1)).join(' ');
}

/* Кто в среднем быстрее привозит. Гостю магазины по предложениям не раскрываются */
function fastestShop({ products, platforms, regionOffset, i18n }: ReplyContext): string {
	const days = new Map<string, number[]>();
	for (const offer of products.flatMap((p) => p.offers ?? [])) if (offer.inStock && !offer.seller) days.set(offer.platform, [...(days.get(offer.platform) ?? []), deliveryDays(offer, regionOffset)]);
	const mean = (list: number[]) => list.reduce((sum, n) => sum + n, 0) / list.length;
	const [first] = [...days].sort((a, b) => mean(a[1]) - mean(b[1]) || b[1].length - a[1].length);
	if (!first) return aiText(i18n, 'signIn');
	const shop = platforms.find((p) => p.id === first[0])?.name ?? first[0];
	return i18n.fill('aiChat.fastest', { shop, n: mean(first[1]).toFixed(1).replace('.', i18n.lang === 'en' ? '.' : ','), count: first[1].length });
}

const IN_SCOPE = /arzonol|narx|arzon|qimmat|tovar|mahsulot|market|marketpleys|uzum|olcha|texnomart|mediapark|asaxiy|idea|elmakon|zood|yetkaz|bonus|chegirma|sharh|komment|review|rating|taqqos|solishtir|mebel|texnika|qurilish|tejam|xarid|do.kon|цен|дешев|дешёв|дорог|товар|магазин|маркетплейс|достав|бонус|кешб|кэшб|скидк|отзыв|рейтинг|сравн|выгод|эконом|купить|мебел|техник|ремонт|price|cheap|expensive|product|shop|store|deliver|discount|deal|saving|compare|furniture|appliance|building material|cashback/i;

export function assistantReply(question: string, ctx: ReplyContext): string {
	const { i18n, products } = ctx;
	const query = question.trim();
	const product = assistantProduct(query, products);
	if (!(IN_SCOPE.test(query) || product)) return aiText(i18n, 'scope');
	if (/bonus|cashback|keshbek|бонус|кешб|кэшб/i.test(query)) return aiText(i18n, 'noBonus');
	if (/yetkaz|достав|deliver/i.test(query) && !product) return fastestShop(ctx);
	if (/marketpleys|taqqos|solishtir|compare|сравн/i.test(query) && !product) return aiText(i18n, 'compare');
	if (/sharh|komment|review|rating|отзыв|рейтинг/i.test(query) && !product) {
		const top = [...products].sort((a, b) => b.reviews - a.reviews)[0];
		if (top) return `${aiText(i18n, 'reviews')} ${top.brand} ${i18n.tr(top.title)} — ${reviewsText(i18n, top.reviews)}.`;
	}
	if (/tejam|foyda|chegirma|savings|save|deal|discount|эконом|выгод|скидк/i.test(query) && !product) {
		const top = products.filter((p) => p.offers?.length).sort((a, b) => savings(b).amount - savings(a).amount)[0];
		return top ? assistantProductAdvice(top, ctx) : aiText(i18n, 'signIn');
	}
	return assistantProductAdvice(product, ctx);
}

export const PROMPTS = 4;
export const PRODUCT_PROMPTS = 3;
export function prompts(i18n: Translator, forProduct: boolean): { label: string; text: string }[] {
	const key = forProduct ? 'productPrompts' : 'prompts';
	return Array.from({ length: forProduct ? PRODUCT_PROMPTS : PROMPTS }, (_, i) => ({
		label: aiText(i18n, `${key}.${i + 1}.label`),
		text: aiText(i18n, `${key}.${i + 1}.text`)
	}));
}
