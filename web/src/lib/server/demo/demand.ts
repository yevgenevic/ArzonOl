import type { DemandReport } from '#lib/types.ts';
import snapshot from './demand.json';

const DAY = 86_400_000;

/* Отчёты о спросе за 30, 90 и 364 дня. Дни в снимке записаны раз и навсегда,
   а отчёт должен кончаться сегодняшним: сдвигаем даты целиком */
export function demandReports(now = Date.now()): Record<string, DemandReport> {
	const today = Math.floor((now + 5 * 3600_000) / DAY) * DAY; // Ташкент
	return Object.fromEntries(
		Object.entries(snapshot as unknown as Record<string, DemandReport>).map(([days, report]) => {
			const shift = today - Date.parse(report.daily[report.daily.length - 1].date);
			const daily = report.daily.map((d) => ({ ...d, date: new Date(Date.parse(d.date) + shift).toISOString().slice(0, 10) }));
			return [days, { ...report, daily }];
		})
	);
}
