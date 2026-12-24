import { expect, test } from 'vitest';
import { demandReports } from './demand.ts';

test('every report ends today in Tashkent and has no missing days', () => {
	// 20:00 UTC 1 марта — в Ташкенте уже 2 марта
	const reports = demandReports(Date.UTC(2028, 2, 1, 20));
	expect(Object.keys(reports)).toEqual(['30', '90', '364']);
	for (const [days, report] of Object.entries(reports)) {
		const dates = report.daily.map((d) => d.date);
		expect(dates).toHaveLength(Number(days));
		expect(dates.at(-1)).toBe('2028-03-02');
		expect(dates.at(-3)).toBe('2028-02-29');
		expect(new Set(dates).size).toBe(dates.length);
		expect(report.daily.reduce((sum, d) => sum + d.views, 0)).toBe(report.totals.views);
	}
});

test('the report holds no people, only sums', () => {
	const text = JSON.stringify(demandReports());
	expect(text).not.toMatch(/@|email|contact|user_?id|password/i);
	expect(text).toMatch(/"users":\d+/); // сколько людей, а не кто они
});
