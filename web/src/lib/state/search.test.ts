import { expect, test } from 'vitest';
import { readRecent, withRecent } from './search.svelte.ts';

const fake = (data: Record<string, string>) => ({ getItem: (key: string) => data[key] ?? null });

test('recent searches need consent and survive junk', () => {
	const list = '["divan","<b>x</b>"]';
	expect(readRecent(fake({ 'arzonol:cookies': '"accept"', 'arzonol:recent-searches': list }))).toEqual(['divan', '<b>x</b>']);
	expect(readRecent(fake({ 'arzonol:cookies': '"reject"', 'arzonol:recent-searches': list }))).toEqual([]);
	expect(readRecent(fake({ 'arzonol:recent-searches': list }))).toEqual([]);
	for (const junk of ['{bad', '"text"', '42', '{"a":1}', 'null'])
		expect(readRecent(fake({ 'arzonol:cookies': '"accept"', 'arzonol:recent-searches': junk })), junk).toEqual([]);
	expect(readRecent(fake({ 'arzonol:cookies': '"accept"', 'arzonol:recent-searches': '["a",1,null,{"x":1},"b","c","d","e","f"]' })))
		.toEqual(['a', 'b', 'c', 'd', 'e']);
});

test('withRecent puts the query first, drops repeats and keeps five', () => {
	expect(withRecent(['a', 'b'], 'c')).toEqual(['c', 'a', 'b']);
	expect(withRecent(['Divan', 'b'], 'divan')).toEqual(['divan', 'b']);
	expect(withRecent(['1', '2', '3', '4', '5'], '6')).toEqual(['6', '1', '2', '3', '4']);
});
