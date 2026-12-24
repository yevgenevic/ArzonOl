import { expect, test } from 'vitest';
import { ALERT } from './alert.ts';

test('the tracking window promises only what the site does', () => {
	for (const [lang, text] of Object.entries(ALERT)) {
		expect(text.now, lang).toContain('{sum}');
		expect(Object.values(text).join(' '), lang).not.toMatch(/telegram|e-?mail|почт|pochta/i);
	}
});
