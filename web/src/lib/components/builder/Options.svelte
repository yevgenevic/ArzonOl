<script lang="ts">
	import { tick } from 'svelte';
	import type { Builder } from '#lib/builder/builder.svelte.ts';
	import type { Refusal, Slot } from '#lib/builder/plan.ts';
	import { builderTexts } from '#lib/builder/texts.ts';
	import { isThing } from '#lib/builder/things.ts';
	import { priceFor, refusalText } from '#lib/builder/words.ts';
	import { productPath } from '#lib/catalog/address.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { photoSet } from '#lib/photo.ts';
	import { fill, glue } from '#lib/seller/words.ts';
	import { isPlainClick, productSheet } from '#lib/state/product.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';
	import type { Product } from '#lib/types.ts';

	/* Чем ещё занять это место: заменить всё или поставить рядом. Материалы только заменяют:
	   сколько их нужно, считает комната. Выбирать не из чего — блока нет */
	let { builder, slot }: { builder: Builder; slot: Slot } = $props();

	const i18n = useI18n();
	const { tr, money } = i18n;
	const x = $derived(builderTexts[i18n.lang]);
	const options = $derived(builder.options(slot));
	const place = $derived(isThing(slot) ? slot : null);

	let list = $state<HTMLElement>();
	async function act(refusal: Refusal | null) {
		if (refusal) return toast(refusalText(refusal, i18n.lang));
		// Строка ушла к выбранным вместе с нажатой кнопкой: клавиатура остаётся рядом
		const near = list?.closest<HTMLElement>('[data-place]');
		await tick();
		if (!document.activeElement || document.activeElement === document.body) near?.focus({ preventScroll: true });
	}
	function open(product: Product, e: MouseEvent & { currentTarget: HTMLElement }) {
		if (!isPlainClick(e)) return;
		e.preventDefault();
		productSheet.open(product, i18n.lang, e.currentTarget, e.detail > 0);
	}
</script>

{#if options.length}
	<div class="options" bind:this={list}>
		<p class="options__title">{x.other}</p>
		<ul class="picks">
			{#each options as { product, price, pack } (product.id)}
				{@const name = tr(product.title)}
				<li class="pick" data-option={product.id}>
					<a class="stage__photo" href={productPath(product, i18n.lang)} tabindex="-1" aria-hidden="true" onclick={(e) => open(product, e)}><img src={product.image} srcset={photoSet(product.image)} sizes="64px" alt="" loading="lazy" /></a>
					<p class="stage__name"><a href={productPath(product, i18n.lang)} onclick={(e) => open(product, e)}>{glue(name)}</a><small>{priceFor(money(price), pack, i18n.lang)}</small></p>
					<div class="pick__do">
						<button class="pick__swap" type="button" aria-label={fill(x.swapTo, { name })} onclick={() => act(builder.swap(slot, product.id))}>{x.swap}</button>
						{#if place}<button class="pick__add" type="button" aria-label={fill(x.beside, { name })} title={fill(x.beside, { name })} onclick={() => act(builder.count(place, 1, product.id))}>+</button>{/if}
					</div>
				</li>
			{/each}
		</ul>
	</div>
{/if}
