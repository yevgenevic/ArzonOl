<script lang="ts">
	import ControlsBar from '#lib/components/ControlsBar.svelte';
	import Hero from '#lib/components/Hero.svelte';
	import Notifications from '#lib/components/Notifications.svelte';
	import Partners from '#lib/components/Partners.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<!-- Общая рамка главной, категории и поиска. Как в старой витрине, шапка с
     поиском и панель фильтров не перерисовываются при переходах: поле поиска
     сохраняет фокус, лента над заголовком не начинает движение заново -->
<Hero />

<div class="page">
	<ControlsBar />
	<Notifications />
	{@render children()}
</div>

<Partners />
