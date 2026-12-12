import { expect, test } from 'vitest';
import { toastDuration } from './toast.svelte.ts';

test('at least 2.2 s, 60 ms per character, errors stay 5 s', () => {
	expect(toastDuration('ok', false)).toBe(2200);
	expect(toastDuration('x'.repeat(100), false)).toBe(6000);
	expect(toastDuration('x', true)).toBe(5000);
});
