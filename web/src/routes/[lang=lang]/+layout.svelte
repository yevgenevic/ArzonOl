<script lang="ts">
	import Footer from '#lib/components/Footer.svelte';
	import IconSprite from '#lib/components/IconSprite.svelte';
	import Rail from '#lib/components/Rail.svelte';
	import TopNav from '#lib/components/TopNav.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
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
