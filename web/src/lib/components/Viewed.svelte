<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { page } from '$app/state';
	import { api } from '#lib/api.ts';
	import { productPath } from '#lib/catalog/address.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { DROP, readViewed, viewedItems, type Seen } from '#lib/home/viewed.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { photoSet } from '#lib/photo.ts';
	import { isPlainClick, productSheet } from '#lib/state/product.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import { remembers } from '#lib/storage.ts';
	import type { Product } from '#lib/types.ts';
	import Icon from './Icon.svelte';

	/* Что человек открывал. Вошедшему список отдаёт сервер, и он один на всех его
	   устройствах; гостю — этот браузер, если разрешил запоминать */
	const i18n = useI18n();
	const { t, tr, money, formatPriceFrom } = i18n;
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

	function open(product: Product, e: MouseEvent & { currentTarget: HTMLElement }) {
		if (!isPlainClick(e)) return;
		e.preventDefault();
		productSheet.open(product, i18n.lang, e.currentTarget, e.detail > 0);
	}
</script>

<section class={['viewed', (items.length > 0 || waiting) && 'is-on']} id="viewed" aria-labelledby="viewed-title" bind:this={section}>
	<h2 class="viewed__title" id="viewed-title">{t('cabinet.recentViews')}</h2>
	<ul class="viewed__list">
		{#each items as { product, price, drop } (product.id)}
			<li>
				<a class="viewed__item" href={productPath(product, i18n.lang)} data-viewed={product.id} onclick={(e) => open(product, e)}>
					<span class="viewed__photo"><img src={product.image} srcset={photoSet(product.image)} sizes="72px" alt="" /></span>
					<span class="viewed__info">
						<span class="viewed__name">{tr(product.title)}</span>
						<b>{price === null ? t('sheet.outOfStock') : formatPriceFrom(price)}</b>
						{#if drop}
							{@const text = DROP[i18n.lang]}
							{@const full = text.full.replace('{sum}', money(drop))}
							<span class="viewed__drop" title={full}><Icon name="arrow-right" /><span aria-hidden="true">{text.short.replace('{sum}', money(drop))}</span><span class="visually-hidden">{full}</span></span>
						{/if}
					</span>
				</a>
			</li>
		{/each}
	</ul>
</section>
