<script lang="ts">
	import { constellation } from '#lib/catalog/home.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import CategoryPills from './CategoryPills.svelte';
	import Stars from './Stars.svelte';

	let { category = null }: { category?: string | null } = $props();

	const { t, tr } = useI18n();
	const catalog = useCatalog();
	const orbit = $derived(constellation(catalog.products));
</script>

<section class="hero">
	<div class="hero__stage">
		<!-- Набор выводится дважды: лента движется по кругу без шва. Второй — только для вида -->
		<div class="constellation" id="constellation">
			{#each [false, true] as clone (clone)}
				{#each orbit as { product, kind, w }, index (index)}
					{@const alt = `${product.brand} — ${tr(product.title)}`}
					<button class="orbit orbit--{kind}" type="button" data-open={product.id} style="--w:{w}px;animation-delay:{(-index * 0.9).toFixed(1)}s" tabindex={clone ? -1 : undefined} aria-hidden={clone ? 'true' : undefined}>
						{#if kind === 'bare'}
							<img src={product.image} {alt} loading="lazy" />
						{:else}
							<div class="orbit__media"><img src={product.image} {alt} loading="lazy" /></div>
							<div class="orbit__meta">
								<div class="orbit__brand">{product.brand}</div>
								<div class="orbit__rating"><Stars rating={product.rating} /><span>{product.reviews.toLocaleString('ru-RU')}</span></div>
							</div>
						{/if}
					</button>
				{/each}
			{/each}
		</div>
	</div>

	<div class="page">
		<h1 class="wordmark">
			<span class="wordmark__main">Arzon</span><span class="wordmark__ol"><img src="/assets/img/logo.png" alt="O" class="wordmark__emblem-o" />L</span>
		</h1>
		<p class="hero__tagline">{t('hero.tagline')}</p>

		<CategoryPills active={category} />
	</div>
</section>
