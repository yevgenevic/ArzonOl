<script lang="ts">
	import { productPath } from '#lib/catalog/address.ts';
	import { tagView } from '#lib/catalog/card.ts';
	import { isPlainClick, productSheet } from '#lib/state/product.svelte.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import type { Product } from '#lib/types.ts';
	import Icon from './Icon.svelte';
	import Stars from './Stars.svelte';

	let { product, rank }: { product: Product; rank?: number } = $props();

	const i18n = useI18n();
	const { t, tr, fill } = i18n;
	const catalog = useCatalog();

	const view = $derived(tagView(product, catalog.refs.platforms));
	const title = $derived(tr(product.title));
	// Разряды — неразрывным пробелом; --len ужимает шрифт под длинную сумму
	const digits = $derived(view.price === null ? '' : view.price.toLocaleString('ru-RU').replace(/\s/g, ' '));

	function open(e: MouseEvent & { currentTarget: HTMLElement }) {
		if (!isPlainClick(e)) return;
		e.preventDefault();
		productSheet.open(product, i18n.lang, e.currentTarget, e.detail > 0);
	}
</script>

<!-- Разметка — cardHTML и tagHTML старой витрины. Открытие товара — ссылка: обычный
     клик открывает окно, Ctrl/Cmd/колесо — страницу товара в новой вкладке -->
<div class="card" data-id={product.id}>
	{#if rank}<span class="card__rank" aria-hidden="true">{rank}</span>{/if}
	<button class="fav" type="button" data-fav={product.id} aria-label={t('sheet.trackPrice')} aria-pressed="false"><Icon name="heart" /></button>
	<a class="card__open" href={productPath(product, i18n.lang)} data-open={product.id} onclick={open}>
		<div class="card__media"><img src={product.image} alt="{product.brand} — {title}" loading="lazy" /></div>
		<div class="card__body">
			<div class="card__meta">
				<span class="card__brand">{product.brand}</span>
				<span class="card__rating"><Stars rating={product.rating} /><span>{product.reviews.toLocaleString('ru-RU')}</span></span>
			</div>
			<div class="card__title">{title}</div>
		</div>
		{#if view.price === null}
			<div class="tag tag--locked"><div class="tag__lock">{t('sheet.outOfStock')}</div></div>
		{:else}
			<!-- Гость видит самую низкую цену; у кого она — узнает после входа.
			     В узбекском «от» стоит после суммы -->
			<div class="tag tag--guest">
				<div class="tag__price">{#if i18n.lang !== 'uz'}<span class="tag__unit">{t('price.from')}</span>{/if}<span class="tag__num" style="--len:{digits.length}">{digits}</span><span class="tag__unit">{t('currency')}</span>{#if i18n.lang === 'uz'}<span class="tag__unit">{t('price.from')}</span>{/if}</div>
				<div class="tag__avail" aria-hidden="true">{#each view.shops as shop (shop.id)}<span class={['tag__shop', shop.out && 'is-out']} style="--shop:{shop.color}" title={shop.name}>{shop.letter}</span>{/each}</div>
				<div class="tag__legend"><span>{fill('tag.inStock', { n: view.inStock, m: view.total })}</span></div>
			</div>
		{/if}
	</a>
</div>
