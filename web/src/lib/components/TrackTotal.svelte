<script lang="ts">
	import { productPath } from '#lib/catalog/address.ts';
	import { basketTexts } from '#lib/catalog/basket-texts.ts';
	import { isAmount, MAX_AMOUNT } from '#lib/catalog/amounts.ts';
	import type { Line } from '#lib/catalog/basket.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { bestOffer } from '#lib/catalog/prices.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { photoSet } from '#lib/photo.ts';
	import { fill } from '#lib/seller/words.ts';
	import { isPlainClick, productSheet } from '#lib/state/product.svelte.ts';
	import type { Product } from '#lib/types.ts';
	import ShopTotals from './ShopTotals.svelte';
	import '#lib/styles/track-total.css';

	/* «Мои цены»: сколько стоят все отмеченные товары вместе. Сначала ответ, под ним
	   количество каждого; на компьютере они рядом */
	let { lines, onAmount }: { lines: Line[]; onAmount: (id: string, amount: number) => void } = $props();

	const i18n = useI18n();
	const { t, tr, money } = i18n;
	const catalog = useCatalog();
	const x = $derived(basketTexts[i18n.lang]);

	const cheapest = (product: Product) => {
		const offer = bestOffer(product);
		return offer && (catalog.refs.platforms.find((p) => p.id === offer.platform)?.name ?? offer.platform);
	};

	// Пустое поле и ноль — ещё не количество: итог ждёт, а при уходе из поля вернётся прежнее
	function typed(id: string, value: string) {
		const n = /^\d+$/.test(value) ? Number(value) : 0;
		if (isAmount(n)) onAmount(id, n);
	}

	function open(product: Product, e: MouseEvent & { currentTarget: HTMLElement }) {
		if (!isPlainClick(e)) return;
		e.preventDefault();
		productSheet.open(product, i18n.lang, e.currentTarget, e.detail > 0);
	}
</script>

<section class="together" id="together" aria-labelledby="together-title">
	<h3 id="together-title">{x.together}</h3>
	<ShopTotals {lines} heading="h4" />
	<div class="together__list">
		<p>{x.togetherSub}</p>
		<ul>
			{#each lines as { product, amount, sum } (product.id)}
				{@const name = tr(product.title)}
				<li data-product={product.id}>
					<span class="together__thumb"><img src={product.image} srcset={photoSet(product.image)} sizes="60px" alt="" loading="lazy" /></span>
					<a class="together__name" href={productPath(product, i18n.lang)} onclick={(e) => open(product, e)}>{name}</a>
					{#if cheapest(product)}<small class="together__where">{fill(x.cheapest, { shop: cheapest(product) ?? '' })}</small>{/if}
					<div class="together__row">
						{#if sum === null}
							<span class="together__sum is-out">{t('sheet.outOfStock')}</span>
						{:else}
							<span class="together__count">
								<button type="button" aria-label={fill(x.less, { name })} disabled={amount <= 1} onclick={() => onAmount(product.id, amount - 1)}>−</button>
								<input type="text" inputmode="numeric" autocomplete="off" maxlength="3" aria-label={fill(x.amount, { name })} value={amount} oninput={(e) => typed(product.id, e.currentTarget.value)} onblur={(e) => (e.currentTarget.value = String(amount))} />
								<button type="button" aria-label={fill(x.more, { name })} disabled={amount >= MAX_AMOUNT} onclick={() => onAmount(product.id, amount + 1)}>+</button>
							</span>
							<b class="together__sum">{money(sum)}</b>
						{/if}
					</div>
				</li>
			{/each}
		</ul>
	</div>
</section>
