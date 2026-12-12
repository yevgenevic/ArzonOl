<script lang="ts">
	import CatsGrid from '#lib/components/CatsGrid.svelte';
	import Hero from '#lib/components/Hero.svelte';
	import HomeSections from '#lib/components/HomeSections.svelte';
	import Partners from '#lib/components/Partners.svelte';
</script>

<svelte:head><title>ArzonOL</title></svelte:head>

<!-- Порядок блоков — как в frontend/index.html -->
<Hero />

<div class="page">
	<CatsGrid />
	<HomeSections />
</div>

<Partners />
