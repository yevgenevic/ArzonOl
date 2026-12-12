import { goto } from '$app/navigation';
import { page } from '$app/state';
import { productPath } from '#lib/catalog/address.ts';
import type { Lang } from '#lib/i18n/index.ts';
import type { Product } from '#lib/types.ts';

/* Окно товара поверх списка. Окно — запись в истории с адресом товара (shallow):
   «Назад» закрывает его, перезагрузка показывает отдельную страницу товара */
let trigger: HTMLElement | null = null;
let byPointer = false;

export const productSheet = {
	open(product: Product, lang: Lang, from: HTMLElement | null, pointer: boolean) {
		trigger = from;
		byPointer = pointer;
		void goto(productPath(product, lang), { shallow: true, state: { product: product.id } });
	},
	close() {
		if (page.state.product) history.back();
	},
	/* Кто открыл окно — забирается один раз при показе */
	takeTrigger(): { trigger: HTMLElement | null; byPointer: boolean } {
		const out = { trigger, byPointer };
		trigger = null;
		byPointer = false;
		return out;
	}
};

/* Обычный клик левой кнопкой: с Ctrl/Cmd/Shift/Alt или колесом — ссылка в новой вкладке */
export const isPlainClick = (e: MouseEvent) => e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey;
