import { expect, test } from 'vitest';
import { ALERT } from './alert.ts';

test('the tracking window promises only what the site does', () => {
	for (const [lang, text] of Object.entries(ALERT)) {
		expect(text.now, lang).toContain('{sum}');
		expect(text.letter, lang).toContain('{email}');
		expect(Object.values(text).join(' '), lang).not.toMatch(/telegram/i);
		// Эти строки видны и там, где почта не подключена: письма в них обещать нельзя
		expect([text.title, text.sub, text.now, text.saved, text.reached].join(' '), lang).not.toMatch(/e-?mail|письм|почт|\bxat\b/i);
	}
});
