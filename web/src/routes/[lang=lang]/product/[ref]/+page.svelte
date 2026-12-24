<script lang="ts">
	import { onMount } from 'svelte';
	import { sendView } from '#lib/analytics.ts';
	import { productPath } from '#lib/catalog/address.ts';
	import { productJsonLd } from '#lib/seo.ts';
	import { page } from '$app/state';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import ProductAbout from '#lib/components/ProductAbout.svelte';
	import ProductView from '#lib/components/ProductView.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import type { PageProps } from './$types';
	import '#lib/styles/product-page.css';

	let { data }: PageProps = $props();

	const i18n = useI18n();
	const { tr, fill, money } = i18n;
	const catalog = useCatalog();

	// Вошедшему — тот же товар с открытыми ценами
	const product = $derived(catalog.products.find((p) => p.id === data.product.id) ?? data.product);
	const name = $derived(tr(product.title));
	const category = $derived(catalog.refs.categories.find((c) => c.id === product.cat));
	const description = $derived(
		product.minPrice == null
			? fill('meta.product.descriptionNoPrice', { brand: product.brand, name })
			: fill('meta.product.description', {
					brand: product.brand,
					name,
					price: money(product.minPrice),
					n: product.offersCount
				})
	);
	onMount(() => void sendView(data.product.id, data.product.minPrice));
</script>

<Seo
	title={fill('meta.product.title', { name })}
	{description}
	image={product.image}
	alternatesFor={(l) => productPath(product, l)}
	jsonLd={productJsonLd(product, { lang: i18n.lang, name, url: page.url.origin + page.url.pathname, origin: page.url.origin, description: data.details ? tr(data.details.description) : '' })}
/>

{#if category}
	<nav class="product-page__crumbs"><a href="/{i18n.lang}/category/{category.id}">{tr(category.label)}</a></nav>
{/if}
<article class="product-page">
	<div class="sheet">
		<ProductView {product} heading="h1" />
	</div>
	<ProductAbout {product} details={data.details} />
</article>
