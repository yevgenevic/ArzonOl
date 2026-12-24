<script lang="ts">
	import { onMount } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import AiAssistant from '#lib/components/AiAssistant.svelte';
	import CookieBanner from '#lib/components/CookieBanner.svelte';
	import Footer from '#lib/components/Footer.svelte';
	import ProductSheet from '#lib/components/ProductSheet.svelte';
	import Lazy from '#lib/components/Lazy.svelte';
	import Rail from '#lib/components/Rail.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import TopNav from '#lib/components/TopNav.svelte';
	import { installPhotoHandlers } from '#lib/photo.ts';
	import { provideCatalog } from '#lib/catalog/context.svelte.ts';
	import { filters } from '#lib/state/filters.svelte.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import { region } from '#lib/state/region.svelte.ts';
	import { searchBox } from '#lib/state/search.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { theme } from '#lib/state/theme.svelte.ts';
	import type { Platform } from '#lib/types.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	/* Сервер всегда отдаёт гостевой каталог; после входа его заменяют открытые
	   цены, пришедшие ответом API в браузер */
	/* Список магазинов приходит со страницей и живёт, пока открыта вкладка, а цены свежее.
	   Продавца, одобренного за это время, берём из его цены: иначе вместо имени был бы номер */
	const refs = $derived.by(() => {
		const fresh = new Map<string, Platform>();
		for (const { platform: id, seller } of (session.products ?? []).flatMap((p) => p.offers))
			if (seller && !data.refs.platforms.some((p) => p.id === id)) fresh.set(id, { id, name: seller.name, color: '#1550e6', site_url: '', kind: 'seller' });
		return fresh.size ? { ...data.refs, platforms: [...data.refs.platforms, ...fresh.values()] } : data.refs;
	});
	provideCatalog(() => ({ refs, products: session.products ?? data.products, unlocked: session.unlocked }));

	const { t } = useI18n();
	session.configure({ say: (key, error) => toast(t(key), { error }) });

	// Сохранённые настройки читаются только в браузере: сервер рисует значения по умолчанию
	onMount(() => {
		theme.init();
		region.init();
		filters.init();
		void session.init();
		return installPhotoHandlers(document);
	});

	// Набранный, но не отправленный текст поиска живёт до перехода на другую страницу.
	// Смена языка — та же страница: текст остаётся
	const withoutLang = (url: URL) => url.pathname.replace(/^\/[^/]+/, '') + url.search;
	afterNavigate(({ from, to }) => {
		if (from && to && withoutLang(from.url) !== withoutLang(to.url)) searchBox.typed = null;
	});

	// «/» ставит курсор в поиск — в то поле, которое сейчас на виду
	function onkeydown(e: KeyboardEvent) {
		if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
		const el = document.activeElement;
		if (el instanceof HTMLElement && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return;
		const target = (searchBox.topVisible ? null : document.getElementById('q')) ?? document.getElementById('q-top');
		if (!target) return;
		e.preventDefault();
		target.focus();
	}
</script>

<svelte:window {onkeydown} />

<!-- Порядок блоков — как в frontend/index.html: стили рассчитаны на него -->
<TopNav refs={data.refs} />

<div class="shell">
	<Rail />
	<main class="content">
		{@render children()}
		<Footer />
	</main>
</div>

<!-- Окна лежат вне .shell: пока окно открыто, она недоступна (inert) -->
<Lazy load={() => import('#lib/components/CatalogModal.svelte')} when={dialogs.catalog} />
<ProductSheet />
<!-- Окна, которые гостю на первом экране не нужны, грузятся при первом открытии -->
<Lazy load={() => import('#lib/components/AlertModal.svelte')} when={dialogs.alertFor !== null} />
<Lazy load={() => import('#lib/components/CompareDrawer.svelte')} when={dialogs.drawer} />
<Lazy load={() => import('#lib/components/CompareModal.svelte')} when={dialogs.compareModal} />
<Lazy load={() => import('#lib/components/BundleModal.svelte')} when={dialogs.bundle} />
<AiAssistant />
<Lazy load={() => import('#lib/components/AuthModal.svelte')} when={dialogs.auth !== null} />

<CookieBanner />
<Toast />
