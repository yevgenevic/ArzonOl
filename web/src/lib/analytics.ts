import { readStored, remembers, writeStored } from './storage.ts';

export const VIEWED_KEY = 'arzonol:viewed';
/* Столько же помнит кабинет (/api/profile/activity) */
export const MAX_VIEWED = 8;

/* Просмотр товара: в браузере — для «Недавно смотрели», на сервере — для аналитики
   (пишется и для гостей) и кабинета. Сбой ничему не мешает.
   price — что человек видел: по ней потом понятно, подешевел ли товар (home/viewed.ts) */
export async function sendView(id: string, price?: number | null, fetchFn: typeof fetch = fetch): Promise<void> {
	if (remembers()) {
		const list = readStored<unknown>([VIEWED_KEY], []);
		writeStored(VIEWED_KEY, [[id, price], ...(Array.isArray(list) ? list : []).filter((v) => v?.[0] !== id)].slice(0, MAX_VIEWED));
	}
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
