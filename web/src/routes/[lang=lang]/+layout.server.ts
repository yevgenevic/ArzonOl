import { getCatalogRefs } from '#lib/server/api.ts';
import type { LayoutServerLoad } from './$types';

/* Справочники нужны каркасу на любой странице; от языка они не зависят */
export const load: LayoutServerLoad = async () => ({ refs: await getCatalogRefs() });
