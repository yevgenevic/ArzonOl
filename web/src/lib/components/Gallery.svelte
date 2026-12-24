<script lang="ts">
	import { onMount, untrack, type Snippet } from 'svelte';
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

	/* Телефон: все фото стоят лентой и листаются пальцем, миниатюры становятся точками.
	   На компьютере и пока страница не ожила — одно фото, как и было */
	let phone = $state(false);
	let strip = $state<HTMLElement>();
	let width = $state(0);
	// Между фото в ленте просвет 8px (phone.css)
	const step = $derived(width + 8);
	onMount(() => {
		const query = matchMedia('(max-width: 768px)');
		const update = () => (phone = query.matches);
		update();
		query.addEventListener('change', update);
		return () => query.removeEventListener('change', update);
	});

	// Другой товар или поворот телефона: лента встаёт на выбранное фото
	$effect(() => {
		void images;
		if (phone && strip) strip.scrollLeft = untrack(() => index) * step;
	});

	function scrolled() {
		const i = Math.round(strip!.scrollLeft / step);
		if (phone && i !== index) picked = { images, index: i };
	}

	function show(i: number) {
		if (phone) strip!.scrollTo({ left: i * step, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
		else picked = { images, index: i };
	}
</script>

<div class="sheet__media">
	<div class="sheet__strip" bind:this={strip} bind:clientWidth={width} onscroll={scrolled}>
		<!-- Следующее фото грузим заранее: Safari начинал только при показе, и кадр был пустым -->
		{#each phone ? images : [current] as src, i (i)}
			<div class="sheet__photo"><img {src} srcset={photoSet(src)} sizes="(max-width: 768px) 94vw, 552px" alt={i ? '' : alt} fetchpriority={i ? undefined : 'high'} loading={i > index + 1 ? 'lazy' : undefined} /></div>
		{/each}
	</div>
	<!-- Миниатюры — кнопки: до них доходит Tab, диктор слышит «Фото 2, нажата» -->
	<div class="sheet__thumbs" role="group" aria-label={t('sheet.photos')}>
		{#each images as src, i (i)}
			<button
				class="sheet__thumb"
				type="button"
				aria-pressed={i === index}
				aria-label={fill('sheet.photo', { n: i + 1 })}
				onclick={() => show(i)}
			>
				<img {src} srcset={photoSet(src)} sizes="(max-width: 768px) 72px, 108px" alt="" loading="lazy" />
			</button>
		{/each}
	</div>
	{@render children?.()}
</div>
