import { productSlug } from '../catalog/address.ts';
import type { Lang } from '../i18n/index.ts';
import { toast } from '../state/toast.svelte.ts';

/* Адрес магазина: /ru/shop/namuna-qurilish-1. Находится по числу на конце, название —
   для человека. В справочнике тот же магазин записан как «seller-1» */
type Named = { id: number; name: string };

export const shopRef = ({ id, name }: Named): string => [productSlug(name), id].filter(Boolean).join('-');
export const shopPath = (shop: Named, lang: Lang): string => `/${lang}/shop/${shopRef(shop)}`;
export const shopId = (ref: string): number => Number(/(?:^|-)([1-9]\d{0,8})$/.exec(ref)?.[1] ?? 0);

/* С телефона — в мессенджер, с компьютера — ссылка в буфер обмена */
export async function shareLink(url: string, title: string, copied: string): Promise<void> {
	if (typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches) {
		await navigator.share({ title, url }).catch(() => {}); // передумал делиться
		return;
	}
	try {
		await navigator.clipboard.writeText(url);
		toast(copied);
	} catch {
		toast(url); // буфер закрыт настройками браузера: пусть скопируют сами
	}
}
