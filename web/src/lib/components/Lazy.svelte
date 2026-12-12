<script lang="ts" generics="P extends Record<string, unknown>">
	import type { Component } from 'svelte';

	/* Компонент, который гостю на первом экране не нужен (окна входа, сравнения,
	   AI): код грузится, когда when впервые становится истиной, и дальше остаётся
	   на странице — окну нужен его уход с анимацией */
	let { load, when, props }: { load: () => Promise<{ default: Component<P> }>; when: boolean; props?: P } = $props();

	let Loaded = $state.raw<Component<P> | null>(null);
	let started = false;

	$effect(() => {
		if (!when || started) return;
		started = true;
		load().then(
			(m) => (Loaded = m.default),
			() => (started = false) // сбой сети: следующая попытка — при следующем открытии
		);
	});
</script>

{#if Loaded}<Loaded {...(props ?? ({} as P))} />{/if}
