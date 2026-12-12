import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/* Запрос — первый параметр q. Пустой запрос — это главная, а не «ничего не нашлось» */
export const load: PageLoad = ({ params, url }) => {
	const query = (url.searchParams.get('q') ?? '').trim();
	if (!query) redirect(307, `/${params.lang}`);
	return { query };
};
