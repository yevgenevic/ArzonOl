<script lang="ts">
	import { onMount } from 'svelte';
	import CookieBanner from '#lib/components/CookieBanner.svelte';
	import Footer from '#lib/components/Footer.svelte';
	import IconSprite from '#lib/components/IconSprite.svelte';
	import Rail from '#lib/components/Rail.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import TopNav from '#lib/components/TopNav.svelte';
	import { region } from '#lib/state/region.svelte.ts';
	import { theme } from '#lib/state/theme.svelte.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	// Сохранённые настройки читаются только в браузере: сервер рисует значения по умолчанию
	onMount(() => {
		theme.init();
		region.init();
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
