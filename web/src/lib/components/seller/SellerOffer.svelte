<script lang="ts">
	import { firstGrapheme } from '#lib/catalog/card.ts';
	import { goPath, isShopURL, type ClickSource } from '#lib/catalog/address.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { ago, phoneText } from '#lib/seller/when.ts';
	import { toast } from '#lib/state/toast.svelte.ts';
	import type { Offer } from '#lib/types.ts';
	import '#lib/styles/seller-offer.css';

	/* Цена частного продавца среди магазинов: сайта у него нет, поэтому вместо перехода —
	   Telegram, звонок и адрес. Дата рядом: цену он ставит сам */
	let { productId, offer, name, best, src }: { productId: string; offer: Offer; name: string; best: boolean; src: ClickSource } = $props();
	const i18n = useI18n();
	const catalog = useCatalog();

	const T = {
		ru: { updated: 'обновлено', delivery: 'есть доставка', pickup: 'самовывоз', call: 'Позвонить', sample: 'Это пример продавца: настоящих контактов у него нет' },
		uz: { updated: 'yangilangan:', delivery: 'yetkazib beradi', pickup: 'olib ketish', call: 'Qo‘ng‘iroq', sample: 'Bu namuna sotuvchi: uning haqiqiy aloqasi yo‘q' },
		en: { updated: 'updated', delivery: 'delivers', pickup: 'pickup only', call: 'Call', sample: 'This is a sample seller without real contacts' }
	};
	const x = $derived(T[i18n.lang]);
	const seller = $derived(offer.seller!);
	const city = $derived(catalog.refs.regions.find((r) => r.id === seller.region));
	// Кода 00 в Узбекистане нет: так помечен продавец-пример, звонить ему некуда
	const sample = $derived(seller.phone.startsWith('+99800'));
	let shown = $state(false);

	function call(e: MouseEvent) {
		if (sample) {
			e.preventDefault();
			toast(x.sample);
			return;
		}
		// Обращение считает сервер; звонок не ждёт ответа
		if (!shown) void fetch(`/api/go/${encodeURIComponent(productId)}/${encodeURIComponent(offer.platform)}`, { method: 'POST', keepalive: true }).catch(() => {});
		// На компьютере звонить нечем: первое нажатие показывает номер
		if (!shown && matchMedia('(hover: hover) and (pointer: fine)').matches) e.preventDefault();
		shown = true;
	}
</script>

<span class="seller-offer__avatar" aria-hidden="true">{firstGrapheme(name).toLocaleUpperCase()}</span>
<div class="seller-offer__who">
	<b>{name}</b>
	{#if best}<span class="offer-row__best-badge">{i18n.t('sheet.bestPrice')}</span>{/if}
	<span>{offer.inStock ? (offer.delivery ? x.delivery : x.pickup) : i18n.t('sheet.outOfStock')}, {x.updated} {ago(seller.updated, i18n.lang)}</span>
</div>
<div class="offer-row__price">{i18n.money(offer.price)}</div>
<p class="seller-offer__place"><svg aria-hidden="true"><use href="#i-map-pin" /></svg><span>{city ? `${i18n.tr(city.name)}, ` : ''}{seller.address}</span></p>
{#if offer.inStock}
	<div class="seller-offer__actions">
		{#if isShopURL(offer.url)}
			<a class="offer-row__btn" href="{goPath(productId, offer.platform, src)}&lang={i18n.lang}" target="_blank" rel="nofollow noopener">{@render plane()}Telegram</a>
		{:else if sample}
			<button class="offer-row__btn" type="button" onclick={() => toast(x.sample)}>{@render plane()}Telegram</button>
		{/if}
		<a class={['offer-row__btn', (sample || isShopURL(offer.url)) && 'is-second']} href="tel:{seller.phone}" onclick={call}>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8.6 3.8 2.3 5.2-2.3 2.1a8.6 8.6 0 0 0 4.3 4.3l2.1-2.3 5.2 2.3a.8.8 0 0 1 .4.8 4.9 4.9 0 0 1-4.9 4.1A12 12 0 0 1 3.7 8.3a4.9 4.9 0 0 1 4.1-4.9.8.8 0 0 1 .8.4Z" /></svg>
			{shown ? phoneText(seller.phone) : x.call}
		</a>
	</div>
{/if}

{#snippet plane()}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3.8 2.3 10.5l7 3M21 3.8l-4.1 16.5-7.6-6.8M21 3.8 9.3 13.5v6l3.4-3" /></svg>{/snippet}
