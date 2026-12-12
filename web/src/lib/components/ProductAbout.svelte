<script lang="ts">
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import type { Product, ProductDetails } from '#lib/types.ts';
	import Card from './Card.svelte';
	import Scroller from './Scroller.svelte';

	/* Под окном товара на его странице: описание, характеристики и похожие
	   товары. Цен в описании нет, похожие — обычные карточки со своим гейтом */
	let { product, details }: { product: Product; details: ProductDetails | null } = $props();

	const { t, tr } = useI18n();
	const catalog = useCatalog();

	const text = $derived(details ? tr(details.description) : '');
	const specs = $derived(details?.specs ?? []);
	// Та же категория, сначала с лучшей оценкой
	const similar = $derived(
		catalog.products
			.filter((p) => p.cat === product.cat && p.id !== product.id)
			.sort((a, b) => b.rating - a.rating || b.reviews - a.reviews)
			.slice(0, 8)
	);
</script>

{#if text || specs.length}
	<section class="product-about" aria-labelledby="product-about-title">
		{#if text}
			<div class="product-about__text">
				<h2 class="product-about__title" id="product-about-title">{t('product.about')}</h2>
				<p>{text}</p>
			</div>
		{/if}
		{#if specs.length}
			<div class="product-about__specs">
				<h2 class="product-about__title" id={text ? undefined : 'product-about-title'}>{t('product.specs')}</h2>
				<dl class="specs">
					{#each specs as spec, i (i)}
						<div class="specs__row">
							<dt>{tr(spec.label)}</dt>
							<dd>{tr(spec.value)}</dd>
						</div>
					{/each}
				</dl>
			</div>
		{/if}
	</section>
{/if}

{#if similar.length}
	<section class="section product-similar">
		<div class="section__head">
			<h2 class="section__title">{t('product.similar')}</h2>
		</div>
		<Scroller watch={similar}>
			{#each similar as item (item.id)}
				<Card product={item} />
			{/each}
		</Scroller>
	</section>
{/if}
