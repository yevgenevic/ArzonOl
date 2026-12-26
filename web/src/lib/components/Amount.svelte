<script lang="ts">
	import { isAmount, MAX_AMOUNT } from '#lib/catalog/amounts.ts';
	import { basketTexts } from '#lib/catalog/basket-texts.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { fill } from '#lib/seller/words.ts';

	/* Сколько штук: кнопки и поле. «Мои цены» и поиск по списку, вид — в track-total.css */
	let { name, amount, onAmount }: { name: string; amount: number; onAmount: (amount: number) => void } = $props();

	const i18n = useI18n();
	const x = $derived(basketTexts[i18n.lang]);

	// Пустое поле и ноль — ещё не количество: итог ждёт, а при уходе из поля вернётся прежнее
	function typed(value: string) {
		const n = /^\d+$/.test(value) ? Number(value) : 0;
		if (isAmount(n)) onAmount(n);
	}
</script>

<span class="together__count">
	<button type="button" aria-label={fill(x.less, { name })} disabled={amount <= 1} onclick={() => onAmount(amount - 1)}>−</button>
	<input type="text" inputmode="numeric" autocomplete="off" maxlength="3" aria-label={fill(x.amount, { name })} value={amount} oninput={(e) => typed(e.currentTarget.value)} onblur={(e) => (e.currentTarget.value = String(amount))} />
	<button type="button" aria-label={fill(x.more, { name })} disabled={amount >= MAX_AMOUNT} onclick={() => onAmount(amount + 1)}>+</button>
</span>
