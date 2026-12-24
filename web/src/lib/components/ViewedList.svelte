<script lang="ts">
	import { productPath } from '#lib/catalog/address.ts';
	import { DROP, type ViewedItem } from '#lib/home/viewed.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { photoSet } from '#lib/photo.ts';
	import { isPlainClick, productSheet } from '#lib/state/product.svelte.ts';
	import type { Product } from '#lib/types.ts';
	import Icon from './Icon.svelte';
	import '#lib/styles/viewed.css';

	/* Просмотренные товары: на главной и в кабинете */
	let { items }: { items: ViewedItem[] } = $props();

	const i18n = useI18n();
	const { t, tr, money, formatPriceFrom } = i18n;

	function open(product: Product, e: MouseEvent & { currentTarget: HTMLElement }) {
		if (!isPlainClick(e)) return;
		e.preventDefault();
		productSheet.open(product, i18n.lang, e.currentTarget, e.detail > 0);
	}
</script>

<ul class="viewed__list">
	{#each items as { product, price, drop } (product.id)}
		<li>
			<a class="viewed__item" href={productPath(product, i18n.lang)} data-viewed={product.id} onclick={(e) => open(product, e)}>
				<span class="viewed__photo"><img src={product.image} srcset={photoSet(product.image)} sizes="72px" alt="" /></span>
				<span class="viewed__info">
					<span class="viewed__name">{tr(product.title)}</span>
					<b>{price === null ? t('sheet.outOfStock') : formatPriceFrom(price)}</b>
					{#if drop}
						{@const text = DROP[i18n.lang]}
						{@const full = text.full.replace('{sum}', money(drop))}
						<span class="viewed__drop" title={full}><Icon name="arrow-right" /><span aria-hidden="true">{text.short.replace('{sum}', money(drop))}</span><span class="visually-hidden">{full}</span></span>
					{/if}
				</span>
			</a>
		</li>
	{/each}
</ul>
