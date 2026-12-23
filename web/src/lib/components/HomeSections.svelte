<script lang="ts">
	import type { Snippet } from 'svelte';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { homeSections } from '#lib/catalog/home.ts';
	import { DEFAULT_FILTERS, type ViewFilters } from '#lib/catalog/view.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import type { Product } from '#lib/types.ts';
	import Card from './Card.svelte';
	import Scroller from './Scroller.svelte';

	/* between — блок после первой ленты, чтобы три ленты не шли подряд */
	let { filters = DEFAULT_FILTERS, between }: { filters?: ViewFilters; between?: Snippet } = $props();

	const { t, tr, plural } = useI18n();
	const catalog = useCatalog();

	const sections = $derived(homeSections(catalog.products, catalog.refs.categories, filters));
</script>

{#snippet rail(title: string, note: string, items: Product[])}
	<section class="section">
		<div class="section__head">
			<h2 class="section__title">{title}</h2>
			<span class="section__count">{note}</span>
		</div>
		<Scroller watch={items}>
			{#each items as product (product.id)}
				<Card {product} />
			{/each}
		</Scroller>
	</section>
{/snippet}

<!-- Ленты по категориям. «Популярные» убраны: в демо-каталоге они повторяли
     ленту стройматериалов, а настоящей популярности пока нет -->
<div class="sections" id="sections">
	{#each sections as { category, items }, i (category.id)}
		{@render rail(tr(category.label), `${items.length} ${plural('count', items.length)}`, items)}
		{#if i === 0}{@render between?.()}{/if}
	{/each}
</div>
