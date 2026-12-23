import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import { PARTNERS } from './home.ts';
import { shopIcon, wordmark } from './logos.ts';

const onDisk = (path: string) => existsSync(new URL(`../../../static${path}`, import.meta.url));

test('every company in the list has the files its sign needs', () => {
	for (const p of PARTNERS) {
		if (p.sign === 'word') expect(onDisk(wordmark(p.id)), p.id).toBe(true);
		if (p.sign === 'icon' || p.kind === 'market') expect(onDisk(shopIcon(p.id) ?? '/none'), p.id).toBe(true);
	}
});

test('a shop without a logo falls back to its letter', () => {
	expect(shopIcon('new-shop')).toBeNull();
});
