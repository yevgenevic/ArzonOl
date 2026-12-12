<script lang="ts">
	import { productPath } from '#lib/catalog/address.ts';
	import { tagView } from '#lib/catalog/card.ts';
	import { bestOffer, priceRange, savings } from '#lib/catalog/prices.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import { isPlainClick, productSheet } from '#lib/state/product.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import type { Product } from '#lib/types.ts';
	import Icon from './Icon.svelte';
	import Stars from './Stars.svelte';

	let { product, rank }: { product: Product; rank?: number } = $props();

	const i18n = useI18n();
	const { t, tr, fill } = i18n;
	const catalog = useCatalog();

	const view = $derived(tagView(product, catalog.refs.platforms));
	const title = $derived(tr(product.title));
	// Разряды — неразрывным пробелом; --len ужимает шрифт под длинную сумму
	const digits = $derived(view.price === null ? '' : view.price.toLocaleString('ru-RU').replace(/\s/g, ' '));

	/* Ценник вошедшего: линейка цен по магазинам, где дешевле всего и разброс */
	const member = $derived.by(() => {
		if (!catalog.unlocked) return null;
		const pool = product.offers.filter((o) => o && o.inStock);
		const best = bestOffer(product);
		if (!pool.length || !best) return { empty: true as const };
		const { min, max } = priceRange(product);
		const span = (max ?? 0) - (min ?? 0);
		return {
			empty: false as const,
			ticks: pool.filter((o) => o !== best).map((o) => (span ? (((o.price - min!) / span) * 100).toFixed(1) : '0')),
			shop: catalog.refs.platforms.find((p) => p.id === best.platform)?.name ?? best.platform,
			gap: savings(product).percent
		};
	});
	const on = $derived(session.favorites.has(product.id));

	/* Отслеживание цены без аккаунта бессмысленно — некуда слать уведомление */
	function fav(e: MouseEvent) {
		if (!session.user) {
			dialogs.openAuth('register', e);
			return;
		}
		toast(t(session.toggleFavorite(product.id) ? 'toast.favOn' : 'toast.favOff'));
	}

	function open(e: MouseEvent & { currentTarget: HTMLElement }) {
		if (!isPlainClick(e)) return;
		e.preventDefault();
		productSheet.open(product, i18n.lang, e.currentTarget, e.detail > 0);
	}
</script>

<!-- Разметка — cardHTML и tagHTML старой витрины. Открытие товара — ссылка: обычный
     клик открывает окно, Ctrl/Cmd/колесо — страницу товара в новой вкладке -->
<div class="card" data-id={product.id}>
	{#if rank}<span class="card__rank" aria-hidden="true">{rank}</span>{/if}
	<button class={['fav', on && 'is-on']} type="button" data-fav={product.id} aria-label={t('sheet.trackPrice')} aria-pressed={on} onclick={fav}><Icon name="heart" /></button>
	<a class="card__open" href={productPath(product, i18n.lang)} data-open={product.id} onclick={open}>
		<div class="card__media"><img src={product.image} alt="{product.brand} — {title}" loading="lazy" /></div>
		<div class="card__body">
			<div class="card__meta">
				<span class="card__brand" title={product.brand}>{product.brand}</span>
				<!-- Без отзывов — словами, как на странице товара: пять пустых звёзд и «0» читались как плохая оценка -->
				<span class="card__rating">{#if product.reviews}<Stars rating={product.rating} /><span>{product.reviews.toLocaleString('ru-RU')}</span>{:else}{t('card.noReviews')}{/if}</span>
			</div>
			<div class="card__title">{title}</div>
		</div>
		{#if member?.empty || (!member && view.price === null)}
			<div class="tag tag--locked"><div class="tag__lock">{t('sheet.outOfStock')}</div></div>
		{:else if member}
			<div class="tag">
				<div class="tag__price">{#if i18n.lang !== 'uz'}<span class="tag__unit">{t('price.from')}</span>{/if}<span class="tag__num" style="--len:{digits.length}">{digits}</span><span class="tag__unit">{t('currency')}</span>{#if i18n.lang === 'uz'}<span class="tag__unit">{t('price.from')}</span>{/if}</div>
				<div class="tag__rail" aria-hidden="true">{#each member.ticks as left, i (i)}<span class="tag__tick" style="left:{left}%"></span>{/each}<span class="tag__tick tag__tick--best" style="left:0"></span></div>
				<div class="tag__legend">
					<span>{t('tag.cheapestAt')} <b>{member.shop}</b></span>
					{#if member.gap > 0}<span class="tag__gap">{fill('tag.gap', { n: member.gap })}</span>{/if}
				</div>
			</div>
		{:else}
			<!-- Гость видит самую низкую цену; у кого она — узнает после входа.
			     В узбекском «от» стоит после суммы -->
			<div class="tag tag--guest">
				<div class="tag__price">{#if i18n.lang !== 'uz'}<span class="tag__unit">{t('price.from')}</span>{/if}<span class="tag__num" style="--len:{digits.length}">{digits}</span><span class="tag__unit">{t('currency')}</span>{#if i18n.lang === 'uz'}<span class="tag__unit">{t('price.from')}</span>{/if}</div>
				<div class="tag__avail" aria-hidden="true">{#each view.shops as shop (shop.id)}<span class={['tag__shop', shop.out && 'is-out']} style="--shop:{shop.color}" title={shop.name}>{shop.letter}</span>{/each}</div>
				<div class="tag__legend"><span>{fill('tag.inStock', { n: view.inStock, m: view.total })}</span></div>
			</div>
		{/if}
	</a>
</div>
