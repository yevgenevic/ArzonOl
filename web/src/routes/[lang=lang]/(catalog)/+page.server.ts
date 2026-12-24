import { isWinter } from '#lib/season.ts';
import { getShowcase } from '#lib/server/api.ts';
import type { PageServerLoad } from './$types';

/* snow — зимнее оформление шапки. Решает сервер: у посетителя часы могут врать */
export const load: PageServerLoad = async () => ({ showcase: await getShowcase(), snow: isWinter(new Date()) });
