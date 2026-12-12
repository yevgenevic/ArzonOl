/* Короткий кеш в памяти процесса. Гостевой каталог одинаков для всех, поэтому
   страницы не ходят в FastAPI на каждый запрос. Хранится обещание, а не
   значение: одновременные запросы делят один поход. Ошибка не запоминается. */
interface Entry {
	until: number;
	value: Promise<unknown>;
}

const entries = new Map<string, Entry>();

export function cached<T>(
	key: string,
	ttlMs: number,
	load: () => Promise<T>,
	now: () => number = Date.now
): Promise<T> {
	const hit = entries.get(key);
	if (hit && hit.until > now()) return hit.value as Promise<T>;
	const entry: Entry = { until: now() + ttlMs, value: load() };
	entries.set(key, entry);
	entry.value.catch(() => {
		if (entries.get(key) === entry) entries.delete(key);
	});
	return entry.value as Promise<T>;
}

export function clearCache(): void {
	entries.clear();
}
