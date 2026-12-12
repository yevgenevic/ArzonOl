<script lang="ts">
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import ControlsBar from '#lib/components/ControlsBar.svelte';
	import Hero from '#lib/components/Hero.svelte';
	import Partners from '#lib/components/Partners.svelte';
	import Results from '#lib/components/Results.svelte';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const { tr } = useI18n();
	const catalog = useCatalog();

	const category = $derived(catalog.refs.categories.find((c) => c.id === data.categoryId));
	const title = $derived(category ? tr(category.label) : data.categoryId);
	const found = $derived(catalog.products.filter((p) => p.cat === data.categoryId));
</script>

<svelte:head><title>ArzonOL</title></svelte:head>

<Hero category={data.categoryId} />

<div class="page">
	<ControlsBar />
	<Results {title} {found} />
</div>

<Partners />
