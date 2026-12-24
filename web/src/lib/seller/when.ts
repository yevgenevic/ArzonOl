import type { Lang } from '../i18n/index.ts';

/* «Обновлено сегодня»: разница в днях по Ташкенту, а не в сутках по 24 часа.
   Сервер отдаёт время в UTC без пояса */
const DAY = 86400000;
const dayOf = (ms: number) => Math.floor((ms + 5 * 3600000) / DAY);
export const parseUtc = (value: string): number => Date.parse(/[TZ]/.test(value) ? value : `${value.replace(' ', 'T')}Z`);
export const daysAgo = (value: string, now = Date.now()): number => Math.max(0, dayOf(now) - dayOf(parseUtc(value)));

const AGO: Record<Lang, (n: number) => string> = {
	ru: (n) => (n === 0 ? 'сегодня' : n === 1 ? 'вчера' : `${n} ${new Intl.PluralRules('ru').select(n) === 'few' ? 'дня' : 'дней'} назад`),
	uz: (n) => (n === 0 ? 'bugun' : n === 1 ? 'kecha' : `${n} kun oldin`),
	en: (n) => (n === 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`)
};
export const ago = (value: string, lang: Lang, now = Date.now()): string => AGO[lang](daysAgo(value, now));

export const phoneText = (phone: string): string => phone.replace(/^\+998(\d\d)(\d{3})(\d\d)(\d\d)$/, '+998 $1 $2-$3-$4');
