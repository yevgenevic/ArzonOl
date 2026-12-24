<script lang="ts">
	import { page } from '$app/state';
	import { LANGS, type Lang } from '#lib/i18n/index.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { alternates, jsonLdScript } from '#lib/seo.ts';

	/* Заголовок и служебные теги страницы. noindex — страница, которой в поиске
	   быть не должно никогда (результаты поиска): у неё нет и канонического адреса.
	   alternatesFor — свой адрес страницы на каждом языке (у товара slug разный).
	   jsonLd — разметка для поисковиков, только когда индексация открыта.
	   image — картинка карточки ссылки в мессенджерах; без неё — общая (scripts/og-cards.mjs) */
	let {
		title,
		description,
		noindex = false,
		alternatesFor,
		jsonLd,
		image
	}: { title: string; description?: string; noindex?: boolean; alternatesFor?: (lang: Lang) => string; jsonLd?: object; image?: string } = $props();

	const i18n = useI18n();

	const closed = $derived(noindex || !page.data.indexable);
	const links = $derived(
		noindex
			? []
			: alternatesFor
				? [
						...LANGS.map((l) => ({ hreflang: l.id as string, href: page.url.origin + alternatesFor(l.id) })),
						{ hreflang: 'x-default', href: page.url.origin + alternatesFor('ru') }
					]
				: alternates(page.url.origin, page.url)
	);
</script>

<svelte:head>
	<title>{title}</title>
	{#if description}<meta name="description" content={description} />{/if}
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description ?? i18n.t('meta.home.description')} />
	<meta property="og:image" content={new URL(image ?? `/og/${i18n.lang}.jpg`, page.url.origin).href} />
	{#if closed}<meta name="robots" content="noindex, nofollow" />{/if}
	{#if !noindex}
		<link rel="canonical" href={page.url.origin + page.url.pathname} />
		<meta property="og:url" content={page.url.origin + page.url.pathname} />
		{#each links as link (link.hreflang)}
			<link rel="alternate" hreflang={link.hreflang} href={link.href} />
		{/each}
	{/if}
	{#if jsonLd && !closed}{@html jsonLdScript(jsonLd)}{/if}
</svelte:head>
