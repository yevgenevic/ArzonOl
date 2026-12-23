import { getShowcase } from '#lib/server/api.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({ showcase: await getShowcase() });
