import { describe, expect, it, vi } from 'vitest';
import { sendView } from './analytics.ts';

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
