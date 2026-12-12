<script lang="ts">
	import { onMount } from 'svelte';
	import CookieBanner from '#lib/components/CookieBanner.svelte';
	import Footer from '#lib/components/Footer.svelte';
	import IconSprite from '#lib/components/IconSprite.svelte';
	import Rail from '#lib/components/Rail.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import TopNav from '#lib/components/TopNav.svelte';
	import { provideCatalog } from '#lib/catalog/context.svelte.ts';
	import { filters } from '#lib/state/filters.svelte.ts';
	import { region } from '#lib/state/region.svelte.ts';
	import { theme } from '#lib/state/theme.svelte.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	provideCatalog(() => ({ refs: data.refs, products: data.products, unlocked: false }));

	// Сохранённые настройки читаются только в браузере: сервер рисует значения по умолчанию
	onMount(() => {
		theme.init();
		region.init();
		filters.init();
	});
</script>

<!-- Порядок блоков — как в frontend/index.html: стили рассчитаны на него -->
<IconSprite />
<TopNav refs={data.refs} />

<div class="shell">
	<Rail />
	<main class="content">
		{@render children()}
		<Footer />
	</main>
</div>

<CookieBanner />
<Toast />
