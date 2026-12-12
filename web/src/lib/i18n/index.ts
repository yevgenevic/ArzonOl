/* Перевод и форматирование. Поведение перенесено из frontend/assets/js/i18n.js;
   отличие одно: язык не глобальная переменная, а параметр — на сервере
   одновременно рисуются страницы на разных языках. */

export type Lang = 'ru' | 'uz' | 'en';

export const LANGS: readonly { id: Lang; label: string; name: string }[] = [
	{ id: 'ru', label: 'RU', name: 'Русский' },
	{ id: 'uz', label: 'UZ', name: "O'zbekcha" },
	{ id: 'en', label: 'EN', name: 'English' }
];

export const DEFAULT_LANG: Lang = 'ru';

export function isLang(value: unknown): value is Lang {
	return value === 'ru' || value === 'uz' || value === 'en';
}

/* Формы слова для числа — категории Intl.PluralRules */
export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };
export type Dict = Record<string, string | PluralForms>;
export type Localized = Record<Lang, string>;

export interface Translator {
	readonly lang: Lang;
	t(key: string): string;
	tr(field: string | Localized): string;
	plural(key: string, n: number): string;
	fill(key: string, vars: Record<string, string | number>): string;
	money(amount: number): string;
	formatPriceFrom(amount: number): string;
	formatSavings(amount: number, percent: number): string;
	formatDelivery(days: number): string;
}

export function createTranslator(lang: Lang, dict: Dict): Translator {
	const rules = new Intl.PluralRules(lang);

	const t = (key: string): string => {
		const value = dict[key];
		if (value === undefined) return key;
		return typeof value === 'string' ? value : value.other;
	};

	/* «1 отзыв», «2 отзыва», «5 отзывов»; в узбекском форма одна — там строка */
	const plural = (key: string, n: number): string => {
		const forms = dict[key];
		if (forms === undefined) return key;
		if (typeof forms === 'string') return forms;
		return forms[rules.select(n)] ?? forms.other;
	};

	/* Разряды всегда разделяет узкий неразрывный пробел, перед валютой — обычный
	   неразрывный: в разных браузерах ru-RU ставит между разрядами разное */
	const money = (amount: number): string =>
		`${amount.toLocaleString('ru-RU').replace(/[   ]/g, ' ')} ${t('currency')}`;

	return {
		lang,
		t,
		tr: (field) => (typeof field === 'string' ? field : (field[lang] ?? field.ru)),
		plural,
		fill: (key, vars) => t(key).replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name])),
		money,
		/* В узбекском «от» стоит после цены: «8 900 000 so'm dan» */
		formatPriceFrom: (amount) =>
			lang === 'uz' ? `${money(amount)} ${t('price.from')}` : `${t('price.from')} ${money(amount)}`,
		formatSavings: (amount, percent) => `${t('sheet.savingsPrefix')} ${money(amount)} (${percent}%)`,
		formatDelivery: (days) => `${days} ${plural('sheet.days', days)}`
	};
}

/* Каждый язык — отдельный файл: браузер получает только нужный. К словарю
   старой витрины добавляются новые тексты (extra/) — он сам остаётся нетронутым */
const loaders: Record<Lang, () => Promise<{ default: Dict }>[]> = {
	ru: () => [import('./ru'), import('./extra/ru.ts')],
	uz: () => [import('./uz'), import('./extra/uz.ts')],
	en: () => [import('./en'), import('./extra/en.ts')]
};

export async function loadDict(lang: Lang): Promise<Dict> {
	const [base, extra] = await Promise.all(loaders[lang]());
	return { ...extra.default, ...base.default };
}
