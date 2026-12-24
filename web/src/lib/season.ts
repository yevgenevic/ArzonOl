/* Зимнее оформление главной включается и убирается само: с 1 декабря до конца
   февраля по ташкентскому времени (UTC+5, часы не переводят) */
const TASHKENT = 5 * 60 * 60 * 1000;

export function isWinter(now: Date): boolean {
	const month = new Date(now.getTime() + TASHKENT).getUTCMonth();
	return month === 11 || month < 2;
}
