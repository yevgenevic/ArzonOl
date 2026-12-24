<script lang="ts">
	import { untrack } from 'svelte';
	import { readPhone, readTelegram } from '#lib/seller/input.ts';
	import type { SellerTexts } from '#lib/seller/texts.ts';
	import type { Seller } from '#lib/seller/types.ts';
	import { phoneText } from '#lib/seller/when.ts';
	import ContactFields from './ContactFields.svelte';

	let { seller, s, send }: { seller: Seller; s: SellerTexts; send: (path: string, method: string, body: unknown, done: string) => Promise<string> } = $props();

	const was = untrack(() => seller);
	let phone = $state(phoneText(was.phone));
	let telegram = $state(was.telegram ? `@${was.telegram}` : '');
	let region = $state(was.region);
	let address = $state(was.address);
	let error = $state('');
	let busy = $state(false);

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		if (busy) return;
		const tel = readPhone(phone);
		const tg = readTelegram(telegram);
		// Номер-образец в демо правилам не отвечает: пусть ответит сервер, что это пример
		const wrong = !tel && phone !== phoneText(was.phone) ? 'phone' : tg === null ? 'telegram' : address.trim().length < 5 ? 'address' : null;
		error = wrong ? s.error[wrong] : '';
		if (wrong) {
			(e.currentTarget as HTMLFormElement).querySelector<HTMLElement>(`[name="${wrong}"]`)?.focus();
			return;
		}
		busy = true;
		error = await send('contacts', 'PUT', { phone: tel ?? was.phone, telegram: tg, region, address }, s.contactsSaved);
		busy = false;
	}
</script>

<form class="seller-form seller-form--card" novalidate onsubmit={submit}>
	<h2>{s.contactsTitle}</h2>
	<p class="seller__sub">{s.contactsNote}</p>
	<ContactFields {s} bind:phone bind:telegram bind:region bind:address />
	<p class="seller-error" role="alert" hidden={!error}>{error}</p>
	<button class="btn btn--primary" type="submit" disabled={busy}>{s.update}</button>
</form>
