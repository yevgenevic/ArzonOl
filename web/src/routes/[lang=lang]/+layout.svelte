<script lang="ts">
	import { onMount } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import AiAssistant from '#lib/components/AiAssistant.svelte';
	import AlertModal from '#lib/components/AlertModal.svelte';
	import BundleModal from '#lib/components/BundleModal.svelte';
	import CompareVerdict from '#lib/components/CompareVerdict.svelte';
	import AuthModal from '#lib/components/AuthModal.svelte';
	import CatalogModal from '#lib/components/CatalogModal.svelte';
	import CompareDrawer from '#lib/components/CompareDrawer.svelte';
	import CompareModal from '#lib/components/CompareModal.svelte';
	import CookieBanner from '#lib/components/CookieBanner.svelte';
	import Footer from '#lib/components/Footer.svelte';
	import ProductSheet from '#lib/components/ProductSheet.svelte';
	import IconSprite from '#lib/components/IconSprite.svelte';
	import Rail from '#lib/components/Rail.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import TopNav from '#lib/components/TopNav.svelte';
	import { installPhotoHandlers } from '#lib/photo.ts';
	import { provideCatalog } from '#lib/catalog/context.svelte.ts';
	import { filters } from '#lib/state/filters.svelte.ts';
	import { region } from '#lib/state/region.svelte.ts';
	import { searchBox } from '#lib/state/search.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { theme } from '#lib/state/theme.svelte.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	let catalogModal = $state<CatalogModal>();

	/* Сервер всегда отдаёт гостевой каталог; после входа его заменяют открытые
	   цены, пришедшие ответом API в браузер */
	provideCatalog(() => ({ refs: data.refs, products: session.products ?? data.products, unlocked: session.unlocked }));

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
<IconSprite />
<TopNav refs={data.refs} />

<div class="shell">
	<Rail onOpenCatalog={(trigger, byPointer) => catalogModal?.show(trigger, byPointer)} />
	<main class="content">
		{@render children()}
		<Footer />
	</main>
</div>

<!-- Окна лежат вне .shell: пока окно открыто, она недоступна (inert) -->
<CatalogModal bind:this={catalogModal} />
<ProductSheet />
<AlertModal />
<CompareDrawer />
<CompareModal>
	{#snippet verdict(ids: string[])}<CompareVerdict {ids} />{/snippet}
</CompareModal>
<BundleModal />
<AiAssistant />
<AuthModal />

<CookieBanner />
<Toast />
