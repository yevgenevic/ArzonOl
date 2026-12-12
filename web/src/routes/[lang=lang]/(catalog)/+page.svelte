<script lang="ts">
	import CatsGrid from '#lib/components/CatsGrid.svelte';
	import HomeSections from '#lib/components/HomeSections.svelte';
	import { filters } from '#lib/state/filters.svelte.ts';
</script>

<svelte:head><title>ArzonOL</title></svelte:head>

<CatsGrid />
<HomeSections filters={filters.value} />
