import { expect, test } from 'vitest';
import { readStored, writeStored } from './storage';

const fake = (data: Record<string, string>) => ({ getItem: (key: string) => data[key] ?? null });

test('reads the first usable key', () => {
	expect(readStored(['a', 'b'], 'fb', fake({ a: '"x"', b: '"y"' }))).toBe('x');
	expect(readStored(['a', 'b'], 'fb', fake({ b: '"y"' }))).toBe('y');
	expect(readStored(['a', 'b'], 'fb', fake({ a: 'null', b: '"y"' }))).toBe('y');
	expect(readStored(['a'], ['d'], fake({}))).toEqual(['d']);
});

test('corrupt values and a blocked storage fall back', () => {
	expect(readStored(['a', 'b'], 'fb', fake({ a: '{bad', b: '"y"' }))).toBe('y');
	expect(readStored(['a'], 'fb', fake({ a: '{bad' }))).toBe('fb');
	const blocked = { getItem: () => { throw new DOMException('denied', 'SecurityError'); } };
	expect(readStored(['a'], 'fb', blocked)).toBe('fb');
	expect(() => writeStored('a', 1, { setItem: () => { throw new DOMException('full', 'QuotaExceededError'); } })).not.toThrow();
});
