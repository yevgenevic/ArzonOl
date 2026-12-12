<script lang="ts">
	import ControlsBar from '#lib/components/ControlsBar.svelte';
	import Hero from '#lib/components/Hero.svelte';
	import Lazy from '#lib/components/Lazy.svelte';
	import Partners from '#lib/components/Partners.svelte';
	import { session } from '#lib/state/session.svelte.ts';
	import type { LayoutProps } from './$types';
	import '#lib/styles/catalog.css';

	let { children }: LayoutProps = $props();
</script>

<!-- Общая рамка главной, категории и поиска. Как в старой витрине, шапка с
     поиском и панель фильтров не перерисовываются при переходах: поле поиска
     сохраняет фокус, лента над заголовком не начинает движение заново -->
<Hero />

<div class="page">
	<ControlsBar />
	<!-- Уведомления бывают только у вошедших: гостю их код не грузится -->
	<Lazy load={() => import('#lib/components/Notifications.svelte')} when={session.notifications.length > 0} />
	{@render children()}
</div>

<Partners />
