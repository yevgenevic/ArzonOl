/* Просмотр товара для аналитики. Пишется и для гостей; сбой ничему не мешает */
export async function sendView(id: string, fetchFn: typeof fetch = fetch): Promise<void> {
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
