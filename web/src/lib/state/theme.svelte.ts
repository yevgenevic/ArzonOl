import { readStored, writeStored } from '../storage.ts';

/* Тема оформления. До первой отрисовки её ставит static/theme-init.js; здесь —
   то же правило для переключателя. Состояние модуля меняется только в
   браузере: на сервере оно общее для всех запросов. */

export type ThemeChoice = 'light' | 'dark' | null;

/* Цвет строки браузера — фон шапки */
export const THEME_COLORS = { light: '#edefee', dark: '#0f1110' } as const;

const KEY = 'arzonol:theme-choice';
const DARK_QUERY = '(prefers-color-scheme: dark)';

/* Явный выбор человека. Из старых ключей верим только 'dark': 'light' туда
   писался по умолчанию. Нет выбора — системная тема */
export function readThemeChoice(storage?: Pick<Storage, 'getItem'>): ThemeChoice {
	const choice = readStored<unknown>([KEY], null, storage);
	if (choice === 'light' || choice === 'dark') return choice;
	return readStored<unknown>(['arzonol:theme', 'bozor:theme'], null, storage) === 'dark' ? 'dark' : null;
}

let choice = $state<ThemeChoice>(null);
let system = $state<'light' | 'dark'>('light');

function apply(): void {
	document.documentElement.dataset.theme = theme.effective;
	// Явный выбор красит строку браузера при любой системной теме,
	// без выбора каждая метка отвечает за свою схему
	for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
		meta.content = THEME_COLORS[choice ?? (meta.media.includes('dark') ? 'dark' : 'light')];
	}
}

export const theme = {
	get choice(): ThemeChoice {
		return choice;
	},
	get effective(): 'light' | 'dark' {
		return choice ?? system;
	},
	/* Вызывается один раз после загрузки страницы в браузере */
	init(): void {
		choice = readThemeChoice();
		const query = matchMedia(DARK_QUERY);
		system = query.matches ? 'dark' : 'light';
		// Без явного выбора тема следует за системной и после загрузки
		query.addEventListener?.('change', (event) => {
			system = event.matches ? 'dark' : 'light';
			if (!choice) apply();
		});
	},
	toggle(): void {
		system = matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
		choice = theme.effective === 'dark' ? 'light' : 'dark';
		writeStored(KEY, choice);
		// View Transition сводит смену в один снимок (см. ::view-transition в styles.css).
		// Повторный клик посреди перехода прерывает прошлый снимок — это штатно
		if (document.startViewTransition) document.startViewTransition(apply).ready.catch(() => {});
		else apply();
	}
};
