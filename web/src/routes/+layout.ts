import { langFromPath } from '#lib/i18n/detect.ts';
import { DEFAULT_LANG, isLang, loadDict } from '#lib/i18n/index.ts';
import type { LayoutLoad } from './$types';

/* Словарь грузится по языку из адреса. У несуществующей страницы параметра
   нет — берём первый сегмент пути (/uz/нет-такой), иначе русский */
export const load: LayoutLoad = async ({ params, url }) => {
	const lang = isLang(params.lang) ? params.lang : (langFromPath(url.pathname) ?? DEFAULT_LANG);
	return { lang, dict: await loadDict(lang) };
};
