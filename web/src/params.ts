import { defineParams } from '@sveltejs/kit/params';
import { isLang } from '#lib/i18n/index.ts';

/* Язык в адресе — ровно ru, uz или en; всё остальное («/de», «/UZ») — 404 */
export const params = defineParams({
	lang: (param) => (isLang(param) ? param : undefined)
});
