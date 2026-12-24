import { expect, test } from 'vitest';
import { changeAmount, isAmount, readAmounts } from './amounts.ts';

const stored = (value: unknown) => ({ getItem: () => JSON.stringify(value) });

test('amounts are read only for their owner, and rubbish is dropped', () => {
	const saved = { user: 7, amounts: { a: 6, b: 0, c: 1000, d: '5', e: 2.5, f: 999 } };
	expect(readAmounts(7, stored(saved))).toEqual({ a: 6, f: 999 });
	expect(readAmounts(8, stored(saved))).toEqual({});
	for (const bad of [[], 'x', 5, { user: 7 }, { user: 7, amounts: 'abc' }]) expect(readAmounts(7, stored(bad))).toEqual({});
	expect(isAmount(NaN)).toBe(false);
});

test('changing one amount forgets ones and products no longer tracked', () => {
	expect(changeAmount({ a: 6, gone: 3 }, ['a', 'b'], 'b', 4)).toEqual({ a: 6, b: 4 });
	expect(changeAmount({ a: 6, b: 4 }, ['a', 'b'], 'a', 1)).toEqual({ b: 4 });
});
