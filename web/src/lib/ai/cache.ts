import { api } from '../api.ts';

/* Ответы AI на время сессии страницы: повторное раскрытие не тратит лимит запросов */
const cache = new Map<string, Promise<unknown>>();

export function cachedAi<T>(key: string, path: string, init?: Parameters<typeof api>[1]): Promise<T> {
	let hit = cache.get(key) as Promise<T> | undefined;
	if (!hit) {
		hit = api<T>(path, init);
		cache.set(key, hit);
		hit.catch(() => cache.delete(key)); // сбой не запоминаем
	}
	return hit;
}
