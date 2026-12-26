<script lang="ts">
	import { page } from '$app/state';
	import ControlsBar from '#lib/components/ControlsBar.svelte';
	import Hero from '#lib/components/Hero.svelte';
	import Lazy from '#lib/components/Lazy.svelte';
	import Partners from '#lib/components/Partners.svelte';
	import { session } from '#lib/state/session.svelte.ts';
	import type { LayoutProps } from './$types';
	import '#lib/styles/catalog.css';

	let { children }: LayoutProps = $props();

	const home = $derived(page.route.id === '/[lang=lang]/(catalog)');
	// Список из файла идёт в своём порядке: сортировать и фильтровать там нечего
	const list = $derived(page.route.id === '/[lang=lang]/(catalog)/list');
</script>

<!-- Общая рамка главной, категории и поиска. Шапка с поиском не
     перерисовывается при переходах: поле поиска сохраняет фокус, лента над
     заголовком не начинает движение заново -->
<Hero />

<div class="page">
	<!-- На главной панель стоит ниже, у лент: её рисует сама страница -->
	{#if !home && !list}<ControlsBar />{/if}
	<!-- Уведомления бывают только у вошедших: гостю их код не грузится -->
	<Lazy load={() => import('#lib/components/Notifications.svelte')} when={session.notifications.length > 0} />
	{@render children()}
</div>

<Partners />
