<script lang="ts">
	import type { Snippet } from 'svelte';
	import { productPath } from '#lib/catalog/address.ts';
	import { tagView } from '#lib/catalog/card.ts';
	import { shopIcon } from '#lib/catalog/logos.ts';
	import { bestOffer, savings } from '#lib/catalog/prices.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import { isPlainClick, productSheet } from '#lib/state/product.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { photoSet } from '#lib/photo.ts';
	import type { Product } from '#lib/types.ts';
	import Icon from './Icon.svelte';
	import Stars from './Stars.svelte';

	/* note — как изменилась цена: в «Моих ценах» это важнее разброса по магазинам.
	   price — своя плашка вместо самой низкой цены: на странице магазина это цена магазина */
	let { product, note, price }: { product: Product; note?: { text: string; down: boolean } | null; price?: Snippet } = $props();

	const i18n = useI18n();
	const { t, tr, fill } = i18n;
	const catalog = useCatalog();

	const view = $derived(tagView(product, catalog.refs.platforms));
	const title = $derived(tr(product.title));
	// «5 полок» и «160 см» не рвутся между строками
	const label = $derived(title.replace(/(\d) (?=\p{L}{1,5}(?!\p{L}))/gu, '$1\u00a0'));
	// Разряды — неразрывным пробелом; --len ужимает шрифт под длинную сумму
	const digits = $derived(view.price === null ? '' : view.price.toLocaleString('ru-RU').replace(/\s/g, ' '));

	/* Вошедшему к значкам магазинов добавляем, где дешевле всего и какой разброс */
	const member = $derived.by(() => {
		const best = catalog.unlocked ? bestOffer(product) : null;
		return best && { shop: catalog.refs.platforms.find((p) => p.id === best.platform)?.name ?? best.platform, gap: savings(product).percent };
	});
	// Английское «up to 13% apart» склеено целиком, а в узкой карточке ему нужны две строки
	const gap = $derived(member && fill('tag.gap', { n: member.gap }).replace('\u00a0apart', ' apart'));
	const on = $derived(session.favorites.has(product.id));

	/* Отслеживание цены без аккаунта бессмысленно — некуда слать уведомление */
	function fav(e: MouseEvent) {
		if (session.guest) {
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
	<button class={['fav', on && 'is-on']} type="button" data-fav={product.id} aria-label={t('sheet.trackPrice')} aria-pressed={on} onclick={fav}><Icon name={on ? 'heart-fill' : 'heart'} /></button>
	<a class="card__open" href={productPath(product, i18n.lang)} data-open={product.id} onclick={open}>
		<div class="card__media"><img src={product.image} srcset={photoSet(product.image)} sizes="(max-width: 768px) 46vw, (max-width: 1199px) 320px, 280px" alt="{product.brand} — {title}" loading="lazy" /></div>
		<div class="card__body">
			<div class="card__meta">
				<span class="card__brand" title={product.brand}>{product.brand}</span>
				<!-- Без отзывов — словами, как на странице товара: пять пустых звёзд и «0» читались как плохая оценка -->
				<span class="card__rating">{#if product.reviews}<Stars rating={product.rating} /><b class="card__score">{product.rating}</b><span class="card__count">{product.reviews.toLocaleString('ru-RU')}</span>{:else}{t('card.noReviews')}{/if}</span>
			</div>
			<div class={['card__title', label.length > 26 && 'is-long']}>{label}</div>
		</div>
		{#if price}
			{@render price()}
		{:else if view.price === null || (catalog.unlocked && !member)}
			<div class="tag tag--locked"><div class="tag__lock">{t('sheet.outOfStock')}</div></div>
		{:else}
			<!-- Гость видит самую низкую цену; у кого она — узнает после входа.
			     В узбекском «от» стоит после суммы -->
			<div class={['tag', member ? 'tag--member' : 'tag--guest']}>
				<div class="tag__price">{#if i18n.lang !== 'uz'}<span class="tag__unit">{t('price.from')}</span>{/if}<span class="tag__num" style="--len:{digits.length}">{digits}</span><span class="tag__unit">{t('currency')}</span>{#if i18n.lang === 'uz'}<span class="tag__unit">{t('price.from')}</span>{/if}</div>
				<div class="tag__avail" style="--n:{view.shops.length}" aria-hidden="true">{#each view.shops as shop (shop.id)}{@const icon = shopIcon(shop.id)}<span class={['tag__shop', icon && 'has-logo', shop.out && 'is-out']} style="--shop:{shop.color}" title={shop.name}>{#if icon}<img src={icon} alt="" width="32" height="32" loading="lazy" />{:else}{shop.letter}{/if}</span>{/each}</div>
				<div class="tag__legend">
					{#if member}
						<span>{t('tag.cheapestAt')} <b>{member.shop}</b></span>
						{#if note}<span class={['tag__gap is-note', !note.down && 'is-flat']}>{note.text}</span>{:else if member.gap > 0}<span class="tag__gap">{gap}</span>{/if}
					{:else}
						<span>{fill('tag.inStock', { n: view.inStock, m: view.total })}</span>
					{/if}
				</div>
			</div>
		{/if}
	</a>
</div>
