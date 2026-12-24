<script lang="ts">
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import { sendView } from '#lib/analytics.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { createOverlay } from '#lib/overlay.svelte.ts';
	import { productSheet } from '#lib/state/product.svelte.ts';
	import type { Product } from '#lib/types.ts';
	import ProductView from './ProductView.svelte';

	/* Окно товара — #overlay из frontend/index.html. Показ и уход следуют за
	   page.state.product: окно — запись в истории браузера */
	const catalog = useCatalog();
	const overlay = createOverlay({ lockScroll: true, onEscape: productSheet.close });

	let node = $state<HTMLElement>();
	let sheet = $state<HTMLElement>();
	let backdrop = $state<HTMLElement>();

	// Последний показанный товар: при уходе окна содержимое не пропадает
	let shown = $state<Product>();

	const wanted = $derived(page.state.product ? catalog.products.find((p) => p.id === page.state.product) : undefined);

	/* Смахивание шторки вниз на телефоне. Нужно только открытому окну, поэтому код приходит
	   с первым открытием. Не пришёл (сбой сети) — окно закрывают кнопка, фон и «назад» */
	let drag = $state.raw<typeof import('#lib/sheet-drag.ts')>();
	$effect(() => {
		if (wanted && !drag) import('#lib/sheet-drag.ts').then((m) => (drag = m), () => {});
	});
	$effect(() => {
		if (drag && node && sheet && backdrop) return drag.installSheetDrag({ overlay: node, sheet, backdrop, onClose: productSheet.close });
	});

	$effect(() => {
		if (!node) return;
		overlay.attach(node);
		const product = wanted;
		untrack(() => update(product));
	});

	function update(product: Product | undefined) {
		if (product) {
			// Тот же товар снова, пока окно ещё уходит (Esc и сразу клик по карточке):
			// окно разворачивается обратно, а не остаётся закрытым при адресе товара
			const reopen = shown?.id !== product.id || !overlay.active;
			shown = product;
			if (reopen) {
				if (sheet && backdrop) drag?.clearSheetDrag(sheet, backdrop);
				const { trigger, byPointer } = productSheet.takeTrigger();
				overlay.show(trigger, byPointer);
				void sendView(product.id, product.minPrice);
			}
		} else {
			overlay.hide();
		}
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (клавиатура: Esc закрывает окно в overlay.svelte.ts) -->
<div class="overlay" id="overlay" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabindex="-1" hidden bind:this={node} onclick={(e) => e.target === node && productSheet.close()}>
	<!-- Затемнение и грэббер нужны шторке на телефоне; на десктопе скрыты -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="sheet-backdrop" id="sheet-backdrop" data-close-sheet aria-hidden="true" bind:this={backdrop} onclick={productSheet.close}></div>
	<div class="sheet" id="sheet" bind:this={sheet}>
		{#if shown}
			{#key shown.id}
				<ProductView product={shown} heading="h2" onClose={productSheet.close} />
			{/key}
		{/if}
	</div>
</div>
