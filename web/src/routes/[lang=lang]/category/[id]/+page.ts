import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/* Категории берутся из справочника: неизвестный id — это 404, а не пустой список */
export const load: PageLoad = async ({ params, parent }) => {
	const { refs } = await parent();
	if (!refs.categories.some((c) => c.id === params.id)) error(404, 'not-found');
	return { categoryId: params.id };
};
