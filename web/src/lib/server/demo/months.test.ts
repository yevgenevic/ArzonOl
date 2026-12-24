import { expect, test } from 'vitest';
import { upToNow } from './months.ts';

const at = (iso: string) => Date.parse(iso);
const dates = (list: string[], now: string) => upToNow(list.map((date) => ({ date, price: 1 })), at(now)).map((h) => h.date);

test('history ends with the current month and keeps its steps', () => {
	expect(dates(['2025-11', '2025-12', '2026-02'], '2026-12-24T10:00:00Z')).toEqual(['2026-09', '2026-10', '2026-12']);
	expect(dates(['2025-09', '2026-02'], '2027-01-15T10:00:00Z')).toEqual(['2026-08', '2027-01']);
	// Месяц меняется по Ташкенту, а не по часам сервера
	expect(dates(['2026-02'], '2026-12-31T19:30:00Z')).toEqual(['2027-01']);
	expect(dates(['2026-02'], '2026-12-31T18:30:00Z')).toEqual(['2026-12']);
});

test('fresh, daily and empty histories stay as they are', () => {
	expect(dates(['2026-11', '2026-12'], '2026-12-01T10:00:00Z')).toEqual(['2026-11', '2026-12']);
	expect(dates(['2026-02-01', '2026-02-26'], '2026-12-01T10:00:00Z')).toEqual(['2026-02-01', '2026-02-26']);
	expect(dates([], '2026-12-01T10:00:00Z')).toEqual([]);
});
