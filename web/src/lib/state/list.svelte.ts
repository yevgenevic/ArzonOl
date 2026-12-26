import type { Problem } from '../list/read.ts';
import type { Wish } from '../list/rows.ts';
import { readStored, writeStored } from '../storage.ts';

/* Список из файла: что прочитали и что человек поправил. Живёт до закрытия вкладки:
   обновление страницы и вход в аккаунт его не стирают. На сервер ничего не уходит */
const KEY = 'arzonol:list';

/* Правки одной строки: другой товар, количество, взят ли в сумму */
export interface Choice {
	id?: string;
	amount?: number;
	taken?: boolean;
}

interface List {
	name: string;
	wishes: Wish[];
	/* Сколько строк было в файле: показываем не больше MAX_WISHES */
	total: number;
	choices: Record<number, Choice>;
}

let list = $state.raw<List | null>(null);
let problem = $state<Problem | null>(null);
let busy = $state(false);
let turn = 0;

function save(next: List | null) {
	list = next;
	try {
		writeStored(KEY, next, sessionStorage);
	} catch {
		/* хранилище закрыто: список проживёт до обновления страницы */
	}
}

export const shoppingList = {
	get value() {
		return list;
	},
	get problem() {
		return problem;
	},
	get busy() {
		return busy;
	},
	/* Прежний список остаётся, если новый файл прочитать не вышло */
	async open(files: ArrayLike<File>): Promise<void> {
		if (!files.length) return;
		const mine = ++turn;
		busy = true;
		let found: Problem | null = files.length > 1 ? 'many' : null;
		try {
			if (!found) {
				// Разбор файла нужен не всем: грузится с первым файлом
				const [{ readSource, ListError }, { readWishes, MAX_WISHES }] = await Promise.all([import('../list/read.ts'), import('../list/rows.ts')]);
				try {
					const wishes = readWishes(await readSource(files[0]));
					if (!wishes.length) throw new ListError('empty');
					if (mine === turn) save({ name: files[0].name, wishes: wishes.slice(0, MAX_WISHES), total: wishes.length, choices: {} });
				} catch (e) {
					found = e instanceof ListError ? e.problem : 'broken';
				}
			}
		} catch {
			found = 'offline'; // код разбора не загрузился
		}
		if (mine !== turn) return;
		problem = found;
		busy = false;
	},
	choose(index: number, change: Choice) {
		if (list) save({ ...list, choices: { ...list.choices, [index]: { ...list.choices[index], ...change } } });
	},
	clear() {
		problem = null;
		save(null);
	},
	restore() {
		if (list) return;
		try {
			const saved = readStored<List | null>([KEY], null, sessionStorage);
			if (saved && typeof saved.name === 'string' && Array.isArray(saved.wishes) && saved.wishes.every((w) => typeof w?.text === 'string') && saved.choices) list = saved;
		} catch {
			/* хранилище закрыто или в нём мусор */
		}
	}
};
