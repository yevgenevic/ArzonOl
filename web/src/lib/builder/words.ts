import type { Lang } from '../i18n/index.ts';
import { fill } from '../seller/words.ts';
import type { Refusal } from './plan.ts';
import { builderTexts } from './texts.ts';
import type { ThingId } from './things.ts';

/* Числа и перечисления конструктора на языке страницы */
export const num = (n: number, lang: Lang, digits = 1): string => {
	const k = 10 ** digits;
	return String(Math.round(n * k) / k).replace('.', lang === 'en' ? '.' : ',');
};

/* «22 млн», «5,1 млн», «850 тыс»: подпись в комнате короче полной суммы */
export function brief(sum: number, lang: Lang): string {
	const x = builderTexts[lang];
	return sum >= 1e6 ? fill(x.million, { n: num(sum / 1e6, lang, sum < 1e7 ? 1 : 0) }) : fill(x.thousand, { n: Math.round(sum / 1e3) });
}

/* «по 450 000 сум», а у комплекта «1 850 000 сум за 4 шт»: рядом стоят и те, и другие */
export const priceFor = (sum: string, pack: number, lang: Lang): string => (pack > 1 ? fill(builderTexts[lang].pack, { sum, n: pack }) : fill(builderTexts[lang].each, { sum }));

/* В середине фразы — со строчной, но «TV» остаётся «TV» */
const inside = (name: string) => (/^.\p{Ll}/u.test(name) ? name[0].toLocaleLowerCase() + name.slice(1) : name);
export const listOf = (ids: ThingId[], lang: Lang): string => ids.map((id) => inside(builderTexts[lang].names[id])).join(', ');

export function refusalText(refusal: Refusal, lang: Lang): string {
	const x = builderTexts[lang];
	if ('full' in refusal) return x.full;
	const names = refusal.base.map((id) => inside(x.names[id]));
	return fill(x.base, { what: new Intl.ListFormat(lang, { type: 'disjunction' }).format(names) });
}
