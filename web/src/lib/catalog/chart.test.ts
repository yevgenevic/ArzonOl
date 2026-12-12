import { expect, test } from 'vitest';
import { chartDate, chartModel } from './chart.ts';

test('chart dates follow the language', () => {
	expect(chartDate('2025-09', 'uz')).toBe('sen');
	expect(chartDate('2025-09-26', 'uz', true)).toBe('26-sentabr, 2025');
	expect(chartDate('2025-09', 'en')).toBe('Sep');
	expect(chartDate('junk', 'ru')).toBe('junk');
});

test('chart model keeps labels apart and describes every point', () => {
	const history = Array.from({ length: 12 }, (_, i) => ({ date: `2025-${String(i + 1).padStart(2, '0')}`, price: 1000 - i * 10 }));
	const m = chartModel(history, { width: 320, textW: (s) => s.length * 7, money: (n) => `${n} so'm`, date: (d) => d.slice(5), t: (k) => k });
	expect(m.points).toHaveLength(12);
	expect(m.aria).toContain('chart.title');
	const dates = m.labels.filter((l) => l.y === m.H - 4);
	expect(dates[0].text).toBe('01');
	expect(dates[dates.length - 1].text).toBe('12');
	expect(m.labels.filter((l) => l.now)).toHaveLength(1);
});
