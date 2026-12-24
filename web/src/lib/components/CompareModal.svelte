<script lang="ts">
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { bestOffer, inStockCount, offersCount, priceRange, savings, totalBundleSavings } from '#lib/catalog/prices.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { createOverlay } from '#lib/overlay.svelte.ts';
	import { photoSet } from '#lib/photo.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import { productSheet } from '#lib/state/product.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';
	import type { Product } from '#lib/types.ts';
	import Stars from './Stars.svelte';
	import CompareVerdict from './CompareVerdict.svelte';

	/* Таблица сравнения — #compare-modal и renderCompareTable старой витрины.
	   Под таблицей — вердикт AI */

	const i18n = useI18n();
	const { t, tr, plural, money, formatSavings } = i18n;
	const catalog = useCatalog();
	const overlay = createOverlay({ lockScroll: true, onEscape: () => dialogs.closeCompareModal() });

	let node = $state<HTMLElement>();

	$effect(() => {
		if (!node) return;
		overlay.attach(node);
		if (dialogs.compareModal) {
			const { trigger, byPointer } = dialogs.takeOpener();
			overlay.show(trigger, byPointer);
		} else {
			overlay.hide();
		}
	});

	const products = $derived([...session.compare].map((id) => catalog.products.find((p) => p.id === id)).filter((p): p is Product => Boolean(p)));
	const bundle = $derived(totalBundleSavings(products));
	const platformName = (id: string) => catalog.refs.platforms.find((p) => p.id === id)?.name ?? id;

	function remove(id: string) {
		session.toggleCompare(id);
		toast(t('toast.compareOff'));
	}

	function open(p: Product, e: MouseEvent) {
		dialogs.closeCompareModal();
		productSheet.open(p, i18n.lang, e.currentTarget as HTMLElement, e.detail > 0);
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (клавиатура: Esc закрывает окно в overlay.svelte.ts) -->
<div class="overlay overlay--compare" id="compare-modal" role="dialog" aria-modal="true" aria-labelledby="compare-modal-title" tabindex="-1" hidden bind:this={node} onclick={(e) => e.target === node && dialogs.closeCompareModal()}>
	<div class="compare-modal">
		<div class="compare-modal__head">
			<div class="compare-modal__title-wrap">
				<svg class="compare-modal__title-icon" aria-hidden="true"><use href="#i-compare" /></svg>
				<h2 class="compare-modal__title" id="compare-modal-title">{t('compare.modalTitle')}</h2>
			</div>
			<button class="compare-modal__close" type="button" data-close-compare-modal aria-label={t('sheet.close')} onclick={() => dialogs.closeCompareModal()}><svg aria-hidden="true"><use href="#i-close" /></svg></button>
		</div>
		<div class="compare-modal__body" id="compare-table-container">
			{#if !products.length}
				<p class="empty">{t('compare.empty')}</p>
			{:else}
				<div id="compare-ai-verdict-container">
					{#if products.length >= 2 && dialogs.compareModal}<CompareVerdict ids={products.map((p) => p.id)} />{/if}
				</div>
				<div style="overflow-x:auto;">
					<table class="matrix-table">
						<thead>
							<tr>
								<th>{t('compare.param.category')}</th>
								{#each products as p (p.id)}
									<th class="matrix-col">
										<div class="matrix-product-card">
											<button class="matrix-remove-btn" type="button" data-del-compare={p.id} aria-label={t('compare.remove')} onclick={() => remove(p.id)}><svg aria-hidden="true"><use href="#i-close" /></svg></button>
											<img src={p.thumbs[0] || p.image} srcset={photoSet(p.thumbs[0] || p.image)} sizes="100px" alt="" loading="lazy" />
											<div class="matrix-product-brand">{p.brand}</div>
											<div class="matrix-product-title">{tr(p.title)}</div>
										</div>
									</th>
								{/each}
							</tr>
						</thead>
						<tbody>
							<tr>
								<td>{t('compare.param.bestPrice')}</td>
								{#each products as p (p.id)}
									{@const best = bestOffer(p)}
									<td class="matrix-col">
										{#if !catalog.unlocked}
											<span class="matrix-val-price">{t('gate.pricesHidden')}</span>
										{:else if best}
											<!-- Площадку показываем только у настоящей цены -->
											<span class="matrix-val-price">{money(best.price)}</span><br /><small style="color:var(--color-muted-gray)">{platformName(best.platform)}</small>
										{:else}
											<span class="matrix-val-price">{t('sheet.outOfStock')}</span>
										{/if}
									</td>
								{/each}
							</tr>
							<tr>
								<td>{t('compare.param.range')}</td>
								{#each products as p (p.id)}
									{@const range = priceRange(p)}
									<td class="matrix-col"><span class="matrix-val-text">{!catalog.unlocked ? t('gate.pricesHidden') : range.min === null ? '—' : `${money(range.min)} – ${money(range.max!)}`}</span></td>
								{/each}
							</tr>
							<tr>
								<td>{t('compare.param.savings')}</td>
								{#each products as p (p.id)}
									{@const sav = savings(p)}
									<td class="matrix-col"><span class="matrix-val-savings">{!catalog.unlocked ? t('gate.pricesHidden') : bestOffer(p) ? formatSavings(sav.amount, sav.percent) : '—'}</span></td>
								{/each}
							</tr>
							<tr>
								<td>{t('compare.param.platforms')}</td>
								{#each products as p (p.id)}
									<td class="matrix-col"><span class="matrix-val-text">{offersCount(p)} {plural('offers.count', offersCount(p))}</span></td>
								{/each}
							</tr>
							<tr>
								<td>{t('compare.param.inStock')}</td>
								{#each products as p (p.id)}
									<td class="matrix-col"><span class="matrix-val-text">{inStockCount(p)} / {offersCount(p)}</span></td>
								{/each}
							</tr>
							<tr>
								<td>{t('compare.param.rating')}</td>
								{#each products as p (p.id)}
									<td class="matrix-col"><Stars rating={p.rating} /> <span class="matrix-val-text">{p.rating} ({p.reviews.toLocaleString('ru-RU')})</span></td>
								{/each}
							</tr>
							<tr>
								<td>{t('compare.param.action')}</td>
								{#each products as p (p.id)}
									<td class="matrix-col">
										<button class="btn btn--primary" type="button" style="height:36px;font-size:13px;padding:0 16px;" data-open={p.id} onclick={(e) => open(p, e)}>{t('compare.viewOffers')}</button>
									</td>
								{/each}
							</tr>
						</tbody>
					</table>
				</div>
				{#if catalog.unlocked && products.length >= 2}
					<div class="compare-total">
						<div>
							<strong>{t('compare.totalBundle')}:</strong>
							<span style="margin-left:8px;color:var(--color-muted-gray)">{t('compare.totalBest')} {money(bundle.bestTotal)}</span>
						</div>
						<div class="compare-total__saved">{t('compare.totalSaved')} {money(bundle.savedAmount)} ({bundle.savedPercent}%)</div>
					</div>
				{/if}
			{/if}
		</div>
	</div>
</div>
