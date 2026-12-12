import { isLang, type Lang } from './index';

/* Выбор языка живёт в двух местах: cookie читает сервер, когда решает, куда
   отправить с адреса «/», а localStorage — тот же ключ, что у старой витрины
   (значение — строка без кавычек). В приватном режиме хранилище бросает
   исключение; выбор тогда просто не запоминается. */
const YEAR = 60 * 60 * 24 * 365;

function setCookie(lang: Lang): void {
	try {
		document.cookie = `lang=${lang}; Path=/; Max-Age=${YEAR}; SameSite=Lax`;
	} catch {
		/* cookie недоступны */
	}
}

export function rememberLang(lang: Lang): void {
	setCookie(lang);
	try {
		localStorage.setItem('arzonol:lang', lang);
	} catch {
		/* хранилище недоступно */
	}
}

/* Человек выбирал язык ещё на старой витрине: cookie у него нет, а выбор лежит
   в localStorage. Переносим его в cookie один раз и возвращаем язык, если он
   отличается от того, на котором открыта страница. */
export function migrateStoredLang(current: Lang): Lang | null {
	try {
		if (/(?:^|;\s*)lang=(ru|uz|en)(?:;|$)/.test(document.cookie)) return null;
		const saved = localStorage.getItem('arzonol:lang') || localStorage.getItem('bozor:lang');
		if (!isLang(saved)) return null;
		setCookie(saved);
		return saved === current ? null : saved;
	} catch {
		return null;
	}
}
