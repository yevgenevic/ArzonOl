import { afterEach, expect, test, vi } from 'vitest';
import { describe, reportError, resetReported, shouldReport } from './errors.ts';

afterEach(() => {
	resetReported();
	vi.unstubAllGlobals();
});

test('noise and foreign scripts are not reported', () => {
	const origin = 'https://arzonol.uz';
	expect(shouldReport({ message: 'TypeError: x' }, origin)).toBe(true);
	expect(shouldReport({ message: 'TypeError: x', source: 'https://arzonol.uz/_app/a.js:1:2' }, origin)).toBe(true);
	expect(shouldReport({ message: 'Script error.' }, origin)).toBe(false);
	expect(shouldReport({ message: 'ResizeObserver loop limit exceeded' }, origin)).toBe(false);
	expect(shouldReport({ message: 'x', source: 'chrome-extension://abc/c.js' }, origin)).toBe(false);
	expect(shouldReport({ message: 'x', source: 'https://ads.example/x.js:1:1' }, origin)).toBe(false);
	expect(shouldReport({ message: '  ' }, origin)).toBe(false);
});

test('each error is sent once, at most five per page', () => {
	vi.stubGlobal('window', {});
	vi.stubGlobal('location', { origin: 'https://arzonol.uz', href: 'https://arzonol.uz/ru?q=a' });
	const fetchFn = vi.fn(async () => new Response(null, { status: 204 }));
	const f = fetchFn as unknown as typeof fetch;
	reportError({ message: 'A' }, f);
	reportError({ message: 'A' }, f);
	for (const m of ['B', 'C', 'D', 'E', 'F', 'G']) reportError({ message: m }, f);
	expect(fetchFn).toHaveBeenCalledTimes(5);
	const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
	expect(url).toBe('/api/errors');
	expect(init.method).toBe('POST');
	expect(init.credentials).toBe('omit');
	expect(JSON.parse(init.body as string)).toMatchObject({ message: 'A', page: 'https://arzonol.uz/ru?q=a' });
});

test('errors and other values are described', () => {
	const e = new TypeError('boom');
	expect(describe(e).message).toBe('TypeError: boom');
	expect(describe(e).stack).toContain('boom');
	expect(describe('text').message).toBe('text');
	expect(describe(42).message).toBe('Unhandled rejection: 42');
});
