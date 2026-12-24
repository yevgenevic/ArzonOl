import { productSlug } from '../catalog/address.ts';
import type { Lang } from '../i18n/index.ts';

/* Адрес магазина: /ru/shop/namuna-qurilish-1. Находится по числу на конце, название —
   для человека. В справочнике тот же магазин записан как «seller-1» */
type Named = { id: number; name: string };

export const shopRef = ({ id, name }: Named): string => [productSlug(name), id].filter(Boolean).join('-');
export const shopPath = (shop: Named, lang: Lang): string => `/${lang}/shop/${shopRef(shop)}`;
export const shopId = (ref: string): number => Number(/(?:^|-)([1-9]\d{0,8})$/.exec(ref)?.[1] ?? 0);
