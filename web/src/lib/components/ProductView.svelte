<script lang="ts">
	import { offersView, galleryImages } from '#lib/catalog/product.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import type { Product } from '#lib/types.ts';
	import Gallery from './Gallery.svelte';
	import Icon from './Icon.svelte';
	import Stars from './Stars.svelte';

	let { product, heading, onClose }: { product: Product; heading: 'h1' | 'h2'; onClose?: () => void } = $props();

	const { t, tr, plural, fill, formatPriceFrom } = useI18n();
	const catalog = useCatalog();

	const title = $derived(tr(product.title));
	const images = $derived(galleryImages(product));
	const offers = $derived(offersView(product, catalog.unlocked));
	// Гостю из цен — только самая низкая; нет в наличии — так и пишем
	const price = $derived(product.minPrice == null ? t('sheet.outOfStock') : formatPriceFrom(product.minPrice));
</script>

<!-- Разметка — .sheet из frontend/index.html и fillSheet старой витрины, без блока ИИ (этап 4).
     Грэббер и нижняя кнопка нужны только окну: на странице их нет -->
{#if onClose}<div class="sheet__grabber" id="sheet-grabber" aria-hidden="true"></div>{/if}
{#if onClose}
	<button class="sheet__close" type="button" aria-label={t('sheet.close')} onclick={onClose}><Icon name="close" /></button>
{/if}
<Gallery {images} alt="{product.brand} — {title}">
	<!-- График истории цен — только вошедшему -->
	<div class="sheet__chart-box" id="sheet-chart-box" hidden={!catalog.unlocked}>
		<div class="sheet__chart-header">
			<div class="sheet__chart-title-wrap">
				<Icon name="chart" />
				<span class="sheet__chart-title">{t('chart.title')}</span>
			</div>
			<span class="sheet__trend-badge"></span>
		</div>
		<div class="sheet__chart-canvas"></div>
	</div>
</Gallery>

<div class="sheet__body">
	<div class="sheet__header">
		<!-- Главное — название товара: им же озвучивается диалог. Бренд — подпись над ним -->
		<p class="sheet__brand">{product.brand}</p>
		<svelte:element this={heading} class="sheet__title" id="sheet-title">{title}</svelte:element>
		<!-- Без отзывов «0 · 0 отзывов» и пустые звёзды выглядят как плохая оценка -->
		<div class="sheet__rating">
			{#if product.reviews > 0}
				<Stars rating={product.rating} /><span>{product.rating} · {product.reviews.toLocaleString('ru-RU')} {plural('sheet.reviews', product.reviews)}</span>
			{:else}
				<span>{t('sheet.noReviews')}</span>
			{/if}
		</div>
	</div>

	<div class="sheet__price-panel">
		<div class="sheet__price">{price}</div>
		<div class="sheet__savings-badge" hidden></div>
	</div>

	<div class="sheet__offers-section">
		<div class="sheet__offers-heading">{t('sheet.offersTitle')}</div>

		<!-- Гость: цен в данных нет, рисуем заглушки по числу предложений и накрываем гейтом.
		     Предложений нет совсем — так и пишем, а не рисуем выдуманные строки -->
		<div class="offers-wrap">
			<div class={['sheet__offers-table', offers.kind === 'locked' && 'is-locked']}>
				{#if offers.kind === 'empty'}
					<p class="offers-empty">{t('sheet.noOffers')}</p>
				{:else}
					{#each { length: offers.count } as _, i (i)}
						<div class="offer-row offer-row--skeleton" aria-hidden="true">
							<div class="offer-row__platform"><span class="offer-row__dot"></span><span class="skeleton-bar" style="width:88px"></span></div>
							<div class="offer-row__meta"><span class="skeleton-bar" style="width:64px"></span></div>
							<div class="offer-row__price"><span class="skeleton-bar" style="width:104px"></span></div>
							<div class="offer-row__action"><span class="skeleton-bar" style="width:72px;height:30px"></span></div>
						</div>
					{/each}
				{/if}
			</div>

			{#if offers.kind === 'locked'}
				<div class="offers-gate">
					<div class="offers-gate__card">
						<Icon name="chart" />
						<p class="offers-gate__title">{t('gate.allTitle')}</p>
						<p class="offers-gate__text">{t('gate.allText')}</p>
						<div class="offers-gate__actions">
							<button class="btn btn--primary" type="button">{t('auth.register')}</button>
							<button class="btn btn--ghost" type="button">{t('auth.login')}</button>
						</div>
					</div>
				</div>
			{/if}
		</div>

		<p class="sheet__disclaimer">{t('sheet.disclaimer')}</p>
	</div>

	<div class="sheet__actions">
		<button class="btn btn--primary" type="button">
			<Icon name="compare" />
			<span>{t('sheet.compareAdd')}</span>
		</button>
		<button class="btn btn--ghost" type="button" title={t('alert.btn')} aria-label={t('alert.btn')}><Icon name="bell" /></button>
		<button class="btn btn--ghost" type="button" title={t('sheet.trackPrice')} aria-label={t('sheet.trackPrice')}><Icon name="heart" /></button>
	</div>
</div>

{#if onClose}
	<div class="sheet__footer">
		<button class="btn-sheet-close-bottom" type="button" onclick={onClose}>
			<Icon name="close" />
			<span>{t('sheet.close')}</span>
		</button>
	</div>
{/if}
