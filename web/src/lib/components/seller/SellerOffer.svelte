<script lang="ts">
	import { firstGrapheme } from '#lib/catalog/card.ts';
	import { goPath, isShopURL, type ClickSource } from '#lib/catalog/address.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { shopId, shopPath } from '#lib/seller/shop.ts';
	import { ago } from '#lib/seller/when.ts';
	import type { Offer } from '#lib/types.ts';
	import ContactButtons from './ContactButtons.svelte';
	import SellerIcon from './SellerIcon.svelte';
	import '#lib/styles/seller-offer.css';

	/* Цена частного продавца среди магазинов: сайта у него нет, поэтому вместо перехода —
	   Telegram, звонок и адрес. Название ведёт на страницу его магазина. Дата рядом: цену он ставит сам */
	let { productId, offer, name, best, src }: { productId: string; offer: Offer; name: string; best: boolean; src: ClickSource } = $props();
	const i18n = useI18n();
	const catalog = useCatalog();

	// «Проверен» — у всех: цены продавца видны только после проверки заявки администратором
	const T = {
		ru: { updated: 'обновлено', delivery: 'есть доставка', pickup: 'самовывоз', checked: 'Проверен' },
		uz: { updated: 'yangilangan:', delivery: 'yetkazib beradi', pickup: 'olib ketish', checked: 'Tekshirilgan' },
		en: { updated: 'updated', delivery: 'delivers', pickup: 'pickup only', checked: 'Verified' }
	};
	const x = $derived(T[i18n.lang]);
	const seller = $derived(offer.seller!);
	const city = $derived(catalog.refs.regions.find((r) => r.id === seller.region));
	const go = $derived(goPath(productId, offer.platform, src));
</script>

<span class="seller-offer__avatar" aria-hidden="true">{firstGrapheme(name).toLocaleUpperCase()}</span>
<div class="seller-offer__who">
	<a class="seller-offer__name" href={shopPath({ id: shopId(offer.platform), name }, i18n.lang)}>{name}<SellerIcon name="next" /></a>
	{#if best}<span class="offer-row__best-badge">{i18n.t('sheet.bestPrice')}</span>{/if}
	<span class="seller-offer__checked"><svg aria-hidden="true"><use href="#i-check" /></svg>{x.checked}</span>
	<span class="seller-offer__note">{offer.inStock ? (offer.delivery ? x.delivery : x.pickup) : i18n.t('sheet.outOfStock')}, {x.updated} {ago(seller.updated, i18n.lang)}</span>
</div>
<div class="offer-row__price">{i18n.money(offer.price)}</div>
<p class="seller-offer__place"><svg aria-hidden="true"><use href="#i-map-pin" /></svg><span>{city ? `${i18n.tr(city.name)}, ` : ''}{seller.address}</span></p>
{#if offer.inStock}
	<div class="seller-offer__actions">
		<ContactButtons phone={seller.phone} chat={isShopURL(offer.url) ? `${go}&lang=${i18n.lang}` : ''} count={go.split('?')[0]} btn="offer-row__btn" />
	</div>
{/if}
