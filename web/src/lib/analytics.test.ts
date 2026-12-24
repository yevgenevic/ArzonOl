import { afterEach, describe, expect, it, vi } from 'vitest';
import { readViewed, sendView } from './analytics.ts';

describe('sendView', () => {
	it('posts the encoded id', async () => {
		const f = vi.fn().mockResolvedValue(new Response(null));
		await sendView('a/b', f);
		expect(f).toHaveBeenCalledWith('/api/analytics/view/a%2Fb', expect.objectContaining({ method: 'POST' }));
	});
	it('swallows network errors', async () => {
		await expect(sendView('x', vi.fn().mockRejectedValue(new Error('down')))).resolves.toBeUndefined();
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

	it('keeps the last eight, newest first, without repeats', async () => {
		device('"accept"');
		for (const id of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'b']) await sendView(id, ok());
		expect(readViewed()).toEqual(['b', 'i', 'h', 'g', 'f', 'e', 'd', 'c']);
	});
	it('remembers nothing without permission, but still counts the view', async () => {
		for (const answer of ['"reject"', 'null']) {
			const data = device(answer);
			const f = ok();
			await sendView('a', f);
			expect(data['arzonol:viewed']).toBeUndefined();
			expect(f).toHaveBeenCalledOnce();
		}
		device('"reject"', '["a"]');
		expect(readViewed()).toEqual([]);
	});
	it('survives junk', () => {
		for (const [junk, list] of [['{bad', []], ['{"a":1}', []], ['[1,"a",null]', ['a']]] as const) {
			device('"accept"', junk);
			expect(readViewed()).toEqual(list);
		}
	});
});
