<script lang="ts">
	import { page } from '$app/state';
	import { alternates } from '#lib/seo.ts';

	/* Заголовок и служебные теги страницы. noindex — страница, которой в поиске
	   быть не должно никогда (результаты поиска): у неё нет и канонического адреса */
	let { title, description, noindex = false }: { title: string; description?: string; noindex?: boolean } = $props();

	const closed = $derived(noindex || !page.data.indexable);
	const links = $derived(noindex ? [] : alternates(page.url.origin, page.url));
</script>

<svelte:head>
	<title>{title}</title>
	{#if description}<meta name="description" content={description} />{/if}
	{#if closed}<meta name="robots" content="noindex, nofollow" />{/if}
	{#if !noindex}
		<link rel="canonical" href={page.url.origin + page.url.pathname} />
		{#each links as link (link.hreflang)}
			<link rel="alternate" hreflang={link.hreflang} href={link.href} />
		{/each}
	{/if}
</svelte:head>
