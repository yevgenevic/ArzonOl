/* localStorage с ключами старой витрины. Значения — JSON (кроме arzonol:lang,
   им занимается i18n/remember.ts). Хранилище может бросать исключения —
   приватный режим, переполнение — и хранить мусор; в обоих случаях берём
   значение по умолчанию, витрина от этого ломаться не должна. */

type Reader = Pick<Storage, 'getItem'>;
type Writer = Pick<Storage, 'setItem'>;

/* Первый ключ, под которым лежит годный JSON, отличный от null. Несколько
   ключей — это текущее имя и старые (bozor:*), оставшиеся от прошлого названия */
export function readStored<T>(keys: string[], fallback: T, storage?: Reader): T {
	for (const key of keys) {
		try {
			const raw = (storage ?? localStorage).getItem(key);
			if (raw === null) continue;
			const value = JSON.parse(raw);
			if (value !== null) return value as T;
		} catch {
			/* мусор или хранилище закрыто — пробуем следующий ключ */
		}
	}
	return fallback;
}

export function writeStored(key: string, value: unknown, storage?: Writer): void {
	try {
		(storage ?? localStorage).setItem(key, JSON.stringify(value));
	} catch {
		/* выбор не запомнится, но работать продолжит */
	}
}

/* Из хранилища может прийти что угодно: берём только строки */
export const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []);

/* Запросы и просмотры — персонализация: запоминаем их, только если человек нажал «Принять всё» */
export const remembers = (storage?: Reader): boolean => readStored<unknown>(['arzonol:cookies'], null, storage) === 'accept';
