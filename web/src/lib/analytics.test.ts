import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendView } from './analytics.ts';

describe('sendView', () => {
	it('posts the encoded id', async () => {
		const f = vi.fn().mockResolvedValue(new Response(null));
		await sendView('a/b', 1, f);
		expect(f).toHaveBeenCalledWith('/api/analytics/view/a%2Fb', expect.objectContaining({ method: 'POST' }));
	});
	it('swallows network errors', async () => {
		await expect(sendView('x', 1, vi.fn().mockRejectedValue(new Error('down')))).resolves.toBeUndefined();
	});
});

describe('viewed products', () => {
	const device = (cookies: string, viewed?: string) => {
		const data: Record<string, string> = { 'arzonol:cookies': cookies, ...(viewed && { 'arzonol:viewed': viewed }) };
		vi.stubGlobal('localStorage', { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => (data[k] = v) });
		return data;
	};
	const ok = () => vi.fn().mockResolvedValue(new Response(null));
	afterEach(() => vi.unstubAllGlobals());

	it('keeps the last eight with the price seen, newest first, without repeats', async () => {
		const data = device('"accept"', '["old", ["a", 5]]');
		await sendView('a', 7, ok());
		expect(JSON.parse(data['arzonol:viewed'])).toEqual([['a', 7], 'old']);
		for (const id of ['b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']) await sendView(id, null, ok());
		await sendView('b', 3, ok());
		expect(JSON.parse(data['arzonol:viewed']).map(([id]: [string]) => id).join('')).toBe('bihgfedc');
	});
	it('remembers nothing without permission, but still counts the view', async () => {
		for (const answer of ['"reject"', 'null']) {
			const data = device(answer);
			const f = ok();
			await sendView('a', 1, f);
			expect(data['arzonol:viewed']).toBeUndefined();
			expect(f).toHaveBeenCalledOnce();
		}
	});
	it('replaces junk', async () => {
		for (const junk of ['{bad', '{"a":1}', '7', '[null, 5]']) {
			const data = device('"accept"', junk);
			await sendView('a', 1, ok());
			expect(JSON.parse(data['arzonol:viewed'])[0]).toEqual(['a', 1]);
		}
	});
});
