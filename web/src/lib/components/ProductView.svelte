<script lang="ts">
	import { goPath, isShopURL, productPath } from '#lib/catalog/address.ts';
	import { bestOffer, deliveryDays, savings } from '#lib/catalog/prices.ts';
	import { offersView, galleryImages } from '#lib/catalog/product.ts';
	import { shareLink } from '#lib/share.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import { region } from '#lib/state/region.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';
	import Lazy from './Lazy.svelte';
	import SheetAi from './SheetAi.svelte';
	import { assistant } from '#lib/state/assistant.svelte.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { shopIcon } from '#lib/catalog/logos.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import type { Product } from '#lib/types.ts';
	import Gallery from './Gallery.svelte';
	import Icon from './Icon.svelte';
	import Stars from './Stars.svelte';

	let { product, heading, onClose }: { product: Product; heading: 'h1' | 'h2'; onClose?: () => void } = $props();

	const i18n = useI18n();
	const { t, tr, plural, fill, money, formatPriceFrom, formatDelivery } = i18n;
	const catalog = useCatalog();

	const title = $derived(tr(product.title));
	const images = $derived(galleryImages(product));
	const offers = $derived(offersView(product, catalog.unlocked));
	// Гостю из цен — только самая низкая; нет в наличии — так и пишем
	const best = $derived(bestOffer(product));
	const price = $derived(
		catalog.unlocked
			? best
				? formatPriceFrom(best.price)
				: t('sheet.outOfStock')
			: product.minPrice == null
				? t('sheet.outOfStock')
				: formatPriceFrom(product.minPrice)
	);
	const sav = $derived(savings(product));
	const offset = $derived(catalog.refs.regions.find((r) => r.id === region.id)?.offset ?? 0);
	// Сначала в наличии, внутри — по цене
	const sorted = $derived(
		[...product.offers].sort((a, b) => (a.inStock === b.inStock ? a.price - b.price : a.inStock ? -1 : 1))
	);
	const platformOf = (id: string) => catalog.refs.platforms.find((p) => p.id === id) ?? { id, name: id, color: '#787574' };
	const inCompare = $derived(session.compare.has(product.id));
	const src = $derived(onClose ? 'sheet' : 'page');
	/* Главная кнопка — купить у самого дешёвого магазина: на этом переходе
	   сайт зарабатывает. Есть только у открытых цен с настоящей ссылкой */
	const buy = $derived(catalog.unlocked && best?.inStock && !best.seller && isShopURL(best.url) ? best : null);
	const tracked = $derived(session.favorites.has(product.id));

	// Помощник отвечает об открытом товаре
	$effect(() => {
		const id = product.id;
		assistant.setProduct(id);
		return () => {
			if (assistant.productId === id) assistant.setProduct(null);
		};
	});

	function compare() {
		const result = session.toggleCompare(product.id);
		toast(t(result === 'full' ? 'toast.compareLimit' : result === 'added' ? 'toast.compareOn' : 'toast.compareOff'));
	}

	/* Подписка и отслеживание без аккаунта бессмысленны — сначала регистрация */
	function alert(e: MouseEvent) {
		if (session.guest) dialogs.openAuth('register', e);
		else dialogs.openAlert(product.id, e);
	}

	function fav(e: MouseEvent) {
		if (session.guest) {
			dialogs.openAuth('register', e);
			return;
		}
		toast(t(session.toggleFavorite(product.id) ? 'toast.favOn' : 'toast.favOff'));
	}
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
		{#if catalog.unlocked}
			<Lazy load={() => import('./PriceChart.svelte')} when={catalog.unlocked} props={{ product }} />
		{:else}
			<div class="sheet__chart-header">
				<div class="sheet__chart-title-wrap">
					<svg class="sheet__chart-icon" aria-hidden="true"><use href="#i-chart" /></svg>
					<span class="sheet__chart-title">{t('chart.title')}</span>
				</div>
				<span class="sheet__trend-badge"></span>
			</div>
			<div class="sheet__chart-canvas"></div>
		{/if}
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
				<Stars rating={product.rating} /><span class="sheet__rating-value">{product.rating}</span><span>{product.reviews.toLocaleString('ru-RU')} {plural('sheet.reviews', product.reviews)}</span>
			{:else}
				<span>{t('sheet.noReviews')}</span>
			{/if}
			<button class="sheet__share" type="button" onclick={() => shareLink(productPath(product, i18n.lang), title, t('share.copied'))}><Icon name="share" />{t('share.button')}</button>
		</div>
	</div>

	<div class="sheet__price-panel">
		<div class="sheet__price" id="sheet-price">{price}</div>
		<div class="sheet__savings-badge" id="sheet-savings" hidden={!catalog.unlocked || sav.amount <= 0}>{#if catalog.unlocked && sav.amount > 0}{t('sheet.savingsPrefix')} <span>{money(sav.amount)}</span><span class="sheet__savings-pct"> ({sav.percent}%)</span>{/if}</div>
	</div>

	<div class="sheet__offers-section">
		<div class="sheet__offers-heading">{t('sheet.offersTitle')}</div>

		<!-- Гость: цен в данных нет, рисуем заглушки по числу предложений и накрываем гейтом.
		     Предложений нет совсем — так и пишем, а не рисуем выдуманные строки -->
		<div class="offers-wrap">
			<div class={['sheet__offers-table', offers.kind === 'locked' && 'is-locked']} id="sheet-offers">
				{#if offers.kind === 'empty'}
					<p class="offers-empty">{t('sheet.noOffers')}</p>
				{:else if offers.kind === 'open'}
					{#each sorted as o, i (o.platform)}
						{@const plat = platformOf(o.platform)}
						{@const isBest = o === best}
						{@const icon = shopIcon(plat.id)}
						<!-- --i — место в очереди проявления после входа: цена 0, строки 1…5 -->
						<div class={['offer-row', o.seller && 'offer-row--seller', isBest && 'offer-row--best', !o.inStock && 'offer-row--out']} style="--i:{Math.min(i + 1, 5)}">
							{#if o.seller}
								<Lazy load={() => import('./seller/SellerOffer.svelte')} when props={{ productId: product.id, offer: o, name: plat.name, best: isBest, src }} />
							{:else}
								<div class="offer-row__platform">
									{#if icon}<img class="offer-row__logo" src={icon} alt="" width="20" height="20" />{:else}<span class="offer-row__dot" style="background:{plat.color}"></span>{/if}
									<span class="offer-row__name">{plat.name}</span>
									{#if isBest}<span class="offer-row__best-badge">{t('sheet.bestPrice')}</span>{/if}
								</div>
								<div class="offer-row__meta">
									{#if o.inStock}<span class="offer-row__stock">{t('sheet.inStock')}</span>{:else}<span class="offer-row__stock is-out">{t('sheet.outOfStock')}</span>{/if}
									<span class="offer-row__delivery">{t('sheet.delivery')} {formatDelivery(deliveryDays(o, offset))}</span>
								</div>
								<div class="offer-row__price">{money(o.price)}</div>
								<div class="offer-row__action">
									{#if !o.inStock}
										<button class="offer-row__btn is-disabled" type="button" disabled>{t('sheet.visit')}</button>
									{:else if !isShopURL(o.url)}
										<button class="offer-row__btn" type="button" disabled><span class="offer-row__btn-full">{t('demo.offer')}</span><span class="offer-row__btn-short">{t('demo.offerShort')}</span></button>
									{:else}
										<a class="offer-row__btn" href={goPath(product.id, o.platform, src)} target="_blank" rel="sponsored nofollow noopener">{t('sheet.visit')}<svg aria-hidden="true"><use href="#i-external" /></svg></a>
									{/if}
								</div>
							{/if}
						</div>
					{/each}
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
							<button class="btn btn--primary" type="button" data-auth="register" onclick={(e) => dialogs.openAuth('register', e)}>{t('auth.register')}</button>
							<button class="btn btn--ghost" type="button" data-auth="login" onclick={(e) => dialogs.openAuth('login', e)}>{t('auth.login')}</button>
						</div>
					</div>
				</div>
			{/if}
		</div>

		<p class="sheet__disclaimer">{t('sheet.disclaimer')}</p>
	</div>

	<div class={['sheet__actions', buy && 'has-buy']}>
		{#if buy}
			<a class="btn btn--primary sheet__buy" id="sheet-buy" href={goPath(product.id, buy.platform, 'buy')} target="_blank" rel="sponsored nofollow noopener">
				<span class="sheet__buy-text">
					<span class="sheet__buy-shop">{fill('sheet.buyAt', { shop: platformOf(buy.platform).name })}</span>
					<span class="sheet__buy-price">{money(buy.price)}</span>
				</span>
				<svg aria-hidden="true"><use href="#i-external" /></svg>
			</a>
			<!-- Сравнение уступает место покупке и становится значком -->
			<button class={['btn btn--ghost', inCompare && 'is-active']} type="button" id="sheet-compare" title={t(inCompare ? 'sheet.compareRemove' : 'sheet.compareAdd')} aria-label={t(inCompare ? 'sheet.compareRemove' : 'sheet.compareAdd')} aria-pressed={inCompare} onclick={compare}><Icon name="compare" /></button>
		{:else}
			<button class={['btn btn--primary', inCompare && 'is-active']} type="button" id="sheet-compare" onclick={compare}>
				<Icon name="compare" />
				<span id="sheet-compare-label">{t(inCompare ? 'sheet.compareRemove' : 'sheet.compareAdd')}</span>
			</button>
		{/if}
		<button class="btn btn--ghost" type="button" id="sheet-alert-btn" title={t('alert.btn')} aria-label={t('alert.btn')} onclick={alert}><Icon name="bell" /></button>
		<button class={['btn btn--ghost', tracked && 'is-on']} type="button" id="sheet-fav" title={t('sheet.trackPrice')} aria-label={t('sheet.trackPrice')} aria-pressed={tracked} onclick={fav}><Icon name={tracked ? 'heart-fill' : 'heart'} /></button>
	</div>
</div>

<!-- ИИ-разбор во всю ширину карточки: в узкой колонке тот же текст вытягивался вверх -->
<SheetAi {product} />

{#if onClose}
	<div class="sheet__footer">
		<button class="btn-sheet-close-bottom" type="button" onclick={onClose}>
			<Icon name="close" />
			<span>{t('sheet.close')}</span>
		</button>
	</div>
{/if}
