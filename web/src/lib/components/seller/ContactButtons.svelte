<script lang="ts">
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { phoneText } from '#lib/seller/when.ts';
	import { toast } from '#lib/state/toast.svelte.ts';
	import SellerIcon from './SellerIcon.svelte';

	/* Telegram и звонок продавцу — у цены товара и на странице магазина.
	   chat — ссылка через сервер (пусто — Telegram не указан), count — куда сообщить о звонке */
	let { phone, chat, count, btn }: { phone: string; chat: string; count: string; btn: string } = $props();
	const i18n = useI18n();

	const T = {
		ru: { call: 'Позвонить', sample: 'Это пример продавца: настоящих контактов у него нет' },
		uz: { call: 'Qo‘ng‘iroq', sample: 'Bu namuna sotuvchi: uning haqiqiy aloqasi yo‘q' },
		en: { call: 'Call', sample: 'This is a sample seller without real contacts' }
	};
	const x = $derived(T[i18n.lang]);
	// Кода 00 в Узбекистане нет: так помечен продавец-пример, звонить ему некуда
	const sample = $derived(phone.startsWith('+99800'));
	let shown = $state(false);

	function call(e: MouseEvent) {
		if (sample) {
			e.preventDefault();
			toast(x.sample);
			return;
		}
		// Обращение считает сервер; звонок не ждёт ответа
		if (!shown) void fetch(count, { method: 'POST', keepalive: true }).catch(() => {});
		// На компьютере звонить нечем: первое нажатие показывает номер
		if (!shown && matchMedia('(hover: hover) and (pointer: fine)').matches) e.preventDefault();
		shown = true;
	}
</script>

{#if chat}
	<a class={btn} href={chat} target="_blank" rel="nofollow noopener"><SellerIcon name="telegram" />Telegram</a>
{:else if sample}
	<button class={btn} type="button" onclick={() => toast(x.sample)}><SellerIcon name="telegram" />Telegram</button>
{/if}
<a class={[btn, (sample || chat) && 'is-second']} href="tel:{phone}" onclick={call}><SellerIcon name="phone" />{shown ? phoneText(phone) : x.call}</a>
