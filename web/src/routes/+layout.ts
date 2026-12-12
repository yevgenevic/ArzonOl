import { DEFAULT_LANG, isLang, loadDict } from '#lib/i18n/index.ts';
import type { LayoutLoad } from './$types';

/* Словарь грузится по языку из адреса; у страниц без языка (ошибка 404) — русский */
export const load: LayoutLoad = async ({ params }) => {
	const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
	return { lang, dict: await loadDict(lang) };
};
