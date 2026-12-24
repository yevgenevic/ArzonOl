<script lang="ts">
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import RepairPromo from '#lib/components/repair/RepairPromo.svelte';
	import Results from '#lib/components/Results.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const { tr, fill } = useI18n();
	const catalog = useCatalog();

	const category = $derived(catalog.refs.categories.find((c) => c.id === data.categoryId));
	const title = $derived(category ? tr(category.label) : data.categoryId);
	const found = $derived(catalog.products.filter((p) => p.cat === data.categoryId));
</script>

<Seo title={fill('meta.category.title', { name: title })} description={fill('meta.category.description', { name: title })} />

<Results {title} {found} />
{#if data.categoryId === 'qurilish'}<RepairPromo />{/if}
