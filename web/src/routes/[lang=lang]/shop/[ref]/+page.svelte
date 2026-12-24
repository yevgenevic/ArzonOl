<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { api } from '#lib/api.ts';
	import { firstGrapheme } from '#lib/catalog/card.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import Card from '#lib/components/Card.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import ContactButtons from '#lib/components/seller/ContactButtons.svelte';
	import SellerIcon, { type SellerIconName } from '#lib/components/seller/SellerIcon.svelte';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { groupDigits } from '#lib/seller/input.ts';
	import { shopTexts, sinceText } from '#lib/seller/shop-texts.ts';
	import { shareLink, shopPath } from '#lib/seller/shop.ts';
	import type { Shop, ShopItem } from '#lib/seller/types.ts';
	import { fill, form } from '#lib/seller/words.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import type { PageProps } from './$types';
	import '#lib/styles/shop-page.css';

	/* Страница магазина: все товары одного продавца. Сервер рисует её гостю, без цен магазина
	   и контактов; вошедшему браузер запрашивает их сам */
	let { data }: PageProps = $props();
	const i18n = useI18n();
	const catalog = useCatalog();
	const x = $derived(shopTexts[i18n.lang]);

	let own = $state.raw<Shop | null>(null);
	let failed = $state(false);
	const shop = $derived(session.user && own?.id === data.shop.id ? own : data.shop);

	async function load(id: number) {
		failed = false;
		try {
			own = await api<Shop>(`/api/shops/${id}`);
		} catch {
			failed = true;
		}
	}
	$effect(() => {
		const { id } = data.shop;
		if (session.user) void load(id);
		else own = null;
	});

	// Число не разрывается на две строки
	const digits = (value: number) => groupDigits(value).replaceAll(' ', '\u00a0');

	const STEP = 24;
	type Filter = 'all' | 'low' | 'delivery';
	let filter = $state<Filter>('all');
	let limit = $state(STEP);

	const isLow = (o: ShopItem) => o.inStock && o.price !== undefined && (o.low == null || o.price < o.low);
	const goods = $derived(
		shop.offers.flatMap((offer) => {
			const product = catalog.products.find((p) => p.id === offer.id);
			return product ? [{ product, offer }] : [];
		})
	);
	const lows = $derived(goods.filter((g) => isLow(g.offer)));
	const delivered = $derived(goods.filter((g) => g.offer.inStock && g.offer.delivery));
	// Кнопка, которая ничего не отсеет или не найдёт, не нужна
	const useful = (list: unknown[]) => list.length > 0 && list.length < goods.length;
	const filters = $derived<{ id: Filter; text: string }[]>([
		{ id: 'all', text: x.all },
		...(useful(lows) ? [{ id: 'low' as const, text: x.lowOnly }] : []),
		...(useful(delivered) ? [{ id: 'delivery' as const, text: x.deliveryOnly }] : [])
	]);
	const active = $derived(filters.some((f) => f.id === filter) ? filter : 'all');
	const shown = $derived({ all: goods, low: lows, delivery: delivered }[active]);

	const city = $derived(i18n.tr(catalog.refs.regions.find((r) => r.id === shop.region)?.name ?? { ru: '', uz: '', en: '' }));
	const count = $derived(form(x.count, goods.length, i18n.lang));
	const sections = $derived(catalog.refs.categories.filter((c) => shop.categories.includes(c.id)));
	const facts = $derived<{ icon: SellerIconName; term: string; text: string }[]>([
		{ icon: 'store', term: x.sells, text: sections.map((c) => i18n.tr(c.label)).join(', ') },
		{ icon: 'truck', term: x.delivery, text: x.deliveries[!delivered.length ? 'none' : useful(delivered) ? 'some' : 'all'] },
		{ icon: 'cash', term: x.pay, text: x.payTo },
		{ icon: 'clock', term: x.since, text: sinceText(x, shop.since) }
	]);

	// Пришли с товара — возвращаем к нему, по ссылке продавца — в раздел, где он торгует
	let from = $state('');
	afterNavigate((nav) => {
		if (nav.from?.route.id?.includes('/product/')) from = nav.from.url.pathname.replace(/^\/[^/]+/, '');
	});
	const back = $derived(
		from
			? { href: `/${i18n.lang}${from}`, text: x.toProduct }
			: sections.length
				? { href: `/${i18n.lang}/category/${sections[0].id}`, text: i18n.tr(sections[0].label) }
				: { href: `/${i18n.lang}`, text: i18n.t('nav.home') }
	);

	const path = $derived(shopPath(data.shop, i18n.lang));
</script>

<Seo title="{fill(x.title, { name: shop.name, city })} — ArzonOL" description={fill(x.description, { name: shop.name, goods: count })} alternatesFor={(lang) => shopPath(data.shop, lang)} />

{#snippet place(extra: string)}
	<p class="shop-page__place {extra}"><svg aria-hidden="true"><use href="#i-map-pin" /></svg><span>{[city, shop.address].filter(Boolean).join(', ')}</span></p>
{/snippet}

{#snippet about(extra: string)}
	<dl class="shop-page__facts {extra}">
		{#each facts as fact (fact.icon)}<div><SellerIcon name={fact.icon} /><dt>{fact.term}</dt><dd>{fact.text}</dd></div>{/each}
	</dl>
{/snippet}

<div class="page">
	<section class="shop-page" id="shop">
		<a class="shop-page__back" href={back.href}><svg aria-hidden="true"><use href="#i-arrow-left" /></svg><span>{back.text}</span></a>

		<header class="shop-page__head">
			<span class="shop-page__avatar" aria-hidden="true">{firstGrapheme(shop.name).toLocaleUpperCase()}</span>
			<div class="shop-page__who">
				<h1>{shop.name}</h1>
				<span class="shop-page__checked"><svg aria-hidden="true"><use href="#i-check" /></svg>{x.checked}</span>
				{@render place('is-wide')}
			</div>
			{@render place('is-phone')}
			<div class={['shop-page__actions', shop.unlocked && 'has-contacts']}>
				{#if shop.unlocked}
					<ContactButtons phone={shop.phone ?? ''} chat={shop.telegram ? `/api/shops/${shop.id}/chat?lang=${i18n.lang}` : ''} count="/api/shops/{shop.id}/call" btn="shop-page__btn" />
				{:else if failed}
					<button class="shop-page__btn" type="button" onclick={() => load(data.shop.id)}>{x.retry}</button>
				{:else}
					<!-- Пока неизвестно, вошёл ли человек, место занято, а кнопки не видно -->
					<button class="shop-page__btn" type="button" style:visibility={session.guest ? 'visible' : 'hidden'} onclick={(e) => dialogs.openAuth('register', e)}>{x.open}</button>
				{/if}
				<button class="shop-page__btn is-second is-share" type="button" aria-label={x.share} title={x.share} onclick={() => shareLink(page.url.origin + path, shop.name, x.copied)}><SellerIcon name="share" /></button>
			</div>
			{@render about('is-wide')}
		</header>

		{#if goods.length}
			<div class="shop-page__line">
				<h2>{x.goods}</h2>
				<p>{count}{#if lows.length}, {fill(x.lowCount, { n: lows.length })}{/if}</p>
			</div>
			{#if !shop.unlocked && session.guest}<p class="shop-page__note">{x.guest}</p>{/if}
			{#if filters.length > 1}
				<div class="shop-page__filters" role="group" aria-label={x.goods}>
					{#each filters as f (f.id)}<button type="button" aria-pressed={active === f.id} onclick={() => ((filter = f.id), (limit = STEP))}>{f.text}</button>{/each}
				</div>
			{/if}
			<div class="grid shop-page__grid">
				{#each shown.slice(0, limit) as { product, offer } (product.id)}
					{#if offer.price === undefined}
						<Card {product} />
					{:else}
						<Card {product}>
							{#snippet price()}
								<div class={['tag', !offer.inStock && 'is-off']}>
									<div class="tag__price"><span class="tag__num" style="--len:{digits(offer.price!).length}">{digits(offer.price!)}</span><span class="tag__unit">{i18n.t('currency')}</span></div>
									{#if !offer.inStock}
										<p>{i18n.t('sheet.outOfStock')}</p>
									{:else}
										{#if isLow(offer)}
											<p class="is-low">{#if offer.low == null}{x.only}{:else}<span class="is-wide">{x.lowest}</span><span class="is-phone">{x.lowestShort}</span>{/if}</p>
										{:else}
											<p>{offer.price === offer.low ? x.equal : fill(x.cheaper, { price: digits(offer.low!) })}</p>
										{/if}
										<p>{offer.delivery ? x.delivers : x.pickup}</p>
									{/if}
								</div>
							{/snippet}
						</Card>
					{/if}
				{/each}
			</div>
			{#if shown.length > limit}<button class="shop-page__btn is-second is-more" type="button" onclick={() => (limit += STEP)}>{x.more}</button>{/if}
		{:else}
			<div class="shop-page__empty"><h2>{x.empty}</h2><p>{x.emptyText}</p></div>
		{/if}
		{@render about('is-phone')}
	</section>
</div>
