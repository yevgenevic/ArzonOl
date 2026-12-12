import { readStored, writeStored } from '../storage.ts';

/* Регион доставки. Список регионов приходит из API; неизвестный сохранённый
   регион компонент заменяет первым из списка. */
const DEFAULT_REGION = 'tashkent';

let id = $state(DEFAULT_REGION);

export const region = {
	get id(): string {
		return id;
	},
	/* Вызывается один раз после загрузки страницы в браузере */
	init(): void {
		const saved = readStored<unknown>(['arzonol:region', 'bozor:region'], DEFAULT_REGION);
		id = typeof saved === 'string' ? saved : DEFAULT_REGION;
	},
	set(next: string): void {
		id = next;
		writeStored('arzonol:region', next);
	}
};
