import { readStored, remembers, strings, writeStored } from './storage.ts';

export const VIEWED_KEY = 'arzonol:viewed';
/* Столько же помнит кабинет (/api/profile/activity) */
export const MAX_VIEWED = 8;

export const readViewed = (): string[] => (remembers() ? strings(readStored([VIEWED_KEY], [])) : []);

/* Просмотр товара: в браузере — для «Недавно смотрели», на сервере — для аналитики
   (пишется и для гостей) и кабинета. Сбой ничему не мешает */
export async function sendView(id: string, fetchFn: typeof fetch = fetch): Promise<void> {
	if (remembers()) writeStored(VIEWED_KEY, [...new Set([id, ...readViewed()])].slice(0, MAX_VIEWED));
	try {
		const response = await fetchFn(`/api/analytics/view/${encodeURIComponent(id)}`, {
			method: 'POST',
			credentials: 'same-origin'
		});
		// Недочитанный ответ браузер держит открытым — дочитываем
		await response.arrayBuffer();
	} catch {
		// аналитика необязательна
	}
}
