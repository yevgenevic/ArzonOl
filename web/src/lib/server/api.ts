import { error } from '@sveltejs/kit';
import { API_ORIGIN } from '$app/env/private';
import type { Shop } from '../seller/types.ts';
import type { CatalogRefs, Product, ProductDetails, Showcase } from '../types.ts';
import { cached } from './cache.ts';
import { demoGet } from './demo/index.ts';

/* Сервер SvelteKit ходит в FastAPI только за гостевыми данными: метод GET,
   без cookie. Страница с сервера всегда гостевая; всё, что открывается после
   входа, браузер запрашивает сам. */
const TIMEOUT_MS = 5000;

type Outcome = { status: number; data: unknown } | null;

async function request(url: string, fetchFn: typeof fetch): Promise<Outcome> {
	// Срок — через AbortController: зависший API не должен держать страницу
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
	try {
		const response = await fetchFn(url, {
			method: 'GET',
			credentials: 'omit',
			headers: { accept: 'application/json' },
			signal: controller.signal
		});
		return { status: response.status, data: response.ok ? await response.json() : null };
	} catch {
		return null; // сеть, истёкший срок или не JSON
	} finally {
		clearTimeout(timer);
	}
}

export async function apiGet<T>(path: string, fetchFn: typeof fetch = fetch): Promise<T> {
	// API_ORIGIN=demo: бэкенда нет, каталог берётся из снимка внутри приложения
	const outcome = API_ORIGIN === 'demo' ? demoGet(path) : await request(API_ORIGIN + path, fetchFn);
	if (outcome?.status === 404) error(404, 'not-found');
	if (!outcome || outcome.status < 200 || outcome.status > 299) error(503, 'catalog-unavailable');
	return outcome.data as T;
}

/* Гостевой каталог живёт в памяти не дольше 30 секунд (проект разрешает до 60) */
export const CATALOG_TTL_MS = 30000;

export function getCatalogRefs(fetchFn: typeof fetch = fetch): Promise<CatalogRefs> {
	return cached('refs', CATALOG_TTL_MS, async () => {
		const refs = await apiGet<CatalogRefs>('/api/catalog', fetchFn);
		const lists = [refs?.categories, refs?.platforms, refs?.regions];
		if (!lists.every(Array.isArray)) error(503, 'catalog-unavailable');
		return refs;
	});
}

/* Запрос идёт без cookie, поэтому ответ всегда гостевой: из цен — только minPrice */
export function getProducts(fetchFn: typeof fetch = fetch): Promise<Product[]> {
	return cached('products', CATALOG_TTL_MS, async () => {
		const body = await apiGet<{ products?: unknown }>('/api/products', fetchFn);
		if (!Array.isArray(body?.products)) error(503, 'catalog-unavailable');
		return body.products as Product[];
	});
}

/* Разброс цен и примеры комплектов для главной. Без них главная всё равно нужна:
   при сбое эти два блока просто не показываются */
export async function getShowcase(fetchFn: typeof fetch = fetch): Promise<Showcase | null> {
	try {
		return await cached('showcase', CATALOG_TTL_MS, async () => {
			const body = await apiGet<Showcase>('/api/showcase', fetchFn);
			if (!Array.isArray(body?.more) || !Array.isArray(body?.kits)) error(503, 'catalog-unavailable');
			return body;
		});
	} catch {
		return null;
	}
}

/* Страница магазина: ответ гостевой, цены и контакты браузер берёт сам после входа */
export function getShop(id: number, fetchFn: typeof fetch = fetch): Promise<Shop> {
	return cached(`shop:${id}`, CATALOG_TTL_MS, async () => {
		const shop = await apiGet<Shop>(`/api/shops/${id}`, fetchFn);
		if (!Array.isArray(shop?.offers)) error(503, 'catalog-unavailable');
		return shop;
	});
}

/* Описание и характеристики. Без них страница товара всё равно нужна, поэтому
   сбой API здесь не ошибка страницы, а пустой блок */
export async function getProductDetails(id: string, fetchFn: typeof fetch = fetch): Promise<ProductDetails | null> {
	try {
		return await cached(`details:${id}`, CATALOG_TTL_MS, async () => {
			const body = await apiGet<ProductDetails>(`/api/products/${encodeURIComponent(id)}/details`, fetchFn);
			if (!Array.isArray(body?.specs) || typeof body?.description !== 'object') error(503, 'catalog-unavailable');
			return body;
		});
	} catch {
		return null;
	}
}
