<script lang="ts">
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { createSearch } from '#lib/catalog/search.ts';
	import { truncateMiddle } from '#lib/catalog/view.ts';
	import Results from '#lib/components/Results.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const { fill } = useI18n();
	const catalog = useCatalog();
	const engine = $derived(createSearch(catalog.products, catalog.refs.categories));

	/* Как в старой витрине: найденное идёт в порядке выбранной сортировки.
	   Вставленная ссылка в заголовке растягивала бы страницу вбок — режем посередине;
	   полный текст остаётся в поле поиска и в подсказке заголовка */
	const found = $derived(catalog.products.filter((p) => engine.match(p, data.query.toLowerCase())));
	const title = $derived(`«${truncateMiddle(data.query, 40)}»`);
	const fullTitle = $derived(`«${data.query}»`);
</script>

<!-- Результаты поиска в выдаче не нужны никогда -->
<Seo title={fill('meta.search.title', { q: data.query })} noindex />

<Results {title} {fullTitle} {found} />
