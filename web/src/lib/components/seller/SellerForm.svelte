<script lang="ts">
	import { untrack } from 'svelte';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { readPhone, readTelegram } from '#lib/seller/input.ts';
	import type { SellerTexts } from '#lib/seller/texts.ts';
	import type { Seller } from '#lib/seller/types.ts';
	import { phoneText } from '#lib/seller/when.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import ContactFields from './ContactFields.svelte';
	import PhotoField from './PhotoField.svelte';

	/* Заявка продавца. Отправленную можно исправить, пока её не проверили */
	let { seller, s, send }: { seller: Seller | null; s: SellerTexts; send: (path: string, method: string, body: unknown, done: string) => Promise<string> } = $props();
	const { tr } = useI18n();
	const catalog = useCatalog();

	const was = untrack(() => seller);
	let name = $state(was?.name ?? '');
	let phone = $state(was ? phoneText(was.phone) : '');
	let telegram = $state(was?.telegram ? `@${was.telegram}` : '');
	let region = $state(was?.region ?? session.user?.region ?? 'tashkent');
	let address = $state(was?.address ?? '');
	let categories = $state(was?.categories ?? []);
	let photo = $state(was?.photo ?? '');
	let error = $state('');
	let busy = $state(false);

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		if (busy) return;
		const form = e.currentTarget as HTMLFormElement;
		const tel = readPhone(phone);
		const tg = readTelegram(telegram);
		const wrong = name.trim().length < 2 ? 'name' : !tel ? 'phone' : tg === null ? 'telegram' : address.trim().length < 5 ? 'address' : !categories.length ? 'sells' : null;
		error = wrong ? s.error[wrong] : '';
		if (wrong) {
			form.querySelector<HTMLElement>(`[name="${wrong}"]`)?.focus();
			return;
		}
		busy = true;
		// Прежнее фото уже на сервере: заново его не шлём
		error = await send('apply', 'POST', { name, phone: tel, telegram: tg, region, address, categories, photo: photo.startsWith('data:') ? photo : null }, s.sent);
		busy = false;
	}
</script>

<form class="seller-form" novalidate onsubmit={submit}>
	<label class="seller-field"><span>{s.name}</span><input type="text" name="name" autocomplete="organization" placeholder={s.namePh} maxlength="50" bind:value={name} /></label>
	<ContactFields {s} bind:phone bind:telegram bind:region bind:address />
	<div class="seller-field" role="group" aria-labelledby="seller-sells">
		<span id="seller-sells">{s.sells}</span>
		<div class="seller-chips">
			{#each catalog.refs.categories as c (c.id)}
				<button type="button" name="sells" aria-pressed={categories.includes(c.id)} onclick={() => (categories = categories.includes(c.id) ? categories.filter((x) => x !== c.id) : [...categories, c.id])}>{tr(c.label)}</button>
			{/each}
		</div>
	</div>
	<PhotoField {s} label={s.photo} bind:photo onError={(text) => (error = text)} />
	<p class="seller-privacy"><svg aria-hidden="true"><use href="#i-shield" /></svg><span>{s.privacy}</span></p>
	<p class="seller-error" role="alert" hidden={!error}>{error}</p>
	<button class="btn btn--primary" type="submit" disabled={busy}>{busy ? s.sending : s.send}</button>
</form>
