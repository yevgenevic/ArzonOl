import { beforeEach, expect, test, vi } from 'vitest';
import { cached, clearCache } from './cache.ts';

beforeEach(clearCache);

test('loads once within the ttl and again after it', async () => {
	let time = 1000;
	const load = vi.fn(async () => 'v' + load.mock.calls.length);
	expect(await cached('k', 30000, load, () => time)).toBe('v1');
	time += 29999;
	expect(await cached('k', 30000, load, () => time)).toBe('v1');
	time += 2;
	expect(await cached('k', 30000, load, () => time)).toBe('v2');
	expect(load).toHaveBeenCalledTimes(2);
});

test('concurrent callers share one request; keys are independent', async () => {
	const load = vi.fn(async () => 'x');
	await Promise.all([cached('a', 1000, load), cached('a', 1000, load), cached('b', 1000, load)]);
	expect(load).toHaveBeenCalledTimes(2);
});

test('a failure is not cached', async () => {
	const load = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce('ok');
	await expect(cached('k', 1000, load)).rejects.toThrow('down');
	expect(await cached('k', 1000, load)).toBe('ok');
});
