import { expect, test } from 'vitest';
import { readThemeChoice } from './theme.svelte.ts';

const fake = (data: Record<string, string>) => ({ getItem: (key: string) => data[key] ?? null });

test('explicit choice wins; of the old keys only dark is trusted', () => {
	expect(readThemeChoice(fake({ 'arzonol:theme-choice': '"dark"' }))).toBe('dark');
	expect(readThemeChoice(fake({ 'arzonol:theme-choice': '"light"', 'arzonol:theme': '"dark"' }))).toBe('light');
	expect(readThemeChoice(fake({ 'arzonol:theme': '"dark"' }))).toBe('dark');
	expect(readThemeChoice(fake({ 'arzonol:theme': '"light"' }))).toBeNull();
	expect(readThemeChoice(fake({ 'bozor:theme': '"dark"' }))).toBe('dark');
	expect(readThemeChoice(fake({ 'arzonol:theme-choice': '42' }))).toBeNull();
	expect(readThemeChoice(fake({ 'arzonol:theme-choice': '{bad' }))).toBeNull();
	expect(readThemeChoice(fake({}))).toBeNull();
});
