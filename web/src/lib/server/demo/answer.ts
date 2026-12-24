import type { Cookies } from '@sveltejs/kit';
import { LANGS } from '#lib/i18n/index.ts';
import type { Lang } from '#lib/i18n/index.ts';
import type { CatalogRefs, Offer, PricePoint, Product } from '#lib/types.ts';
import ai from './ai.json';
import closed from './offers.json';
import { demoGet, demoShop } from './index.ts';
import { upToNow } from './months.ts';
import { DEFAULT_BUDGET, kindWords, kitTopic, mentions, pickKit, wordsOf, type KitItem } from './kits.ts';
import { panelAnswer, sellerAnswer } from './panel.ts';
import { stamp } from './stamp.ts';

/* Сервер для демо без бэкенда: те же ответы, что у FastAPI, но памяти у него нет.
   Всё, что накопил человек (вход, отслеживание, сравнение, просмотры), лежит в
   cookie его браузера. На каждый товар — своя cookie: запросы идут параллельно, и
   общая запись терялась бы. Почта и пароль не читаются и нигде не остаются */

export interface DemoRequest {
	method: string;
	path: string;
	query: URLSearchParams;
	body: unknown;
}
export interface DemoAnswer {
	status: number;
	data?: unknown;
	location?: string;
}

const USER = 'demo-user';
const COMPARE = 'demo-compare';
const SEARCHES = 'demo-searches';
const TRACK = 'demo-track-';
const VIEW = 'demo-view-';
const OPTIONS = { path: '/api', httpOnly: true, sameSite: 'strict', maxAge: 30 * 86400 } as const;
const UTM = { utm_source: 'arzonol', utm_medium: 'referral', utm_campaign: 'price_compare' };

const refs = demoGet('/api/catalog').data as CatalogRefs;
const guest = (demoGet('/api/products').data as { products: Product[] }).products;
const prices = closed as Record<string, { offers: Offer[]; history: PricePoint[] }>;
const member: Product[] = guest.map((p) => ({
	...p,
	...prices[p.id],
	availability: prices[p.id].offers.map(({ platform, inStock }) => ({ platform, inStock }))
}));
const byId = new Map(member.map((p) => [p.id, p]));
/* Сдвиг — при ответе, а не при запуске: сервер может пережить смену месяца */
const dated = (p: Product): Product => ({
	...p,
	history: upToNow(p.history),
	offers: p.offers.map((o) => (o.seller ? { ...o, seller: { ...o.seller, updated: stamp(o.seller.updated, Date.now()) } } : o))
});

type Item = KitItem & { product: Product; max: number; platform: string };
const items: Item[] = member.flatMap((product) => {
	const stock = product.offers.filter((o) => o.inStock);
	if (!stock.length) return [];
	const { ru, uz, en } = product.title;
	return [
		{
			id: product.id,
			cat: product.cat,
			product,
			words: wordsOf([ru, uz, en, product.brand].join(' ')),
			kind: kindWords(ru, uz),
			price: stock[0].price,
			max: stock[stock.length - 1].price,
			platform: stock[0].platform
		}
	];
});

/* ---------- Проверка входных данных ---------- */

const object = (value: unknown) => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {});
const string = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const langOf = (value: unknown): Lang => LANGS.find((l) => l.id === value)?.id ?? 'ru';
const sum = (value: unknown) => (typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= 1e12 ? value : null);
const regionOf = (value: unknown) => refs.regions.find((r) => r.id === value)?.id ?? 'tashkent';

function parsed(text: string | undefined): unknown {
	try {
		return JSON.parse(text ?? '');
	} catch {
		return null;
	}
}

const ok: DemoAnswer = { status: 200, data: { ok: true } };
const missing: DemoAnswer = { status: 404, data: { detail: 'Товар не найден' } };
const signIn: DemoAnswer = { status: 401, data: { detail: 'Требуется вход' } };

/* ---------- Человек ---------- */

// isAdmin: в демо админка открыта всем, но только для просмотра (panel.ts)
const NAMES: Record<Lang, string> = { ru: 'Гость демо', uz: 'Demo mehmon', en: 'Demo guest' };

function readUser(cookies: Cookies) {
	const saved = object(parsed(cookies.get(USER)));
	if (!Object.keys(saved).length) return null;
	return { id: 1, email: 'demo@example.com', name: string(saved.name, 80), region: regionOf(saved.region), lang: langOf(saved.lang), isAdmin: true };
}

function writeUser(cookies: Cookies, name: string, region: unknown, lang: unknown) {
	cookies.set(USER, JSON.stringify({ name, region: regionOf(region), lang: langOf(lang) }), OPTIONS);
	return { status: 200, data: { user: { id: 1, email: 'demo@example.com', name, region: regionOf(region), lang: langOf(lang), isAdmin: true } } };
}

/* Записи вида demo-track-f10=2900000, по одной на товар */
const records = (cookies: Cookies, prefix: string) =>
	cookies.getAll().flatMap(({ name, value }) => {
		const id = name.startsWith(prefix) ? name.slice(prefix.length) : '';
		return byId.has(id) ? [{ id, value: Number(value) || 0 }] : [];
	});

const compared = (cookies: Cookies): string[] => {
	const saved = parsed(cookies.get(COMPARE));
	return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string' && byId.has(id)).slice(0, 4) : [];
};

const searched = (cookies: Cookies): [string, number][] => {
	const saved = parsed(cookies.get(SEARCHES));
	return Array.isArray(saved) ? saved.filter((r): r is [string, number] => Array.isArray(r) && typeof r[0] === 'string' && typeof r[1] === 'number') : [];
};

const tracked = (cookies: Cookies) => records(cookies, TRACK).map(({ id, value }) => ({ product_id: id, target_price: value || null, contact: '' }));

function notifications(cookies: Cookies) {
	return tracked(cookies).flatMap(({ product_id, target_price }) => {
		const current = byId.get(product_id)!.minPrice;
		return target_price && current && current <= target_price ? [{ product_id, target: target_price, current }] : [];
	});
}

function activity(cookies: Cookies) {
	const at = (ms: number) => new Date(ms).toISOString();
	return {
		viewed: records(cookies, VIEW)
			.sort((a, b) => b.value - a.value)
			.slice(0, 8)
			.map(({ id, value }) => {
				const { brand, title, image, minPrice } = byId.get(id)!;
				// цены в демо не меняются: в тот раз была та же
				return { id, brand, title, image, at: at(value), price: minPrice };
			}),
		searches: searched(cookies).map(([query, ms]) => ({ query, at: at(ms) }))
	};
}

/* ---------- Ответы помощника ---------- */

const money = (value: number, lang: Lang) => `${value.toLocaleString('ru-RU').replace(/\s/g, ' ')} ${{ ru: 'сум', uz: "so'm", en: 'UZS' }[lang]}`;
const nameOf = (p: Product, lang: Lang) => `${p.brand} ${p.title[lang] || p.title.ru}`;

function bundle(body: Record<string, unknown>, unlocked: boolean): DemoAnswer {
	const query = string(body.query, 200);
	if (query.length < 2) return { status: 422, data: { detail: 'query' } };
	const lang = langOf(body.lang);
	const budget = sum(body.budget);
	const picked = pickKit(items, query, budget, string(body.category_id, 40) || null);
	const total = picked.reduce((s, it) => s + it.price, 0);
	const title = query[0].toUpperCase() + query.slice(1).toLowerCase();
	const rationale = picked.length
		? {
				ru: 'Товары подобраны по назначению и по самой низкой цене среди магазинов, где они есть в наличии.',
				uz: "Tovarlar vazifasiga ko'ra va mavjud do'konlardagi eng past narx bo'yicha tanlangan.",
				en: 'The items are matched by purpose and by the lowest price among the shops that have them in stock.'
			}[lang]
		: {
				ru: 'По этому запросу и бюджету подходящих товаров не нашлось. Переформулируйте запрос или увеличьте бюджет.',
				uz: "Bu so'rov va byudjet bo'yicha mos mahsulot topilmadi. So'rovni boshqacha yozing yoki byudjetni oshiring.",
				en: 'No matching products for this request and budget. Try rephrasing it or raising the budget.'
			}[lang];
	const open = unlocked || !picked.length;
	return {
		status: 200,
		data: {
			query,
			bundle_title: `${{ ru: 'Комплект', uz: "To'plam", en: 'Bundle' }[lang]}: ${title}`,
			budget: budget ?? DEFAULT_BUDGET,
			unlocked,
			total_price: open ? total : null,
			total_savings: open ? picked.reduce((s, it) => s + it.max, 0) - total : null,
			items: picked.map(({ product: p, price, platform }) => ({
				id: p.id,
				title: p.title[lang] || p.title.ru,
				brand: p.brand,
				price: unlocked ? price : null,
				image: p.image,
				platform: unlocked ? platform : null,
				rating: p.rating
			})),
			rationale: picked.length && body.explain === false ? '' : rationale
		}
	};
}

/* «до 10 млн», «5 000 000» — сумма из вопроса */
export function budgetIn(text: string): number | null {
	const m = text.toLowerCase().match(/(\d[\d\s.,]*)\s*(млн|миллион|mln|million|m\b)?/);
	if (!m) return null;
	const value = m[2] ? parseFloat(m[1].replace(/\s/g, '').replace(',', '.')) * 1e6 : Number(m[1].replace(/\D/g, ''));
	return value >= 100_000 && value <= 1e12 ? Math.round(value) : null;
}

/* Вопрос о комнате, виде товаров или сумме — готовый комплект. На остальное пустой
   ответ: тогда помощник сам отвечает по каталогу в браузере (lib/ai/assistant.ts).
   Называются только самые низкие цены — они открыты и гостю */
function chat(body: Record<string, unknown>): DemoAnswer {
	const message = string(body.message, 500);
	if (!message) return { status: 422, data: { detail: 'message' } };
	const lang = langOf(body.lang);
	const budget = budgetIn(message);
	const kit = kitTopic(message);
	if (body.product_id || (!kit && !budget)) return { status: 200, data: { reply: '' } };
	const text = message.replace(/\d[\d\s.,]*/g, ' ').replace(/(^|\s)(до|млн|миллион\S*|сум\S*|посоветуй\S*|подбери\S*|gacha|mln|million|so'm|tavsiya|under|up|to|uzs)(?=\s|$)/gi, ' ');
	// «Диван до 10 млн» — про диван: остальное из комплекта не предлагаем
	const picked = pickKit(items, text, budget).filter((it) => kit || mentions(it, text));
	if (!picked.length) return { status: 200, data: { reply: '' } };
	const lines = picked.map((it) => `• ${nameOf(it.product, lang)} — ${money(it.price, lang)}`);
	const total = money(picked.reduce((s, it) => s + it.price, 0), lang);
	const head = { ru: 'Вот что подойдёт:', uz: 'Mana mos variantlar:', en: 'Here is what fits:' }[lang];
	const foot = {
		ru: `Вместе ${total}, это самые низкие цены в каталоге.`,
		uz: `Hammasi birga ${total}, bular katalogdagi eng past narxlar.`,
		en: `Together ${total}, these are the lowest prices in the catalogue.`
	}[lang];
	return { status: 200, data: { reply: [head, ...lines, ...(picked.length > 1 ? [foot] : [])].join('\n') } };
}

/* Сравнение по данным каталога: цена, оценка, число отзывов */
function verdict(body: Record<string, unknown>): DemoAnswer {
	const ids = Array.isArray(body.product_ids) ? [...new Set(body.product_ids)].slice(0, 4) : [];
	const list = ids.map((id) => byId.get(String(id))).filter((p): p is Product => Boolean(p));
	if (list.length < 2) return missing;
	const lang = langOf(body.lang);
	const name = (p: Product) => nameOf(p, lang);
	const priced = list.filter((p) => p.minPrice).sort((a, b) => a.minPrice! - b.minPrice!);
	const cheap = priced[0];
	const dear = priced[priced.length - 1];
	const rated = [...list].sort((a, b) => b.rating - a.rating || b.reviews - a.reviews)[0];
	const known = [...list].sort((a, b) => b.reviews - a.reviews)[0];
	const less = cheap && dear !== cheap ? Math.round((1 - cheap.minPrice! / dear.minPrice!) * 100) : 0;

	const T = {
		ru: {
			price: () => `${name(cheap)} дешевле, чем ${name(dear)}, на ${less}%: ${money(cheap.minPrice!, lang)} против ${money(dear.minPrice!, lang)}`,
			rating: `Самая высокая оценка у ${name(rated)}: ${rated.rating} из 5`,
			reviews: `Больше всего отзывов у ${name(known)}: ${known.reviews}`,
			cheap: 'Если главное — цена: это самый дешёвый товар в сравнении.',
			rated: `Если важнее оценки покупателей: ${rated.rating} из 5.`,
			both: 'И самая низкая цена, и самая высокая оценка в этом сравнении.',
			other: (p: Product) => `Средний вариант: оценка ${p.rating} из 5${p.minPrice ? `, цена от ${money(p.minPrice, lang)}` : ''}.`,
			same: `${name(rated)}: дешевле остальных и с лучшей оценкой, выбор простой.`,
			split: () => `${name(cheap)} выгоднее по цене, а ${name(rated)} оценили выше. Разница в цене: ${money(Math.abs((rated.minPrice ?? cheap.minPrice!) - cheap.minPrice!), lang)}.`
		},
		uz: {
			price: () => `${name(cheap)} ${name(dear)}dan ${less}% arzon: ${money(cheap.minPrice!, lang)} va ${money(dear.minPrice!, lang)}`,
			rating: `Eng yuqori baho: ${name(rated)}, 5 dan ${rated.rating}`,
			reviews: `Eng ko'p sharh: ${name(known)}, ${known.reviews} ta`,
			cheap: 'Narx muhim bo‘lsa: taqqoslashdagi eng arzon tovar.',
			rated: `Xaridorlar bahosi muhim bo‘lsa: 5 dan ${rated.rating}.`,
			both: 'Bu taqqoslashda ham eng arzon, ham eng yuqori baholangan.',
			other: (p: Product) => `O‘rtacha variant: baho 5 dan ${p.rating}${p.minPrice ? `, narxi ${money(p.minPrice, lang)} dan` : ''}.`,
			same: `${name(rated)}: boshqalardan arzon va bahosi eng yuqori, tanlash oson.`,
			split: () => `${name(cheap)} narxi bo‘yicha foydali, ${name(rated)} esa yuqoriroq baholangan. Narx farqi: ${money(Math.abs((rated.minPrice ?? cheap.minPrice!) - cheap.minPrice!), lang)}.`
		},
		en: {
			price: () => `${name(cheap)} is ${less}% cheaper than ${name(dear)}: ${money(cheap.minPrice!, lang)} against ${money(dear.minPrice!, lang)}`,
			rating: `Best rated: ${name(rated)}, ${rated.rating} out of 5`,
			reviews: `Most reviews: ${name(known)}, ${known.reviews}`,
			cheap: 'If price comes first: the cheapest item in this comparison.',
			rated: `If buyer ratings matter more: ${rated.rating} out of 5.`,
			both: 'Both the lowest price and the best rating in this comparison.',
			other: (p: Product) => `A middle option: rated ${p.rating} out of 5${p.minPrice ? `, from ${money(p.minPrice, lang)}` : ''}.`,
			same: `${name(rated)} is cheaper than the rest and rated best, an easy choice.`,
			split: () => `${name(cheap)} wins on price, while ${name(rated)} is rated higher. The price gap is ${money(Math.abs((rated.minPrice ?? cheap.minPrice!) - cheap.minPrice!), lang)}.`
		}
	}[lang];

	const role = (p: Product) => (p === cheap && p === rated ? T.both : p === cheap ? T.cheap : p === rated ? T.rated : T.other(p));
	return {
		status: 200,
		data: {
			key_differences: [less > 0 ? T.price() : '', T.rating, T.reviews].filter(Boolean),
			recommendations: list.map((p) => ({ product_id: p.id, title: p.title[lang] || p.title.ru, for_whom: role(p) })),
			best_value: !less ? `${T.rating}.` : cheap === rated ? T.same : T.split()
		}
	};
}

/* ---------- Разбор запроса ---------- */

export function demoAnswer({ method, path, query, body }: DemoRequest, cookies: Cookies): DemoAnswer {
	const user = readUser(cookies);
	const data = object(body);
	const route = `${method} ${path}`;
	const [, id] = path.match(/^\/api\/(?:products|tracked|ai\/price-advisor|ai\/reviews-summary|analytics\/view)\/([^/]+)$/) ?? [];
	const product = id ? byId.get(id) : undefined;

	const admin = panelAnswer(method, path, query);
	if (admin) return admin;

	if (route === 'GET /api/products') return { status: 200, data: { unlocked: Boolean(user), products: user ? member.map(dated) : guest } };
	if (method === 'GET' && path.startsWith('/api/products/') && id)
		return product ? { status: 200, data: { unlocked: Boolean(user), product: user ? dated(product) : guest.find((p) => p.id === product.id) } } : missing;
	if (method === 'GET' && /^\/api\/shops\/[^/]+$/.test(path)) return demoShop(path.slice('/api/shops/'.length), user ? 'member' : 'guest');
	if (route === 'POST /api/auth/login' || route === 'POST /api/auth/register') return writeUser(cookies, NAMES[langOf(data.lang)], data.region, data.lang);
	if (route === 'GET /api/auth/me') return user ? { status: 200, data: { user } } : signIn;
	if (route === 'POST /api/auth/logout') {
		// Следующий показ начинается с чистого листа
		for (const { name } of cookies.getAll()) if (name.startsWith('demo-')) cookies.delete(name, OPTIONS);
		return ok;
	}

	if (route === 'GET /api/ai/status') return { status: 200, data: { enabled: false, model: 'demo' } };
	if (route === 'POST /api/ai/chat') return chat(data);
	if (route === 'POST /api/ai/bundle-builder') return bundle(data, Boolean(user));
	if (route === 'POST /api/ai/compare-verdict') return verdict(data);
	const lang = langOf(query.get('lang'));
	if (method === 'GET' && path.startsWith('/api/ai/reviews-summary/'))
		return product ? { status: 200, data: (ai.reviews[lang] as Record<string, unknown>)[product.id] } : missing;
	if (method === 'GET' && path.startsWith('/api/ai/price-advisor/')) {
		if (!user) return signIn;
		return product ? { status: 200, data: (ai.advisor[lang] as Record<string, unknown>)[product.id] } : missing;
	}

	if (method === 'GET' && path.startsWith('/api/go/')) {
		const [productId, platform] = path.slice('/api/go/'.length).split('/');
		const url = byId.get(productId)?.offers.find((o) => o.platform === platform)?.url ?? '';
		if (!/^https?:\/\/[^/\s]+/.test(url)) return { status: 404, data: { detail: 'Предложение не найдено' } };
		const target = new URL(url);
		for (const [key, value] of Object.entries(UTM)) target.searchParams.set(key, value);
		return { status: 302, location: target.href };
	}

	// Просмотры и поиск нужны кабинету и «Недавно смотрели»; гостя не запоминаем
	if (method === 'POST' && path.startsWith('/api/analytics/view/')) {
		if (user && product) cookies.set(VIEW + product.id, String(Date.now()), OPTIONS);
		return { status: 204 };
	}
	if (route === 'POST /api/analytics/search') {
		const text = string(data.query, 60);
		if (user && text) cookies.set(SEARCHES, JSON.stringify([[text, Date.now()], ...searched(cookies).filter(([q]) => q !== text)].slice(0, 6)), OPTIONS);
		return { status: 204 };
	}
	if (path === '/api/errors') return { status: 204 };

	if (path === '/api/seller' || path.startsWith('/api/seller/')) return user ? sellerAnswer(method) : signIn;
	const personal = /^\/api\/(tracked|compare|notifications|profile)(\/|$)/.test(path);
	if (personal && !user) return signIn;
	if (route === 'GET /api/tracked') return { status: 200, data: { tracked: tracked(cookies) } };
	if (route === 'POST /api/tracked') {
		const wanted = byId.get(string(data.product_id, 80));
		if (!wanted) return missing;
		const target = data.target_price == null ? 0 : sum(data.target_price);
		if (target === null) return { status: 422, data: { detail: 'target_price' } };
		cookies.set(TRACK + wanted.id, String(target), OPTIONS);
		return ok;
	}
	if (method === 'DELETE' && path.startsWith('/api/tracked/')) {
		if (product) cookies.delete(TRACK + product.id, OPTIONS);
		return ok;
	}
	if (route === 'GET /api/compare') return { status: 200, data: { compare: compared(cookies) } };
	if (route === 'PUT /api/compare') {
		if (!Array.isArray(body) || body.length > 4) return { status: 422, data: { detail: 'compare' } };
		if (!body.every((x) => typeof x === 'string' && byId.has(x))) return missing;
		cookies.set(COMPARE, JSON.stringify([...new Set(body)]), OPTIONS);
		return ok;
	}
	if (route === 'GET /api/notifications') return { status: 200, data: { notifications: notifications(cookies) } };
	if (route === 'GET /api/profile/activity') return { status: 200, data: activity(cookies) };
	if (route === 'PUT /api/profile') return writeUser(cookies, string(data.name, 80), data.region, data.lang);

	if (method === 'GET') return demoGet(path);
	return { status: 404, data: { detail: 'not-found' } };
}
