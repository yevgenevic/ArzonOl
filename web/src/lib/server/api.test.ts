import { afterEach, expect, test, vi } from 'vitest';
import { apiGet, getCatalogRefs, getProductDetails, getProducts, getShowcase } from './api';
import { clearCache } from './cache.ts';
import { demoGet } from './demo/index.ts';
import type { Showcase } from '../types.ts';

vi.mock('$app/env/private', () => ({ API_ORIGIN: 'http://api.test' }));

const json = (body: unknown, status = 200) => async () => new Response(JSON.stringify(body), { status });
afterEach(() => {
	vi.useRealTimers();
	clearCache();
});

test('sends a plain GET without cookies', async () => {
	const fetchFn = vi.fn(json({ ok: true }));
	await apiGet('/api/health', fetchFn as unknown as typeof fetch);
	const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit | undefined];
	expect(url).toBe('http://api.test/api/health');
	expect(init?.method ?? 'GET').toBe('GET');
	expect(init?.credentials ?? 'omit').toBe('omit');
	expect(new Headers(init?.headers).has('cookie')).toBe(false);
});

test('an unreachable or broken API is a 503', async () => {
	const down = async () => { throw new TypeError('fetch failed'); };
	await expect(apiGet('/api/catalog', down as typeof fetch)).rejects.toMatchObject({ status: 503 });
	await expect(apiGet('/api/catalog', json({}, 500) as typeof fetch)).rejects.toMatchObject({ status: 503 });
	const html = async () => new Response('<html>', { status: 200 });
	await expect(apiGet('/api/catalog', html as typeof fetch)).rejects.toMatchObject({ status: 503 });
	await expect(getCatalogRefs(json({ categories: [], platforms: null, regions: [] }) as typeof fetch)).rejects.toMatchObject({ status: 503 });
});

test('a missing resource is a 404', async () => {
	await expect(apiGet('/api/products/nope', json({ detail: 'x' }, 404) as typeof fetch)).rejects.toMatchObject({ status: 404 });
});

test('a hanging API is cut off after 5 seconds', async () => {
	vi.useFakeTimers();
	const hang = (_url: string, init?: RequestInit) =>
		new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))));
	const pending = expect(apiGet('/api/catalog', hang as typeof fetch)).rejects.toMatchObject({ status: 503 });
	await vi.advanceTimersByTimeAsync(5000);
	await pending;
});

test('products come from the products field and must be an array', async () => {
	expect(await getProducts(json({ unlocked: false, products: [{ id: 'f01' }] }) as typeof fetch)).toEqual([{ id: 'f01' }]);
	clearCache();
	await expect(getProducts(json({ products: null }) as typeof fetch)).rejects.toMatchObject({ status: 503 });
});

test('product details: a failure leaves the page without the block instead of breaking it', async () => {
	const details = { description: { ru: 'd', uz: 'd', en: 'd' }, specs: [] };
	const fetchFn = vi.fn(json(details));
	expect(await getProductDetails('f01', fetchFn as unknown as typeof fetch)).toEqual(details);
	expect((fetchFn.mock.calls[0] as unknown as [string])[0]).toBe('http://api.test/api/products/f01/details');
	clearCache();
	expect(await getProductDetails('f01', json({}, 500) as typeof fetch)).toBeNull();
	expect(await getProductDetails('f02', json({ description: {}, specs: null }) as typeof fetch)).toBeNull();
});

test('the home page lives without the showcase', async () => {
	const good = { featured: null, more: [], kits: [] };
	expect(await getShowcase(json(good) as typeof fetch)).toEqual(good);
	clearCache();
	expect(await getShowcase(json({}, 500) as typeof fetch)).toBeNull();
	expect(await getShowcase(json({ more: null }) as typeof fetch)).toBeNull();
});

test('the demo snapshot has the showcase and every product it names', () => {
	const ids = new Set((demoGet('/api/products').data as { products: { id: string }[] }).products.map((p) => p.id));
	const { featured, more, kits } = demoGet('/api/showcase').data as Showcase;
	const named = [featured!.id, ...more.map((m) => m.id), ...kits.flatMap((k) => k.ids)];
	expect(named).toHaveLength(16);
	expect(named.filter((id) => !ids.has(id))).toEqual([]);
});
