import { expect, test } from 'vitest';
import { isWinter } from './season.ts';

test('winter look runs from 1 December to the end of February, Tashkent time', () => {
	const at = (tashkent: string) => isWinter(new Date(`${tashkent}+05:00`));
	expect(at('2026-11-30T23:59:59')).toBe(false);
	expect(at('2026-12-01T00:00:00')).toBe(true);
	expect(at('2026-12-31T23:59:59')).toBe(true);
	expect(at('2027-01-01T00:00:00')).toBe(true);
	expect(at('2027-02-28T23:59:59')).toBe(true);
	expect(at('2027-03-01T00:00:00')).toBe(false);
	expect(at('2028-02-29T12:00:00')).toBe(true);
	expect(at('2027-07-15T12:00:00')).toBe(false);
});
