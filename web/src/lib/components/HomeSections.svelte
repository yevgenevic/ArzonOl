<script lang="ts">
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { bestsellers, homeSections } from '#lib/catalog/home.ts';
	import { DEFAULT_FILTERS, type ViewFilters } from '#lib/catalog/view.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import type { Product } from '#lib/types.ts';
	import Card from './Card.svelte';
	import Icon from './Icon.svelte';
	import Scroller from './Scroller.svelte';

	let { filters = DEFAULT_FILTERS }: { filters?: ViewFilters } = $props();

	const { t, tr, plural } = useI18n();
	const catalog = useCatalog();

	const sections = $derived(homeSections(catalog.products, catalog.refs.categories, filters));
	const best = $derived(bestsellers(catalog.products, filters));
</script>

{#snippet rail(title: string, note: string, items: Product[], ranked: boolean)}
	<section class="section">
		<div class="section__head">
			<h2 class="section__title">{title}</h2>
			<span class="section__chevron"><Icon name="chevron-right" /></span>
			<span class="section__count">{note}</span>
		</div>
		<Scroller watch={items}>
			{#each items as product, i (product.id)}
				<Card {product} rank={ranked ? i + 1 : undefined} />
			{/each}
		</Scroller>
	</section>
{/snippet}

<!-- Ленты по категориям и самые выгодные -->
<div class="sections" id="sections">
	{#each sections as { category, items } (category.id)}
		{@render rail(tr(category.label), `${items.length} ${plural('count', items.length)}`, items, false)}
	{/each}
	{@render rail(t('bestsellers.title'), t('bestsellers.sub'), best, true)}
</div>
