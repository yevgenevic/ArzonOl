<script lang="ts">
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import type { SellerTexts } from '#lib/seller/texts.ts';

	/* Телефон, Telegram, город и адрес: в заявке и на вкладке «Контакты» */
	let {
		s,
		phone = $bindable(),
		telegram = $bindable(),
		region = $bindable(),
		address = $bindable()
	}: { s: SellerTexts; phone: string; telegram: string; region: string; address: string } = $props();
	const { tr } = useI18n();
	const catalog = useCatalog();
</script>

<div class="seller-two">
	<label class="seller-field"><span>{s.phone}</span><input type="tel" name="phone" autocomplete="tel" placeholder="+998 90 123-45-67" maxlength="40" bind:value={phone} /></label>
	<label class="seller-field"><span>Telegram</span><input type="text" name="telegram" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="@username" maxlength="80" bind:value={telegram} /></label>
</div>
<label class="seller-field">
	<span>{s.city}</span>
	<span class="seller-select">
		<select name="region" bind:value={region}>
			{#each catalog.refs.regions as r (r.id)}<option value={r.id}>{tr(r.name)}</option>{/each}
		</select>
		<svg aria-hidden="true"><use href="#i-chevron-down" /></svg>
	</span>
</label>
<label class="seller-field"><span>{s.address}</span><input type="text" name="address" autocomplete="street-address" placeholder={s.addressPh} maxlength="160" bind:value={address} /></label>
