import { getContext, setContext } from 'svelte';
import type { Translator } from './index';

const KEY = Symbol('i18n');

/* Корневой макет отдаёт функцию, а не готовый переводчик: при смене языка
   макет остаётся тем же, меняются только его данные */
export function provideI18n(get: () => Translator): void {
	setContext(KEY, get);
}

/* Переводчик для компонента. Каждый вызов обращается к текущему языку,
   поэтому текст в шаблонах перерисовывается при переключении */
export function useI18n(): Translator {
	const get = getContext<() => Translator>(KEY);
	return {
		get lang() {
			return get().lang;
		},
		t: (key) => get().t(key),
		tr: (field) => get().tr(field),
		plural: (key, n) => get().plural(key, n),
		fill: (key, vars) => get().fill(key, vars),
		money: (amount) => get().money(amount),
		formatPriceFrom: (amount) => get().formatPriceFrom(amount),
		formatSavings: (amount, percent) => get().formatSavings(amount, percent),
		formatDelivery: (days) => get().formatDelivery(days)
	};
}
