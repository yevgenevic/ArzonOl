<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { page } from '$app/state';
	import { api } from '#lib/api.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { readViewed, viewedItems, type Seen } from '#lib/home/viewed.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import { remembers } from '#lib/storage.ts';
	import ViewedList from './ViewedList.svelte';

	/* Что человек открывал. Вошедшему список отдаёт сервер, и он один на всех его
	   устройствах; гостю — этот браузер, если разрешил запоминать */
	const { t } = useI18n();
	const catalog = useCatalog();

	let opened = $state.raw<Seen[]>([]); // открыто сейчас, пока эта страница на экране
	let account = $state.raw<Seen[]>([]);
	let device = $state.raw<Seen[]>([]);
	let loading = $state(false);
	let section = $state<HTMLElement>();

	const items = $derived(viewedItems(catalog.products, opened, account, device));
	// Пока ответа сервера нет, место под блок занято: страница не прыгает
	const waiting = $derived(session.pending || loading);

	onMount(() => {
		device = readViewed();
		void tick().then(() => document.documentElement.classList.remove('has-viewed'));
	});

	$effect(() => {
		const id = session.user?.id;
		if (!id) {
			// Вышел из аккаунта: его просмотров здесь больше нет
			if (untrack(() => account.length)) [opened, account, device] = [[], [], []];
			return;
		}
		loading = true;
		api<{ viewed: Seen[] }>('/api/profile/activity')
			.then(
				({ viewed }) => {
					if (session.user?.id === id) account = viewed;
				},
				() => {} // останется то, что помнит браузер
			)
			.finally(() => (loading = false));
	});

	/* Окно товара закрылось — товар встаёт первым, после подешевевших. Уже показанные с мест не сходят:
	   карточка не должна уезжать из-под пальца */
	let inSheet: string | undefined;
	$effect(() => {
		const id = page.state.product;
		const closed = id ? undefined : inSheet;
		inSheet = id;
		if (closed) untrack(() => void add(closed));
	});

	async function add(id: string) {
		if (items.some((item) => item.product.id === id) || !(session.user || remembers())) return;
		const next = section?.nextElementSibling;
		const before = next?.getBoundingClientRect().top ?? 0;
		const root = document.documentElement;
		root.style.overflowAnchor = 'none';
		opened = [{ id, price: null }, ...opened]; // эту цену человек только что видел
		await tick();
		// Блок появился выше экрана: то, на что человек смотрит, остаётся на месте
		if (next && before < 0) scrollBy({ top: next.getBoundingClientRect().top - before, behavior: 'instant' });
		requestAnimationFrame(() => (root.style.overflowAnchor = ''));
	}
</script>

<section class={['viewed', (items.length > 0 || waiting) && 'is-on']} id="viewed" aria-labelledby="viewed-title" bind:this={section}>
	<h2 class="viewed__title" id="viewed-title">{t('cabinet.recentViews')}</h2>
	<ViewedList {items} />
</section>
