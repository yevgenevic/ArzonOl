import { readStored, writeStored } from '../storage.ts';

/* Сколько штук или м² нужно — для общего итога в «Моих ценах». Помнит этот браузер.
   Рядом номер человека: на общем компьютере чужое количество не всплывёт */
const KEY = 'arzonol:amounts';
export const MAX_AMOUNT = 999;

export type Amounts = Record<string, number>;

export const isAmount = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= MAX_AMOUNT;

export function readAmounts(owner: number, storage?: Pick<Storage, 'getItem'>): Amounts {
	const saved = readStored<{ user?: unknown; amounts?: unknown }>([KEY], {}, storage);
	if (saved.user !== owner || !saved.amounts || typeof saved.amounts !== 'object') return {};
	return Object.fromEntries(Object.entries(saved.amounts).filter((e): e is [string, number] => isAmount(e[1])));
}

/* Новое количество одного товара. Единицы не хранятся, убранные из списка товары не копятся */
export function changeAmount(amounts: Amounts, ids: string[], id: string, n: number): Amounts {
	return Object.fromEntries(ids.map((key) => [key, key === id ? n : (amounts[key] ?? 1)] as const).filter(([, value]) => value !== 1));
}

export const saveAmounts = (owner: number, amounts: Amounts): void => writeStored(KEY, { user: owner, amounts });
