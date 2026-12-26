<script lang="ts">
	import { page } from '$app/state';
	import { constellation } from '#lib/catalog/home.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import CategoryPills from './CategoryPills.svelte';
	import ListSearch from './ListSearch.svelte';
	import SearchBox from './SearchBox.svelte';
	import Snow from './Snow.svelte';
	import Stars from './Stars.svelte';
	import { productSheet } from '#lib/state/product.svelte.ts';
	import { lowestPrice } from '#lib/catalog/prices.ts';
	import { photoSet } from '#lib/photo.ts';

	const i18n = useI18n();
	const { t, tr } = i18n;
	const catalog = useCatalog();
	const orbit = $derived(constellation(catalog.products));
	// Открытая категория — из адреса: блок общий для главной, категории и поиска
	const category = $derived(page.route.id?.endsWith('/category/[id]') ? (page.params.id ?? null) : null);
	/* На главной шапка — витрина: слева поиск, справа полка с товарами. На категории,
	   поиске и «Моих ценах» она сжимается в строку, чтобы список был на первом экране */
	const home = $derived(page.route.id === '/[lang=lang]/(catalog)');
	// Зимой главная в снегу: признак приходит только с её данными
	const snow = $derived(home && page.data.snow === true);
	/* Цена на полке — та же, что гость видит на карточке: самая низкая, без магазина.
	   Разряды — неразрывным пробелом, «от» в узбекском после суммы */
	function priceLine(price: number) {
		const digits = price.toLocaleString('ru-RU').replace(/\s/g, '\u00a0');
		const sum = `${digits}\u00a0${t('currency')}`;
		return i18n.lang === 'uz' ? `${sum} ${t('price.from')}` : `${t('price.from')} ${sum}`;
	}
</script>

<section class={['hero', home ? 'hero--home' : 'hero--compact', snow && 'hero--snow']}>
	{#if snow}<Snow />{/if}
	<div class="page hero__grid">
		<div class="hero__copy">
			<h1 class="wordmark">
				<span class="wordmark__main">Arzon</span><span class="wordmark__ol"><img src="/logo-turquoise.webp" alt="O" class="wordmark__emblem-o" />L</span>
			</h1>
			<p class="hero__tagline">{t('hero.tagline')}</p>

			<SearchBox variant="hero"><ListSearch /></SearchBox>

			<CategoryPills active={category} />
		</div>

		{#if home}
			<div class="hero__stage">
				<!-- Набор выводится дважды: лента движется по кругу без шва. Второй — только для вида -->
				<div class="constellation" id="constellation">
					{#each [false, true] as clone (clone)}
						{#each orbit as { product, kind, w }, index (index)}
							{@const alt = `${product.brand} — ${tr(product.title)}`}
							<button class="orbit orbit--{kind}" type="button" data-open={product.id} style="--w:{w}px;animation-delay:{(-index * 0.9).toFixed(1)}s" tabindex={clone ? -1 : undefined} aria-hidden={clone ? 'true' : undefined} onclick={(e) => productSheet.open(product, i18n.lang, e.currentTarget, e.detail > 0)}>
								{#if kind === 'bare'}
									<img src={product.image} srcset={photoSet(product.image)} sizes="240px" {alt} loading="lazy" />
								{:else}
									{@const price = lowestPrice(product)}
									<div class="orbit__media"><img src={product.image} srcset={photoSet(product.image)} sizes="240px" {alt} loading="lazy" /></div>
									<div class="orbit__meta">
										<div class="orbit__brand">{product.brand}</div>
										{#if price !== null}<div class="orbit__price">{priceLine(price)}</div>{/if}
										<div class="orbit__rating"><Stars rating={product.rating} /><span>{product.reviews.toLocaleString('ru-RU')}</span></div>
									</div>
								{/if}
							</button>
						{/each}
					{/each}
				</div>
			</div>
		{/if}
	</div>
</section>
