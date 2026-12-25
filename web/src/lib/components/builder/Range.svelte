<script lang="ts">
	import { basketTexts } from '#lib/catalog/basket-texts.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { fill } from '#lib/seller/words.ts';

	/* Число с ползунком и кнопками: ползунок — быстро, кнопки — точно */
	let { id, label, value, min, max, step = 1, text = String, onchange }: { id: string; label: string; value: number; min: number; max: number; step?: number; text?: (n: number) => string; onchange: (n: number) => void } = $props();

	const i18n = useI18n();
	const words = $derived(basketTexts[i18n.lang]);
	const set = (n: number) => {
		const next = Math.round(Math.min(max, Math.max(min, n)) * 10) / 10;
		if (next !== value) onchange(next);
	};
</script>

<div class="range">
	<label for="build-{id}">{label}</label>
	<output for="build-{id}">{text(value)}</output>
	<button type="button" aria-label={fill(words.less, { name: label })} disabled={value <= min} onclick={() => set(value - step)}>−</button>
	<input id="build-{id}" type="range" {min} {max} {step} {value} style="--p:{(value - min) / (max - min || 1)}" aria-valuetext={text(value)} oninput={(e) => set(e.currentTarget.valueAsNumber)} />
	<button type="button" aria-label={fill(words.more, { name: label })} disabled={value >= max} onclick={() => set(value + step)}>+</button>
</div>
