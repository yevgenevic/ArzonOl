import { DEFAULT_LANG, isLang, type Lang } from './index';

/* Язык для человека, пришедшего на адрес без языка: сохранённый выбор, иначе
   первый язык браузера, иначе русский. Остальные языки из Accept-Language не
   рассматриваем — так же поступает старая витрина (navigator.language). */
export function pickLang(cookieLang: string | undefined, acceptLanguage: string | null): Lang {
	if (isLang(cookieLang)) return cookieLang;
	const first = (acceptLanguage ?? '').split(',', 1)[0].trim().slice(0, 2).toLowerCase();
	return isLang(first) ? first : DEFAULT_LANG;
}

/* Тот же адрес на другом языке: меняется только первый сегмент пути */
export function swapLang(url: { pathname: string; search: string; hash: string }, lang: Lang): string {
	const [, first, ...rest] = url.pathname.split('/');
	const tail = isLang(first) ? rest : [];
	return ['', lang, ...tail].join('/') + url.search + url.hash;
}

/* Язык из первого сегмента пути. Нужен там, где адрес не совпал ни с одной
   страницей (404) и параметра lang нет */
export function langFromPath(pathname: string): Lang | null {
	const first = pathname.split('/')[1];
	return isLang(first) ? first : null;
}
