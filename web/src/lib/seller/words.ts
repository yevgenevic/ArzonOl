import type { Lang } from '../i18n/index.ts';

/* Слова и числа для страниц продавца и магазина */
export type Forms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

export const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (all, key) => String(vars[key] ?? all));

/* «50 кг», «5 м²» не разрываются на две строки */
export const glue = (title: string): string => title.replace(/(\d) (?=\S{1,3}(?:,|\s|$))/g, '$1\u00a0');

/* Форма слова для числа: «1 просмотр», «2 просмотра», «5 просмотров» */
export const form = (forms: Forms, n: number, lang: Lang): string => fill(forms[new Intl.PluralRules(lang).select(n)] ?? forms.other, { n });

/* Заголовок справки нужен и вкладке браузера, а она рисуется раньше самой справки */
export const helpTitle: Record<Lang, string> = { ru: 'Как продавать на ArzonOL', uz: 'ArzonOL’da qanday sotiladi', en: 'How to sell on ArzonOL' };
