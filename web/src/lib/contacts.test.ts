import { expect, test } from 'vitest';
import { contactLinks } from './contacts.ts';

test('empty contacts give no links, so the footer has no empty column', () => {
	expect(contactLinks({ phone: '', telegram: ' ', email: '' })).toEqual([]);
});

test('filled contacts become working links', () => {
	expect(contactLinks({ phone: '+998 00 000-00-00', telegram: '@example', email: 'help@example.com' })).toEqual([
		{ href: 'tel:+998000000000', text: '+998 00 000-00-00' },
		{ href: 'https://t.me/example', text: 'Telegram: @example' },
		{ href: 'mailto:help@example.com', text: 'help@example.com' }
	]);
});
