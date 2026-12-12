<script lang="ts">
	import type { Snippet } from 'svelte';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import Icon from './Icon.svelte';

	/* Лента с прокруткой стрелками — railHTML и initScroller старой витрины.
	   watch — то, от чего зависит содержимое: при его смене стрелки пересчитываются */
	let { children, watch }: { children: Snippet; watch?: unknown } = $props();

	const { t } = useI18n();
	let track = $state<HTMLElement>();
	let atStart = $state(true);
	let atEnd = $state(false);

	function sync() {
		if (!track) return;
		const max = track.scrollWidth - track.clientWidth - 1;
		atStart = track.scrollLeft <= 0;
		atEnd = track.scrollLeft >= max;
	}

	function scroll(direction: number) {
		if (!track) return;
		const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
		track.scrollBy({ left: direction * track.clientWidth * 0.8, behavior: calm ? 'auto' : 'smooth' });
	}

	$effect(() => {
		void watch;
		sync();
		window.addEventListener('resize', sync);
		return () => window.removeEventListener('resize', sync);
	});
</script>

<div class="scroller">
	<button class="scroller__arrow scroller__arrow--prev" type="button" data-scroll="-1" aria-label={t('scroller.prev')} disabled={atStart} onclick={() => scroll(-1)}><Icon name="chevron-left" /></button>
	<div class="scroller__track" bind:this={track} onscroll={sync}>{@render children()}</div>
	<button class="scroller__arrow scroller__arrow--next" type="button" data-scroll="1" aria-label={t('scroller.next')} disabled={atEnd} onclick={() => scroll(1)}><Icon name="chevron-right" /></button>
</div>
