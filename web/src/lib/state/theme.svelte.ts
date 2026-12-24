import { readStored, writeStored } from '../storage.ts';

/* Тема оформления. До первой отрисовки её ставит static/theme-init.js; здесь —
   то же правило для переключателя. Состояние модуля меняется только в
   браузере: на сервере оно общее для всех запросов. */

export type ThemeChoice = 'light' | 'dark' | null;

/* Цвет строки браузера — фон шапки */
export const THEME_COLORS = { light: '#ffffff', dark: '#121317' } as const;

const KEY = 'arzonol:theme-choice';

/* Явный выбор человека. Из старых ключей верим только 'dark': 'light' туда
   писался по умолчанию. Нет выбора — светлая, какой бы ни была тема устройства */
export function readThemeChoice(storage?: Pick<Storage, 'getItem'>): ThemeChoice {
	const choice = readStored<unknown>([KEY], null, storage);
	if (choice === 'light' || choice === 'dark') return choice;
	return readStored<unknown>(['arzonol:theme', 'bozor:theme'], null, storage) === 'dark' ? 'dark' : null;
}

let choice = $state<ThemeChoice>(null);

function apply(): void {
	document.documentElement.dataset.theme = theme.effective;
	for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
		meta.content = THEME_COLORS[theme.effective];
	}
}

export const theme = {
	get choice(): ThemeChoice {
		return choice;
	},
	get effective(): 'light' | 'dark' {
		return choice ?? 'light';
	},
	/* Вызывается один раз после загрузки страницы в браузере */
	init(): void {
		choice = readThemeChoice();
	},
	toggle(): void {
		choice = theme.effective === 'dark' ? 'light' : 'dark';
		writeStored(KEY, choice);
		// View Transition сводит смену в один снимок (см. ::view-transition в styles.css).
		// Повторный клик посреди перехода прерывает прошлый снимок — это штатно
		if (document.startViewTransition) document.startViewTransition(apply).ready.catch(() => {});
		else apply();
	}
};
