import { afterEach, expect, test, vi } from 'vitest';
import { apiGet, getCatalogRefs } from './api';

vi.mock('$app/env/private', () => ({ API_ORIGIN: 'http://api.test' }));

const json = (body: unknown, status = 200) => async () => new Response(JSON.stringify(body), { status });
afterEach(() => vi.useRealTimers());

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
