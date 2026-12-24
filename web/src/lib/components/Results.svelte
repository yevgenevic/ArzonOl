<script lang="ts">
	import { tick, type Snippet } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { sortAndFilter } from '#lib/catalog/view.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { filters } from '#lib/state/filters.svelte.ts';
	import type { PriceChange } from '#lib/catalog/tracking.ts';
	import type { Product } from '#lib/types.ts';
	import Card from './Card.svelte';
	import Icon from './Icon.svelte';

	/* found — найденное до быстрых фильтров: по нему видно, пусто из-за запроса
	   или из-за фильтров. Разметка и правила — applyView и renderResults старой витрины */
	/* Только для «Моих цен»: onClear — кнопка «Очистить», note — как изменилась цена,
	   children — строка под заголовком.
	   Пустой список там объясняет сама страница, поэтому сетки и сброса нет */
	let {
		title,
		fullTitle = title,
		found,
		note,
		onClear,
		children
	}: { title: string; fullTitle?: string; found: Product[]; note?: (product: Product) => PriceChange | null; onClear?: () => void; children?: Snippet } = $props();

	/* Очистка — в два нажатия: первое спрашивает, второе удаляет */
	let armed = $state(false);
	let armTimer: ReturnType<typeof setTimeout> | undefined;
	function clear() {
		if (!armed) {
			armed = true;
			armTimer = setTimeout(() => (armed = false), 4000);
			return;
		}
		clearTimeout(armTimer);
		armed = false;
		onClear?.();
	}

	const i18n = useI18n();
	const { t, plural } = i18n;

	const blank = $derived(Boolean(onClear) && !found.length);
	const items = $derived(sortAndFilter(found, filters.value));
	const filteredOut = $derived(!items.length && found.length > 0 && (filters.inStockOnly || filters.platform !== null));

	let section = $state<HTMLElement>();
	let heading = $state<HTMLElement>();

	/* Кнопка сброса исчезает вместе с пустым состоянием — фокус уходит на заголовок */
	async function resetFilters() {
		filters.reset();
		await tick();
		heading?.focus({ preventScroll: true });
	}

	const withoutLang = (url: URL) => url.pathname.replace(/^\/[^/]+/, '') + url.search;

	/* К списку прокручиваем только после перехода внутри сайта (категория, поиск).
	   Прямой заход, «назад» и смена языка страницу не двигают. И только если
	   список не на виду. Отступ под шапку даёт scroll-padding-top у html */
	afterNavigate(({ type, from, to }) => {
		if (type === 'enter' || type === 'popstate' || !from || !to || !section) return;
		if (withoutLang(from.url) === withoutLang(to.url)) return;
		const top = section.getBoundingClientRect().top;
		const header = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
		if (top >= header - 1 && top <= innerHeight / 2) return;
		const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
		section.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
	});
</script>

<!-- Результаты поиска или категории -->
<section class="results section" id="results" aria-live="polite" bind:this={section}>
	<div class="section__head">
		<h2 class="section__title" id="results-title" tabindex="-1" title={fullTitle !== title ? fullTitle : undefined} bind:this={heading}>{title}</h2>
		{#if !onClear}
			<a class="section__reset" href="/{i18n.lang}" data-reset>
				<Icon name="close" />
				<span>{t('results.reset')}</span>
			</a>
		{/if}
		<span class="section__count" id="results-count" hidden={blank}>{items.length} {plural('count', items.length)}</span>
		<button class={['section__clear', armed && 'is-armed']} type="button" id="results-clear" hidden={!onClear || !found.length} onclick={clear}>
			<Icon name="trash" />
			<span>{armed ? i18n.fill('favorites.clearConfirm', { n: found.length }) : t('favorites.clear')}</span>
		</button>
	</div>
	{@render children?.()}
	<div class="grid" id="results-grid">
		{#each items as product (product.id)}
			<Card {product} note={note?.(product)} />
		{:else}
			{#if filteredOut}
				<!-- Пусто из-за быстрых фильтров, а не из-за запроса: так и говорим и даём их снять -->
				<div class="empty empty--action" style="grid-column:1/-1">
					<p class="empty__text">{t('empty.filtered')}</p>
					<button class="btn btn--ghost" type="button" data-reset-filters onclick={resetFilters}>{t('empty.resetFilters')}</button>
				</div>
			{:else if !blank}
				<p class="empty" style="grid-column:1/-1">{t('empty.search')}</p>
			{/if}
		{/each}
	</div>
</section>
