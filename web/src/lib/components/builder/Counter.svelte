<script lang="ts">
	import type { Builder } from '#lib/builder/builder.svelte.ts';
	import type { ThingId } from '#lib/builder/things.ts';
	import { refusalText } from '#lib/builder/words.ts';
	import { basketTexts } from '#lib/catalog/basket-texts.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { fill } from '#lib/seller/words.ts';
	import { toast } from '#lib/state/toast.svelte.ts';

	/* Сколько штук: в списке и в карточке вещи. Нажатие сразу видно в комнате.
	   product — какого товара: на одном месте их может быть два */
	let { builder, id, product, name, count }: { builder: Builder; id: ThingId; product: string; name: string; count: number } = $props();

	const i18n = useI18n();
	const words = $derived(basketTexts[i18n.lang]);

	function set(n: number) {
		const refusal = builder.count(id, n, product);
		if (refusal) toast(refusalText(refusal, i18n.lang));
	}
</script>

<div class="counter" role="group" aria-label={fill(words.amount, { name })}>
	<button type="button" aria-label={fill(words.less, { name })} onclick={() => set(count - 1)}>−</button>
	<output>{count}</output>
	<button type="button" aria-label={fill(words.more, { name })} onclick={() => set(count + 1)}>+</button>
</div>
