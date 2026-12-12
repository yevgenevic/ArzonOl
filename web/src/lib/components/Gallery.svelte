<script lang="ts">
	import { useI18n } from '#lib/i18n/context.svelte.ts';

	let { images, alt }: { images: string[]; alt: string } = $props();

	const { t, fill } = useI18n();

	// Выбранное фото; при смене списка выбранным становится первое
	let picked = $state<{ images: string[]; src: string } | null>(null);
	const current = $derived(picked && picked.images === images ? picked.src : images[0]);
</script>

<div class="sheet__media">
	<div class="sheet__photo"><img src={current} {alt} /></div>
	<!-- Миниатюры — кнопки: до них доходит Tab, диктор слышит «Фото 2, нажата» -->
	<div class="sheet__thumbs" role="group" aria-label={t('sheet.photos')}>
		{#each images as src, i (i)}
			<button
				class="sheet__thumb"
				type="button"
				aria-pressed={src === current}
				aria-label={fill('sheet.photo', { n: i + 1 })}
				onclick={() => (picked = { images, src })}
			>
				<img {src} alt="" loading="lazy" />
			</button>
		{/each}
	</div>
</div>
