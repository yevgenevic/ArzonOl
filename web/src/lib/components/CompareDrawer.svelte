<script lang="ts">
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { savings, totalBundleSavings } from '#lib/catalog/prices.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { createOverlay } from '#lib/overlay.svelte.ts';
	import { photoSet } from '#lib/photo.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';
	import type { Product } from '#lib/types.ts';
	import Icon from './Icon.svelte';

	/* Выдвижной список сравнения — #drawer и renderCompareDrawer старой витрины */
	const i18n = useI18n();
	const { t, tr, money, formatPriceFrom, formatSavings } = i18n;
	const catalog = useCatalog();
	const overlay = createOverlay({ lockScroll: true, panel: true, onEscape: () => dialogs.closeDrawer() });

	let node = $state<HTMLElement>();
	let list = $state<HTMLElement>();

	$effect(() => {
		if (!node) return;
		overlay.attach(node);
		if (dialogs.drawer) {
			const { trigger, byPointer } = dialogs.takeOpener();
			overlay.show(trigger, byPointer);
		} else {
			overlay.hide();
		}
	});

	const items = $derived([...session.compare].map((id) => catalog.products.find((p) => p.id === id)).filter((p): p is Product => Boolean(p)));
	const bundle = $derived(catalog.unlocked && items.length >= 2 ? totalBundleSavings(items) : null);

	/* Цена для гостя закрыта: призыв войти, а не «от 0 сум» */
	const priceLabel = (p: Product) => {
		if (!catalog.unlocked) return null;
		const best = p.offers.filter((o) => o.inStock).sort((a, b) => a.price - b.price)[0];
		return best ? formatPriceFrom(best.price) : t('sheet.outOfStock');
	};

	/* Строка гаснет и схлопывается — соседи подъезжают, а не прыгают
	   (leaveRow старой витрины). Фокус — на ту же позицию в новом списке */
	const leaving = new Set<string>();
	function remove(id: string, e: MouseEvent) {
		if (leaving.has(id)) return;
		const row = (e.currentTarget as HTMLElement).closest<HTMLElement>('.compare-item');
		const hadFocus = row?.contains(document.activeElement);
		const index = row && list ? [...list.querySelectorAll('.compare-item')].indexOf(row) : 0;
		const done = () => {
			leaving.delete(id);
			session.toggleCompare(id);
			toast(t('toast.compareOff'));
			if (hadFocus) {
				requestAnimationFrame(() => {
					const buttons = list ? [...list.querySelectorAll<HTMLElement>('[data-del-compare]')] : [];
					(buttons[Math.min(index, buttons.length - 1)] ?? node?.querySelector<HTMLElement>('.drawer__close'))?.focus();
				});
			}
		};
		if (!row) return done();
		if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
			const gap = parseFloat(getComputedStyle(row.parentElement!).rowGap) || 0;
			row.style.marginBottom = `${-(row.offsetHeight + gap)}px`;
		}
		leaving.add(id);
		row.classList.add('is-leaving');
		const ms = Math.max(...getComputedStyle(row).transitionDuration.split(',').map((v) => parseFloat(v) * (/ms/.test(v) ? 1 : 1000) || 0));
		setTimeout(done, ms + 20);
	}

	function clear() {
		session.clearCompare();
		dialogs.closeDrawer();
		toast(t('toast.compareCleared'));
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class={['scrim', dialogs.drawer && 'is-open']} id="scrim" onclick={() => dialogs.closeDrawer()}></div>
<aside class="drawer" id="drawer" aria-label={t('compare.drawerTitle')} aria-hidden="true" bind:this={node}>
	<div class="drawer__head">
		<div class="drawer__title-wrap">
			<svg class="drawer__title-icon" aria-hidden="true"><use href="#i-compare" /></svg>
			<h2 class="drawer__title">{t('compare.drawerTitle')}</h2>
		</div>
		<button class="drawer__close" type="button" data-close-compare aria-label={t('sheet.close')} onclick={() => dialogs.closeDrawer()}><Icon name="close" /></button>
	</div>
	<div class="drawer__list" id="compare-list" bind:this={list}>
		{#each items as p (p.id)}
			{@const sav = savings(p)}
			{@const label = priceLabel(p)}
			<div class="compare-item" data-id={p.id}>
				<img src={p.thumbs[0] || p.image} srcset={photoSet(p.thumbs[0] || p.image)} sizes="80px" alt="" loading="lazy" />
				<div class="compare-item__meta">
					<div class="compare-item__brand">{p.brand}</div>
					<div class="compare-item__title">{tr(p.title)}</div>
					<div class="compare-item__price">
						{#if label === null}<span class="price-locked">{t('gate.showPrices')}</span>{:else}{label}{/if}<span style="color:var(--color-success-green)">{catalog.unlocked && sav.amount > 0 ? ` ${formatSavings(sav.amount, sav.percent)}` : ''}</span>
					</div>
				</div>
				<button class="compare-item__del" type="button" data-del-compare={p.id} aria-label={t('compare.remove')} onclick={(e) => remove(p.id, e)}>
					<svg aria-hidden="true"><use href="#i-trash" /></svg>
				</button>
			</div>
		{:else}
			<p class="empty">{t('compare.empty')}</p>
		{/each}
	</div>
	<div class="drawer__bundle-summary" id="drawer-bundle" hidden={!bundle}>
		{#if bundle}
			<div class="bundle-row"><span>{t('compare.totalBest')}</span><strong>{money(bundle.bestTotal)}</strong></div>
			<div class="bundle-row bundle-row--saved"><span>{t('compare.totalSaved')}</span><span>{money(bundle.savedAmount)} ({bundle.savedPercent}%)</span></div>
		{/if}
	</div>
	<div class="drawer__foot">
		<button class="btn btn--primary" type="button" id="open-compare-modal" disabled={!items.length} onclick={(e) => dialogs.openCompareModal(e)}>{t('compare.openModal')}</button>
		<button class="btn btn--ghost btn--clear" type="button" id="clear-compare" disabled={!items.length} onclick={clear}>{t('compare.clear')}</button>
	</div>
</aside>
