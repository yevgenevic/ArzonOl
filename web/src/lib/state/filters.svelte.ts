import { effectiveSort, type SortKey, type ViewFilters } from '../catalog/view.ts';
import { readStored, writeStored } from '../storage.ts';
import { session } from './session.svelte.ts';

/* Сортировка и быстрые фильтры каталога. Сортировка запоминается в браузере
   (ключ старой витрины), «в наличии» и площадка живут, пока открыта вкладка,
   и переживают переходы между страницами. На сервере — всегда значения по
   умолчанию: сохранённое читает init() после загрузки. */
let saved = $state<unknown>('priceAsc');
let inStockOnly = $state(false);
let platform = $state<string | null>(null);

/* «Макс. скидка» доступна только с открытыми ценами */
const sort = $derived(effectiveSort(saved, session.unlocked));
const value = $derived<ViewFilters>({ sort, inStockOnly, platform });

export const filters = {
	get sort(): SortKey {
		return sort;
	},
	get inStockOnly(): boolean {
		return inStockOnly;
	},
	get platform(): string | null {
		return platform;
	},
	get value(): ViewFilters {
		return value;
	},
	/* Мусор и недоступная гостю сортировка не затираются: показываем значение
	   по умолчанию, а сохранённое остаётся как было */
	init(): void {
		saved = readStored<unknown>(['arzonol:sort', 'bozor:sort'], 'priceAsc');
	},
	setSort(next: SortKey): void {
		saved = next;
		writeStored('arzonol:sort', next);
	},
	toggleStock(): void {
		inStockOnly = !inStockOnly;
	},
	togglePlatform(id: string): void {
		platform = platform === id ? null : id;
	},
	setPlatform(id: string | null): void {
		platform = id;
	},
	reset(): void {
		inStockOnly = false;
		platform = null;
	}
};
