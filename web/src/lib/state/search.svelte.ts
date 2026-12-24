import { readStored, remembers, strings, writeStored } from '../storage.ts';

/* История поиска — персонализация, поэтому хранится только при согласии
   «Принять всё» (как в старой витрине). В хранилище может лежать что угодно:
   берём только строки и не больше пяти. */
export const RECENT_KEY = 'arzonol:recent-searches';
const MAX_RECENT = 5;

type Reader = Pick<Storage, 'getItem'>;

export function readRecent(storage?: Reader): string[] {
	if (!remembers(storage)) return [];
	return strings(readStored([RECENT_KEY], [], storage)).filter(Boolean).slice(0, MAX_RECENT);
}

export function withRecent(list: string[], query: string): string[] {
	return [query, ...list.filter((s) => s.toLowerCase() !== query.toLowerCase())].slice(0, MAX_RECENT);
}

export function rememberSearch(query: string): void {
	if (!query || readStored<unknown>(['arzonol:cookies'], null) !== 'accept') return;
	writeStored(RECENT_KEY, withRecent(readRecent(), query));
}

/* Общее состояние двух полей поиска (в шапке страницы и в навбаре). Меняется
   только в браузере. typed — набранный, но ещё не отправленный текст; пока его
   нет, поля показывают запрос из адреса (его сервер знает сам). */
let typed = $state<string | null>(null);
let topVisible = $state(false);

export const searchBox = {
	get typed(): string | null {
		return typed;
	},
	set typed(value: string | null) {
		typed = value;
	},
	/* Поиск в навбаре показывается, когда большое поле ушло под шапку */
	get topVisible(): boolean {
		return topVisible;
	},
	set topVisible(value: boolean) {
		topVisible = value;
	}
};
