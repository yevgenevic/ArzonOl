<script lang="ts">
	import type { Snippet } from 'svelte';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { photoSet } from '#lib/photo.ts';

	/* children — то, что в старой разметке лежит в этой же колонке под миниатюрами (график цен) */
	let { images, alt, children }: { images: string[]; alt: string; children?: Snippet } = $props();

	const { t, fill } = useI18n();

	// $state.raw: иначе массив в состоянии станет прокси и не совпадёт с images
	// Выбранное фото — по номеру: одинаковые адреса не должны «нажиматься» вместе.
	// При смене списка выбранным снова становится первое
	let picked = $state.raw<{ images: string[]; index: number } | null>(null);
	const index = $derived(picked && picked.images === images ? picked.index : 0);
	const current = $derived(images[index]);
</script>

<div class="sheet__media">
	<div class="sheet__photo"><img src={current} srcset={photoSet(current)} sizes="(max-width: 768px) 92vw, 552px" {alt} fetchpriority="high" /></div>
	<!-- Миниатюры — кнопки: до них доходит Tab, диктор слышит «Фото 2, нажата» -->
	<div class="sheet__thumbs" role="group" aria-label={t('sheet.photos')}>
		{#each images as src, i (i)}
			<button
				class="sheet__thumb"
				type="button"
				aria-pressed={i === index}
				aria-label={fill('sheet.photo', { n: i + 1 })}
				onclick={() => (picked = { images, index: i })}
			>
				<img {src} srcset={photoSet(src)} sizes="(max-width: 768px) 72px, 108px" alt="" loading="lazy" />
			</button>
		{/each}
	</div>
	{@render children?.()}
</div>
