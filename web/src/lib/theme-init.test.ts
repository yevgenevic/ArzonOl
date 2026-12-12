import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('theme-init.js is the same file as in the old storefront', () => {
	expect(readFileSync('static/theme-init.js', 'utf8')).toBe(
		readFileSync('../frontend/assets/js/theme-init.js', 'utf8')
	);
});
