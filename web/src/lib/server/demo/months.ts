import type { PricePoint } from '#lib/types.ts';

/* Месяцы в снимке записаны раз и навсегда, а график должен кончаться текущим:
   сдвигаем историю целиком. Копия up_to_now из backend/catalog_routes.py */
export function upToNow(history: PricePoint[], now = Date.now()): PricePoint[] {
	if (!history.length || history.some((h) => !/^\d{4}-\d{2}$/.test(h.date))) return history;
	const index = (period: string) => +period.slice(0, 4) * 12 + +period.slice(5) - 1;
	const today = new Date(now + 5 * 3600_000); // Ташкент
	const shift = today.getUTCFullYear() * 12 + today.getUTCMonth() - index(history[history.length - 1].date);
	if (shift <= 0) return history;
	return history.map((h) => {
		const m = index(h.date) + shift;
		return { ...h, date: `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}` };
	});
}
