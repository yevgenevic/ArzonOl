import type { Lang } from '../i18n/index.ts';

/* Нужна только главной, поэтому не в словаре: его грузит каждая страница */
export const MORE_BRANDS: Record<Lang, string> = {
	ru: 'и ещё {n} в каталоге',
	uz: "katalogda yana {n} ta",
	en: 'and {n} more in the catalogue'
};
