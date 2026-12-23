import { expect, test } from 'vitest';
import { FAQ } from './faq.ts';

test('every language has the same questions, all answered', () => {
	const { ru, uz, en } = FAQ;
	for (const text of [ru, uz, en]) {
		expect(text.items).toHaveLength(6);
		expect(text.items.map((item) => !!item.demo)).toEqual(ru.items.map((item) => !!item.demo));
		for (const { q, a } of text.items) {
			expect(q, q).toMatch(/\?$/);
			expect(a.length, q).toBeGreaterThan(30);
		}
	}
});
